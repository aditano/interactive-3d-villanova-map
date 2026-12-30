#!/usr/bin/env python3
"""Patch the remaining fix5 aerial findings (ranks 12+ and per-tile lists).

    python3 scripts/bake_fix8_aerial.py            # apply every group
    python3 scripts/bake_fix8_aerial.py --upto trees

Groups run in order: parking, trees, paths, buildings, roofs, fields, edge.
Inputs that came from outside the repo (OSM ways, canopy-sampled trees) live
in data/fix8_aerial_src.json, so the patcher is self-contained.

Idempotent: every run first removes what an earlier run added (`_fix` =
"fix8") and restores what it changed or removed, then applies the groups
again. The only walk-graph edit moves the Riley Ellipse nodes onto the refit
ring (matched by coordinates), so crosswalk-only routing is intact.
"""
from __future__ import annotations

import argparse
import copy
import json
import math
import random
import zlib
from pathlib import Path

from shapely import affinity, constrained_delaunay_triangles
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import nearest_points, substring, unary_union
from shapely.prepared import prep
from shapely.strtree import STRtree

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
FILES = {"C": "campus.min.json", "PR": "props.json", "T": "trees.min.json", "X": "crossings.json"}
SRC = DATA / "fix8_aerial_src.json"
TAG = "fix8"
UNDO = "_fix8_orig"
GONE = "__fix8_missing__"

STALL_W, STALL_D = 2.7, 5.5
DIRS = {"n": (0, -1), "s": (0, 1), "e": (1, 0), "w": (-1, 0),
        "ne": (0.7, -0.7), "nw": (-0.7, -0.7), "se": (0.7, 0.7), "sw": (-0.7, 0.7)}


# ---- geometry helpers -------------------------------------------------------

def xy(fp):
    return [(p["x"], p["z"]) for p in fp]


def pairs(f):
    return [(f[i], f[i + 1]) for i in range(0, len(f) - 1, 2)]


def pts(seq, close=True):
    out = []
    for x, z in seq:
        p = {"x": round(float(x), 2), "z": round(float(z), 2)}
        if not out or out[-1] != p:
            out.append(p)
    if close and out[0] != out[-1]:
        out.append(dict(out[0]))
    return out


def poly(seq):
    return Polygon(seq).buffer(0)


def parts(g):
    if g.is_empty:
        return []
    if g.geom_type == "Polygon":
        return [g]
    return [q for s in getattr(g, "geoms", []) for q in parts(s)]


def lines(g):
    if g.is_empty:
        return []
    if g.geom_type == "LineString":
        return [g]
    return [q for s in getattr(g, "geoms", []) for q in lines(s)]


def simple(g, min_area=4.0, tol=0.15):
    """Hole-free polygons; the renderer fills holes, so split through them."""
    out = []
    for p in parts(g):
        if p.area < min_area:
            continue
        if p.interiors:
            h = Polygon(p.interiors[0]).representative_point()
            x0, z0, x1, z1 = p.bounds
            for half in (box(x0 - 1, z0 - 1, h.x, z1 + 1), box(h.x, z0 - 1, x1 + 1, z1 + 1)):
                out += simple(p.intersection(half), min_area, tol)
            continue
        s = p.simplify(tol, preserve_topology=True)
        out += [q for q in parts(s) if q.area >= min_area and not q.interiors]
    return out


PLAIN = ("drive", "concrete", "brickpad", "water", "paint", "gravel", "mulch", "slate", "runway", "island",
         "over_brick", "over_pave", "over_paint", "blue", "over_blue", "court")


def cut(g):
    """Flat x, z list of the triangles that fill g, wound like tri.blood."""
    out = []
    for p in parts(g):
        for t in constrained_delaunay_triangles(p).geoms:
            out += [round(v, 2) for q in list(orient(t, 1.0).exterior.coords)[:3] for v in q]
    return out


def unit(dx, dz):
    L = math.hypot(dx, dz) or 1.0
    return dx / L, dz / L


class Frame:
    """u along (ux, uz), v along (-uz, ux): the surface frame of geom.blood."""

    def __init__(self, cx, cz, ux, uz):
        self.cx, self.cz = cx, cz
        self.ux, self.uz = unit(ux, uz)

    @classmethod
    def along(cls, a, b):
        return cls(a[0], a[1], b[0] - a[0], b[1] - a[1])

    @classmethod
    def deg(cls, cx, cz, d):
        a = math.radians(d)
        return cls(cx, cz, math.cos(a), math.sin(a))

    def w(self, u, v):
        return (self.cx + u * self.ux - v * self.uz, self.cz + u * self.uz + v * self.ux)

    def l(self, x, z):
        dx, dz = x - self.cx, z - self.cz
        return (dx * self.ux + dz * self.uz, -dx * self.uz + dz * self.ux)

    def rect(self, u0, v0, u1, v1):
        return Polygon([self.w(u0, v0), self.w(u1, v0), self.w(u1, v1), self.w(u0, v1)])

    def bounds(self, g):
        L = [self.l(*p) for q in parts(g) for p in q.exterior.coords]
        us, vs = [p[0] for p in L], [p[1] for p in L]
        return min(us), min(vs), max(us), max(vs)


def obb(P):
    c = list(P.minimum_rotated_rectangle.exterior.coords)
    e = [(math.dist(c[i], c[i + 1]), c[i], c[i + 1]) for i in range(2)]
    (L, a, b), (W, _, _) = sorted(e, key=lambda t: -t[0])
    ctr = Polygon(c).centroid
    ux, uz = unit(b[0] - a[0], b[1] - a[1])
    return [round(ctr.x, 3), round(ctr.y, 3), round(ux, 4), round(uz, 4), round(L / 2, 3), round(W / 2, 3)]


def frame_of(P):
    return Frame(*obb(P)[:4])


def rrect(cx, cz, d, L, W):
    return Frame.deg(cx, cz, d).rect(-L / 2, -W / 2, L / 2, W / 2)


def strip(seq, w, cap=2):
    return LineString(seq).buffer(w / 2, cap_style=cap, join_style=2)


def disc(cx, cz, r, n=6):
    return Point(cx, cz).buffer(r, quad_segs=n)


# ---- patch bookkeeping ------------------------------------------------------

def edit(item, **kw):
    """Change fields of an existing record and remember the originals."""
    o = item.setdefault(UNDO, {})
    for k, v in kw.items():
        if k not in o:
            o[k] = copy.deepcopy(item[k]) if k in item else GONE
        if v is None:
            item.pop(k, None)
        else:
            item[k] = v


def undo_list(seq):
    out = []
    for it in seq:
        if isinstance(it, dict):
            if it.get("_fix") == TAG:
                continue
            for k, v in it.pop(UNDO, {}).items():
                if v == GONE:
                    it.pop(k, None)
                else:
                    it[k] = v
        out.append(it)
    return out


def undo_arr(doc, key):
    u = doc.pop("fix8_undo", None)
    if not u:
        return
    arr = doc[key]
    if "mine" in u:
        # Match by position, so entries other streams removed or appended do no harm.
        mine = {tuple(a) for a in pairs(u["mine"])}
        arr = [a for a in arr if (a[0], a[1]) not in mine]
    elif u["added"]:
        n = u["added"]
        i = len(arr) - n
        if i < 0 or arr[i] != u["first"]:
            i = arr.index(u["first"])
        arr = arr[:i] + arr[i + n:]
    for i, a in u["removed"]:
        arr.insert(min(i, len(arr)), a)
    doc[key] = arr


def find_node(N, x, z, tol=0.05):
    for i in range(0, len(N), 2):
        if abs(N[i] - x) <= tol and abs(N[i + 1] - z) <= tol:
            return i // 2
    return None


def undo_graph(G):
    u = G.pop("fix8_undo", None)
    if not u:
        return
    N = G["nodes"]
    back = {}
    for x0, z0, x1, z1 in u["moved"]:
        i = find_node(N, x1, z1)
        if i is not None:
            N[2 * i], N[2 * i + 1] = x0, z0
            back[i] = (x0, z0)
    pos = lambda i: (N[2 * i], N[2 * i + 1])
    cost = {(tuple(a), tuple(b)): cm for a, b, cm in u["costs"]}
    for e in G["edges"]:
        if e["a"] in back or e["b"] in back:
            k = (pos(e["a"]), pos(e["b"]))
            e["cm"] = cost.get(k, cost.get(k[::-1], e["cm"]))


