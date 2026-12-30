#!/usr/bin/env python3
"""Bake the traced Drosdick and church fronts and the Lancaster bridge graph.

Outlines were traced from aerial imagery in each landmark's local frame
(world = o + u*(c, s) + v*(s, -c)); sources are in refs/SOURCES.md and
data/ATTRIBUTION.md. Writes data/sites.json for web/site.js and patches
data/campus.min.json and data/props.json. Run after bake_geometry.py.
Idempotent.
"""
from __future__ import annotations

import json
import math
from collections import defaultdict
from pathlib import Path

import numpy as np
import shapely
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import substring, unary_union

ROOT = Path(__file__).resolve().parents[1]
CAMPUS, PROPS, SITES = (ROOT / "data" / n for n in ("campus.min.json", "props.json", "sites.json"))

# Material ids shared with web/gl.js and web/site.js.
LAWN, ASPHALT, CONCRETE, BRICK, BLUESTONE, BED, PAINT, PAVERS, DRIVE = 45, 46, 47, 48, 49, 50, 51, 52, 53
STONE, LIME, DARK, IRON, GRANITE = 1, 40, 16, 32, 54


class Frame:
    def __init__(self, ox, oz, deg):
        self.ox, self.oz, self.deg = ox, oz, deg
        a = math.radians(deg)
        self.c, self.s = math.cos(a), math.sin(a)

    def w(self, u, v):
        return (self.ox + u * self.c + v * self.s, self.oz + u * self.s - v * self.c)

    def l(self, x, z):
        dx, dz = x - self.ox, z - self.oz
        return (dx * self.c + dz * self.s, dx * self.s - dz * self.c)

    def geom_w(self, g):
        return affinity.affine_transform(g, [self.c, self.s, self.s, -self.c, self.ox, self.oz])

    def geom_l(self, g):
        return affinity.affine_transform(g, [self.c, self.s, self.s, -self.c,
                                             -(self.ox * self.c + self.oz * self.s),
                                             -(self.ox * self.s - self.oz * self.c)])

    def yaw(self, du, dv):
        x, z = du * self.c + dv * self.s, du * self.s - dv * self.c
        return math.atan2(x, z)


DROS = Frame(-204.56, -75.29, 58.34)
CHURCH = Frame(0.0, 0.0, 13.56)
AXIS = -1.6  # church axis in the model
LANC_BEAR = 51.28  # East Lancaster Avenue at the Ithan entrance (OSM)
LANC_ITHAN = Frame(339.32, 253.04, LANC_BEAR)


def curve(P, step=1.5):
    P = np.array(P, float)
    Q = np.vstack([P[0] * 2 - P[1], P, P[-1] * 2 - P[-2]])
    out = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]
        n = max(1, round(np.linalg.norm(c - b) / step))
        for k in range(n):
            t = k / n
            out.append(tuple(0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3)))
    out.append(tuple(P[-1]))
    return LineString(out)


def band(line, w):
    return line.buffer(w / 2, cap_style=2, join_style=1, quad_segs=4)


def offset(line, d):
    return line.offset_curve(d, quad_segs=4)


def between(line, a, b):
    """Strip between two offsets of a line (positive = left of travel)."""
    A, B = offset(line, a), offset(line, b)
    return Polygon(list(A.coords) + list(B.coords)[::-1]).buffer(0)


def sub(line, p, q):
    a, b = sorted((line.project(Point(p)), line.project(Point(q))))
    return substring(line, a, b)


def soft(g, r=1.0):
    return g.buffer(r, quad_segs=4).buffer(-2 * r, quad_segs=4).buffer(r, quad_segs=4)


def polys(g):
    if g.is_empty:
        return []
    if g.geom_type == "Polygon":
        return [g]
    return [p for q in getattr(g, "geoms", []) for p in polys(q)]


def lines(g):
    if g.is_empty:
        return []
    if g.geom_type == "LineString":
        return [g]
    if g.geom_type == "LinearRing":
        return [LineString(g.coords)]
    return [p for q in getattr(g, "geoms", []) for p in lines(q)]


def flat(coords):
    return [round(float(t), 2) for p in coords for t in p[:2]]


# Mulch beds must stay small strips (see scripts/test_planting_beds.py).
MAX_BED_M2 = 150.0


def map_poly(g, fn):
    """Map (x, z) -> (u, v) on a polygon, keeping holes."""
    shell = [fn(x, z) for x, z in g.exterior.coords]
    holes = [[fn(x, z) for x, z in h.coords] for h in g.interiors]
    return Polygon(shell, holes)


def foundation_strip(building, side="s", inset=0.2, out=1.35, max_len=55.0):
    """Mulch strip along one side of a building footprint (N/E/S/W in world xz).

    Takes the outer buffer ring on that side and keeps the longest contiguous
    piece under MAX_BED_M2 (and roughly max_len metres along the facade).
    Depth is ~1.1 m so beds read as foundation strips, not plaza slabs.
    """
    P = Polygon(xy(building["footprint"])).buffer(0)
    if P.is_empty:
        return Polygon()
    minx, minz, maxx, maxz = P.bounds
    ring = P.buffer(out).difference(P.buffer(inset))
    if side == "s":
        clip = box(minx - 4, maxz - 1.2, maxx + 4, maxz + out + 2)
    elif side == "n":
        clip = box(minx - 4, minz - out - 2, maxx + 4, minz + 1.2)
    elif side == "e":
        clip = box(maxx - 1.2, minz - 4, maxx + out + 2, maxz + 4)
    else:
        clip = box(minx - out - 2, minz - 4, minx + 1.2, maxz + 4)
    g = ring.intersection(clip)
    parts = sorted((p for p in polys(g) if p.area > 2.0), key=lambda p: -p.area)
    if not parts:
        return Polygon()
    best = parts[0]
    # Optional length trim along the long axis of the strip.
    minx, minz, maxx, maxz = best.bounds
    if side in ("s", "n") and maxx - minx > max_len:
        mid = (minx + maxx) / 2
        best = best.intersection(box(mid - max_len / 2, minz - 1, mid + max_len / 2, maxz + 1))
    elif side in ("e", "w") and maxz - minz > max_len:
        mid = (minz + maxz) / 2
        best = best.intersection(box(minx - 1, mid - max_len / 2, maxx + 1, mid + max_len / 2))
    return best if not best.is_empty else Polygon()


def site_ring_for(g, pad=12.0):
    """Axis-aligned zone that fully contains geometry g (plus pad)."""
    if g is None or g.is_empty:
        return [(-10, -10), (10, -10), (10, 10), (-10, 10)]
    minx, minz, maxx, maxz = g.bounds
    return [(minx - pad, minz - pad), (maxx + pad, minz - pad),
            (maxx + pad, maxz + pad), (minx - pad, maxz + pad)]


