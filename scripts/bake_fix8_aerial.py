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
        for p in simple(g, min_area, tol):
            s = {"kind": kind, "footprint": pts(p.exterior.coords), "name": name, "_fix": TAG}
            if kind not in ("drive", "concrete", "brickpad", "water"):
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


def tree_block(cx):
    C = cx.C
    hard = [poly(xy(s["footprint"])).buffer(1.5) for s in C["surfaces"] if s["kind"] not in ("forest", "grass", "brickring")]
    hard += [LineString(xy(s["footprint"])).buffer(3.0) for s in C["surfaces"] if s["kind"] == "brickring"]
    hard += [poly(xy(s["footprint"])).buffer(1.0) for s in C["plazas"]]
    hard += [poly(xy(s["footprint"])).buffer(1.0) for s in C.get("water", []) if s.get("footprint")]
    hard += [poly(p["ring"]).buffer(1.5) for p in cx.PR["pitches"] if "Pike" not in p.get("name", "") and len(p["ring"]) > 3
             and poly(p["ring"]).area < 20000]
    hard += [poly(p["ring"]).buffer(1.0) for p in cx.PR["parking"] if len(p["ring"]) > 3]
    hard += [LineString(xy(p["pts"])).buffer(p.get("w", 2) / 2 + 0.6) for p in C["paths"]]
    return prep(unary_union(hard + [cx.bld.buffer(3.0), cx.major.buffer(1.2), cx.service.buffer(1.0),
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

    def mansard(self, g, y0, y1, inset, mat, deck, skip=None):
        """Sloped band from the outline of g up to an inset flat deck."""
        for p in parts(g):
            p = orient(p, 1.0)
            q = list(p.exterior.coords)[:-1]
            n = len(q)
            N = []
            for k in range(n):
                a, b = q[k], q[(k + 1) % n]
                ux, uz = unit(b[0] - a[0], b[1] - a[1])
                N.append((uz, -ux))
            flat = [skip is not None and skip(q[k], q[(k + 1) % n]) for k in range(n)]
            inner = []
            for k in range(n):
                n0, n1 = N[k - 1], N[k]
                d0, d1 = (0 if flat[k - 1] else inset), (0 if flat[k] else inset)
                det = n0[0] * n1[1] - n0[1] * n1[0]
                if abs(det) < 0.2:
                    d = max(d0, d1)
                    ox, oz = -n1[0] * d, -n1[1] * d
                else:
                    ox = -(d0 * n1[1] - d1 * n0[1]) / det
                    oz = -(n0[0] * d1 - n1[0] * d0) / det
                    L = math.hypot(ox, oz)
                    if L > 2.2 * inset:
                        ox, oz = ox / L * 2.2 * inset, oz / L * 2.2 * inset
                inner.append((q[k][0] + ox, q[k][1] + oz))
            top = Polygon(inner)
            if not top.is_valid or top.area < 0.3 * p.area:
                top = p.buffer(-inset, join_style=2)
                self.cap(p, y0 + 0.02, mat)
                if not top.is_empty:
                    self.prism(top, y0, y1, mat, deck)
                continue
            for k in range(n):
                a, b, c, d = q[k], q[(k + 1) % n], inner[(k + 1) % n], inner[k]
                self.face([(a[0], y0, a[1]), (b[0], y0, b[1]), (c[0], y1, c[1]), (d[0], y1, d[1])], mat,
                          (N[k][0], 0.5, N[k][1]))
            self.cap(top, y1, deck)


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


GROUPS = [("parking", parking), ("trees", trees), ("paths", paths), ("buildings", buildings)]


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