class Ctx:
    def __init__(self):
        for k, f in FILES.items():
            setattr(self, k, json.loads((DATA / f).read_text()))
        self.src = json.loads(SRC.read_text())
        T = json.loads((DATA / "terrain.json").read_text())
        self._T = T
        C, G = self.C, self.C["graph"]
        # Building indices are stable: earlier fix8 buildings are rebuilt in place.
        self.slots = {b["label"]: i for i, b in enumerate(C["buildings"]) if b.get("_fix") == TAG}
        C["buildings"] = [b if b.get("_fix") == TAG else undo_list([b])[0] for b in C["buildings"]]
        for k in ("surfaces", "paths", "roads", "plazas", "rail"):
            C[k] = undo_list(C[k])
        C["meta"].pop("fix8", None)
        C["shells"] = [s for s in C.get("shells", []) if s.get("_fix") != TAG]
        self.shells = []
        C.pop("context", None)
        self.context = []
        undo_graph(G)
        for i, b in C.pop("fix8_unbrick", []):
            if b not in C["brick_paths"]:
                C["brick_paths"].insert(min(i, len(C["brick_paths"])), b)
        for k in ("parking", "pitches"):
            self.PR[k] = undo_list(self.PR[k])
        self.PR["sources"].pop("fix8", None)
        self.X["crossings"] = undo_list(self.X["crossings"])
        undo_arr(self.T, "trees")
        undo_arr(self.PR, "cars")
        self.base_trees = list(self.T["trees"])
        self.base_cars = list(self.PR["cars"])
        self.trees = list(self.base_trees)
        self.cars = list(self.base_cars)
        self.new_trees, self.new_cars = [], []
        self.regrow = {}     # (x, z) -> resized copy of a pre-existing tree
        self.surf = {"under": [], "pave": [], "stall": [], "top": []}
        self.clear = []      # areas where trees must go
        self.nocar = []      # areas where cars must go
        self.nocar0 = []     # areas where only pre-existing cars go
        self.nid = 98000000
        self.cut = False
        self.log = []
        self.bld = unary_union([poly(xy(b["footprint"])) for b in C["buildings"] if b.get("_fix") != TAG])
        self.lots0 = unary_union([poly(xy(s["footprint"])) for s in C["surfaces"] if s["kind"] in ("lot", "drive")])
        self.major = unary_union([LineString(xy(r["pts"])).buffer(r["w"] / 2 + 0.3, cap_style=2)
                                  for r in C["roads"] if r["cls"] not in ("service",)])
        self.service = unary_union([LineString(xy(r["pts"])).buffer(r["w"] / 2, cap_style=2)
                                    for r in C["roads"] if r["cls"] == "service"])
        self.rail = unary_union([LineString(xy(r["pts"])).buffer(3.0) for r in C["rail"]])
        self.xing = unary_union([LineString(pairs(x["pts"])).buffer(3.0) for x in self.X["crossings"]
                                 if x["type"] not in ("bridge", "underpass")])
        self.walks = unary_union([LineString(xy(p["pts"])).buffer(p["w"] / 2 + 0.2) for p in C["paths"]
                                  if p.get("w", 0) >= 1.5])
        st = json.loads((DATA / "sites.json").read_text()).get("station") or {}
        self.station_walks = unary_union([LineString(pairs(w)).buffer(2.0) for w in st.get("walks", [])])
        self.zones = unary_union([poly(pairs(z)) for z in self.PR.get("site_zones", [])])
        N = pairs(G["nodes"])
        self.nodes = N
        self.edges = [LineString([N[e["a"]], N[e["b"]]]) for e in G["edges"]]
        self.etree = STRtree(self.edges)
        self.used_nodes = sorted({e["a"] for e in G["edges"]} | {e["b"] for e in G["edges"]})

    # -- lookups
    def osm(self, i):
        return [tuple(p) for p in self.src["osm"][str(i)]["pts"]]

    def osmp(self, i):
        return poly(self.osm(i))

    def th(self, x, z):
        T = self._T
        n, H = T["cols"], T["heights"]
        fx, fz = (x - T["minX"]) / T["step"], (z - T["minZ"]) / T["step"]
        i, j = int(fx), int(fz)
        a, b = fx - i, fz - j
        k = j * n + i
        return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + n] * (1 - a) + H[k + n + 1] * a) * b

    def road(self, i, near=None):
        rs = [r for r in self.C["roads"] if r["id"] == i]
        if near is not None:
            rs.sort(key=lambda r: LineString(xy(r["pts"])).distance(Point(near)))
        return rs[0]

    def seg(self, i, a, b, key="roads"):
        """Piece of a road or path between the projections of a and b, from a to b."""
        rs = [r for r in self.C[key] if r["id"] == i]
        L = min((LineString(xy(r["pts"])) for r in rs),
                key=lambda L: L.distance(Point(a)) + L.distance(Point(b)))
        s0, s1 = L.project(Point(a)), L.project(Point(b))
        return list(substring(L, s0, s1).coords)

    def building(self, key):
        for b in self.C["buildings"]:
            if b["id"] == key or (isinstance(key, str) and key in b["name"]):
                return b
        raise KeyError(key)

    def move_nodes(self, moves):
        """moves: {node index: (x, z)}. Edge costs keep their weight per metre."""
        G = self.C["graph"]
        N = G["nodes"]
        u = G.setdefault("fix8_undo", {"moved": [], "costs": []})
        old = {i: (N[2 * i], N[2 * i + 1]) for i in moves}
        for i, (x, z) in moves.items():
            N[2 * i], N[2 * i + 1] = round(x, 2), round(z, 2)
            u["moved"].append([*old[i], N[2 * i], N[2 * i + 1]])
        pos = lambda i: (N[2 * i], N[2 * i + 1])
        for e in G["edges"]:
            a, b = e["a"], e["b"]
            if a in old or b in old:
                A, B = old.get(a, pos(a)), old.get(b, pos(b))
                u["costs"].append([list(A), list(B), e["cm"]])
                d0 = math.dist(A, B)
                k = e["cm"] / (d0 * 100) if d0 > 0.1 else 1.0
                e["cm"] = max(1, round(math.dist(pos(a), pos(b)) * 100 * k))
        self.nodes = pairs(N)
        self.edges = [LineString([self.nodes[e["a"]], self.nodes[e["b"]]]) for e in G["edges"]]
        self.etree = STRtree(self.edges)

    def unbrick(self, i):
        B = self.C["brick_paths"]
        if i in B:
            self.C.setdefault("fix8_unbrick", []).insert(0, [B.index(i), i])
            B.remove(i)

    def next_id(self):
        self.nid += 1
        return self.nid

    # -- emitters
    def surface(self, kind, g, name, layer="pave", rect=None, clear=True, min_area=4.0, tol=0.15):
        if self.cut:
            # Pre-cut triangles: holes, thin strips and concave outlines all draw.
            g = unary_union([p.simplify(tol, preserve_topology=True) for p in parts(g) if p.area >= min_area])
            if g.is_empty:
                return g
            big = max(parts(g), key=lambda p: p.area)
            s = {"kind": kind, "footprint": pts(big.exterior.coords), "name": name, "_fix": TAG, "tris": cut(g)}
            if kind not in PLAIN:
                s["rect"] = [round(v, 4) for v in rect] if rect else obb(big)
            self.surf[layer].append(s)
            if clear:
                self.clear.append(g.buffer(1.5))
            return g
        for p in simple(g, min_area, tol):
            s = {"kind": kind, "footprint": pts(p.exterior.coords), "name": name, "_fix": TAG}
            if kind not in PLAIN:
                s["rect"] = [round(v, 4) for v in rect] if rect else obb(p)
            self.surf[layer].append(s)
            if clear:
                self.clear.append(p.buffer(1.5))
        return g

    def path(self, seq, name, w=2.0, cls="footway", clear=True):
        self.C["paths"].append({"id": self.next_id(), "cls": cls, "w": w, "name": name, "_fix": TAG,
                                "pts": pts(seq, close=False)})
        if clear:
            self.clear.append(LineString(seq).buffer(w / 2 + 1.0))

    def add_building(self, g, label, h, family="stone", pitched=False, osm=None, note=None, **extra):
        g = max(parts(g), key=lambda p: p.area)
        ring = list(g.exterior.coords)
        c = g.centroid if g.contains(g.centroid) else g.representative_point()
        hs = [self.th(*p) for p in ring] + [self.th(c.x, c.y)]
        lo, hi = min(hs), max(hs)
        base = lo + (hi - lo) * 0.6
        slot = self.slots.get(label)
        i = self.C["buildings"][slot]["id"] if slot is not None else 98100000 + zlib.crc32(label.encode()) % 800000
        # Unnamed on purpose: these are context structures, not routable destinations.
        b = {"id": i, "osm": osm or f"fix8/{label}", "name": "", "category": "Other", "height": h,
             "family": family, "cx": round(c.x, 2), "cz": round(c.y, 2), "footprint": pts(ring),
             "ground": [round(base, 2), round(base - lo + 1.0, 2)], "_fix": TAG, "label": label}
        if pitched:
            b["roofs"] = obb(g)
        if note:
            b["note"] = note
        b.update(extra)
        node = min(self.used_nodes, key=lambda n: (self.nodes[n][0] - c.x) ** 2 + (self.nodes[n][1] - c.y) ** 2)
        if slot is not None:
            self.C["buildings"][slot] = b
            self.C["graph"]["building_nodes"][slot] = node
        else:
            self.C["buildings"].append(b)
            self.C["graph"]["building_nodes"].append(node)
        self.clear.append(g.buffer(2.0))
        self.nocar.append(g.buffer(1.5))
        return b

    def shell(self, b, S, replace=True):
        """Attach free-form geometry to building b, or drape it on the terrain when b is None."""
        if S.f:
            self.shells.append({"id": b["id"] if b else 0, "replace": bool(b) and replace, "faces": S.f, "_fix": TAG})

    def graph_hits(self, g):
        return sum(self.edges[k].intersection(g).length for k in self.etree.query(g))

    # -- finish
    def finish(self, groups):
        C = self.C
        S = C["surfaces"]
        k = sum(1 for s in S if s["kind"] in ("forest", "grass"))
        first = next((i for i, s in enumerate(S) if s["kind"] not in ("forest", "grass")), k)
        C["surfaces"] = S[:first] + self.surf["under"] + S[first:] + self.surf["pave"] + self.surf["stall"] + self.surf["top"]
        clear = prep(unary_union(self.clear)) if self.clear else None
        nocar = prep(unary_union(self.nocar)) if self.nocar else None
        keep = (lambda t: not clear.contains(Point(t[0], t[1]))) if clear else (lambda t: True)
        keepc = (lambda t: not nocar.contains(Point(t[0], t[1]))) if nocar else (lambda t: True)
        n0 = prep(unary_union(self.nocar0))
        keep0 = lambda t: keepc(t) and not n0.contains(Point(t[0], t[1]))
        grown = [g for t in self.base_trees if (g := self.regrow.get((t[0], t[1]))) and keep(t)]
        self._arr(self.T, "trees", self.base_trees, lambda t: keep(t) and (t[0], t[1]) not in self.regrow,
                  grown + [t for t in self.new_trees if keep(t) or len(t) > 5])
        self._arr(self.PR, "cars", self.base_cars, keep0, [c for c in self.new_cars if keepc(c)])
        C["shells"] = C.pop("shells") + self.shells
        if not C["shells"]:
            del C["shells"]
        if self.context:
            C["context"] = self.context
        C["meta"]["fix8"] = ",".join(groups)
        self.PR["sources"]["fix8"] = ("scripts/bake_fix8_aerial.py: lots, stalls, courts and paving traced from "
                                      "DVRPC 2025 / Google imagery and OSM. Parked cars are illustrative.")
        for k, f in FILES.items():
            (DATA / f).write_text(json.dumps(getattr(self, k), separators=(",", ":")))

    @staticmethod
    def _arr(doc, key, base, keep, added):
        out, removed = [], []
        for i, a in enumerate(base):
            (out.append(a) if keep(a) else removed.append([i, a]))
        added = [list(a[:5]) for a in added]
        doc[key] = out + added
        doc["fix8_undo"] = {"removed": removed, "added": len(added), "mine": [v for a in added for v in a[:2]]}


# ---- 1. parking -------------------------------------------------------------

class Lots:
    def __init__(self, cx):
        self.cx = cx
        self.taken = Polygon()
        self.block = unary_union([cx.bld.buffer(0.6), cx.major, cx.lots0, cx.rail])
        self.car_block = prep(unary_union([cx.service.buffer(0.3), cx.xing, cx.walks]))
        self.area = {}

    def rng(self, name):
        return random.Random(zlib.crc32(name.encode()))

    def pave(self, name, g):
        g = g.difference(self.block)
        self.cx.surface("drive", g, name)
        self.area[name] = self.area.get(name, 0) + g.area
        for p in simple(g, 20, 0.3):
            self.cx.PR["parking"].append({"name": name, "ring": [[round(x, 2), round(z, 2)] for x, z in p.exterior.coords],
                                          "_fix": TAG})
        return g

    def row(self, name, F, u0, u1, v0, depth=STALL_D, clip=None, occ=0.5, paved=False):
        """One row of perpendicular stalls in frame F, v0 at the aisle side."""
        sign = 1 if depth > 0 else -1
        d = abs(depth)
        n = max(1, int((u1 - u0) / STALL_W + 1e-6))
        u0 = u0 + ((u1 - u0) - n * STALL_W) / 2
        g = F.rect(u0, v0, u0 + n * STALL_W, v0 + depth)
        if clip is not None:
            g = g.intersection(clip)
        g = g.difference(self.block).difference(self.taken)
        if g.area < 12:
            return
        self.taken = self.taken.union(g)
        # Shader: stripes at uv.x = 0.65 + 2.7k and inside 0.4 <= uv.y < 11.6.
        o = F.w(u0, v0)
        rect = [o[0], o[1], F.ux, F.uz, 0.65, 0.6 if sign > 0 else 0.6 + d]
        self.cx.surface("lot", g, name, "stall", rect=rect, min_area=6)
        if not paved:
            self.area[name] = self.area.get(name, 0) + g.area
            for p in simple(g, 12, 0.3):
                self.cx.PR["parking"].append({"name": name, "ring": [[round(x, 2), round(z, 2)] for x, z in p.exterior.coords],
                                              "_fix": TAG})
        inner = prep(g.buffer(0.35))
        r = self.rng(f"{name}{round(o[0])}{round(o[1])}")
        vm = v0 + sign * d / 2
        for k in range(n):
            u = u0 + (k + 0.5) * STALL_W
            car = F.rect(u - 0.9, vm - 2.1, u + 0.9, vm + 2.1)
            roll, flip, col = r.random(), r.random() < 0.3, r.randrange(8)
            if roll > occ or not inner.contains(car) or self.car_block.intersects(car):
                continue
            x, z = F.w(u, vm)
            yaw = math.atan2(-F.uz, F.ux) + (math.pi if flip else 0)
            self.cx.new_cars.append([round(x, 1), round(z, 1), round(yaw, 3), col])

    def side(self, name, seq, toward, off=3.0, depth=STALL_D, occ=0.5, chord=16.0, clip=None, paved=False, apron=True):
        """Stalls beside a polyline, on the compass side `toward`."""
        L = LineString(seq)
        n = max(1, round(L.length / chord)) if len(L.simplify(0.6).coords) > 2 else 1
        hx, hz = DIRS[toward]
        for i in range(n):
            a, b = L.interpolate(i / n, normalized=True), L.interpolate((i + 1) / n, normalized=True)
            F = Frame.along((a.x, a.y), (b.x, b.y))
            ln = a.distance(b)
            s = 1 if (-F.uz * hx + F.ux * hz) > 0 else -1
            if apron and off > 1.5:
                ap = F.rect(0, 0, ln, s * (off + 0.3)).difference(self.block)
                if clip is not None:
                    ap = ap.intersection(clip)
                self.cx.surface("drive", ap, name, min_area=2)
            self.row(name, F, 0, ln, s * off, s * depth, clip=clip, occ=occ, paved=paved)