def along(line, s):
    a, b = line.interpolate(max(0, s - 0.5)), line.interpolate(min(line.length, s + 0.5))
    L = math.hypot(b.x - a.x, b.y - a.y) or 1
    p = line.interpolate(s)
    return (p.x, p.y), ((b.x - a.x) / L, (b.y - a.y) / L)


def obox(c, d, hl, hw):
    (x, y), (dx, dy) = c, d
    return Polygon([(x + dx * i * hl - dy * j * hw, y + dy * i * hl + dx * j * hw) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))])


class Site:
    def __init__(self, name, F, zone):
        self.name, self.F, self.zone = name, F, zone
        self.layers, self.curbs, self.walls, self.shrubs, self.boxes, self.trees = [], [], [], [], [], []
        self.lamps, self.cars, self.bins, self.planters, self.racks = [], [], [], [], []
        self.road = Polygon()
        self.clear = None  # where generated trees give way to traced ones
        self.rng = np.random.default_rng(7)

    def paint(self, m, g):
        g = g.intersection(self.zone).buffer(0)
        if not g.is_empty:
            self.layers.append((m, g))
        return g

    def walk(self, g, edge=0.35):
        self.paint(BLUESTONE, g.buffer(edge, quad_segs=3))
        self.paint(BRICK, g)

    def bed(self, g, density=0.5, kinds=(0, 0, 1), size=(0.45, 0.8)):
        # One paint call per bed polygon — do not auto-split (tests union touching pieces).
        painted = self.paint(BED, g)
        inner = painted.buffer(-0.25)
        if inner.is_empty:
            return
        x0, y0, x1, y1 = inner.bounds
        n = min(40, int(inner.area * density))
        placed, tries = 0, 0
        while placed < n and tries < max(n * 30, 1):
            tries += 1
            p = (self.rng.uniform(x0, x1), self.rng.uniform(y0, y1))
            if inner.contains(Point(p)):
                r = self.rng.uniform(*size)
                k = int(kinds[self.rng.integers(len(kinds))])
                self.shrubs += [round(p[0], 1), round(p[1], 1), round(r, 2), round(r * self.rng.uniform(0.8, 1.3), 2), k]
                placed += 1

    def curb(self, g, skip=None):
        for p in polys(g):
            for ring in [p.exterior, *p.interiors]:
                L = LineString(ring.coords).intersection(self.zone.buffer(-0.3))
                if skip is not None:
                    L = L.difference(skip)
                for q in lines(shapely.line_merge(L) if L.geom_type == "MultiLineString" else L):
                    if q.length > 1.0:
                        self.curbs.append(flat(q.simplify(0.04).segmentize(4).coords))

    def wall(self, pts, h, t=0.5, m=STONE, cap=LIME):
        self.walls.append({"p": flat(LineString(pts).segmentize(3).coords), "h": h, "t": t, "m": m, "c": cap})

    def fence(self, pts, h=1.3):
        self.walls.append({"p": flat(LineString(pts).segmentize(2.5).coords), "h": h, "t": 0.05, "m": IRON, "c": -1})

    def box(self, u, v, hu, hv, y0, y1, m):
        self.boxes += [round(t, 2) for t in (u, v, hu, hv, y0, y1)] + [m]

    def table(self, u, v):
        self.box(u, v, 0.4, 0.4, 0.70, 0.75, IRON)
        self.box(u, v, 0.04, 0.04, 0.0, 0.70, IRON)
        for du, dv in ((0.75, 0), (-0.75, 0), (0, 0.75), (0, -0.75)):
            self.box(u + du, v + dv, 0.2, 0.2, 0.42, 0.46, IRON)
            self.box(u + du, v + dv, 0.03, 0.03, 0.0, 0.42, IRON)
            if du:
                self.box(u + du * 1.27, v, 0.02, 0.2, 0.46, 0.85, IRON)
            else:
                self.box(u, v + dv * 1.27, 0.2, 0.02, 0.46, 0.85, IRON)

    def crosswalk(self, a, b, depth=2.6):
        """Continental bars: each bar runs with traffic, repeated across the road."""
        L = math.dist(a, b)
        d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        n = max(2, int(L / 1.2))
        bars = []
        for i in range(n):
            t = (i + 0.5) * L / n
            bars.append(obox((a[0] + d[0] * t, a[1] + d[1] * t), d, 0.3, depth / 2))
        self.paint(PAINT, unary_union(bars).intersection(self.road))
        return obox(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), d, L / 2 + 1.5, depth / 2 + 0.3)

    def stalls(self, line, depth, side, fill=0.5, pitch=2.7):
        """Parking stalls on one side of an aisle edge; `side` +1 left."""
        n = int(line.length / pitch)
        marks = []
        for i in range(n + 1):
            (x, y), (dx, dy) = along(line, i * pitch)
            nx, ny = -dy * side, dx * side
            marks.append(obox((x + nx * depth / 2, y + ny * depth / 2), (nx, ny), depth / 2, 0.06))
            if i < n and self.rng.random() < fill:
                (x, y), (dx, dy) = along(line, (i + 0.5) * pitch)
                nx, ny = -dy * side, dx * side
                self.cars.append([*self.pt((x + nx * depth / 2, y + ny * depth / 2)), round(self.F.yaw(nx, ny), 3), int(self.rng.integers(8))])
        self.paint(PAINT, unary_union(marks).intersection(self.road))

    def tree(self, u, v, r, h):
        self.trees.append([*self.pt((u, v)), r, h, round(float(self.rng.random()), 3)])

    def pt(self, p):
        return [round(t, 2) for t in self.F.w(*p)]

    def out(self):
        layers = []
        for m, g in self.layers:
            V, I, idx = [], [], {}
            for p in polys(g.simplify(0.04)):
                if p.area < 0.01:
                    continue
                for t in shapely.constrained_delaunay_triangles(p).geoms:
                    for q in list(t.exterior.coords)[:3]:
                        k = (round(q[0], 2), round(q[1], 2))
                        if k not in idx:
                            idx[k] = len(V) // 2
                            V += k
                        I.append(idx[k])
            if I:
                layers.append({"m": m, "v": V, "i": I})
        F = self.F
        return {"name": self.name, "frame": [F.ox, F.oz, round(F.c, 6), round(F.s, 6)],
                "zone": flat(self.zone.exterior.coords), "layers": layers, "curbs": self.curbs,
                "walls": self.walls, "shrubs": self.shrubs, "boxes": self.boxes,
                "road": [flat(p.simplify(0.1).exterior.coords) for p in polys(self.road)],
                **({"clear": flat(self.clear.exterior.coords)} if self.clear else {})}


