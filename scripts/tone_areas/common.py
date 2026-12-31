"""Shared helpers for the Tone area fixes (scripts/bake_tone_areas.py).

World coordinates are campus metres: +x east, +z south. `Frame` is the
surface frame of geom.blood (u along the axis, v to its right on screen,
i.e. "down" in a rotated aerial). `Ground` is a traced site in data/sites.json
that takes world-space geometry, so its layers paint over every campus
surface, path and road beneath them.
"""
from __future__ import annotations

import json
import math
import random
import zlib
from pathlib import Path

import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import substring, unary_union
from shapely.prepared import prep
from shapely.strtree import STRtree

import bake_sites as bs
from bake_fix8_aerial import PLAIN, Frame, Shell, cut, lines, obb, pairs, parts, poly, pts, simple, strip, unit, xy
from fix8_sites import parking

ROOT = Path(__file__).resolve().parents[2]
TAG = "tone_areas"
STALL_W, STALL_D = 2.7, 5.5
# Asphalt margin around a stall row so the end stripes draw at full width.
EDGE = 0.12

# Ground materials of web/site.js layers.
LAWN, ASPHALT, CONCRETE, BRICK, BLUESTONE, BED, PAINT, PAVERS, DRIVE = 45, 46, 47, 48, 49, 50, 51, 52, 53
YELLOW, GRAVEL, CURB = 80, 81, 29
# Solid materials.
STONE, WALLCONC, METAL, IRON, LIME, GRANITE, HEDGE, LAMP, WHITE, BLACK, BLUE = 1, 4, 13, 32, 40, 54, 56, 60, 87, 88, 86



def flat(seq):
    return [round(float(t), 2) for p in seq for t in p[:2]]


def surf_geom(s):
    """The area a campus surface really covers."""
    t = s.get("tris")
    if t:
        return unary_union([Polygon([(t[i], t[i + 1]), (t[i + 2], t[i + 3]), (t[i + 4], t[i + 5])]).buffer(0.015, join_style=2)
                            for i in range(0, len(t) - 5, 6)]).buffer(-0.015, join_style=2)
    if s["kind"] == "brickring":
        return LineString(xy(s["footprint"])).buffer(2.0)
    return poly(xy(s["footprint"]))


def road_half(r):
    return max(2.0, min(7.0, r["w"] / 2))


def way(r):
    return LineString(xy(r["pts"]))


def smooth(seq, step=1.5):
    """Catmull-Rom curve through the points, as a LineString."""
    return bs.curve(seq, step)


def band(line, w, cap=2):
    if not isinstance(line, LineString):
        line = LineString(line)
    return line.buffer(w / 2, cap_style=cap, join_style=1, quad_segs=4)


def soft(g, r=1.0):
    return bs.soft(g, r)


def disc(x, z, r, n=48):
    return Polygon([(x + r * math.cos(2 * math.pi * k / n), z + r * math.sin(2 * math.pi * k / n)) for k in range(n)])


def fpoly(F, seq):
    """Polygon from (u, v) points of frame F."""
    return Polygon([F.w(u, v) for u, v in seq]).buffer(0)


def fline(F, seq):
    return [F.w(u, v) for u, v in seq]


def rng(name):
    return random.Random(zlib.crc32(name.encode()))


def row_rect(F, u0, v0):
    """`rect` of a lot surface whose first stripe is at u0 and whose stalls span v0..v0+depth.

    The shader paints stripes at uv.x = 0.65 + 2.7k for 0.4 <= uv.y < 11.6.
    """
    o = F.w(u0, v0)
    return [round(o[0], 4), round(o[1], 4), round(F.ux, 6), round(F.uz, 6), 0.65, 0.6]


def row_frame(s):
    """Frame at the first stripe of a stall row, and the stall count."""
    r = s["rect"]
    F = Frame(r[0], r[1], r[2], r[3])
    o = F.w(0.65 - r[4], 0.6 - r[5])
    return Frame(o[0], o[1], F.ux, F.uz), s.get("stalls", 0)