def parking(cx):
    P = Lots(cx)
    R = cx.seg

    # Rank 14: stalls along the drive south of the Commons.
    n = "Commons drive stalls"
    P.side(n, R(728351484, (-36, 193), (150, 261)), "s", off=3.2, chord=18)
    P.side(n, R(728351484, (150, 261), (200, 296)), "s", off=3.2, chord=18)
    P.side(n, R(728351484, (128, 249), (196, 293)), "n", off=3.4, chord=18)

    # Ranks 15 + 17: one lot east of Finneran and the stadium.
    n = "Finneran / stadium east lot"
    g = P.pave(n, poly([(660, 211), (700, 240), (734, 274), (738, 292), (733, 304), (668, 342), (600, 282)]))
    for rid, a, b in [(28457054, (640, 277), (695, 243)), (575589674, (654, 294), (713, 260)),
                      (575589675, (667, 312), (728, 276))]:
        s = R(rid, a, b)
        P.side(n, s, "nw", off=3.6, depth=5.6, clip=g, paved=True, apron=False)
        P.side(n, s, "se", off=3.6, depth=5.6, clip=g, paved=True, apron=False)
    for rid, a, b in [(28457054, (627, 292), (640, 277)), (575589674, (643, 307), (654, 294))]:
        P.side(n, R(rid, a, b), "se", off=3.6, depth=5.6, clip=g, paved=True, apron=False)
    P.side(n, R(575589676, (722, 305), (672, 334)), "nw", off=3.6, depth=5.6, clip=g, paved=True, apron=False)
    P.side(n, R(28457148, (650, 229), (618, 266)), "se", off=4.0, clip=g, paved=True, apron=False)

    # Rank 18 and the three smaller West Campus lots (OSM outlines).
    n = "Higgins north lot"
    g = P.pave(n, cx.osmp(23547882))
    F = Frame(-232.412, -739.575, 0.9483, -0.3174)
    for v, d, u0 in [(-20.0, -5.4, -13), (-13.0, 5.6, -13), (-7.4, 5.6, -13), (-1.8, 5.4, -13), (10.8, 6.0, -74)]:
        P.row(n, F, u0, 40, v, d, clip=g, paved=True)
    n = "Tennis south lot"
    g = P.pave(n, cx.osmp(23547603))
    F = Frame(-348.237, -676.787, 0.9523, -0.3052)  # u along the aisles
    for v, d in [(-15.4, -6.2), (-8.4, 5.6), (-2.8, 5.6), (15.6, 7.0)]:
        P.row(n, F, -22, 22, v, d, clip=g, paved=True)
    n = "Higgins west lot"
    g = P.pave(n, cx.osmp(40532808))
    F = Frame(-307.131, -632.373, 0.3113, 0.9503)
    P.row(n, F, -37, 37, -1.0, -5.8, clip=g, paved=True)
    n = "Dundale lot"
    g = P.pave(n, cx.osmp(40532809))
    F = Frame(-188.776, -849.424, -0.9999, 0.0121)
    P.row(n, F, -28, 28, 3.2, 6.5, clip=g, paved=True, occ=0.35)
    P.row(n, F, -28, 8, -4.0, -6.0, clip=g, paved=True, occ=0.35)

    # Rank 19: Welsh / Rudolph / Moulden row.
    n = "Welsh-Rudolph-Moulden stalls"
    g = P.pave(n, cx.osmp(40532811))
    P.side(n, [(4, -726), (39, -617)], "e", off=3.0, depth=6.0, clip=g, paved=True, apron=False)
    P.side(n, [(39, -617), (93, -518)], "e", off=3.0, depth=6.0, clip=g, paved=True, apron=False)

    # Rank 20: continuous yard around the Greenhouse behind Mendel.
    n = "Mendel greenhouse yard"
    g = P.pave(n, poly([(-8, -262), (31, -290), (62, -286), (80, -276), (86, -262), (74, -252), (68, -224),
                        (60, -229), (0, -240), (-3, -247), (-14, -248)]))
    P.side(n, R(575595885, (12, -270), (60, -260)), "s", off=3.0, clip=g, paved=True, apron=False)
    P.side(n, R(575595886, (4, -250), (56, -241)), "n", off=3.0, clip=g, paved=True, apron=False)
    P.side(n, R(575595886, (6, -250), (56, -241)), "s", off=3.0, clip=g, paved=True, apron=False)
    # Rank 21 and the Scarpa extension along the Steam Plant drive.
    D = 29007966
    n = "Scarpa lot southeast extension"
    s = R(D, (312, -176), (352, -149))
    P.side(n, s, "sw", off=3.0)
    P.side(n, R(D, (324, -168), (356, -147)), "ne", off=3.0)
    n = "Steam Plant drive stalls"
    P.side(n, R(D, (354, -148), (382, -129)), "sw", off=3.0)
    n = "Steam Plant yard"
    g = P.pave(n, unary_union([strip(R(D, (384, -128), (452, -82)), 18, 1), poly([(400, -128), (440, -100), (446, -84), (434, -84), (394, -114)])]))
    P.side(n, R(D, (412, -139), (448, -112)), "ne", off=3.0, clip=g, paved=True, apron=False)
    P.side(n, R(D, (414, -137), (440, -118)), "sw", off=3.0, clip=g, paved=True, apron=False)
    P.side(n, R(D, (450, -100), (451, -84)), "e", off=3.0, clip=g, paved=True, apron=False)

    # Rank 23: Facilities yard and Faris stalls.
    n = "Facilities Management yard"
    g = P.pave(n, unary_union([strip(R(D, (452, -82), (510, -65)), 18, 1), poly([(450, -86), (464, -106), (470, -100), (458, -80)])]))
    P.side(n, R(D, (455, -79), (482, -58)), "sw", off=3.0, clip=g, paved=True, apron=False)
    P.side(n, R(D, (460, -75), (482, -58)), "ne", off=3.0, clip=g, paved=True, apron=False)
    n = "Faris lab stalls"
    s = R(D, (528, -53), (568, 12))
    P.side(n, s, "e", off=3.0, chord=14)
    P.side(n, R(D, (544, -39), (566, 6)), "w", off=3.0, chord=14)

    # Per-tile lots.
    n = "Mendel north service lot"
    g = P.pave(n, poly([(100, -256), (110, -256), (126, -240), (150, -231), (150, -214), (136, -213), (98, -220)]))
    P.side(n, R(575595881, (115, -242), (112, -224)), "w", off=3.0, clip=g, paved=True, apron=False, occ=0.35)
    P.side(n, R(575595881, (115, -240), (112, -224)), "e", off=3.0, clip=g, paved=True, apron=False, occ=0.35)
    P.side(n, R(575595883, (133, -230), (131, -219)), "e", off=3.0, clip=g, paved=True, apron=False, occ=0.35)

    n = "Garey east stalls"
    P.side(n, R(29008097, (334, -433), (356, -394)), "e", off=2.8)
    n = "Garey south stalls"
    P.side(n, R(232183743, (302, -317), (342, -340)), "n", off=4.5)

    n = "Kennedy Hall lot"
    g = P.pave(n, poly([(-500, 46), (-476, 50), (-474, 62), (-484, 124), (-506, 121), (-494, 66)]))
    s = R(578765796, (-483, 60), (-495, 118))
    P.side(n, s, "w", off=3.2, clip=g, paved=True, apron=False)
    P.side(n, s, "e", off=3.2, clip=g, paved=True, apron=False)

    n = "Stone Hall south pad"
    g = P.pave(n, rrect(-380, 93, 12, 20, 20))
    s = [(-378.5, 84), (-382, 102)]
    P.side(n, s, "w", off=3.5, clip=g, paved=True, apron=False, occ=0.3)
    P.side(n, s, "e", off=3.5, clip=g, paved=True, apron=False, occ=0.3)

    n = "Monastery north lot"
    P.side(n, R(23557344, (6, -60), (-42, -80)), "s", off=3.0, chord=24)
    P.side(n, R(23557344, (4, -61), (-8, -66)), "n", off=3.0)

    n = "Jake Nevin stalls"
    P.side(n, R(575589681, (428, 213), (400, 242)), "nw", off=3.0)
    P.side(n, R(575589681, (428, 213), (404, 238)), "se", off=3.0)
    P.side(n, R(575589680, (446, 206), (468, 225)), "ne", off=3.0)
    P.side(n, R(575589680, (446, 206), (468, 225)), "sw", off=3.0)

    n = "Sheehan loop stalls"
    P.side(n, R(599866495, (320, 165), (334, 165)), "n", off=2.4, depth=5.0, chord=8)
    P.side(n, R(599866495, (335, 166), (345, 181)), "e", off=2.4, depth=5.0)
    P.side(n, R(23557440, (320, 172), (331, 188)), "w", off=2.4, depth=5.0)

    n = "Connelly loop stalls"
    P.side(n, R(40532673, (359, -14), (361, -46)), "w", off=3.0)

    n = "Donahue apron"
    P.side(n, R(23765624, (38, 566), (40, 597)), "e", off=3.5, depth=6.0, chord=11, occ=0.6)

    n = "Station pull-off"
    P.side(n, R(23547629, (28, -380), (43, -367)), "ne", off=3.6, depth=5.5, occ=0.5)

    # L2 lot: real rows run north-south beside the aisles, with planted strips between them.
    l2 = next((s for s in cx.C["surfaces"] if s["kind"] == "lot" and poly(xy(s["footprint"])).contains(Point(-232, 135))), None)
    if l2:
        g = poly(xy(l2["footprint"]))
        cx.surface("drive", g, "L2 lot", clear=False)
        cx.nocar0.append(g)
        Q = Lots(cx)
        Q.block = cx.bld.buffer(0.6)
        aisles = [((-287, 143), (-277, 96)), ((-264, 148), (-254, 101)), ((-243, 148), (-240, 131)),
                  ((-225, 152), (-221, 135)), ((-197, 158), (-193, 140)), ((-179, 162), (-176, 144)),
                  ((-157, 165), (-149, 126)), ((-134, 169), (-127, 132))]
        for a, b in aisles:
            for d in "we":
                Q.side("L2 lot", [a, b], d, off=3.4, clip=g, paved=True, apron=False, occ=0.45)
        for (a, b), (c, d) in zip(aisles, aisles[1:]):
            m0, m1 = ((a[0] + c[0]) / 2, (a[1] + c[1]) / 2), ((b[0] + d[0]) / 2, (b[1] + d[1]) / 2)
            st = strip([m0, m1], 2.6).intersection(g.buffer(-1.5)).difference(cx.walks.buffer(0.5))
            cx.surface("grass", st, "L2 planted strip", "top", clear=False)

    cx.log.append("parking: %d lots, %.0f m2, %d cars" % (len(P.area), sum(P.area.values()), len(cx.new_cars)))
    for k, v in P.area.items():
        cx.log.append("  %-34s %6.0f m2" % (k, v))


# ---- 2. trees ---------------------------------------------------------------

# The fixed box that held every tree before fix6/fix8.
OLD_TREE_BOX = box(-393, -454, 429, 370)
AUSTIN_WOODS = box(60, -110, 140, -20)


def tree_block(cx, extra=()):
    C = cx.C
    hard = [poly(xy(s["footprint"])).buffer(1.5) for s in C["surfaces"] if s["kind"] not in ("forest", "grass", "brickring")]
    hard += [LineString(xy(s["footprint"])).buffer(3.0) for s in C["surfaces"] if s["kind"] == "brickring"]
    hard += [poly(xy(s["footprint"])).buffer(1.0) for s in C["plazas"]]
    hard += [poly(xy(s["footprint"])).buffer(1.0) for s in C.get("water", []) if s.get("footprint")]
    hard += [poly(p["ring"]).buffer(1.5) for p in cx.PR["pitches"] if "Pike" not in p.get("name", "") and len(p["ring"]) > 3
             and poly(p["ring"]).area < 20000]
    hard += [poly(p["ring"]).buffer(1.0) for p in cx.PR["parking"] if len(p["ring"]) > 3]
    hard += [LineString(xy(p["pts"])).buffer(p.get("w", 2) / 2 + 0.6) for p in C["paths"]]
    return prep(unary_union(hard + list(extra) + [cx.bld.buffer(3.0), cx.major.buffer(1.2), cx.service.buffer(1.0),
                                    cx.rail.buffer(2.0), cx.xing.buffer(3.0)]))