# ---- Drosdick Hall -------------------------------------------------------

D_ROAD = [(-33.7, 66.6), (-33, 58), (-29.5, 51), (-23, 44), (-16, 38), (-9, 32.5), (-1, 28.8), (8, 27.4),
          (16, 27.3), (24, 28.4), (32, 30.4), (40, 32.8), (48, 36.2), (56, 40.6), (63, 45.2), (70, 50.6),
          (77, 56.8), (84, 63.6), (91, 70.6), (98, 77.6), (105, 84), (112, 89.3), (120, 93.8), (130, 98.8), (139.7, 104.2)]
D_AISLE = [(72.2, -49.7), (71.5, -44), (71.5, -38), (73.5, -32), (75.5, -24), (76.3, -12), (75.8, -2), (74, 7),
           (71.5, 14), (68.5, 21), (65, 28), (61, 35), (57.5, 41.5)]
D_HALF = 3.7


def drosdick():
    zone = Polygon([(-40, 62), (-24, 62), (-8, 44), (8, 34), (20, 40), (36, 58), (44, 64), (60, 70), (78, 84),
                    (96, 92), (112, 100), (122, 103), (126, 86), (108, 72), (92, 55), (90, 30), (99, -8), (96, -20),
                    (84, -40), (78, -50), (60, -46), (50, -43.5), (30, -43), (30, 14), (-20, 14), (-20, 27), (-40, 48)])
    S = Site("drosdick", DROS, zone)
    S.paint(LAWN, zone)
    road = curve(D_ROAD)
    aisle = curve(D_AISLE)

    # Planting beds.
    S.bed(Polygon([(19.5, 20.3), (37.5, 20.3), (37.5, 28), (19.5, 24)]).difference(band(road, 2 * D_HALF + 1.2)), 0.7, (0, 1, 0, 3))
    S.bed(box(2.5, 14.5, 17.5, 17.6), 0.6)
    S.bed(Polygon([(54.5, 6), (57, 6), (59.5, -4), (61.5, -14), (61.5, -24), (59.5, -30), (57, -32), (54.5, -31.5)]), 0.45, (0, 1, 3, 0), (0.5, 1.0))
    S.bed(Polygon([(51, -38.2), (58, -38.2), (61.5, -40), (61, -43), (51, -43.5)]), 0.6, (0, 1, 3))
    S.bed(box(45.5, 14.5, 50.5, 19), 0.8)
    S.bed(Polygon([(87, 20), (91, 22), (91, -18), (89.5, -18), (89.5, 0)]), 0.4)

    # Walks: brick pavers with bluestone borders.
    outer = between(sub(road, (14, 27.3), (126, 97)), D_HALF + 0.25, D_HALF + 2.6)
    inner = between(sub(road, (-32, 54), (20, 27.8)), -D_HALF - 0.25, -D_HALF - 2.6)
    front = unary_union([
        inner,
        band(LineString([(-22, 21.6), (19, 21.6)]), 2.4),
        Polygon([(-12, 20.4), (-12, 32), (2, 26), (19, 24.5), (19, 20.4)]),
        box(17.5, 12.5, 39, 20.0),                       # gallery terrace
        Polygon([(38.3, 13), (44.5, 13), (44.5, 23), (47, 26), (52, 28), (54.5, 30.5), (54, 33), (47, 29.5), (44, 28), (44, 32), (38.3, 31)]),
        band(curve([(53, 29), (56.5, 25), (59.5, 18), (61.5, 11), (63.5, 4), (65.3, -4), (65.5, -14), (64.8, -22), (62.8, -28), (60.5, -33)]), 2.1),
        box(54, 8.2, 62, 11.8), box(54, 5.6, 60.5, 8.2),  # side stair landing
        band(LineString([(61, 10), (71, 12)]), 2.4),
        box(54, -37.5, 61, -32.5), Polygon([(60, -37.5), (60, -32.5), (63, -33), (67, -38.5), (66, -41.5)]),
        band(curve([(71, 40.5), (74.5, 36), (78, 30), (81.5, 22), (84.5, 14), (87, 4), (87.8, -8), (87.5, -20), (85.5, -30), (82.5, -39), (80, -44)]), 2.1),
        band(LineString([(76, 14.5), (85, 17)]), 2.2),
        band(LineString([(73.5, -42.5), (81, -44)]), 2.4),
        band(LineString([(87.5, -23), (92, -12), (96, -5)]), 2.2),
        Polygon([(86.5, -20), (90.5, -19), (87, -30), (85, -29)]),
    ])
    tol = unary_union([
        outer,
        band(curve([(39.3, 36), (39.8, 42), (41, 48), (42, 53), (41.5, 57), (39, 60)]), 2.4),
        band(curve([(41.5, 55.5), (46, 55.3), (52, 53.8), (58, 52.3), (63, 50.8)]), 2.2),
        Polygon([(37, 57), (40, 60), (44, 57.5), (45, 55), (41, 53.5)]),
        band(LineString([(89, 70), (81, 79)]), 2.6),
    ])
    S.walk(soft(unary_union([front, tol]), 1.2))

    # Asphalt: drive, side lot and parking bays.
    lot = unary_union([
        band(aisle, 7.4),
        Polygon([(59, 27), (63, 12), (70, 14), (72, 9), (81, 11.5), (80, 14), (76.5, 16), (78, 19), (80, 21), (76, 30), (73, 34), (69, 32), (66.5, 36), (68, 41), (70, 44), (62, 42), (55, 36), (57, 31)]),
        Polygon([(65, 8), (82, 11.5), (85, 0), (85.8, -8.5), (84.5, -9), (85.8, -12), (85.5, -22), (83, -32), (80, -41), (75, -40), (66, -37), (62, -35), (63, -32), (65.5, -27), (67, -20), (67.3, -12.5), (67.3, -9), (66.5, 0)]),
    ])
    islands = unary_union([obox((70, -10.8), (1, 0), 3.6, 1.5).buffer(0.3), obox((83.5, -10.5), (1, 0), 3.2, 1.5).buffer(0.3),
                           Point(65.5, -34.8).buffer(3.2), obox((77.5, -41.5), (0.95, -0.3), 3.5, 1.3),
                           obox((66.5, 10), (0.97, 0.24), 3.2, 1.1), obox((80, 14), (0.95, 0.3), 3.2, 1.1)])
    bays = between(sub(road, (70, 50.6), (110, 88)), -D_HALF + 0.5, -D_HALF - 5.0)
    S.road = soft(unary_union([band(road, 2 * D_HALF), lot.difference(islands), bays]), 1.5).intersection(zone)
    S.paint(ASPHALT, S.road)

    S.stalls(sub(offset(aisle, -3.9), (79.5, -9), (79, 6)), 5.2, -1, 0.55)
    S.stalls(sub(offset(aisle, 3.9), (72, -9), (71, 6)), 5.2, 1, 0.35)
    S.stalls(sub(offset(aisle, -3.9), (80, -13), (77.5, -34)), 5.2, -1, 0.5)
    S.stalls(sub(offset(aisle, 3.9), (72.3, -13), (70.5, -29)), 5.2, 1, 0.4)
    S.stalls(sub(offset(aisle, -3.9), (74.5, 18), (70, 27)), 5.0, -1, 0.7)
    S.stalls(sub(offset(aisle, 3.9), (66.5, 17), (63.5, 24)), 5.0, 1, 0.5)
    S.stalls(sub(offset(road, -D_HALF), (73, 50), (112, 85)), 4.8, -1, 0.35)

    gaps = unary_union([S.crosswalk((41.3, 29.6), (39.6, 36.4)), S.crosswalk((64.3, 49.6), (68.6, 44.6)),
                        S.crosswalk((56.5, 32), (66, 37.5), 2.4), S.crosswalk((69.8, 12.2), (76, 14.4), 2.2),
                        S.crosswalk((66.5, -40.3), (74.5, -42.3), 2.2)])
    S.curb(S.road, gaps)

    # Low stone walls with pale caps.
    S.wall([(19.5, 20.2), (37.8, 20.2)], 0.35, 0.35, GRANITE, GRANITE)
    S.wall([(37.8, 20.2), (37.8, 27.5)], 0.3, 0.3, GRANITE, GRANITE)
    S.wall(list(curve([(52.5, 6.5), (56, 7.3), (59.5, 7.6)]).coords), 0.7, 0.45, DARK)
    S.wall([(30.5, -43.2), (51.3, -43.6), (51.3, -38.5)], 1.1, 0.5, DARK)
    S.wall(list(curve([(52.5, -32), (57.5, -32.2), (60.5, -30)]).coords), 0.7, 0.45, DARK)

    for u in (21, 24.5, 28.5, 32, 35.5):
        S.table(u, 17.6 if u != 28.5 else 18.2)
    for u in (23, 30.5, 34):
        S.table(u, 15.6)

    for p in [(46.5, 23.5), (37.6, 22.5), (60.5, 16.5), (63.8, 7.2), (59.5, -31.3), (62.5, -39.5), (17.8, 19.8), (43.8, 50), (58.5, 54.3), (75.5, 65.5)]:
        S.lamps.append(S.pt(p))
    S.planters.append(S.pt((45.2, 15.8)))
    S.bins.append(S.pt((40.6, 15.6)))
    for i in range(2):
        S.racks.append([*S.pt((57 + i * 1.7, 6.6)), round(S.F.yaw(0, 1), 3)])
    for t in [(49.5, 19.5, 1.2, 5), (52, 45, 1.3, 5.5), (58.5, -14, 1.3, 5.5), (56, -41, 1.2, 5), (8, 18.5, 1.2, 5)]:
        S.tree(*t)
    return S, road, aisle