def stalls_of(s):
    """[(centre, polygon, yaw)] for each stall of a baked row."""
    F, n = row_frame(s)
    d = s.get("depth", STALL_D)
    yaw = math.atan2(-F.uz, F.ux)
    return [(F.w((k + 0.5) * STALL_W, d / 2), F.rect(k * STALL_W, 0, (k + 1) * STALL_W, d), yaw) for k in range(n)]


class Ground:
    """A traced site. Every argument is in world x/z."""

    def __init__(self, cx, name, zone, ox=0.0, oz=0.0, deg=0.0):
        self.cx, self.name = cx, name
        self.F = bs.Frame(ox, oz, deg)
        self.F.c, self.F.s = round(self.F.c, 6), round(self.F.s, 6)
        zone = max(parts(zone.buffer(0)), key=lambda p: p.area)
        self.zone = Polygon(zone.exterior)
        self.S = bs.Site(name, self.F, self.F.geom_l(self.zone))
        self.S.rng = bs.np.random.default_rng(zlib.crc32(name.encode()))
        self.extra = {}
        self.hard = []
        self.posts = []

    def L(self, g):
        return self.F.geom_l(g)

    def W(self, g):
        return self.F.geom_w(g)

    def paint(self, m, g):
        g = unary_union([p for p in parts(g.buffer(0)) if p.area > 0.005]).intersection(self.zone)
        if g.is_empty:
            return g
        self.S.layers.append((m, self.L(g)))
        if m not in (LAWN, BED, PAINT, YELLOW):
            self.hard.append(g)
        return g

    def road(self, g, m=ASPHALT):
        g = self.paint(m, g)
        self.S.road = self.S.road.union(self.L(g))
        return g

    def walk(self, g, m=BRICK, edge=0.3, edge_m=BLUESTONE):
        if edge:
            self.paint(edge_m, g.buffer(edge, quad_segs=3))
        return self.paint(m, g)

    def bed(self, g, density=0.5, kinds=(0, 0, 1), size=(0.4, 0.75)):
        """Mulch bed with planting. Falls back to planted lawn where a mulch bed would break the bed limits."""
        out = []
        for p in parts(g.buffer(0).intersection(self.zone)):
            if p.area < 1.0:
                continue
            ok = p.area <= 140 and not any(p.intersection(l).area > 0.09 * l.area for l in self.cx.greens) \
                and not any(p.distance(q) < 0.1 for q in self.cx.beds)
            if ok:
                self.cx.beds.append(p)
                self.S.bed(self.L(p), density, kinds, size)
            else:
                self.paint(LAWN, p)
                self.plant(p, density * 0.6, kinds, size)
            out.append(p)
        return unary_union(out) if out else Polygon()

    def plant(self, g, density=0.3, kinds=(0,), size=(0.4, 0.75), cap=40):
        g = g.buffer(-0.25)
        if g.is_empty:
            return
        x0, z0, x1, z1 = g.bounds
        n, k, tries = min(cap, max(1, int(g.area * density))), 0, 0
        R = self.S.rng
        while k < n and tries < n * 30:
            tries += 1
            x, z = R.uniform(x0, x1), R.uniform(z0, z1)
            if g.contains(Point(x, z)):
                self.shrub(x, z, R.uniform(*size), kinds[int(R.integers(len(kinds)))])
                k += 1

    def shrub(self, x, z, r=0.6, kind=0, h=None):
        u, v = self.F.l(x, z)
        self.S.shrubs += [round(u, 2), round(v, 2), round(float(r), 2), round(float(h or r * 1.05), 2), int(kind)]

    def curb(self, g, skip=None):
        self.S.curb(self.L(g), None if skip is None or skip.is_empty else self.L(skip))

    def curb_line(self, seq):
        for q in lines(seq if hasattr(seq, "geom_type") else LineString(seq)):
            if q.length > 0.8:
                self.S.curbs.append(flat(self.F.l(*p) for p in q.simplify(0.04).segmentize(4).coords))

    def wall(self, seq, h, t=0.45, m=STONE, cap=LIME):
        self.S.wall([self.F.l(*p) for p in seq], h, t, m, cap)

    def fence(self, seq, h=1.2):
        self.S.fence([self.F.l(*p) for p in seq], h)

    def box(self, x, z, hu, hv, y0, y1, m):
        """Box aligned with the site frame."""
        self.S.box(*self.F.l(x, z), hu, hv, y0, y1, m)

    def cyl(self, x, z, r0, r1, y0, y1, m, n=12):
        """Cylinder or cone standing on the terrain."""
        u, v = self.F.l(x, z)
        self.posts += [round(u, 2), round(v, 2), r0, r1, y0, y1, m, n]

    def line(self, seq, w=0.12, m=PAINT, clip=None, dash=None):
        L = seq if isinstance(seq, LineString) else LineString(seq)
        if dash:
            on, off = dash
            segs, s = [], 0.0
            while s < L.length:
                segs.append(substring(L, s, min(L.length, s + on)).buffer(w / 2, cap_style=2))
                s += on + off
            g = unary_union(segs)
        else:
            g = L.buffer(w / 2, cap_style=2, join_style=2)
        return self.paint(m, g if clip is None else g.intersection(clip))

    def crosswalk(self, a, b, depth=2.8, clip=None):
        L = math.dist(a, b)
        d = unit(b[0] - a[0], b[1] - a[1])
        n = max(2, int(L / 1.2))
        bars = unary_union([bs.obox((a[0] + d[0] * (i + 0.5) * L / n, a[1] + d[1] * (i + 0.5) * L / n), d, 0.3, depth / 2)
                            for i in range(n)])
        return self.paint(PAINT, bars.intersection(clip if clip is not None else self.W(self.S.road)))

    def local(self, x, z):
        return [round(t, 3) for t in self.F.l(x, z)]

    def lamp(self, x, z):
        self.cx.lamp(x, z)

    def tree(self, x, z, r=4.0, h=10.0):
        self.cx.tree(x, z, r, h)

    def out(self):
        # One layer per material run keeps the file and the tree test small.
        merged = []
        for m, g in self.S.layers:
            if merged and merged[-1][0] == m:
                merged[-1][1].append(g)
            else:
                merged.append((m, [g]))
        self.S.layers = [(m, unary_union(gs)) for m, gs in merged]
        self.S.extra = {"_fix": TAG, **self.extra}
        if self.posts:
            self.S.extra["posts"] = self.posts
        return self.S.out()