def plant(cx, cands, block, gap):
    """Add candidate trees that keep `gap(x, z)` metres from every other tree."""
    cell = {}
    for t in cx.base_trees + cx.new_trees:
        cell.setdefault((int(t[0] // 40), int(t[1] // 40)), []).append(t)
    n = 0
    for t in cands:
        x, z = t[0], t[1]
        g = gap(x, z)
        if g is None or block.contains(Point(x, z)):
            continue
        i, j = int(x // 40), int(z // 40)
        if any((o[0] - x) ** 2 + (o[1] - z) ** 2 < g * g for a in (-1, 0, 1) for b in (-1, 0, 1)
               for o in cell.get((i + a, j + b), ())):
            continue
        cell.setdefault((i, j), []).append(t)
        cx.new_trees.append(list(t))
        n += 1
    return n


def trees(cx):
    cx.clear.append(disc(37.5, 17, 6))                    # plaza island east of the church
    cx.clear.append(box(280, 185, 316, 212))              # open lawn north of Lancaster
    cx.clear.append(disc(186, -363, 8))                   # tree hiding crossing #75
    block = tree_block(cx)
    old, woods = prep(OLD_TREE_BOX), prep(AUSTIN_WOODS)

    def gap(x, z):
        p = Point(x, z)
        if woods.contains(p):
            return 7.0
        if old.contains(p):
            return 30.0                                   # only fill real gaps inside the old box
        return 12.0 if z < -500 else 8.0

    cx.new_trees.append([208.5, 525.0, 5.0, 12.0, 1.2, 1])  # turnaround island west of St. Monica
    # Woods north of Austin Hall: near-continuous canopy, so fill between the old trees with wide crowns.
    r = random.Random(60)
    fill = [[round(x + r.uniform(-3, 3), 1), round(z + r.uniform(-3, 3), 1), round(r.uniform(7.0, 8.5), 2),
             round(r.uniform(14, 17), 1), round(r.uniform(0, 3.14), 2)]
            for x in range(66, 136, 7) for z in range(-106, -30, 7)]
    n = plant(cx, fill, block, lambda x, z: 6.5 if math.hypot(x - 100, z + 68) < 40 else None)
    n += plant(cx, cx.src["trees"], block, gap)
    for t in cx.base_trees:
        if math.hypot(t[0] - 100, t[1] + 68) < 42:
            cx.regrow[(t[0], t[1])] = [t[0], t[1], round(min(9.5, t[2] * 1.45), 2), round(t[3] * 1.1, 2), t[4]]
    cx.log.append("trees: %d canopy trees added" % (n + 1))


# ---- 3. paths, roads, crosswalks ---------------------------------------------

# crossing id: (painted length m, shift along the walk from first to last point)
CROSSINGS = {
    "aer-w12": (12.0, 3.5),          # #70 Burns Hall
    "osm-n254987470": (21.4, 0.0),   # #11 station junction
    "osm-n254986975": (9.5, 0.0),    # #9 Farley
    "osm-n254986976": (10.0, 0.0),   # #10 Farley
    "aer-w06": (10.5, 0.0),          # #68 Tolentine
    "aer-w07": (10.5, 0.0),          # #69 Tolentine
    "aer-w17": (12.0, 0.0),          # #75 law garage
    "osm-n8915979363": (10.0, 0.0),  # #26 station
    "osm-n13667135469": (24.0, -3.0),  # #30 Spring Mill, east end at x~-479
    "osm-n8060691393": (20.0, 0.0),  # #21 Commons entrance
    "osm-n6299434779": (11.0, 0.0),  # #16 Commons drive
    "aer-n-ithan-entrance": (17.7, 0.0),  # #53 North Ithan
    "osm-n8915701385": (10.0, 0.0),  # #24 Davis
    "aer-s-ithan-garage": (13.5, 0.0),    # #49 South Ithan
    "aer-commons-drive": (10.0, 0.0),     # #50 Commons drive
    "aer-s-ithan-south": (12.5, 0.0),     # #51 South Campus entrance
    "osm-n14164882854": (10.0, -1.5),     # #38 Mullen entrance
}


def paths(cx):
    C = cx.C
    block = cx.bld.buffer(0.3)
    n0 = len(C["paths"])

    def asphalt(name, g, layer="pave"):
        g = g.difference(block)
        cx.surface("drive", g, name, layer, min_area=2)
        cx.nocar.append(g.buffer(1.0))
        return g

    def widen(rid, a, b, w, name, shift=0.0):
        L = LineString(cx.seg(rid, a, b))
        if shift:
            L = L.offset_curve(shift)
        return asphalt(name, L.buffer(w / 2, cap_style=2))

    def road_w(rid, w):
        for r in C["roads"]:
            if r["id"] == rid:
                edit(r, w=w)
                cx.clear.append(LineString(xy(r["pts"])).buffer(w / 2 + 1))

    def walk(seq, name, w=2.0, cls="footway"):
        cx.path(seq, name, w, cls)

    def find_path(i):
        return next((p for p in C["paths"] if p["id"] == i), None)

    def flare(rid, at, toward, w0, w1, name):
        """Tapered entrance: w0 wide at `at`, w1 wide at `toward`."""
        s = cx.seg(rid, at, toward)
        F = Frame.along(s[0], s[-1])
        L = math.dist(s[0], s[-1])
        return asphalt(name, Polygon([F.w(0, -w0 / 2), F.w(L, -w1 / 2), F.w(L, w1 / 2), F.w(0, w0 / 2)]))

    # Sidewalks and walks.
    L = LineString(cx.osm(864843257))
    walk(list(substring(L, L.project(Point(423, 337)), L.project(Point(557, 452))).coords),
         "Lancaster Avenue sidewalk across from the stadium")
    lanc = LineString(cx.seg(423650576, (30, 126), (272, 212)))
    walk(list(lanc.offset_curve(-10.3).simplify(0.3).coords), "Lancaster Avenue north sidewalk", 2.2)
    L = LineString(cx.osm(104043654))
    walk(list(substring(L, 0, L.project(Point(-155, 9))).coords), "Simpson Hall walk")
    walk([(453, 86), (462, 76), (472, 67), (483, 57)], "Driscoll southeast walk", 2.2)
    walk([(131, -422.5), (151, -425), (147, -431)], "St. Mary's south walk", 2.4)
    walk([(-319, -40), (-316, -45), (-312, -51), (-307, -56), (-302, -58)], "Military Sciences walk", 2.4)
    for i, side in ((1573497192, "south"), (1573497198, "north")):
        if not find_path(i) and LineString(cx.osm(i)).intersection(cx.station_walks).length < 10:
            walk(cx.osm(i), f"Villanova Station {side} ramp", 1.8)
    p = find_path(575589690)
    if p:
        edit(p, w=3.6)
        cx.surface("concrete", disc(417, 34.5, 5.0), "Driscoll walk circle")
    for seq in ([(-412, -805), (-360, -795), (-318, -786)], [(-404, -811), (-348, -827), (-328, -840)],
                [(-360, -795), (-328, -840)]):
        cx.surface("dirt", strip(seq, 2.6, 1), "Meadow trail", "pave")

    # Riley Ellipse: the real walk is a wide concrete ring inside the old brick one.
    ring = find_path(575595865)
    if ring:
        old = poly(xy(ring["pts"]))
        lawn = cx.osmp(427856094).buffer(-2.5).buffer(2.5)
        new = lawn.buffer(2.6, quad_segs=4).simplify(0.3)
        cx.unbrick(575595865)
        edit(ring, pts=pts(new.exterior.coords), w=4.6)
        cx.clear.append(new.exterior.buffer(3.5))
        south = old.buffer(3.0).difference(lawn).intersection(box(165, -12, 235, 40))
        cx.surface("brickpad", south, "Riley Ellipse brick surround", "pave")
        crescent = lawn.union(affinity.translate(lawn, 0.5, 5.5)).buffer(2.6)
        cx.surface("concrete", crescent.difference(lawn.buffer(0.2)), "Riley Ellipse walk", "top")
        # Walk graph: every node on the old ring moves to the nearest point of the new one.
        moves = {}
        for i in cx.used_nodes:
            q = Point(cx.nodes[i])
            if old.exterior.distance(q) < 0.6:
                t = nearest_points(new.exterior, q)[0]
                moves[i] = (t.x, t.y)
        cx.move_nodes(moves)
        on = set(moves)
        for e in C["graph"]["edges"]:
            a, b = e["a"], e["b"]
            if (a in on) != (b in on):
                walk([cx.nodes[a], cx.nodes[b]], "Riley Ellipse link", 2.2)
        for p in C["paths"]:
            if p is ring or p.get("_fix") == TAG:
                continue
            q = xy(p["pts"])
            for end in (0, -1):
                e = Point(q[end])
                if old.exterior.distance(e) < 2.5 and new.exterior.distance(e) > 1.5:
                    t = nearest_points(new.exterior, e)[0]
                    q = [(t.x, t.y)] + q if end == 0 else q + [(t.x, t.y)]
            if len(q) != len(p["pts"]):
                edit(p, pts=pts(q, close=False))

    # Roads.
    dun = [(-58, -813), (-59, -820), (-50, -826), (-25, -840), (0, -848), (30, -853)]
    if cx.graph_hits(LineString(dun).buffer(1.0)) == 0:
        C["roads"].append({"id": cx.next_id(), "name": "", "cls": "service", "w": 5.0, "_fix": TAG,
                           "pts": pts(dun, close=False)})
        cx.clear.append(strip(dun, 8))
    else:
        asphalt("Dundale link drive", strip(dun, 5))
    widen(40532807, (16, -413), (-54, -431), 9.0, "Farley drive")
    widen(23557344, (-68, -104), (-100, -132), 11.0, "Tolentine drive")
    cx.surface("brickpad", poly([(-84, -129), (-76, -137), (-64, -128), (-70, -116), (-76, -119)]).difference(block),
               "Tolentine brick plaza")
    widen(578765779, (-79, 101), (-97, 178), 11.0, "Commons entrance drive")
    flare(578765779, (-80.5, 107), (-85.5, 128), 30.0, 12.0, "Commons entrance flare")
    flare(578765779, (-97.5, 180), (-94.5, 166), 18.0, 11.0, "Commons drive south flare")
    asphalt("Station junction", poly([(46, -367), (52, -370), (66, -377), (68, -371), (64, -362), (66, -348),
                                      (58, -350), (50, -358)]))
    road_w(575589688, 8.0)
    widen(23557323, (308, -56), (344, 18), 8.0, "Connelly loop approach")
    widen(40532673, (352, 9), (359, -14), 8.0, "Connelly loop approach")
    road_w(575589687, 8.0)
    asphalt("Connelly junction", disc(345, 8, 9).union(poly([(336, -2), (345, 6), (353, -2), (352, 12), (344, 20)])))
    asphalt("South Ithan junction", poly([(206, 300), (214, 298), (226, 296), (232, 300), (226, 306), (236, 314),
                                          (232, 326), (220, 334), (212, 330), (214, 318)]))
    flare(770603607, (418, 323), (404, 337), 20.0, 9.0, "Mullen entrance flare")
    widen(770603607, (404, 337), (392, 348), 9.0, "Mullen entrance")
    asphalt("North Ithan entrance flare", poly([(486, 164), (496, 158), (506, 158), (508, 172), (500, 180), (490, 176)]))
    asphalt("Davis apron", poly([(560, 180), (572, 168), (582, 164), (582, 176), (574, 186), (564, 186)]))
    asphalt("Law garage junction", poly([(174, -374), (186, -378), (194, -374), (194, -360), (180, -358), (176, -364)]))
    widen(599866497, (131, -330), (134, -308), 10.0, "Station drive")
    # Keep clear of the station's south tunnel stair and well.
    well = poly([(90.6, -280.3), (157.2, -237.9), (152.7, -230.7), (86.0, -273.2)])
    asphalt("Mendel drive", strip(cx.seg(40532673, (88, -266), (110, -254)), 10.0).difference(well))
    # Austin and Garey drives sit ~3 m off; pave the real side and keep the centreline for routing.
    widen(23557471, (85, -20.5), (136, -6), 6.0, "Austin drive", shift=-2.0)
    widen(29008097, (331, -438), (370, -370), 7.0, "Garey drive", shift=2.0)

    # Crosswalks: paint only covers asphalt, so lay asphalt under the full length.
    done = 0
    for x in cx.X["crossings"]:
        if x["id"] not in CROSSINGS or x.get("drawn_by"):
            continue
        ln, sh = CROSSINGS[x["id"]]
        q = pairs(x["pts"])
        a, b = q[0], q[-1]
        ux, uz = unit(b[0] - a[0], b[1] - a[1])
        cur = math.dist(a, b)
        m = ((a[0] + b[0]) / 2 + ux * sh, (a[1] + b[1]) / 2 + uz * sh)
        s0, s1 = -ln / 2, ln / 2
        A = (m[0] + ux * s0, m[1] + uz * s0)
        B = (m[0] + ux * s1, m[1] + uz * s1)
        # Keep every original point inside the new line so routing still matches.
        e0 = min(s0, -cur / 2 - sh)
        e1 = max(s1, cur / 2 - sh)
        P0, P1 = (m[0] + ux * e0, m[1] + uz * e0), (m[0] + ux * e1, m[1] + uz * e1)
        edit(x, pts=[round(v, 2) for v in (*P0, *P1)], half=round(ln / 2, 1))
        dx, dz = unit(*x.get("dir", (uz, -ux)))
        if abs(dx * uz - dz * ux) < 0.45:
            dx, dz = uz, -ux
        d = 3.0
        pad = Polygon([(A[0] - dx * d, A[1] - dz * d), (B[0] - dx * d, B[1] - dz * d),
                       (B[0] + dx * d, B[1] + dz * d), (A[0] + dx * d, A[1] + dz * d)])
        asphalt(f"Crosswalk apron {x['id']}", pad, "top")
        cx.clear.append(pad.buffer(3))
        done += 1
    cx.log.append("paths: %d walks added, %d crosswalks lengthened" % (len(C["paths"]) - n0, done))


# ---- free-form shells (shells.blood) -----------------------------------------

STONE, BRICK, STUCCO, CONCRETE, SLATE, GLASS, METAL, TRIM = 1, 2, 3, 4, 5, 12, 13, 15
ZINC, WOOD, FLAT, WHITE, BLACK, PANEL, HVAC, LOUVER = 17, 19, 20, 30, 31, 32, 34, 36
SEATS, PALE, LIME, GRANITE, RECESS, LIGHTFLAT, BLUE, PAINT, IRON = 37, 39, 40, 41, 43, 54, 86, 87, 88
WIN, WIN_GARAGE = 100, 200
WALL_OF = {"brick": BRICK, "concrete": CONCRETE, "arena": CONCRETE, "station": CONCRETE, "glass": GLASS}


class Shell:
    """Collects faces in world x/z with y above the building base."""

    def __init__(self):
        self.f = []

    def face(self, P, mat, out=(0, 1, 0)):
        P = [tuple(p) for p in P]
        if len(P) == 3:
            P.append(P[2])
        a, b, c, d = P
        e1 = [c[k] - a[k] for k in range(3)]
        e2 = [d[k] - b[k] for k in range(3)]
        n = (e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0])
        if sum(v * v for v in n) < 1e-8:
            return
        if sum(n[k] * out[k] for k in range(3)) < 0:
            P = [b, a, d, c] if mat >= WIN else [a, d, c, b] if P[2] != P[3] else [a, c, b, b]
        self.f += [round(v, 2) for p in P for v in p] + [mat]

    def wall(self, a, b, y0, y1, mat, out):
        self.face([(a[0], y0, a[1]), (b[0], y0, b[1]), (b[0], y1, b[1]), (a[0], y1, a[1])], mat, (out[0], 0, out[1]))

    def walls(self, g, y0, y1, mat):
        for p in parts(g):
            p = orient(p, 1.0)
            for r in [p.exterior, *p.interiors]:
                q = list(r.coords)
                for a, b in zip(q, q[1:]):
                    ux, uz = unit(b[0] - a[0], b[1] - a[1])
                    self.wall(a, b, y0, y1, mat, (uz, -ux))

    def cap(self, g, y, mat):
        for p in parts(g):
            if p.area < 0.05:
                continue
            for t in constrained_delaunay_triangles(p).geoms:
                self.face([(x, y, z) for x, z in list(t.exterior.coords)[:3]], mat)

    def prism(self, g, y0, y1, wall, top=None):
        self.walls(g, y0, y1, wall)
        self.cap(g, y1, wall if top is None else top)

    def body(self, g, eave, wall, drop=1.5, win=WIN):
        self.walls(g, -drop, 0, wall)
        self.walls(g, 0, eave - 0.45, wall + win)
        self.walls(g, eave - 0.45, eave, TRIM)

    def parapet(self, g, y, h=0.6, t=0.35, mat=TRIM):
        inner = g.buffer(-t, join_style=2)
        self.walls(g, y, y + h, mat)
        if not inner.is_empty:
            self.walls(g.difference(inner), y, y + h, mat)
            self.cap(g.difference(inner), y + h, mat)

    def beam(self, a, b, w, y0, y1, mat, top=None):
        self.prism(strip([a, b], w), y0, y1, mat, top)

    def cone(self, x, z, r0, r1, y0, y1, mat, n=10, top=None):
        R = [(math.cos(2 * math.pi * k / n), math.sin(2 * math.pi * k / n)) for k in range(n + 1)]
        for (c0, s0), (c1, s1) in zip(R, R[1:]):
            self.face([(x + c0 * r0, y0, z + s0 * r0), (x + c1 * r0, y0, z + s1 * r0),
                       (x + c1 * r1, y1, z + s1 * r1), (x + c0 * r1, y1, z + s0 * r1)], mat, (c0 + c1, 0.1, s0 + s1))
        if r1 > 0.01:
            self.cap(Polygon([(x + c * r1, z + s * r1) for c, s in R[:-1]]), y1, mat if top is None else top)


# ---- 4. buildings ------------------------------------------------------------

# (label, cx, cz, deg, length, width, height, family)
HOUSES = [
    ("West woods house 1", 91, -844.5, 62, 14, 11, 7.5, "stone"),
    ("West woods house 2", 93.5, -796.5, 25, 22, 11, 7.5, "stone"),
    ("West woods house 3", 108, -713, 2, 22, 11, 7.5, "brick"),
    ("West woods house 4", 129, -619, 35, 26, 11, 7.5, "stone"),
    ("West woods house 5", 184, -654, 98, 20, 12, 7.5, "stone"),
    ("West woods house 6", 212.5, -569, 80, 20, 12, 7.5, "stone"),
]


def buildings(cx):
    n0 = len(cx.shells)
    made = []

    def add(g, label, h, **kw):
        # Another stream may already model this structure.
        if cx.bld.intersection(g).area > 0.3 * g.area:
            return None
        made.append(label)
        return cx.add_building(g, label, h, **kw)

    def shelled(g, label, h, build, **kw):
        b = add(g, label, h, **kw)
        if b:
            S = Shell()
            build(S, b)
            cx.shell(b, S)
        return b

    def pen(g, label, h, mat, kit=()):
        """Walled enclosure: perimeter walls around a paved floor."""
        def build(S, b):
            ring = g.difference(g.buffer(-0.5, join_style=2))
            S.prism(g, -3, 0.2, mat, CONCRETE)
            S.prism(ring, 0.2, h, mat, TRIM)
            for k, kh in kit:
                S.prism(k, 0, kh, HVAC, METAL)
        return shelled(g, label, h, build, family="concrete")

    for label, x, z, d, L, W, h, fam in HOUSES:
        add(rrect(x, z, d, L, W), label, h, family=fam, pitched=True,
            note="House inside the campus boundary; ownership UNVERIFIED.")

    # Dundale barn and its yard.
    def barn(S, b):
        g = rrect(-177.5, -880, 0, 22, 17)
        S.prism(g, -4, 4.5, STUCCO)
        F = Frame(-177.5, -880, 1, 0)
        P = lambda u, v, y: (F.w(u, v)[0], y, F.w(u, v)[1])
        S.face([P(-11.3, -8.8, 4.4), P(11.3, -8.8, 4.4), P(11.3, 0, 7.5), P(-11.3, 0, 7.5)], WHITE)
        S.face([P(-11.3, 8.8, 4.4), P(11.3, 8.8, 4.4), P(11.3, 0, 7.5), P(-11.3, 0, 7.5)], WHITE)
        for s in (-1, 1):
            S.face([P(11 * s, -8.5, 4.5), P(11 * s, 8.5, 4.5), P(11 * s, 0, 7.5)], STUCCO, (s, 0, 0))
    shelled(rrect(-177.5, -880, 0, 22, 17), "Dundale barn", 7.0, barn, family="concrete")
    cx.surface("dirt", box(-190, -871.5, -160, -864), "Dundale barn yard")

    # Flat-roofed buildings beside the rail line south of Technology Services.
    for label, g, h in (("Rail-side building", rrect(-433.5, 136.5, 10, 16, 12), 5.0),
                        ("Rail-side shed", rrect(-454, 127.5, 10, 15, 4.5), 3.5)):
        shelled(g, label, h, lambda S, b, g=g, h=h: S.prism(g, -4, h, CONCRETE, WHITE), family="concrete")

    # Cooling tower northeast of Mendel.
    g = cx.osmp(1573497185)
    o = obb(g)
    F = Frame(*o[:4])

    def tower(S, b):
        S.prism(g, -4, 6.5, LOUVER, METAL)
        for u in (-4.2, 4.2):
            x, z = F.w(u, 0)
            S.cone(x, z, 2.8, 2.5, 6.5, 8.0, METAL, 12, BLACK)
    shelled(g, "Mendel cooling tower", 8.0, tower, family="concrete", osm="way/1573497185")

    # Walled enclosures.
    pen(rrect(15, -721.5, 70, 8, 7), "West Campus enclosure north", 2.2, BRICK,
        [(rrect(14.5, -721, 70, 3, 2), 1.5)])
    pen(rrect(45.5, -644.5, -20, 8, 8), "West Campus enclosure south", 2.2, BRICK,
        [(rrect(45.5, -644.5, -20, 3, 2), 1.5)])
    g = rrect(113.5, -477.5, -29, 15, 13).difference(cx.bld.buffer(0.5))
    g = max(parts(g), key=lambda p: p.area)
    pen(g, "St. Mary's equipment enclosure", 3.0, STONE,
        [(rrect(115, -478, -29, 6, 4), 2.6), (rrect(109, -476, -29, 3, 4), 2.2)])
    g = rrect(327.5, -257, 33, 11, 10).difference(cx.bld.buffer(0.5))
    pen(max(parts(g), key=lambda p: p.area), "Scarpa service yard", 3.0, STONE, [(rrect(327.5, -256, 33, 4, 3), 2.4)])

    # White structure at the west corner of the Lower Bartley garage.
    g = rrect(493, 55.5, -50, 6.5, 6.5).difference(cx.bld.buffer(0.3))
    g = max(parts(g), key=lambda p: p.area)
    shelled(g, "Lower Bartley stair house", 4.5, lambda S, b: S.prism(g, -4, 4.5, CONCRETE, WHITE), family="concrete")

    # Platform shelter at the rail stop.
    g = cx.osmp(427870463)
    o = obb(g)
    F = Frame(*o[:4])

    def shelter(S, b):
        for u in (-2.1, 2.1):
            for v in (-0.9, 0.9):
                S.prism(F.rect(u - 0.1, v - 0.1, u + 0.1, v + 0.1), -1, 2.8, IRON)
        S.prism(F.rect(-2.6, -1.5, 2.6, 1.5), 2.8, 3.1, METAL, METAL)
        S.prism(F.rect(-2.1, 0.85, 2.1, 0.95), 0.6, 2.6, GLASS)
    shelled(g, "Rail stop shelter", 3.1, shelter, family="station", osm="way/427870463")

    # Kennedy Hall, 1 Aldwyn Lane (OSM way 864843272).
    k = next((b for b in cx.C["buildings"] if b["id"] == 864843272), None)
    if k and not k["name"] and not any(b["name"] == "Kennedy Hall" for b in cx.C["buildings"]):
        edit(k, name="Kennedy Hall", category="Admin")
    cx.log.append("buildings: %d added (%d shells)" % (len(made), len(cx.shells) - n0))


# ---- 5. roofs ----------------------------------------------------------------

TERRA, HEDGE = 6, 56


def halfplane(a, n, c, big=3000.0):
    """Region where dot(p - a, n) >= c."""
    o, t = (a[0] + n[0] * c, a[1] + n[1] * c), (-n[1], n[0])
    P = lambda s, d: (o[0] + t[0] * s + n[0] * d, o[1] + t[1] * s + n[1] * d)
    return Polygon([P(-big, 0), P(big, 0), P(big, big), P(-big, big)])


def hip_facets(g, inset):
    """Hipped roof over any outline: the lower envelope of planes rising
    inward from each edge, cut off `inset` metres in. Returns
    ([(facet, origin, inward normal)], flat deck)."""
    p = orient(Polygon(g.exterior), 1.0)
    q = list(p.exterior.coords)[:-1]
    n = len(q)
    E = []
    for k in range(n):
        a, b = q[k], q[(k + 1) % n]
        t = unit(b[0] - a[0], b[1] - a[1])
        E.append((a, b, (-t[1], t[0])))

    def bis(k):
        n0, n1 = E[k - 1][2], E[k][2]
        s = (n0[0] + n1[0], n0[1] + n1[1])
        return n1 if math.hypot(*s) < 1e-3 else unit(*s)

    far = inset * 6
    R = []
    for k, (a, b, nn) in enumerate(E):
        b0, b1 = bis(k), bis((k + 1) % n)
        ext = lambda o, d: tuple(o[i] + d[i] * far / max(d[0] * nn[0] + d[1] * nn[1], 0.25) for i in (0, 1))
        r = Polygon([a, b, ext(b, b1), ext(a, b0)]).buffer(0)
        den = b0[0] * b1[1] - b0[1] * b1[0]
        if abs(den) > 1e-6:
            w = (b[0] - a[0], b[1] - a[1])
            s0, s1 = (w[0] * b1[1] - w[1] * b1[0]) / den, (w[0] * b0[1] - w[1] * b0[0]) / den
            X = (a[0] + b0[0] * s0, a[1] + b0[1] * s0)
            if s0 > 0 and s1 > 0 and (X[0] - a[0]) * nn[0] + (X[1] - a[1]) * nn[1] < far:
                r = Polygon([a, b, X])
        R.append(r.intersection(p))
    facets = []
    for k, (a, b, nn) in enumerate(E):
        r = R[k].intersection(halfplane(a, (-nn[0], -nn[1]), -inset))
        for j, (a2, _, n2) in enumerate(E):
            if r.is_empty:
                break
            if j == k or not R[j].intersects(r):
                continue
            m = (nn[0] - n2[0], nn[1] - n2[1])
            L = math.hypot(*m)
            if L < 1e-6:
                continue
            c = (a[0] * nn[0] + a[1] * nn[1]) - (a2[0] * n2[0] + a2[1] * n2[1])
            r = r.difference(R[j].intersection(halfplane((0, 0), (m[0] / L, m[1] / L), c / L)))
        if not r.is_empty:
            facets.append((r, a, nn))
    cover = unary_union([f[0].buffer(0.02, join_style=2) for f in facets]).buffer(-0.02, join_style=2)
    return facets, p.difference(cover)


def slope(S, g, a, n, y0, k):
    """Planar facet rising k metres per metre from the line through `a`."""
    for p in parts(g):
        if p.area < 0.05:
            continue
        for t in constrained_delaunay_triangles(p).geoms:
            S.face([(x, y0 + k * max(0.0, (x - a[0]) * n[0] + (z - a[1]) * n[1]), z)
                    for x, z in list(t.exterior.coords)[:3]], S.slope_mat)


def hip(S, g, y0, rise, inset, mat, deck=None, clip=None):
    """Hipped (deck=None) or mansard roof over outline g, optionally clipped."""
    S.slope_mat = mat
    cut = (lambda f: f) if clip is None else (lambda f: f.intersection(clip))
    decks = []
    for p in parts(g):
        facets, top = hip_facets(p, inset)
        for f, a, n in facets:
            slope(S, cut(f), a, n, y0, rise / inset)
        for d in parts(top):
            if d.area < 0.2:
                continue
            S.cap(cut(d), y0 + rise, mat if deck is None else deck)
            # A short skirt closes any crack between facets and deck.
            S.walls(cut(d), y0 + rise * 0.5, y0 + rise, mat)
            decks.append(d)
    return unary_union(decks) if decks else Polygon()


def gable(S, F, u0, v0, u1, v1, y, rise, mat, end=None, hipd=0.0):
    """Gable or hip roof over a frame rectangle, ridge along its long side."""
    if v1 - v0 > u1 - u0:
        F = Frame(*F.w(0, 0), -F.uz, F.ux)
        u0, v0, u1, v1 = v0, -u1, v1, -u0
    P = lambda u, v, h: (F.w(u, v)[0], h, F.w(u, v)[1])
    vc, t = (v0 + v1) / 2, y + rise
    S.face([P(u0, v0, y), P(u1, v0, y), P(u1 - hipd, vc, t), P(u0 + hipd, vc, t)], mat)
    S.face([P(u0, v1, y), P(u1, v1, y), P(u1 - hipd, vc, t), P(u0 + hipd, vc, t)], mat)
    for u, s in ((u0, -1), (u1, 1)):
        S.face([P(u, v0, y), P(u, v1, y), P(u - s * hipd, vc, t)], mat if hipd or end is None else end,
               (F.ux * s, 0.5, F.uz * s))


def kit(S, F, u, v, L, W, y, h=1.6, mat=HVAC, top=METAL):
    S.prism(F.rect(u - L / 2, v - W / 2, u + L / 2, v + W / 2), y, y + h, mat, top)


def foot(b):
    return max(parts(poly(xy(b["footprint"]))), key=lambda p: p.area)


def wall_of(b):
    return CONCRETE if b.get("category") == "Parking" else WALL_OF.get(b.get("family"), STONE)


def drop_of(b):
    g = b.get("ground") or []
    return max(g[1], 0.6) + 0.5 if len(g) > 1 else 1.5


def is_commons(b):
    al = b.get("aliases") or ""
    al = "; ".join(al) if isinstance(al, list) else al
    return "commons" in (b.get("name") or "").lower() or "the commons" in al.lower()


def commons_roof(b, halls):
    """White flat deck inside grey mansard slopes for one Commons hall.

    `halls` holds every Commons building. Adjoining halls on a shared base
    get one continuous roof, so the result is the same whether the Commons
    is two aggregate footprints or six named halls."""
    g = foot(b)
    base = (b.get("ground") or [None])[0]
    near = [foot(o) for o in halls if o is not b and (o.get("ground") or [None])[0] == base]
    whole = unary_union([q.buffer(0.05, join_style=2) for q in [g, *near]]).buffer(-0.05, join_style=2)
    whole = max(parts(whole), key=lambda p: p.intersection(g).area)
    whole = Polygon(whole.exterior).simplify(0.6)
    shared = whole.area > g.area + 20
    clip = g.buffer(0.05, join_style=2) if shared else None
    h = b.get("height") or 15.5
    eave, rise, inset = h - 2.0, 3.6, 4.0
    S = Shell()
    S.body(g, eave, wall_of(b), drop_of(b))
    S.cap(g, eave, SLATE)
    deck = hip(S, whole, eave, rise, inset, SLATE, WHITE, clip)
    top = eave + rise
    mine = lambda x, z: not shared or g.contains(Point(x, z))

    # Dormers along the longer eaves.
    q = list(orient(whole, 1.0).exterior.coords)
    for a, c in zip(q, q[1:]):
        L = math.dist(a, c)
        if L < 16:
            continue
        F = Frame.along(a, c)   # +v points inward
        n = int((L - 8) // 9)
        for i in range(n):
            u = L / 2 + (i - (n - 1) / 2) * 9
            x, z = F.w(u, 1.5)
            if not mine(x, z):
                continue
            S.prism(F.rect(u - 0.9, 0.9, u + 0.9, 3.4), eave + 0.6, eave + 2.9, TRIM, SLATE)
            gable(S, F, u - 1.1, 0.7, u + 1.1, 3.6, eave + 2.9, 0.8, SLATE, TRIM)
            S.wall(F.w(u - 0.55, 0.85), F.w(u + 0.55, 0.85), eave + 1.4, eave + 2.7, GLASS, (F.uz, -F.ux))

    # Rooftop units spaced along the deck.
    rng = random.Random(zlib.crc32(str(b["id"]).encode()))
    core = deck.intersection(g).buffer(-1.8)
    spots = []
    for d in parts(core):
        if d.area < 6:
            continue
        F = frame_of(d)
        u0, v0, u1, v1 = F.bounds(d)
        u = u0 + 3
        while u < u1 - 1:
            for v in [v0 + (v1 - v0) * (i + 0.5) / 12 for i in range(12)]:
                x, z = F.w(u, v)
                if d.contains(Point(x, z)) and all(math.dist((x, z), s) > 16 for s in spots):
                    spots.append((x, z))
                    kit(S, F, u, v, 2.6, 1.8, top, 1.2 + rng.random() * 0.6)
                    break
            u += 4
    # The round cupola on the west corner of McGuinn Hall.
    cx_, cz_ = -10.4, 151.1
    if g.contains(Point(cx_, cz_)):
        S.cone(cx_, cz_, 3.6, 3.6, eave, top + 1.6, STONE, 12)
        S.cone(cx_, cz_, 3.9, 0.0, top + 1.6, top + 5.2, SLATE, 12)
    return S


def mullen_roof(b):
    """Mullen Center: low base, recessed green court, fly tower, raised east wing."""
    g = foot(b)
    F = Frame(353.557, 319.493, 0.5064, 0.8623)   # +u south-east, -v north-east
    R = lambda *r: F.rect(*r).intersection(g)
    wall, low = wall_of(b), 11.0
    S = Shell()
    S.body(g, low, wall, drop_of(b))
    S.cap(g, low, LIGHTFLAT)
    # Curved lobby terrace on the north-west.
    S.cap(R(-40, -20, -18, 3.5), low + 0.05, LIME)
    S.cap(R(-31, -9, -21, 1).buffer(-1).buffer(1), low + 0.1, HEDGE)

    def mass(r, y, deck=WHITE, w=wall):
        m = R(*r)
        S.prism(m, low - 0.1, y, w + WIN if y - low >= 3 else w, deck)
        S.parapet(m, y, 0.5)
        return m

    def pitched(r, y, rise):
        m = R(*r)
        S.walls(m, low - 0.1, y, wall + WIN)
        S.cap(m, y, ZINC)
        hip(S, m, y, rise, 3.6, ZINC)

    # Recessed central court with planting and two white service runs.
    S.cap(R(-10.5, -11, 8, 10.5), low + 0.08, GRANITE)
    S.cap(R(-10.5, -11, -7, 10.5), low + 0.12, HEDGE)
    S.cap(R(-3.5, -11, -0.5, 10.5), low + 0.12, HEDGE)
    for u in (-5, 1.5):
        kit(S, F, u, 4.5, 1.6, 11, low, 1.3, WHITE, WHITE)
    mass((-18, -18, 10, -11), 14.5)
    mass((-18, -11, -10.5, 10.5), 14.0)
    S.cap(R(-14, -9, -11.5, 3), 14.06, GLASS)
    mass((-29, 10.5, 20, 18.5), 13.5)
    for u in (-26.5, -21.5):
        kit(S, F, u, 15.5, 2.2, 2.6, 13.5, 1.0, TERRA, TERRA)
    for u in (-13, -7, 3, 9, 15):
        kit(S, F, u, 14.5, 3.4, 2.4, 13.5, 1.4)
    # Fly tower and the block behind it.
    mass((8, -13, 19.5, 11), 21.0)
    for v in (-7, 0, 6.5):
        kit(S, F, 13.7, v, 3.6, 2.0, 21.0, 1.0, TERRA, TERRA)
    mass((19.5, -11, 31, 10.5), 16.5)
    kit(S, F, 26, 5, 7, 3, 16.5, 1.8, WHITE, WHITE)
    mass((10, -26, 25, -11), 12.5, FLAT)
    mass((20, 10.5, 25, 18.5), 13.5, FLAT)
    # Raised pitched wings on the east and south-east.
    pitched((-33, 3.5, -18, 10.5), 15.0, 3.0)
    pitched((-33, 18.5, 25, 26), 15.5, 3.2)
    pitched((25, 10.5, 37, 26), 15.5, 3.2)
    pitched((31, -11, 37, 10.5), 15.5, 2.8)
    pitched((25, -26, 37, -11), 14.5, 3.0)
    return S


def garage_roof(b):
    """Ithan Garage top deck: stall rows and a sunken ramp bay."""
    g = foot(b)
    F = Frame(284.678, 356.96, -0.5021, -0.8648)
    y = b.get("height") or 14.0
    S = Shell()
    S.body(g, y, CONCRETE, drop_of(b), WIN_GARAGE)
    ramp = F.rect(-29, -23, -10, 29)
    S.cap(g.difference(ramp), y, LIGHTFLAT)
    S.parapet(g, y, 1.1, 0.4, CONCRETE)
    # Two ramp lanes falling away from the deck.
    S.walls(g.buffer(1).difference(ramp).intersection(ramp.buffer(0.5)), y - 3.2, y, CONCRETE)
    for u0, u1, lo, hi in ((-29, -19.5, y - 3.0, y - 0.3), (-19.5, -10, y - 0.3, y - 3.0)):
        P = lambda u, v, h: (F.w(u, v)[0], h, F.w(u, v)[1])
        S.face([P(u0, -23, lo), P(u1, -23, lo), P(u1, 29, hi), P(u0, 29, hi)], GRANITE)
        for i in range(17):
            v = -20 + i * 2.7
            h = lo + (hi - lo) * (v + 23) / 52 + 0.06
            S.cap(F.rect(u0 + 0.4, v, u0 + 3.6, v + 0.18), h, PAINT)
    S.prism(F.rect(-19.7, -23, -19.3, 29), y - 3.2, y + 0.9, CONCRETE)
    S.prism(F.rect(-29.4, -23.4, -28.9, 29), y, y + 1.0, CONCRETE)
    S.prism(F.rect(-10.1, -23.4, -9.6, 29), y, y + 1.0, CONCRETE)
    S.prism(F.rect(-29.4, -23.4, -9.6, -22.9), y, y + 1.0, CONCRETE)
    rng = random.Random(82)
    inner = g.buffer(-1.0)
    # (u0, u1, v0, v1): stall bands running along v.
    bands = [(-38, -29.6, -30, 29), (-9.4, 9, -31, 31), (17, 35, -31, 31), (40, 46.5, -30, 27)]
    for u0, u1, v0, v1 in bands:
        v = v0
        while v <= v1:
            S.cap(F.rect(u0, v, u1, v + 0.18), y + 0.04, PAINT)
            for side in ((u0 + 2.6,) if u1 - u0 < 12 else (u0 + 2.6, u1 - 2.6)):
                if v + 2.7 <= v1 and rng.random() < 0.22 and inner.contains(Point(F.w(side, v + 1.35))):
                    c = rng.choice([BLACK, PANEL, PAINT, METAL, BLUE, GRANITE])
                    kit(S, F, side, v + 1.4, 4.3, 1.8, y + 0.2, 0.8, c, c)
                    kit(S, F, side, v + 1.4, 2.2, 1.5, y + 1.0, 0.5, GLASS, c)
            v += 2.7
    for v0, v1 in ((-38, -33), (36, 41)):
        for i in range(30):
            u = -42 + i * 2.7
            S.cap(F.rect(u, v0, u + 0.18, v1).intersection(inner), y + 0.04, PAINT)
    for u, v in ((44, 33), (44, -36), (-44.5, 38)):
        kit(S, F, u, v, 6, 7, y, 3.2, CONCRETE, WHITE)
    return S


def flat_roof(b, deck, units=(), F=None, wells=()):
    """Flat deck with a parapet. units: (u, v, L, W, h) in frame F."""
    g = foot(b)
    F = F or frame_of(g)
    y = b.get("height") or 10.0
    S = Shell()
    S.body(g, y, wall_of(b), drop_of(b))
    S.cap(g, y, deck)
    S.parapet(g, y, 0.7)
    for u, v, L, W in wells:
        w = F.rect(u - L / 2, v - W / 2, u + L / 2, v + W / 2).intersection(g.buffer(-1))
        S.cap(w, y + 0.05, GRANITE)
        S.parapet(w, y, 1.8, 0.3, LOUVER)
    for u, v, L, W, h in units:
        r = F.rect(u - L / 2, v - W / 2, u + L / 2, v + W / 2)
        if g.buffer(-0.5).contains(r):
            kit(S, F, u, v, L, W, y, h)
    return S


def well(u, v, L, W):
    """A screened well with four units inside."""
    return [(u + su * L / 4.5, v + sv * W / 4.5, min(L, W) / 3.2, min(L, W) / 3.6, 1.5)
            for su in (-1, 1) for sv in (-1, 1)]


# id: (frame, deck, wells, units). Frames are fixed in world space.
# Stanford, Donahue and Dougherty belong to the buildings stream.
FLAT_ROOFS = {
    # Good Counsel Hall
    24007126: ((13.754, 534.435, 0.7788, -0.6272), WHITE, [],
               [(4, -14, 4, 3, 1.8), (8, -8, 3, 3, 1.6), (-1, 0, 6, 6, 2.6), (-3, 9, 4, 3, 1.8),
                (12, 14, 3, 2.5, 1.5), (-14, -16, 3, 2, 1.4)]),
    # Caughlin Hall
    27925454: ((175.251, 591.109, 0.7474, -0.6643), FLAT, [(2, -1, 7, 12)],
               well(2, -1, 7, 12) + [(-17, 9, 4, 3, 1.8), (17, -7, 4, 3, 1.8), (-6, -13, 8, 5, 2.5)]),
    # McGuire Hall
    24007121: ((124.804, 621.66, 0.9646, -0.2636), FLAT, [(-2, -1, 8, 13)],
               well(-2, -1, 8, 13) + [(-17, -9, 4, 3, 1.8), (17, 8, 4, 3, 1.8), (6, -8, 4, 7, 2.2)]),
    # St. Monica Hall
    23131435: ((241.756, 505.18, -0.9959, -0.0904), FLAT, [(4, 1, 8, 12)],
               well(4, 1, 8, 12) + [(-15, -8, 4, 3, 1.8), (16, 8, 4, 3, 1.8)]),
    # St. Katharine Hall
    23557515: ((237.208, 560.406, -0.0436, 0.999), FLAT, [(3, -1, 9, 13)],
               well(3, -1, 9, 13) + [(-18, -9, 4, 3, 1.8), (16, 8, 4, 3, 1.8)]),
    # Kennedy Hall
    864843272: ((-511.015, 94.1, 0.2275, -0.9738), WHITE, [],
                [(-13, -4, 5, 5, 2.2), (-8, 2, 3, 3, 1.6), (8, 8, 6, 4, 2.0), (14, 7, 3, 2, 1.4)]),
}


def roofs(cx):
    n0 = len(cx.shells)
    B = [b for b in cx.C["buildings"] if not b.get("wings") and len(b.get("footprint") or []) >= 3]
    halls = [b for b in B if is_commons(b)]
    for b in halls:
        cx.shell(b, commons_roof(b, halls))
    special = {864843280: mullen_roof, 700139005: garage_roof}
    for b in B:
        if b["id"] in special:
            cx.shell(b, special[b["id"]](b))
        elif b["id"] in FLAT_ROOFS:
            f, deck, wells, units = FLAT_ROOFS[b["id"]]
            cx.shell(b, flat_roof(b, deck, units, Frame(*f), wells))
    cx.log.append("roofs: %d custom roofs (%d Commons)" % (len(cx.shells) - n0, len(halls)))


# ---- 6. fields, courts, paving -----------------------------------------------

TRACK = Frame(556.73, 327.50, -0.7346, -0.6785)   # Elliott Track, as in bake_fix6.py
TRACK_HS, TRACK_R = 51.85, 38.66


def track_oval(extra=0.0):
    return LineString([TRACK.w(-TRACK_HS, 0), TRACK.w(TRACK_HS, 0)]).buffer(TRACK_R + extra, quad_segs=24)


def paint(cx, seq, name, w=0.3, clip=None):
    g = strip(seq, w)
    cx.surface("paint", g if clip is None else g.intersection(clip), name, "top", clear=False, min_area=0.05, tol=0.03)


def vee(cx, z, d, size):
    """Villanova-style V centred at (cx, z); d is the direction of its top in degrees."""
    F = Frame.deg(cx, z, d)
    k = size / 2
    P = [(1, -1), (1, -0.45), (-0.35, 0), (1, 0.45), (1, 1), (-1, 0.22), (-1, -0.22)]
    return Polygon([F.w(u * k, v * k) for u, v in P])


def emblem(cx, x, z, d, size, name, pre=""):
    g = vee(x, z, d, size)
    cx.surface(pre + "paint", g.buffer(size * 0.07, join_style=2), name, "top", clear=False, min_area=0.05, tol=0.02)
    cx.surface(pre + "blue", g, name, "top", clear=False, min_area=0.05, tol=0.02)


def fence(S, seq, h, mat=PANEL, t=0.2, step=8.0):
    L = LineString(seq)
    n = max(1, math.ceil(L.length / step))
    q = [L.interpolate(L.length * i / n).coords[0] for i in range(n + 1)]
    for a, b in zip(q, q[1:]):
        S.beam(a, b, t, -0.3, h, mat)


def bleacher(S, F, u0, u1, v0, rows, d=1, depth=0.8, rise=0.4, mat=METAL):
    for i in range(rows):
        a, b = sorted((v0 + d * i * depth, v0 + d * (i + 1) * depth))
        S.prism(F.rect(u0, a, u1, b), -0.5, 0.5 + i * rise, mat)


def net(S, F, half, h=2.4):
    for v in (-half, half):
        S.prism(F.rect(-0.08, v - 0.08, 0.08, v + 0.08), -0.3, h, IRON)
    S.prism(F.rect(-0.04, -half, 0.04, half), h - 1.0, h, PANEL)


def softball(cx, S):
    name = "Villanova Softball Complex"
    field = cx.osmp(575589682)
    home = (312.0, 422.5)
    F = Frame.along(home, (362, 437))            # +u toward centre field
    R = lambda r, a: F.w(r * math.cos(math.radians(a)), r * math.sin(math.radians(a)))
    # Skinned infield: an arc about the mound, squared off behind the foul lines.
    mound = Point(F.w(13.1, 0))
    wedge = Polygon([F.w(-9, 0), R(60, -62), R(60, 62)])
    skin = unary_union([mound.buffer(18.3, quad_segs=12).intersection(wedge), Point(home).buffer(4.5)])
    skin = skin.intersection(field.buffer(-2.6, join_style=2)).simplify(0.1)
    cx.surface("turf", field, name, "pave", rect=[*F.w(30, 0), F.ux, F.uz, 40, 40], tol=0.1)
    cx.surface("slate", field.difference(field.buffer(-2.6, join_style=2)), name + " warning track", "stall",
               clear=False, tol=0.1)
    # The fix6 infield stays underneath; the reshaped skin is painted over the turf.
    cx.surface("dirt", skin, name + " infield", "stall", clear=False, tol=0.05)
    for a in (-45, 45):
        paint(cx, [home, R(70, a)], name + " foul line", 0.3, field.buffer(-2.6))
    for a, r in ((-45, 18.3), (0, 25.9), (45, 18.3)):
        cx.surface("paint", disc(*R(r, a), 0.45, 2), name + " base", "top", clear=False, min_area=0.05)
    cx.surface("paint", disc(*F.w(13.1, 0), 0.4, 2), name + " mound", "top", clear=False, min_area=0.05)
    emblem(cx, 358.5, 436.5, 16, 7.5, name + " V")
    # Padded outfield wall, backstop, dugouts and bleachers.
    fence(S, [(334.4, 477.9), (348.9, 472.7), (359.5, 465.8), (368.4, 457.4), (374.6, 444.9), (377.0, 434.7),
              (377.8, 425.9), (375.6, 412.0), (372.6, 404.5), (367.0, 396.9), (359.1, 387.1)], 2.2, BLUE, 0.3)
    fence(S, [(359.1, 387.1), (305.4, 417.4)], 1.2, BLUE)
    fence(S, [(303.6, 424.0), (334.4, 477.9)], 1.2, BLUE)
    fence(S, [(306.5, 416.8), (300.4, 416.6), (298.8, 423.6), (304.5, 425.5)], 5.0, IRON, 0.15)
    for a, b, d in (((305.4, 417.4), (359.1, 387.1), -1), ((303.6, 424.0), (334.4, 477.9), 1)):
        G = Frame.along(a, b)
        v = sorted((d * 1.5, d * 4.5))
        S.prism(G.rect(12, v[0], 22, v[1]), -0.5, 2.8, BLUE, PANEL)
        bleacher(S, G, 3, 10, d * 2.0, 5, d)


def curved_stand(cx):
    """Continue the west stand of emit_stadium around the south bend."""
    b = next((b for b in cx.C["buildings"] if b["id"] == 27925494), None)
    if not b:
        return
    S = Shell()
    rows, segs, sweep = 10, 8, math.radians(34)
    # Same rows as stand(mut m, f, -62.0, 40.0, -40.0, -1.0, 10) in hero.blood.
    r0 = 40.23
    at = lambda r, t: TRACK.w(-TRACK_HS - r * math.sin(t), -r * math.cos(t))
    P = lambda r, t, y: (at(r, t)[0], y, at(r, t)[1])
    for i in range(rows):
        ra, rb, y = r0 + 1.6 * i, r0 + 1.6 * (i + 1), 1.2 + 0.85 * i
        # The first slice bridges from the straight stand's end to the bend.
        pos = [lambda r: TRACK.w(-50.15, -r)] + [lambda r, t=sweep * k / segs: at(r, t) for k in range(segs + 1)]
        Q = lambda k, r, h: (pos[k](r)[0], h, pos[k](r)[1])
        for k in range(len(pos) - 1):
            S.face([Q(k, ra, y), Q(k + 1, ra, y), Q(k + 1, rb, y), Q(k, rb, y)], SEATS)
            c = TRACK.w(-TRACK_HS, 0)
            m = pos[k](ra)
            inward = (c[0] - m[0], 0, c[1] - m[1])
            S.face([Q(k, ra, y - 0.85 if i else -4), Q(k + 1, ra, y - 0.85 if i else -4), Q(k + 1, ra, y), Q(k, ra, y)],
                   CONCRETE, inward)
            if i == rows - 1:
                S.face([Q(k, rb, -4), Q(k + 1, rb, -4), Q(k + 1, rb, y), Q(k, rb, y)], CONCRETE,
                       (-inward[0], 0, -inward[2]))
        e0, e1 = at(ra, sweep), at(ra, sweep + 0.01)
        S.face([P(ra, sweep, -4), P(rb, sweep, -4), P(rb, sweep, y), P(ra, sweep, y)], CONCRETE,
               (e1[0] - e0[0], 0, e1[1] - e0[1]))
    cx.shell(b, S, replace=False)


def courts(cx, S):
    g = cx.osmp(40584504)
    cx.surface("basketball", g, "West Campus basketball court", "pave")
    cx.clear.append(g.buffer(4))
    o = obb(g)
    F = Frame(*o[:4])
    for s in (-1, 1):
        kit(S, F, s * 14.6, 0, 0.2, 0.2, -0.3, 3.6, IRON, IRON)
        kit(S, F, s * 14.2, 0, 0.12, 1.8, 2.9, 1.1, PAINT, PAINT)
    for i, n in ((40532655, 1), (40532656, 1), (27030923, 2)):
        g = cx.osmp(i)
        cx.surface("dirt", g, "Sand volleyball court", "pave")
        cx.clear.append(g.buffer(4))
        o = obb(g)
        F = Frame(*o[:4])
        hl, hw = o[4], o[5]
        for k in range(n):
            v = (k - (n - 1) / 2) * (2 * hw / n)
            L, W = min(8.0, hl - 1.5), min(4.0, hw / n - 1.0)
            G = Frame(*F.w(0, v), F.ux, F.uz)
            paint(cx, [G.w(-L, -W), G.w(L, -W), G.w(L, W), G.w(-L, W), G.w(-L, -W)], "Volleyball lines", 0.2)
            net(S, G, W + 0.8)

    # Fenced pad between Delurey and Military Sciences.
    g = rrect(-293.5, -59.5, -30, 20, 10)
    cx.surface("drive", g, "Delurey court pad", "pave")
    F = Frame.deg(-293.5, -59.5, -30)
    q = [F.w(-10, -2), F.w(-10, -5), F.w(10, -5), F.w(10, 5), F.w(-10, 5), F.w(-10, 2)]
    for a, b in zip(q, q[1:]):
        fence(S, [a, b], 1.0, IRON, 0.08)

    # One surround under the four main-campus tennis courts.
    g = poly([(374, -47.5), (410.5, -45.5), (408.5, -9), (404.5, -9), (402.5, 24.5), (370, 22.5)])
    cx.surface("court", g, "Tennis court surround", "under")
    for s in cx.C["surfaces"]:
        if s.get("name") == "Higgins Tennis Complex":
            cx.surface("court", poly(xy(s["footprint"])), "Higgins tennis surround", "under")


def higgins(cx, S):
    """Turn the fix6 pitches side by side, west and east of one bleacher strip."""
    F = Frame(-224.5, -652.86, 0.9485, -0.3168)   # +u east, +v south
    pitches = {"Higgins Soccer Complex West": (-75, 3.5, -35, 34), "Higgins Soccer Complex East": (3.5, 74, 37.5, 29.5)}
    found = [s for s in cx.C["surfaces"] if s.get("name") in pitches and s["kind"] == "turf"]
    if len(found) != 2:
        return
    for s in found:
        u0, u1, uc, hw = pitches[s["name"]]
        g = F.rect(u0, -60, u1, 58)
        G = Frame(*F.w(uc, -0.5), -F.uz, F.ux)    # +u along the pitch
        edit(s, footprint=pts(g.exterior.coords), rect=[round(v, 4) for v in (G.cx, G.cz, G.ux, G.uz, 59, (u1 - u0) / 2)])
        for p in cx.PR["pitches"]:
            if p.get("name") == s["name"]:
                edit(p, ring=[[round(x, 2), round(z, 2)] for x, z in g.exterior.coords])
        hl = 54.5
        L = [list(G.rect(-hl, -hw, hl, hw).exterior.coords), [G.w(0, -hw), G.w(0, hw)],
             list(disc(G.cx, G.cz, 9.15, 8).exterior.coords)]
        for e in (-1, 1):
            for d, w in ((16.5, 20.15), (5.5, 9.16)):
                L.append([G.w(e * hl, -w), G.w(e * (hl - d), -w), G.w(e * (hl - d), w), G.w(e * hl, w)])
            L.append([G.w(e * (hl - 11 - 9.15 * math.cos(math.radians(a))), 9.15 * math.sin(math.radians(a)))
                      for a in range(-52, 53, 8)])
            for v in (-3.66, 3.66):
                kit(S, G, e * hl, v, 0.15, 0.15, -0.3, 2.75, PAINT, PAINT)
            kit(S, G, e * hl, 0, 0.15, 7.5, 2.35, 0.15, PAINT, PAINT)
        cx.surface("paint", unary_union([strip(q, 0.35, 1) for q in L]), s["name"] + " lines", "top",
                   clear=False, min_area=0.05, tol=0.03)
    cx.clear.append(F.rect(-75, -60, 74, 58))
    emblem(cx, *F.w(-35, -0.5), math.degrees(math.atan2(F.uz, F.ux)), 11, "Higgins V")
    b = next((b for b in cx.C["buildings"] if b["id"] == 90000001), None)
    if b and not b.get("wings"):
        g = F.rect(1.5, -22, 5.5, 22)
        c = F.w(3.5, 0)
        hs = [cx.th(*q) for q in g.exterior.coords]
        base = sum(hs[:4]) / 4
        edit(b, footprint=pts(g.exterior.coords), cx=round(c[0], 2), cz=round(c[1], 2),
             ground=[round(base, 2), round(base - min(hs) + 1.0, 2)])
        B = Shell()
        G = Frame(*c, -F.uz, F.ux)                # +v points west
        for u in (-20, 11):
            bleacher(B, G, u, u + 9, 2.0, 5, -1, mat=SEATS)
        kit(B, G, 0, 0, 6, 4, -1.5, 5.0, BLUE, PALE)
        cx.shell(b, B)


def cemetery(cx, S):
    g = cx.osmp(26944747)
    F = Frame.along((55.3, 16.2), (102.2, 25.1))
    inner = g.buffer(-3.0)
    walks = unary_union([LineString(xy(p["pts"])).buffer(2.5) for p in cx.C["paths"]
                         if LineString(xy(p["pts"])).distance(g) < 5] + [cx.service.buffer(1.5)])
    inner = inner.difference(walks)
    u0, v0, u1, v1 = F.bounds(g)
    rng = random.Random(26944747)
    v = 5.0
    while v < v1:
        u = u0
        while u < u1:
            x, z = F.w(u, v)
            if inner.contains(Point(x, z)) and rng.random() < 0.85:
                kit(S, F, u, v, 0.7, 0.25, -0.2, 0.95, LIME if rng.random() < 0.7 else LIGHTFLAT, LIME)
            u += 1.5
        v += 3.6
    cx.clear.append(g.buffer(-2))


def commons_courts(cx, S):
    halls = unary_union([foot(b) for b in cx.C["buildings"] if is_commons(b)])
    if halls.is_empty:
        return
    area = halls.buffer(25)
    walks = [LineString(xy(p["pts"])) for p in cx.C["paths"] if 864840016 <= p["id"] <= 864840026
             or 864843253 <= p["id"] <= 864843270]
    walk = unary_union([w.buffer(1.8) for w in walks]).difference(halls)
    # Paved plazas at the path junctions.
    loop = next((xy(p["pts"]) for p in cx.C["paths"] if p["id"] == 864840023), None)
    plazas = [disc(x, z, r, 4) for x, z, r in ((-1, 168, 5), (93, 189, 5), (52, 180, 4), (224, 222, 4.5))]
    if loop and len(loop) > 3:
        core = poly(loop).convex_hull
        plazas.append(core.buffer(2.0, join_style=2))
        cx.surface("brickpad", core.buffer(-1.2, join_style=2), "Commons courtyard brick inlay", "stall")
    paved = unary_union([walk, *plazas]).difference(halls)
    cx.surface("concrete", paved, "Commons courtyard paving", "pave", clear=False)
    # Planting beds along the courtyard walls and beside the walks.
    beds = halls.buffer(3.2, join_style=2).difference(halls)
    yards = unary_union([poly([(-6, 157), (16, 161), (10, 186), (-12, 190)]),
                         poly([(91, 181), (109, 185), (101, 216), (84, 214)]),
                         poly([(152, 210), (185, 222), (150, 226)]),
                         poly([(200, 196), (226, 210), (208, 226), (196, 216)]),
                         poly([(208, 236), (246, 250), (220, 274)])])
    beds = unary_union([beds.intersection(yards.buffer(4)),
                        walk.buffer(2.2).intersection(yards)]).difference(paved.buffer(0.3))
    beds = beds.buffer(-0.6).buffer(0.6)
    cx.surface("mulch", beds, "Commons courtyard beds", "under", clear=False, min_area=6, tol=0.3)
    rng = random.Random(185)
    for d in parts(beds):
        if d.area < 8:
            continue
        x0, z0, x1, z1 = d.bounds
        for _ in range(int(d.area / 7)):
            x, z = rng.uniform(x0, x1), rng.uniform(z0, z1)
            if d.contains(Point(x, z)):
                S.cone(x, z, 0.7, 0.35, -0.1, 0.8, rng.choice([HEDGE, HEDGE, 58]), 5)
    spots = [(44, 186), (60, 189), (33, 165), (76, 172), (3, 165), (-6, 176), (99, 187), (88, 198),
             (165, 218), (176, 221), (205, 212), (214, 240), (222, 250), (185, 232)]
    for x, z in spots:
        p = Point(x, z)
        if area.contains(p) and not halls.buffer(2).contains(p) and not paved.buffer(0.8).contains(p):
            cx.new_trees.append([x, z, 2.6, 6.0, round(rng.uniform(0, 3.14), 2), 1])


def transit(cx, S):
    # Ballast beside the light-rail tracks south of the Commons.
    tracks = [LineString(xy(r["pts"])) for r in cx.C["rail"] if r.get("cls") == "light_rail"]
    zone = box(-110, 180, 200, 340)
    bed = unary_union([t.buffer(6.0, cap_style=2) for t in tracks if t.intersects(zone)]).intersection(zone)
    cx.surface("gravel", bed.difference(cx.bld).difference(cx.zones), "Rail ballast", "under", clear=False, tol=0.3)

    # Stadium-Ithan Avenue platforms, about 50 m each.
    for pid, tid, side in ((539886140, 26315442, 1), (539886141, 232067977, -1)):
        r = next((r for r in cx.C["rail"] if r["id"] == pid), None)
        t = next((r for r in cx.C["rail"] if r["id"] == tid), None)
        if not r or not t:
            continue
        L = LineString(xy(t["pts"]))
        a, b = (L.interpolate(L.project(Point(p))).coords[0] for p in ((203, 357), (233, 399)))
        F = Frame.along(a, b)
        n = math.dist(a, b)
        edit(r, pts=pts([F.w(0, side * 3.6), F.w(n, side * 3.6)], close=False))
        v0, v1 = sorted((side * 2.2, side * 5.6))
        cx.surface("concrete", F.rect(0, v0, n, v1), "Stadium-Ithan platform", "pave")
        c0, c1 = sorted((side * 2.6, side * 5.6))
        S.prism(F.rect(16, c0, 28, c1), 3.0, 3.3, METAL, PALE)
        for u in (17, 22, 27):
            kit(S, F, u, side * 4.8, 0.2, 0.2, -0.3, 3.3, IRON, IRON)


def fields(cx):
    S = Shell()
    cx.cut = True
    n0 = sum(len(v) for v in cx.surf.values())
    softball(cx, S)
    curved_stand(cx)

    # Pike Field throwing runway and sector.
    cx.surface("runway", strip([(357.5, 515.5), (384, 490)], 5.5), "Pike throwing runway", "pave")
    apex = (342.5, 500.5)
    arc = [(apex[0] + 20.5 * math.cos(math.radians(a)), apex[1] + 20.5 * math.sin(math.radians(a)))
           for a in range(-52, -6, 5)]
    sec = Polygon([apex, *arc]).difference(Point(apex).buffer(3))
    cx.surface("slate", sec, "Pike throwing sector", "pave", tol=0.05)
    paint(cx, list(sec.exterior.coords), "Pike throwing sector lines", 0.25)

    # Plaza and service apron south of the stadium, outside the track.
    g = poly([(538, 397), (556, 404), (572, 414), (588, 419), (612, 417), (620, 433), (594, 437), (584, 440),
              (578, 445), (560, 428), (545, 414)])
    cx.surface("concrete", g.difference(track_oval(1.0)).difference(cx.major), "Stadium south plaza", "pave")

    courts(cx, S)
    higgins(cx, S)
    cemetery(cx, S)
    commons_courts(cx, S)
    transit(cx, S)

    # Planted centres inside existing plazas.
    for p in cx.C["paths"]:
        if p["id"] == 705834190:
            edit(p, w=8.0)
    for p in cx.C["plazas"]:
        if p["id"] == 104207198:
            c = poly(xy(p["footprint"])).centroid
            cx.surface("island", disc(c.x, c.y, 4.3), "Gallen quad planted centre", "top", clear=False)
            S.cone(c.x, c.y, 1.6, 0.8, -0.1, 1.0, 58, 8)
        if p["id"] == 705834186:
            for i in (705848429, 705848430):
                cx.surface("island", cx.osmp(i), "Sullivan courtyard island", "top", clear=False)

    # V plaza between John Barry Hall and Mendel Field.
    g = rrect(-44, -199, -32, 12, 11)
    cx.surface("over_brick", g, "V plaza", "pave")
    cx.surface("over_pave", rrect(-44, -199, -32, 8, 7.5), "V plaza centre", "stall", clear=False)
    emblem(cx, -44, -199, -122, 5.0, "V plaza emblem", "over_")

    # Terrace between Dougherty and Vasey.
    g = poly([(213, 62), (222, 60), (226, 70), (224, 78), (232, 84), (228, 94), (216, 92), (211, 84)])
    cx.surface("concrete", g.difference(cx.bld), "Dougherty terrace", "pave")
    # Paved circle north-west of Austin Hall.
    cx.surface("concrete", unary_union([disc(91.5, -7, 7.5), strip([(91.5, -7), (91, -20)], 5)]),
               "Austin north-west paving", "pave")
    cx.shell(None, S)
    cx.log.append("fields: %d surfaces, %d site faces" % (sum(len(v) for v in cx.surf.values()) - n0, len(S.f) // 13))


# ---- 7. off-campus edges -----------------------------------------------------

EDGE_WALLS = (STONE, STONE, STUCCO, STUCCO, BRICK, LIME)
EDGE_ROOFS = (SLATE, ZINC, WOOD) # slate, light grey, warm brown


def edge(cx):
    """Lean houses and trees just outside the campus boundary."""
    taken = unary_union([poly(xy(b["footprint"])) for b in cx.C["buildings"]] + [cx.zones, cx.station_walks])
    roads = unary_union([LineString(xy(r["pts"])).buffer(max(r["w"] / 2 - 1.0, 0.5)) for r in cx.C["roads"]] + [cx.rail])
    hard = unary_union([poly(xy(s["footprint"])) for k in cx.surf for s in cx.surf[k]] + [cx.lots0])
    block = unary_union([taken, roads, hard])
    feet = []
    for n, (h, tone, blocks) in enumerate(cx.src.get("edge_houses", [])):
        rects = [Frame(*b[:4]).rect(-b[4], -b[5], b[4], b[5]) for b in blocks]
        g = unary_union(rects)
        # Skip anything another stream built over or a road runs through.
        if block.intersection(g).area > 0.1 * g.area or cx.graph_hits(g) > 1.0:
            continue
        feet.append(g)
        rng = random.Random(zlib.crc32(f"{blocks[0][0]},{blocks[0][1]}".encode()))
        wall, roof = rng.choice(EDGE_WALLS), EDGE_ROOFS[tone]
        hipped = rng.random() < 0.5
        top = min(max(h, 6.5), 10.5) if h > 2.5 else 8.0
        eave = 4.0 if top < 7.0 else 6.5 if top < 9.5 else 7.5
        rise0 = min(max(blocks[0][5] * 0.75, 2.2), 4.5)
        for k, (x, z, ux, uz, hl, hw) in enumerate(blocks):
            rise = rise0 if k == 0 else min(rise0 - 0.3, max(hw * 0.75, 1.8))
            hipd = min(hw * 0.9, hl * 0.8) if hipped else 0.0
            cx.context += [x, z, ux, uz, hl, hw, eave, round(rise, 1), round(hipd, 1), wall, roof, n]
    houses = unary_union(feet) if feet else Polygon()
    cx.clear.append(houses.buffer(2.0))
    n = plant(cx, cx.src.get("edge_trees", []), tree_block(cx, [houses.buffer(3.0), cx.zones, cx.station_walks]),
              lambda x, z: 18.0)
    cx.log.append("edge: %d context houses, %d trees" % (len(feet), n))


GROUPS = [("parking", parking), ("trees", trees), ("paths", paths), ("buildings", buildings), ("roofs", roofs), ("fields", fields), ("edge", edge)]


def main():
    ap = argparse.ArgumentParser()
    names = [g for g, _ in GROUPS]
    ap.add_argument("--upto", choices=names, default=names[-1])
    upto = names.index(ap.parse_args().upto)
    cx = Ctx()
    for _, fn in GROUPS[:upto + 1]:
        fn(cx)
    cx.finish(names[:upto + 1])
    print("\n".join(cx.log))
    print("trees %d -> %d, cars %d -> %d, buildings %d, surfaces %d" % (
        len(cx.base_trees), len(cx.T["trees"]), len(cx.base_cars), len(cx.PR["cars"]),
        len(cx.C["buildings"]), len(cx.C["surfaces"])))


if __name__ == "__main__":
    main()