# ---- St. Thomas of Villanova Church --------------------------------------

def church():
    zone = Polygon([(-58, 12), (-40, 16), (-22, 16), (-16, 8), (16, 8), (14, 22), (30, 8), (58, 8), (58, -108.6), (-58, -108.6)])
    S = Site("church", CHURCH, zone)
    S.paint(LAWN, zone)
    sh = -1.3  # aerial ridge sits ~1.3 m east of the model axis
    T = lambda pts: [(u + sh, v) for u, v in pts]
    P = lambda pts: Polygon(T(pts))
    K = lambda pts: curve(T(pts))

    # Beds along the walk and inside the curved wall.
    S.bed(box(AXIS - 4.8, -69, AXIS - 2.2, -37.6), 0.9, (0, 1, 2, 3, 0), (0.4, 0.75))
    S.bed(box(AXIS + 2.2, -69, AXIS + 4.8, -37.6), 0.9, (0, 1, 2, 3, 0), (0.4, 0.75))
    wallc = K([(9.5, -22.5), (13.5, -22), (17, -19.5), (19.5, -15.5), (20.3, -11), (19.8, -6), (18, 0), (16.5, 6)])
    S.bed(P([(9, -26), (18, -25.5), (24, -21), (26.5, -14), (25.5, -8), (21, 2), (17, 8), (16.5, 6), (20.3, -11), (17, -19.5), (9.5, -22.5)]), 0.5, (0, 1, 3))
    S.bed(P([(9, -22), (9, 2), (14, 2), (17, -6), (17.5, -14), (14, -20)]), 0.25, (0, 1))

    # Concrete drive on the west, with its teardrop island.
    west = unary_union([P([(-10, -31), (-13, -31.2), (-17, -28), (-24, -21), (-32, -14), (-42, -6), (-52, 1), (-62, 4), (-62, 10),
                           (-50, 7.5), (-44, 9), (-40, 13), (-36, 17), (-28, 17), (-22, 8), (-22, -6), (-16, -16), (-13, -25), (-10, -26.5)])])
    island = P([(-29, 9.5), (-25, 7.5), (-24, 3.5), (-26, -0.5), (-30, -2.5), (-34, -0.5), (-35.5, 3.5), (-33.5, 7.5)]).buffer(2).buffer(-2)
    west = soft(west, 1.5).difference(soft(island, 2))

    # Brick drives on the east around a round lawn island.
    east = unary_union([
        band(K([(8, -28.3), (16, -28), (24, -27), (32, -25), (38, -25)]), 4.0),
        band(K([(40, -28), (46, -20), (52, -11), (58, -3), (62, 2)]), 6.5),
        band(K([(30, -26), (31, -18), (30, -10), (26, -1), (21, 8), (16, 17), (12, 26)]), 6.0),
        band(K([(28, 1), (36, 2), (46, 2.5), (62, 2.5)]), 6.5),
        P([(26, -29.5), (30, -31), (35, -33), (38, -37), (44, -37), (46, -33), (46, -24), (40, -18), (30, -18)]),
    ])
    round_i = P([(33, -3), (40, -1.5), (47, -3), (46.5, -8), (42, -16), (38, -17), (34, -12)]).buffer(-2).buffer(2.5)
    east = soft(east, 3).difference(round_i)
    S.walk(unary_union([east, band(K([(-30, -15.5), (-40, -19.5), (-50, -22.5), (-62, -25.5)]), 2.0),
                        band(LineString(T([(45, -28), (62, -27)])), 2.2)]), 0.4)
    S.paint(DRIVE, west)

    drive = band(K([(41, -36), (41, -60), (41, -90), (41.3, -104), (41.5, -112)]), 6.0)
    drive = unary_union([drive, P([(38, -104), (44.5, -104), (48, -110), (34.5, -110)])])
    S.road = drive.intersection(zone)
    S.paint(ASPHALT, S.road)
    S.curb(west.intersection(zone))
    S.curb(S.road, box(30, -112, 50, -106))

    # Sidewalk along Lancaster and the axial walk.
    S.paint(CONCRETE, band(curve([(-62, -104), (-51, -104), (-43, -107.4), (-20, -107.6), (16, -107.2), (30, -106), (62, -105.6)]), 2.2))
    S.paint(BLUESTONE, box(AXIS - 2.2, -72, AXIS + 2.2, -36))
    S.paint(PAVERS, box(AXIS - 1.9, -72, AXIS + 1.9, -36))
    S.paint(PAVERS, box(AXIS - 10, -36.5, AXIS + 10, -21))
    # Signalized crosswalk over Lancaster Avenue west of the bridge.
    S.layers.append((PAINT, unary_union([box(-39.3, -122.6 + k * 1.2, -36.3, -122.0 + k * 1.2) for k in range(11)])))

    S.wall(list(wallc.coords), 0.9, 0.55)
    S.fence([(-58, -101.5), (-50, -101.5), (-42, -104.5), (AXIS - 3, -104.8)], 1.4)
    S.fence([(AXIS + 3, -104.8), (16, -104.3), (30, -102.5), (35.5, -102)], 1.4)
    S.fence([(45.5, -102.5), (58, -102.5)], 1.4)

    for v in (-41, -54, -66.5):
        for d in (-3.0, 3.0):
            S.lamps.append(S.pt((AXIS + d, v)))
    S.lamps.append(S.pt((4.6, -103.5)))
    S.lamps.append(S.pt((27, -22)))

    # Staggered orchard rows on both lawns, and the few larger trees around them.
    S.clear = box(-58, -108.6, 58, -20)
    for side in (-1, 1):
        for j in range(12):
            for i in range(j % 2, 5, 2):
                p = (AXIS + side * (8.5 + i * 4.6) + S.rng.uniform(-0.4, 0.4), -43 - j * 4.8 + S.rng.uniform(-0.4, 0.4))
                S.tree(p[0], p[1], round(float(S.rng.uniform(0.8, 1.15)), 2), round(float(S.rng.uniform(3.0, 3.9)), 1))
    for v in (-46, -56, -66, -76, -86, -96):
        S.tree(34.5, v, 1.4, 5.0)
        S.tree(44.8, v - 3, 1.4, 5.0)
    for t in [(-37, -31, 2.6, 8), (-31, -36, 2.2, 7), (-34, -76, 7.5, 16), (-36, -91, 3.0, 8), (39, -8, 4.5, 11)]:
        S.tree(*t)
    return S