class Ctx:
    def __init__(self, D, ledger):
        self.D = D
        self.C, self.PR, self.S, self.T, self.X = (D[k] for k in ("campus.min", "props", "sites", "trees.min", "crossings"))
        self.ledger = ledger
        self.layers = {"under": [], "pave": [], "stall": [], "top": []}
        self.grounds = []
        self.trees, self.cars, self.site_cars, self.lamps = [], [], [], []
        self.clear, self.nocar, self.nolamp = [], [], []
        self.beds = []
        self.nid = 99000000
        self.taken = []
        self._T = json.loads((ROOT / "data" / "terrain.json").read_text())
        self.greens = [g for g in (poly(xy(q["footprint"])) for q in self.C.get("greens", [])) if g.area >= 1]
        self.info = {}
        self.files = {}
        self.bld = unary_union([poly(xy(b["footprint"])) for b in self.C["buildings"]])
        self.rail = unary_union([way(r).buffer(2.6) for r in self.C["rail"]])

    # -- lookups
    def th(self, x, z):
        """Terrain height from the DEM."""
        T = self._T
        n, H = T["cols"], T["heights"]
        fx, fz = (x - T["minX"]) / T["step"], (z - T["minZ"]) / T["step"]
        i, j = int(fx), int(fz)
        a, b = fx - i, fz - j
        k = j * n + i
        return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + n] * (1 - a) + H[k + n + 1] * a) * b

    def road(self, i):
        return next(r for r in self.C["roads"] if r["id"] == i)

    def path(self, i):
        return next(p for p in self.C["paths"] if p["id"] == i)

    def building(self, key):
        return next(b for b in self.C["buildings"] if b["id"] == key or (isinstance(key, str) and key in b["name"]))

    def surfaces(self, name=None, kind=None, at=None):
        out = []
        for s in self.C["surfaces"]:
            if (name is None or s.get("name") == name) and (kind is None or s["kind"] == kind):
                if at is None or surf_geom(s).contains(Point(at)):
                    out.append(s)
        return out

    def drop(self, recs, key="surfaces"):
        gone = {id(r) for r in recs}
        self.C[key] = [r for r in self.C[key] if id(r) not in gone]

    def drop_named(self, *names):
        """Remove earlier paving of that name, its parking entries and its cars."""
        recs = [s for s in self.C["surfaces"] if s.get("name") in names]
        self.nocar += [surf_geom(s).buffer(0.5) for s in recs]
        self.drop(recs)
        self.PR["parking"] = [p for p in self.PR["parking"] if p.get("name") not in names]
        return recs

    def drop_lot(self, at):
        """Remove the generic lot covering `at`, with its cars and parking entry."""
        recs = [s for s in self.surfaces(kind="lot", at=at) if s.get("_fix") in (None, "fix6")]
        assert recs, at
        g = unary_union([surf_geom(s) for s in recs])
        self.drop(recs)
        self.nocar.append(g.buffer(1.0))
        self.PR["parking"] = [p for p in self.PR["parking"]
                              if p.get("_fix") or poly(p["ring"]).intersection(g).area < 0.5 * max(1.0, poly(p["ring"]).area)]
        return g

    def carve(self, g, kinds=None, names=None):
        """Cut g out of existing campus surfaces."""
        out = []
        for s in self.C["surfaces"]:
            if (kinds and s["kind"] not in kinds) or (names and s.get("name") not in names) or s["kind"] == "brickring":
                out.append(s)
                continue
            f = xy(s["footprint"])
            x0, z0, x1, z1 = g.bounds
            if not s.get("tris") and (max(p[0] for p in f) < x0 or min(p[0] for p in f) > x1
                                      or max(p[1] for p in f) < z0 or min(p[1] for p in f) > z1):
                out.append(s)
                continue
            q = surf_geom(s)
            if q.intersection(g).area < 0.05:
                out.append(s)
                continue
            q = unary_union([p for p in parts(q.difference(g).buffer(0)) if p.area > 0.5])
            if q.is_empty:
                continue
            big = max(parts(q), key=lambda p: p.area)
            out.append({**s, "footprint": pts(big.exterior.coords), "tris": cut(q.simplify(0.03))})
        self.C["surfaces"] = out

    def roads_geom(self, near, pad=0.0, skip=()):
        return unary_union([way(r).buffer(road_half(r) + pad, cap_style=2) for r in self.C["roads"]
                            if r["id"] not in skip and len(r["pts"]) > 1 and way(r).distance(near) < 20])

    def paths_geom(self, near, pad=0.2, skip=()):
        return unary_union([way(p).buffer(p.get("w", 1.8) / 2 + pad, cap_style=2) for p in self.C["paths"]
                            if p["id"] not in skip and len(p["pts"]) > 1 and way(p).distance(near) < 10])

    def xing_geom(self, pad=2.5):
        return unary_union([LineString(pairs(x["pts"])).buffer(pad) for x in self.X["crossings"]
                            if x["type"] not in ("bridge", "underpass")])

    # -- emitters
    def next_id(self):
        self.nid += 1
        return self.nid

    def surface(self, kind, g, name, layer="pave", clear=True, min_area=0.5, tol=0.08, **extra):
        """Campus ground surface. Holes and multipolygons are split so `footprint` is exact."""
        out = []
        for p in simple(g.buffer(0), min_area, tol):
            s = {"kind": kind, "footprint": pts(p.exterior.coords), "name": name, "_fix": TAG, **extra}
            if len(p.exterior.coords) > 12 or p.convex_hull.area > p.area * 1.05:
                s["tris"] = cut(p)
            if kind not in PLAIN:
                s["rect"] = obb(p)
            self.layers[layer].append(s)
            out.append(p)
        g = unary_union(out) if out else Polygon()
        if clear and not g.is_empty:
            self.clear.append(g.buffer(1.0))
        return g

    def pave(self, name, g, lot=True):
        """Plain asphalt. With lot=True generated lamps stay off it."""
        g = self.surface("drive", g, name)
        if lot and not g.is_empty:
            for p in parts(g):
                if p.area > 20:
                    self.PR["parking"].append({"name": name, "ring": [[round(x, 2), round(z, 2)] for x, z in p.exterior.coords], "_fix": TAG})
            self.nolamp.append(g)
        return g

    def lot(self, G, name, g, rows, skip=None):
        """Finish a lot: asphalt, raised curbs, and no road-ribbon curbs showing inside it."""
        rows = unary_union(rows) if isinstance(rows, list) else rows
        g = unary_union([self.pave(name, g.union(rows)), rows]).buffer(0.02, join_style=2).buffer(-0.02, join_style=2)
        G.paint(ASPHALT, g.difference(rows.buffer(0.1, join_style=2)))
        G.curb(g, skip)
        return g

    def row(self, name, F, u0, u1, v0, depth=STALL_D, aisle=None, clip=None, occ=0.5, cars="cars", nocar=None, align="mid"):
        """Whole 2.7 m stalls between u0 and u1 of frame F, from the aisle edge v0 outward by `depth`.

        `aisle` is the aisle centreline (world points); it defaults to 3.5 m off the row.
        Stalls that do not fit in `clip` or overlap an earlier row are left out.
        Returns the paved geometry.
        """
        sign = 1 if depth > 0 else -1
        d = abs(depth)
        n = int((u1 - u0) / STALL_W + 1e-6)
        if n < 1:
            return Polygon()
        slack = (u1 - u0) - n * STALL_W
        u0 = u0 + (slack / 2 if align == "mid" else 0 if align == "start" else slack)
        va, vb = sorted((v0, v0 + depth))
        if aisle is None:
            aisle = [F.w(u0, v0 - sign * 3.5), F.w(u0 + n * STALL_W, v0 - sign * 3.5)]
        aisle = list(aisle.coords) if isinstance(aisle, LineString) else list(aisle)
        ok = prep(clip) if clip is not None else None
        near = F.rect(u0, va, u0 + n * STALL_W, vb)
        taken = unary_union([t for t in self.taken if t.intersects(near)])
        fits = []
        for k in range(n):
            c = F.rect(u0 + k * STALL_W, va, u0 + (k + 1) * STALL_W, vb)
            fits.append((ok is None or ok.contains(c)) and (taken.is_empty or taken.intersection(c).area < 0.3))
        out, k = [], 0
        R = rng(f"{name}{round(near.centroid.x)}{round(near.centroid.y)}")
        while k < n:
            if not fits[k]:
                k += 1
                continue
            j = k
            while j < n and fits[j]:
                j += 1
            a, b = u0 + k * STALL_W, u0 + j * STALL_W
            core = F.rect(a, va, b, vb)
            g = F.rect(a - EDGE, va, b + EDGE, vb)
            seg = LineString(aisle)
            if seg.length > (b - a) + 20:
                s0, s1 = sorted((seg.project(Point(F.w(a, v0))), seg.project(Point(F.w(b, v0)))))
                seg = substring(seg, max(0, s0 - 1), min(seg.length, s1 + 1))
            s = {"kind": "lot", "footprint": pts(g.exterior.coords), "name": name, "_fix": TAG,
                 "rect": row_rect(F, a, va), "stalls": j - k, "depth": round(d, 2), "aisle": flat(seg.coords)}
            self.layers["stall"].append(s)
            self.taken.append(core)
            self.clear.append(g.buffer(1.0))
            out.append(g)
            for (x, z), cell, yaw in stalls_of(s):
                roll, flip, col = R.random(), R.random() < 0.25, R.randrange(8)
                if roll > occ or (nocar is not None and nocar.intersects(cell)):
                    continue
                car = [round(x, 2), round(z, 2), round(yaw + (math.pi if flip else 0), 3), col]
                (self.site_cars if cars == "site" else self.cars).append(car)
            k = j
        return unary_union(out) if out else Polygon()

    def side(self, name, seq, toward, off=3.3, depth=STALL_D, chord=None, **kw):
        """Stalls beside a straight or gently curved aisle. `toward` is +1 (right of travel on screen), -1, or a compass (dx, dz)."""
        L = seq if isinstance(seq, LineString) else LineString(seq)
        n = max(1, round(L.length / chord)) if chord else 1
        out = []
        for i in range(n):
            a, b = L.interpolate(i / n, normalized=True), L.interpolate((i + 1) / n, normalized=True)
            F = Frame.along((a.x, a.y), (b.x, b.y))
            s = toward if isinstance(toward, (int, float)) else (1 if -F.uz * toward[0] + F.ux * toward[1] > 0 else -1)
            out.append(self.row(name, F, 0, a.distance(b), s * off, s * depth, aisle=[(a.x, a.y), (b.x, b.y)], **kw))
        return unary_union(out)

    def add_path(self, seq, name, w=2.0, brick=False, cls="footway", id=None):
        i = id or self.next_id()
        seq = list(seq.coords) if isinstance(seq, LineString) else list(seq)
        self.C["paths"].append({"id": i, "cls": cls, "w": w, "name": name, "_fix": TAG, "pts": pts(seq, close=False)})
        if brick:
            self.brick(i)
        self.clear.append(LineString(seq).buffer(w / 2 + 0.8))
        return i

    def cut_path(self, i, g):
        """Remove the part of path i inside g, keeping the pieces outside."""
        p = self.path(i)
        keep = [q for q in lines(way(p).difference(g)) if q.length > 1.0]
        if not keep:
            self.drop([p], "paths")
            self.brick(i, False)
            return
        keep.sort(key=lambda q: -q.length)
        p["pts"] = pts(keep[0].coords, close=False)
        for q in keep[1:]:
            self.add_path(q, p.get("name", ""), p["w"], i in self.C["brick_paths"], p["cls"])

    def brick(self, i, on=True):
        B = self.C["brick_paths"]
        if on and i not in B:
            B.append(i)
        elif not on and i in B:
            B.remove(i)

    def ground(self, name, zone, ox=0.0, oz=0.0, deg=0.0):
        G = Ground(self, name, zone, ox, oz, deg)
        self.grounds.append(G)
        return G

    def shell(self, S, bid=0, replace=False):
        if S.f:
            self.C["shells"].append({"id": bid, "replace": replace, "faces": S.f, "_fix": TAG})

    def tree(self, x, z, r=4.0, h=10.0):
        self.trees.append([round(x, 1), round(z, 1), round(r, 2), round(h, 1), round((x * 0.137 + z * 0.071) % 1, 3)])

    def lamp(self, x, z):
        self.lamps.append([round(x, 2), round(z, 2)])

    # -- walk graph
    def node(self, i):
        N = self.C["graph"]["nodes"]
        return (N[2 * i], N[2 * i + 1])

    def live(self):
        return sorted({e[k] for e in self.C["graph"]["edges"] for k in "ab"})

    def nearest(self, x, z):
        return min(self.live(), key=lambda i: math.dist(self.node(i), (x, z)))

    def add_node(self, x, z):
        N = self.C["graph"]["nodes"]
        N += [round(x, 2), round(z, 2)]
        return len(N) // 2 - 1

    def link(self, a, b, k=1.0):
        cm = max(1, round(math.dist(self.node(a), self.node(b)) * 100 * k))
        self.C["graph"]["edges"].append({"a": a, "b": b, "cm": cm})

    def chain(self, a, seq, b=None, k=1.0):
        """Link node a through new nodes to node b."""
        for p in seq:
            n = self.add_node(*p)
            self.link(a, n, k)
            a = n
        if b is not None:
            self.link(a, b, k)
        return a

    def move(self, moves):
        """moves: {node: (x, z)}. Edge costs keep their weight per metre."""
        G = self.C["graph"]
        old = {i: self.node(i) for i in moves}
        for i, (x, z) in moves.items():
            G["nodes"][2 * i], G["nodes"][2 * i + 1] = round(x, 2), round(z, 2)
        for e in G["edges"]:
            a, b = e["a"], e["b"]
            if a in old or b in old:
                d0 = math.dist(old.get(a, self.node(a)), old.get(b, self.node(b)))
                k = e["cm"] / (d0 * 100) if d0 > 0.1 else 1.0
                e["cm"] = max(1, round(math.dist(self.node(a), self.node(b)) * 100 * k))

    def crossing(self, cid, a, b, rid, note, pattern="zebra", typ="marked"):
        r = self.road(rid)
        L = way(r)
        hit = LineString([a, b]).intersection(L)
        c = (hit.x, hit.y) if hit.geom_type == "Point" else ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        s = L.project(Point(c))
        p, q = L.interpolate(max(0, s - 1)), L.interpolate(min(L.length, s + 1))
        d = unit(q.x - p.x, q.y - p.y)
        self.X["crossings"].append({"id": cid, "source": "aerial", "type": typ, "pattern": pattern,
                                    "c": [round(c[0], 2), round(c[1], 2)], "pts": flat([a, b]), "road": rid,
                                    "road_cls": r["cls"], "road_name": r["name"], "dir": [round(d[0], 4), round(d[1], 4)],
                                    "half": round(math.dist(a, b) / 2, 1), "osm": [], "seen_in": "dvrpc", "note": note,
                                    "in_graph": True, "_fix": TAG})
        self.ledger.append({"building": f"Crossing {cid} over {r['name'] or r['cls'] + ' road'} (way {rid})",
                            "image": "DVRPC 2025 ortho crop (PASDA)", "date_taken": "2025", "date_source": "aerial_year",
                            "url": "https://www.pasda.psu.edu/uci/DataSummary.aspx?dataset=3224", "local_path": "",
                            "status": "used", "why": note,
                            "notes": f"id={cid}; source=aerial; type={typ}; pattern={pattern}; centre x={c[0]:.2f} z={c[1]:.2f}; tone_areas"})

    # -- finish
    def finish(self):
        C, PR = self.C, self.PR
        S = C["surfaces"]
        first = next((i for i, s in enumerate(S) if s["kind"] not in ("forest", "grass")), 0)
        Ly = self.layers
        C["surfaces"] = S[:first] + Ly["under"] + S[first:] + Ly["pave"] + Ly["stall"] + Ly["top"]
        for G in self.grounds:
            self.S["sites"].append(G.out())
        clear = prep(unary_union(self.clear)) if self.clear else None
        nocar = prep(unary_union(self.nocar)) if self.nocar else None
        if clear:
            self.T["trees"] = [t for t in self.T["trees"] if not clear.contains(Point(t[0], t[1]))]
            self.S["trees"] = [t for t in self.S["trees"] if not clear.contains(Point(t[0], t[1]))]
        # Traced trees survive the renderer's paving test only in sites.trees.
        if self.trees:
            self.S["trees"] = self.S.get("trees", []) + self.trees
        if nocar:
            PR["cars"] = [c for c in PR["cars"] if not nocar.contains(Point(c[0], c[1]))]
        PR["cars"] += self.cars
        PR["site_cars"] += self.site_cars
        PR["lamps"] += self.lamps
        for g in self.nolamp:
            for p in parts(g.buffer(0.5).simplify(0.5)):
                if p.area > 10:
                    PR["site_zones"].append(flat(p.exterior.coords))
        C["tone_areas"] = self.info