# ---- Lancaster Avenue & Ithan Avenue main entrance -----------------------


def _roads_near(C, names, hub, radius=72.0):
    hub_p = Point(hub)
    want = set(names)
    for r in C.get("roads") or []:
        if r.get("name") not in want:
            continue
        pts = xy(r["pts"])
        if len(pts) < 2:
            continue
        line = LineString(pts)
        if line.distance(hub_p) > radius:
            continue
        yield line, float(r.get("width") or (14 if "Lancaster" in r["name"] else 8))


def lancaster_ithan(C):
    """Ithan Ave. entrance signalized intersection (sim.js hub at 339.32, 253.04)."""
    hub = (LANC_ITHAN.ox, LANC_ITHAN.oz)
    zone = Polygon([LANC_ITHAN.l(x, z) for x, z in [
        (302, 278), (316, 232), (360, 222), (378, 268), (360, 286), (318, 290),
    ]])
    S = Site("lancaster_ithan", LANC_ITHAN, zone)
    S.paint(LAWN, zone)

    lanc_loc, ith_loc = [], []
    for line, width in _roads_near(C, {"East Lancaster Avenue"}, hub):
        ll = LineString([LANC_ITHAN.l(*p) for p in line.coords])
        lanc_loc.append((ll, width))
    for line, width in _roads_near(C, {"North Ithan Avenue", "South Ithan Avenue"}, hub):
        ll = LineString([LANC_ITHAN.l(*p) for p in line.coords])
        ith_loc.append((ll, width))

    lanc_asph = unary_union([between(ll, -width / 2, width / 2) for ll, width in lanc_loc])
    ith_asph = unary_union([between(ll, -width / 2, width / 2) for ll, width in ith_loc])
    # OSM uses w=14 trunk and w=8 tertiary; lane counts per direction are UNVERIFIED.
    main_lanc = max((ll for ll, _w in lanc_loc), key=lambda g: g.length, default=LineString([(0, 0), (1, 0)]))
    median = soft(between(main_lanc, -1.15, 1.15), 0.6)
    pave = soft(unary_union([lanc_asph, ith_asph]).difference(median), 1.0).intersection(zone)
    S.road = pave
    S.paint(ASPHALT, pave)

    corners = [
        Polygon([(13, 9), (24, 6), (20, 14)]),
        Polygon([(-13, 9), (-24, 6), (-20, 14)]),
        Polygon([(13, -9), (24, -6), (20, -14)]),
        Polygon([(-13, -9), (-24, -6), (-20, -14)]),
    ]
    islands = soft(unary_union(corners), 0.8)
    S.paint(LAWN, islands)
    S.paint(LAWN, median.intersection(zone))

    walk_pad = soft(pave.buffer(3.8, join_style=2), 0.8).difference(pave.buffer(1.6, join_style=2))
    walk_pad = walk_pad.intersection(zone)
    S.paint(CONCRETE, walk_pad)

    gaps = unary_union([
        S.crosswalk((-7.2, 12.2), (7.2, 12.2), depth=2.5),
        S.crosswalk((-7.2, -12.2), (7.2, -12.2), depth=2.5),
        S.crosswalk((-12.2, -6.8), (-12.2, 6.8), depth=2.5),
        S.crosswalk((12.2, -6.8), (12.2, 6.8), depth=2.5),
    ])
    S.curb(pave, gaps)
    return S


# ---- Campus data ---------------------------------------------------------

def xy(fp):
    return [(p["x"], p["z"]) for p in fp]


def pts(coords):
    return [{"x": round(x, 2), "z": round(z, 2)} for x, z in coords]


def patch_ways(C, road, aisle, zones):
    for r in C["roads"]:
        if r["id"] == 23557435:
            P = xy(r["pts"])
            near = lambda q: min(range(len(P)), key=lambda i: math.dist(P[i], q))
            a, b = near(DROS.w(*D_ROAD[0])), near(DROS.w(*D_ROAD[-1]))
            mid = [DROS.w(*q) for q in road.simplify(0.15).coords]
            P = P[:a] + mid + P[b + 1:]
            # The drive now ends at the west edge of the church plaza.
            end = CHURCH.w(-14.5, -28.5)
            P = [q for q in P if not (CHURCH.l(*q)[0] > -15 and CHURCH.l(*q)[1] < -20)] + [end]
            r["pts"] = pts(P)
        elif r["id"] == 23764339:
            P = [q for q in xy(r["pts"]) if DROS.l(*q)[1] < -55]
            r["pts"] = pts(P + [DROS.w(*q) for q in aisle.simplify(0.15).coords])
        elif r["id"] == 27027909:
            r["pts"] = pts([CHURCH.w(40.7, -115.5), CHURCH.w(40.0, -104), CHURCH.w(39.7, -30)])
    C["roads"] = [r for r in C["roads"] if r["id"] not in (24007136, 23557500)]
    for r in C["roads"]:
        if r["id"] == 1060027517:
            P = [q for q in xy(r["pts"]) if CHURCH.l(*q)[1] > 24]
            r["pts"] = pts([CHURCH.w(13.5, 20)] + P)
        if r["id"] == 28457794:
            P = [q for q in xy(r["pts"]) if CHURCH.l(*q)[0] > 60]
            r["pts"] = pts([CHURCH.w(55, 2.5)] + P)
    drop = {691286372, 724633806, 864840014, 864840015, 27925529, 27030938, 27030946}
    out = []
    for p in C["paths"]:
        if p["id"] in drop:
            continue
        L = LineString(xy(p["pts"]))
        if p["id"] == 963925445 or L.intersection(zones).length < 0.5:
            out.append(p)
            continue
        for g in lines(L.difference(zones)):
            if g.length > 4:
                out.append(dict(p, pts=pts(g.coords)))
    C["paths"] = out
    C["plazas"] = [p for p in C["plazas"] if p["id"] != 27925528]


COMMONS = {707826025: (48.8, 199.6), 691286056: (186.1, 253.6)}
# Davis Center height comes from data/building_overrides.json (do not pin 14 m here).
HEIGHTS = {"St. Monica Hall": 15.0, "St. Katharine Hall": 15.0}


def patch_buildings(C):
    info = json.loads((ROOT / "data/building_info.json").read_text())
    for b in C["buildings"]:
        e = info.get(str(b["id"]), {})
        if b["id"] in COMMONS:
            b["name"], b["category"] = e["name"], "Residence"
            b["cx"], b["cz"] = COMMONS[b["id"]]
            b["desc"], b["sources"] = e["summary"], e["sources"]
        al = list(e.get("aliases", []))
        if b["name"].startswith("St. "):
            al += ["Saint " + b["name"][4:], "St " + b["name"][4:]]
        b.pop("aliases", None)
        if al:
            b["aliases"] = "; ".join(al)
        if b["name"] == "Greenhouse":
            b["family"] = "glass"
        if b["name"] in HEIGHTS:
            b["height"] = HEIGHTS[b["name"]]


def walk_network(C, sites=None):
    """Drawn pedestrian surface: paths, plazas, sidewalks, bridges, site hardscape.

    Road carriageways are not walkable — only a curb/sidewalk fringe — so graph
    edges that chord across lawn next to a road still count as off-walk.
    """
    segs = []
    for r in C.get("paths") or []:
        pts = r.get("pts") or []
        if len(pts) >= 2:
            half = max(2.5, float(r.get("w") or 2.0) * 0.5)
            segs.append(LineString([(p["x"], p["z"]) for p in pts]).buffer(half))
    for r in C.get("roads") or []:
        pts = r.get("pts") or []
        if len(pts) < 2:
            continue
        w = float(r.get("w") or 2.0)
        line = LineString([(p["x"], p["z"]) for p in pts])
        fringe = line.buffer(w * 0.5 + 2.0).difference(line.buffer(max(0.5, w * 0.5 - 0.4)))
        if not fringe.is_empty:
            segs.append(fringe)
    for pl in C.get("plazas") or []:
        fp = pl.get("footprint") or []
        if len(fp) >= 3:
            segs.append(Polygon([(p["x"], p["z"]) for p in fp]).buffer(0))
    for s in C.get("surfaces") or []:
        if s.get("kind") in ("brickring",) and s.get("footprint"):
            fp = s["footprint"]
            if len(fp) >= 2:
                segs.append(LineString([(p["x"], p["z"]) for p in fp]).buffer(2.5))
    # Site hardscape — exclude lawn/mulch; include asphalt drives & sidewalks painted here.
    hard = {ASPHALT, CONCRETE, BRICK, BLUESTONE, PAVERS, DRIVE}
    for s in sites or []:
        for mat, geom in s.layers:
            if mat in hard and not geom.is_empty:
                segs.append(s.F.geom_w(geom))
    # Lancaster pedestrian bridge deck.
    segs.append(LineString([CHURCH.w(-2, -198), CHURCH.w(-2, -108)]).buffer(4.0))
    return unary_union(segs) if segs else LineString()


def patch_graph(C, sites=None):
    G = C["graph"]
    N = [(G["nodes"][i], G["nodes"][i + 1]) for i in range(0, len(G["nodes"]), 2)]
    U = [CHURCH.l(*p) for p in N]
    deck = lambda i: abs(U[i][0] - (0.8 - (U[i][1] + 105) * 0.0165)) < 0.6 and -198 < U[i][1] < -108
    on_axis = lambda i: abs(U[i][0] - 1) < 2.2 and -203 < U[i][1] < -100
    lanc = unary_union([LineString(xy(r["pts"])) for r in C["roads"] if r["name"] == "East Lancaster Avenue"])
    crosswalk = LineString([CHURCH.w(-37.8, -106), CHURCH.w(-37.1, -136)]).buffer(2.0)
    interiors = []
    for b in C["buildings"]:
        if not b.get("footprint"):
            continue
        g = Polygon(xy(b["footprint"])).buffer(0).buffer(-0.75)
        if not g.is_empty:
            interiors.append((b["name"], g))
    hub_owner = {G["building_nodes"][i]: C["buildings"][i]["name"]
                 for i in range(len(C["buildings"])) if i < len(G["building_nodes"])}
    walk = walk_network(C, sites)
    keep = []
    for e in G["edges"]:
        a, b = e["a"], e["b"]
        if (deck(a) or deck(b)) and not (on_axis(a) and on_axis(b)):
            i, o = (a, b) if deck(a) else (b, a)
            # Only the mapped stairs (OSM 864840014/15) leave the deck midway.
            stair = abs(U[i][1] + 161.7) < 2 and (math.dist(U[o], (5.6, -157.2)) < 1 or math.dist(U[o], (-1.5, -162.7)) < 1)
            if not stair:
                continue
        if abs(U[a][1] + 104.4) < 1 and abs(U[a][0] - 0.8) < 1 or abs(U[b][1] + 104.4) < 1 and abs(U[b][0] - 0.8) < 1:
            o = b if abs(U[a][0] - 0.8) < 1 and abs(U[a][1] + 104.4) < 1 else a
            if abs(U[o][0] - 0.8) > 2:
                continue  # the ramp passes over the Lancaster sidewalk
        seg = LineString([N[a], N[b]])
        if -250 < U[a][0] < 300 and seg.distance(lanc) < 1.5 and not (on_axis(a) and on_axis(b)):
            if not crosswalk.contains(seg):
                continue  # no other crossing exists along this stretch
        # Block edges that cut through a building. Short OSM path clips of an
        # oversize footprint may sit in the outer shell (≤2 m inset) when they
        # stay on the drawn walk net; anything deeper is a tunnel and is dropped.
        mid = seg.interpolate(0.5, normalized=True)
        tunnel = False
        shell_hit = False
        for _name, interior in interiors:
            core = interior.buffer(-2.0)
            if (not core.is_empty) and (core.contains(mid) or seg.intersection(core).length > 2.0):
                tunnel = True
                break
            if interior.contains(mid) or seg.intersection(interior).length > 1.0:
                shell_hit = True
        if tunnel:
            continue
        if shell_hit and walk.distance(mid) > 2.0:
            continue
        # Drop extreme lawn chords (e.g. 27 m Oreo grass cut). Facade-hub stubs
        # may sit a bit off the path centerline, but only short ones — a 44 m
        # hub spur across lawn is still a shortcut.
        hub_stub = (a in hub_owner or b in hub_owner) and seg.length <= 20.0
        if not hub_stub:
            if seg.length > 25.0 and walk.distance(mid) > 10.0:
                continue
            # Any mid-edge more than PATH-class distance from walk is a grass cut.
            if seg.length > 12.0 and walk.distance(mid) > 6.0:
                continue
        keep.append(e)
    G["edges"] = keep
    adj = defaultdict(list)
    for e in keep:
        adj[e["a"]].append(e["b"])
        adj[e["b"]].append(e["a"])
    seen = {G["building_nodes"][0]}
    comp = [G["building_nodes"][0]]
    while comp:
        for v in adj[comp.pop()]:
            if v not in seen:
                seen.add(v)
                comp.append(v)
    live = sorted(seen)
    near = lambda q: min(live, key=lambda i: math.dist(N[i], q))
    doors = {"St. Thomas of Villanova Church": CHURCH.w(-1.0, -30.7), "Drosdick Hall": DROS.w(41, 20)}
    for i, b in enumerate(C["buildings"]):
        if b["name"] in doors:
            G["building_nodes"][i] = near(doors[b["name"]])
        elif G["building_nodes"][i] not in seen:
            G["building_nodes"][i] = near(N[G["building_nodes"][i]])


# ---- Extra planting beds (Falvey, Connelly, Bartley) -------------------------
# Polygons in data/traced_beds.json were digitized from georeferenced DVRPC 2025
# crops (dark mulch pixels along foundations). Mendel Field / Oreo / Bartley-west
# had no legible discrete mulch beds on those crops and are omitted.

TRACED_BEDS = Path(__file__).resolve().parents[1] / "data" / "traced_beds.json"

# id -> (site_name, dens, kinds, ledger note)
TRACED_SPEC = {
    "falvey_s": ("falvey_front", 0.12, (0, 1, 2, 3), {
        "id": "falvey_south_foundation",
        "building": "Falvey Memorial Library planting bed (south)",
        "image": "DVRPC 2025 ortho crop (PASDA) — Falvey Memorial Library / Old Falvey",
        "why": "Dark mulch strip along the south entrance apron; digitized from georeferenced 2025 crop.",
    }),
    "falvey_e": ("falvey_front", 0.10, (0, 1, 2), {
        "id": "falvey_east_foundation",
        "building": "Falvey Memorial Library planting bed (east)",
        "image": "DVRPC 2025 ortho crop (PASDA) — Falvey Memorial Library / Old Falvey",
        "why": "Dark mulch strip along the east facade between wall and walk; digitized from georeferenced 2025 crop.",
    }),
    "connelly_s": ("connelly_front", 0.12, (0, 1, 3), {
        "id": "connelly_south_foundation",
        "building": "Connelly Center planting bed (south)",
        "image": "DVRPC 2025 ortho crop (PASDA) — Connelly Center",
        "why": "Thin mulch strip on the south facade edge; digitized from georeferenced 2025 crop.",
    }),
    "connelly_w": ("connelly_front", 0.10, (0, 1), {
        "id": "connelly_west_foundation",
        "building": "Connelly Center planting bed (west)",
        "image": "DVRPC 2025 ortho crop (PASDA) — Connelly Center",
        "why": "Small mulch patch on the west plaza edge; digitized from georeferenced 2025 crop.",
    }),
    "bartley_n": ("bartley_court", 0.10, (0, 1, 2), {
        "id": "bartley_north_foundation",
        "building": "Bartley Hall planting bed (north)",
        "image": "DVRPC 2025 ortho crop (PASDA) — Bartley Hall",
        "why": "Dark mulch along the north facade corner; digitized from georeferenced 2025 crop.",
    }),
    "bartley_s": ("bartley_court", 0.10, (0, 1), {
        "id": "bartley_south_foundation",
        "building": "Bartley Hall planting bed (south)",
        "image": "DVRPC 2025 ortho crop (PASDA) — Bartley Hall",
        "why": "Small mulch strip at the south entrance edge; digitized from georeferenced 2025 crop.",
    }),
}


def bed_sites(C):
    """World-frame planting beds beyond Drosdick and the church."""
    out = []
    bed_meta = []
    traced = json.loads(TRACED_BEDS.read_text()) if TRACED_BEDS.exists() else {}
    by_site: dict[str, list] = defaultdict(list)
    for key, (site_name, dens, kinds, note) in TRACED_SPEC.items():
        row = traced.get(key)
        if not row:
            continue
        g = Polygon([(p[0], p[1]) for p in row["pts"]]).buffer(0)
        if g.is_empty or g.area <= 1 or g.area > MAX_BED_M2:
            continue
        by_site[site_name].append((g, dens, kinds, note))

    for site_name, rows in by_site.items():
        union = unary_union([g for g, *_ in rows])
        xs = [p[0] for p in site_ring_for(union, 14)]
        zs = [p[1] for p in site_ring_for(union, 14)]
        ox, oz = (min(xs) + max(xs)) / 2, (min(zs) + max(zs)) / 2
        to_l = lambda x, z: (x - ox, oz - z)
        S = Site(site_name, Frame(ox, oz, 0.0), Polygon([to_l(*p) for p in site_ring_for(union, 14)]))
        for g, dens, kinds, note in rows:
            local = map_poly(g, to_l)
            if local.is_empty or local.area <= 1:
                continue
            S.bed(local, dens, kinds)
            bed_meta.append(note)
        if any(L[0] == BED for L in S.layers):
            out.append(S)

    return out, bed_meta


def station_bridge():
    """Road-over-rail deck and pedestrian underpass at Villanova Station.

    Geometry is OSM campus-frame coordinates. web/site.js raises the draped
    Spring Mill ribbons onto this deck so the tracks stay in the rail cut.
    """
    return {
        "name": "villanova_station",
        "kind": "road_over_rail",
        "osm_road": "way/27925309",
        "osm_sidewalk": "way/40532651",
        "osm_tunnel": ["way/705834881", "way/26944744", "way/705834880"],
        "road": [-4.68, -285.20, 18.89, -300.31, 42.47, -315.42, 66.04, -330.53, 88.70, -345.05],
        "sidewalk": [-1.91, -279.94, 41.98, -306.45, 81.04, -329.95, 96.58, -339.44],
        "tunnel": [77.08, -288.05, 83.67, -283.65, 93.24, -299.22, 95.37, -302.68, 88.06, -306.34],
        "south_portal": [80.38, -285.85],
        "north_portal": [91.72, -304.51],
        "half": 5.0,
        "sidewalk_w": 1.8,
        "clearance": 5.2,
    }



def main():
    C = json.loads(CAMPUS.read_text())
    PR = json.loads(PROPS.read_text())
    D, road, aisle = drosdick()
    K = church()
    LI = lancaster_ithan(C)
    extra, bed_meta = bed_sites(C)
    sites = [D, K, LI, *extra]
    # Path/prop cleanup zones: Drosdick and church only. Extra planting sites
    # must not erase campus walkways or Adirondack chairs.
    clean_zones = unary_union([D.F.geom_w(D.zone), K.F.geom_w(K.zone)])
    patch_ways(C, road, aisle, clean_zones)
    patch_buildings(C)
    # Pass sites so Drosdick/church hardscape counts as walkable when pruning edges.
    patch_graph(C, sites)

    outside = lambda rows: [r for r in rows if not clean_zones.contains(Point(r[0], r[1]))]
    PR["cars"] = outside(PR["cars"])
    PR["site_cars"] = D.cars
    PR["lamps"] = D.lamps + K.lamps + LI.lamps
    PR["planters"] = D.planters
    PR.pop("bollards", None)
    old = {(200.0, 20.0), (270.0, 22.0), (-10.0, 32.0)}
    PR["bins"] = [r for r in outside(PR["bins"]) if tuple(r) not in old]
    PR["site_bins"] = D.bins
    PR["bike_racks"] = [r for r in outside(PR["bike_racks"]) if math.dist(r[:2], DROS.w(1.7, 17.3)) > 1]
    PR["site_racks"] = D.racks
    houses = unary_union([Polygon(xy(b["footprint"])).buffer(0) for b in C["buildings"]])
    PR["chairs"] = [r for r in outside(PR["chairs"]) if not houses.contains(Point(r))]
    PR["site_zones"] = [flat(s.F.geom_w(s.zone).exterior.coords) for s in sites]
    src = PR["sources"]
    src.pop("bollards", None)
    src["drosdick_front"] = "Traced from aerial imagery; see refs/SOURCES.md and scripts/bake_sites.py."
    src["planting_beds"] = (
        "Foundation mulch strips at Falvey, Connelly and Bartley traced from DVRPC 2025 "
        "aerials (see refs/ledger.json). Mendel Field / Oreo invented beds removed. "
        "Drosdick and church beds from ground photos."
    )
    src["lamps"] = "No OSM street lamps in the bbox. Posts at Drosdick and the church follow ground photos; the rest are spaced beside paths and roads in sim.js."
    src["chairs"] = "Movable Adirondack chairs on Mendel Field and the Riley Ellipse; positions are illustrative."
    src["planters"] = "Round planter beside the Drosdick gable door (refs/drosdick/photo_6)."
    src["site_racks"] = "Inverted-U bike racks by the Drosdick side stair (refs/drosdick/photo_5)."
    src["station_bridge"] = (
        "North Spring Mill Road (PA 320) crosses over the Keystone Corridor at "
        "Villanova Station (OSM way/27925309 bridge=yes layer=1). Platforms connect "
        "by a pedestrian tunnel under the tracks (OSM ways 705834881, 26944744, "
        "705834880)."
    )
    src["lancaster_ithan"] = (
        "Ithan Ave. Entrance signalized junction (339.32, 253.04). Lane/median/crosswalk sketch from "
        "OSM road widths + DVRPC 2025 Mullen crop; per-direction lane counts UNVERIFIED."
    )

    trees = D.trees + K.trees
    for s in extra:
        trees += s.trees
    SITES.write_text(json.dumps({"sites": [s.out() for s in sites], "trees": trees,
                                 "bed_ledger": bed_meta, "station": station_bridge()}, separators=(",", ":")))
    CAMPUS.write_text(json.dumps(C, separators=(",", ":")))
    PROPS.write_text(json.dumps(PR, separators=(",", ":")))
    print("sites", SITES.stat().st_size, "extra", len(extra), "beds", len(bed_meta),
          "edges", len(C["graph"]["edges"]), "trees", len(trees), "cars", len(D.cars),
          "chairs", len(PR["chairs"]))


if __name__ == "__main__":
    main()
