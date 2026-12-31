#!/usr/bin/env python3
"""Lancaster Avenue & Ithan Avenue signalized intersection.

Origin is OSM node 109770688 (40.0337069, -75.3393088, highway=traffic_signals).
Local frame: +u runs east along Lancaster Avenue (35.5 deg clockwise from east),
+v points toward main campus. Curbs, lane lines, crosswalks, walks and plazas
were traced on the georeferenced DVRPC 2025 orthophoto (refs/intersection/),
with sharper Google z20 imagery used to read faint markings. Signals, signs,
fences and the entrance wall follow the Sep 2024 Street View views logged in
refs/ledger.json.

Run directly to replace only this site in data/sites.json and data/props.json.
"""
from __future__ import annotations

import json
import math

import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

import bake_sites as B

OSM_NODE = 109770688
LAT, LON = 40.0337069, -75.3393088
ORIGIN, BEARING = (339.32, 253.04), 35.5
YELLOW, COBBLE = 80, 81  # extra ground materials in web/gl.js
U0, U1 = -84.0, 84.0

# Ithan axis: `a` metres northbound from the node, `b` metres to the east.
_n = math.hypot(0.422, 1.0)
IA = (0.422 / _n, 1.0 / _n)
IB = (IA[1], -IA[0])


def I(b, a):
    return (a * IA[0] + b * IB[0], a * IA[1] + b * IB[1])


def ipoly(pts):
    return Polygon([I(*p) for p in pts]).buffer(0)


def P(pts):
    return Polygon(pts).buffer(0)


def iline(pts):
    return LineString([I(*p) for p in pts])


# Cross-sections along Lancaster: u -> v of each traced line.
# West approach: north curb, WB lane line, double yellow, turn lane line, EB lane line, south curb.
WEST = {
    -90: (1.1, -2.5, -5.9, -9.3, -12.5, -16.4),
    -80: (2.4, -1.2, -4.6, -8.0, -11.3, -15.1),
    -70: (3.5, -0.1, -3.5, -6.8, -10.1, -13.9),
    -60: (4.5, 0.8, -2.4, -5.6, -9.2, -12.8),
    -52: (5.2, 1.6, -1.6, -4.9, -8.3, -12.2),
    -40: (6.1, 2.6, -0.7, -3.9, -7.3, -11.2),
    -33: (6.6, 3.0, -0.3, -3.5, -6.9, -10.7),
    -27: (6.9, 3.3, 0.0, -3.2, -6.5, -10.4),
    -20: (7.2, 3.6, 0.3, -3.0, -6.3, -10.2),
}
# East approach: north curb, WB lane line, turn lane line, double yellow, EB lane line, south curb.
EAST = {
    20: (7.7, 4.2, 0.8, -2.2, -5.6, -9.4),
    31: (7.7, 4.0, 0.6, -2.4, -5.8, -9.6),
    40: (7.4, 3.7, 0.4, -2.7, -6.0, -9.8),
    46: (7.2, 3.5, 0.2, -3.0, -6.3, -10.1),
    55: (6.7, 3.1, -0.3, -3.5, -6.8, -12.6),
    58: (6.6, 2.9, -0.5, -3.6, -7.0, -14.2),
    66: (6.1, 2.4, -1.0, -4.1, -7.5, -15.0),
    72: (5.7, 2.0, -1.4, -4.5, -7.9, -15.4),
    80: (5.0, 1.4, -2.0, -5.1, -8.5, -16.0),
    90: (4.1, 0.4, -3.0, -6.2, -9.6, -16.9),
}
EB_RIGHT = {50: -9.6, 55: -9.9, 66: -10.8, 72: -11.3, 80: -11.9, 90: -12.8}


def col(T, k, u0=None, u1=None, dv=0.0):
    us = sorted(T)
    vs = [T[u][k] for u in us]
    u0 = us[0] if u0 is None else u0
    u1 = us[-1] if u1 is None else u1
    xs = [u0, *[u for u in us if u0 < u < u1], u1]
    return [(u, float(np.interp(u, us, vs)) + dv) for u in xs]


def at(T, k, u):
    us = sorted(T)
    return float(np.interp(u, us, [T[u][k] for u in us]))


def strip(top, bot):
    return Polygon(top + bot[::-1]).buffer(0)


def stroke(pts, w=0.15):
    return B.band(pts if isinstance(pts, LineString) else LineString(pts), w)


def double_yellow(pts, gap=0.14):
    L = pts if isinstance(pts, LineString) else LineString(pts)
    return unary_union([stroke(B.offset(L, s * gap), 0.13) for s in (-1, 1)])


def place(g, c, d):
    """Move a shape drawn along +x (travel) with +y to the left."""
    g = affinity.rotate(g, math.atan2(d[1], d[0]), origin=(0, 0), use_radians=True)
    return affinity.translate(g, *c)


def arrow(c, d, turn=1):
    """Turn arrow; turn=+1 left, -1 right."""
    shaft = stroke([(-1.6, -0.2), (0.2, -0.2), (0.8, 0.0), (1.1, 0.35)], 0.24)
    head = Polygon([(0.55, 0.25), (1.75, 0.2), (1.3, 1.0)])
    g = unary_union([shaft, head])
    if turn < 0:
        g = affinity.scale(g, 1, -1, origin=(0, 0))
    return place(g, c, d)


# Stroke font for pavement legends: x across the lane, y along travel.
GLYPHS = {
    "O": [[(0.1, 0), (0.9, 0), (0.9, 1), (0.1, 1), (0.1, 0)]],
    "N": [[(0.1, 0), (0.1, 1), (0.9, 0), (0.9, 1)]],
    "L": [[(0.1, 1), (0.1, 0), (0.9, 0)]],
    "Y": [[(0.05, 1), (0.5, 0.5), (0.95, 1)], [(0.5, 0.5), (0.5, 0)]],
}


def legend(text, c, d, h=2.4, w=0.5):
    parts = []
    for i, ch in enumerate(text):
        for s in GLYPHS[ch]:
            # Driver's right is -y in the placed frame.
            parts.append(stroke([((y - 0.5) * h, -((i + x) - len(text) / 2) * w) for x, y in s], 0.11))
    return place(unary_union(parts), c, d)


# Skewed continental crosswalks: (start, end, direction of traffic).
CROSSWALKS = {
    "west": ((-19.6, -11.2), (-5.0, 7.6), (1.0, 0.0)),
    "east": ((10.0, -8.6), (19.6, 8.0), (1.0, 0.0)),
    # North Ithan: ends sit on the recentered curb lines (b≈±5 at a≈12).
    "north": (I(-5.0, 12), I(5.5, 12), IA),
    "south": ((-16.6, -15.4), (-1.4, -17.2), IA),
}


def crosswalk(a, b, t, depth=2.9, pitch=1.22):
    n = math.hypot(*t)
    t = (t[0] / n, t[1] / n)
    L = math.dist(a, b)
    d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    across = abs(d[0] * t[1] - d[1] * t[0])
    k = max(2, round(L * across / pitch))
    bars = [B.obox((a[0] + (b[0] - a[0]) * (i + 0.5) / k, a[1] + (b[1] - a[1]) * (i + 0.5) / k), t, depth / 2, 0.3)
            for i in range(k)]
    h = depth / 2 + 0.4
    ext = [(a[0] - d[0] * 2.5, a[1] - d[1] * 2.5), (b[0] + d[0] * 2.5, b[1] + d[1] * 2.5)]
    gap = Polygon([(p[0] + t[0] * s * h, p[1] + t[1] * s * h) for p, s in ((ext[0], -1), (ext[1], -1), (ext[1], 1), (ext[0], 1))])
    return unary_union(bars), gap.buffer(0.8)


def lanc_dir(T, k, u, s=1):
    dv = (at(T, k, u + 2) - at(T, k, u - 2)) / 4
    n = math.hypot(1, dv)
    return (s / n, s * dv / n)


def mid(T, k, u):
    return (u, (at(T, k, u) + at(T, k + 1, u)) / 2)


def build(C):
    FRAME = B.Frame(*ORIGIN, BEARING)
    zone = P([(U0, 12), (-40, 16), (-34, 30), (-30, 50), (36, 50), (40, 30), (U1, 26),
                    (U1, -22), (60, -22), (20, -30), (4, -52), (-44, -52), (-72, -30), (U0, -26)])
    S = B.Site("lancaster_ithan", FRAME, zone)
    houses = unary_union([FRAME.geom_l(P(B.xy(b["footprint"]))) for b in C["buildings"]
                          if len(b.get("footprint") or []) > 2 and math.dist((b["cx"], b["cz"]), (FRAME.ox, FRAME.oz)) < 260])

    # ---- carriageway -------------------------------------------------------
    north = col(WEST, 0) + [(-8, 7.6), (10, 7.8)] + col(EAST, 0)
    south = col(WEST, 5) + [(-10, -10.0), (8, -9.4)] + col(EAST, 5)
    lanc = strip(north, south)
    # North Ithan: OSM/DVRPC centreline is IA (b=0). The previous pad sat ~2.5 m east of
    # that axis; keep a ~10 m carriageway (±5 m) that flares only near Lancaster for the
    # southbound left-turn pocket.
    ith_n = ipoly([(-5.0, 0), (-5.0, 80), (5.2, 80), (5.4, 50), (5.8, 35), (6.5, 25), (7.5, 16), (9.0, 8), (9.5, 0)])
    ith_s = ipoly([(-11, 0), (-9.5, -14), (-7.6, -22), (-7.0, -27), (-5.6, -38), (-5.6, -80), (5.8, -80), (6.2, -22), (6.6, -12), (8, 0)])
    # Service drive (OSM way 23557440) leaving North Ithan to the west.
    drive_line = B.curve([I(0, 28), I(-8, 28.3), (-13.4, 34.6), (-38.8, 43.9), (-60, 51.8)])
    drive = unary_union([B.band(drive_line, 6.0), ipoly([(-5, 23.5), (-5, 33.5), (-7.5, 31.3), (-7.5, 25.3)])])
    core = unary_union([lanc, ith_n, ith_s])
    # Corner radii differ: tight on the acute corners, wide on the obtuse ones.
    for c, r in (((-5, 9), 6.5), ((14, 9), 3.0), ((-17, -11), 3.5), ((2, -11), 8.5)):
        core = unary_union([core, core.buffer(r, quad_segs=8).buffer(-r, quad_segs=8).intersection(Point(c).buffer(16))])
    road = unary_union([core, drive]).buffer(0.05).buffer(-0.05)
    S.road = road.intersection(zone)
    S.paint(B.LAWN, zone)
    S.paint(B.ASPHALT, S.road)

    # ---- sidewalks, verges and plazas --------------------------------------
    # North side: ~1.7 m grass verge between curb and a 1.7 m walk.
    walk_nw = strip(col(WEST, 0, dv=3.4), col(WEST, 0, dv=1.7))
    walk_nw = unary_union([walk_nw, box(-21, 8.9, -10, 10.7)])
    ne_bot = [(32, 7.6), (36, 8.6)] + col(EAST, 0, 40, dv=1.7)
    ne_top = [(32, 10.8), (36, 10.7)] + col(EAST, 0, 40, dv=3.4)
    walk_ne = strip(ne_top, ne_bot)
    # Campus entrance plaza around the curved Villanova University wall.
    plaza_nw = P([(-11.5, 7), (-11.2, 14), (-11.8, 22), (-12.5, 28), (-13, 32), (-6, 32), I(-5, 26), I(-5, 8)])
    cobble = ipoly([(-5.2, 14.5), (-5.2, 23.5), (-7.2, 24.0), (-7.4, 15.5)])
    walk_n = unary_union([ipoly([(-5.5, 30), (-5.5, 80), (-7.6, 80), (-7.6, 30)]),
                          B.band(B.curve([I(-6.5, 33), (6, 39), (-4.5, 52)]), 2.6),
                          B.band(B.curve([(-13, 29.6), (-38.8, 39.2), (-60, 47.1)]), 2.4)])
    # Northeast plaza and the broad walk in front of Jake Nevin Field House.
    plaza_ne = unary_union([
        P([(I(5.5, 14)), (18, 7.5), (34, 7.5), (34, 11), (40, 18), (40, 26), I(5.5, 33)]),
        P([(36, 18.5), (50, 16.8), (70, 14.6), (90, 12.4), (90, 22.5), (70, 24.5), (50, 26.3), (36, 27.5)]),
        ipoly([(5.5, 30), (6.5, 30), (8.8, 36), (9.0, 80), (6.6, 80), (6.6, 36)]),
    ])
    island_ne = B.soft(P([(27.5, 18.5), (29, 14), (33, 10.9), (40, 10.9), (90, 7.6), (90, 12.4), (70, 14.6),
                                (50, 16.8), (40, 18.2), (32, 19.8)]), 1.2)
    plaza_ne = plaza_ne.difference(island_ne).difference(strip([(33, 7.0), (90, 3)], [(33, 7.6), (36, 8.6)] + col(EAST, 0, 40, dv=1.7)))
    plaza_ne = plaza_ne.difference(strip([(40, 9.2), (90, 5.8)], [(40, 10.9), (90, 7.6)]))
    # Commons plaza on the southwest corner.
    ring_c = (-44.6, -29.3)
    lawn_sw = B.soft(P([(-27.5, -21.2), (-24.5, -22.5), (-22.3, -26), (-22.6, -31), (-25, -37), (-31, -48),
                              (-34, -55), (-43, -55), (-40, -45), (-34.5, -33), (-31, -24)]), 2.0)
    plaza_sw = unary_union([
        P([(-25.5, -10.3), (-14, -10), I(-5, -60), I(-9.2, -60), (-42, -50), (-52, -40), (-62, -32), (-74, -27),
                 (-74, -25), (-60, -24.5), (-50, -21.5), (-40, -18.3), (-30, -15.3), (-25, -14)]),
    ]).difference(lawn_sw)
    verge_sw = ipoly([(-9, -26.5), (-5, -38), (-5, -80), (-7.2, -80), (-7.2, -38), (-8.6, -27)])
    plaza_sw = plaza_sw.difference(verge_sw)
    # Mullen Center plaza on the southeast corner.
    plaza_se = unary_union([
        P([I(5, -10), (33, -9), (33, -14.5), (45, -22), (20, -40), I(5, -80)]),
        ipoly([(5, -40), (10, -40), (10, -80), (5, -80)]),
        B.band(B.curve([(32, -15.5), (40, -15.2), (46, -16), (52, -18.5)]), 2.4),
        box(39.6, -20, 42.2, -9.5),
    ])
    for g in (walk_nw, walk_ne, walk_n):
        S.paint(B.CONCRETE, g.difference(S.road))
    for g in (plaza_nw, plaza_ne, plaza_sw, plaza_se):
        S.paint(B.PAVERS, g.difference(S.road))
    S.paint(COBBLE, cobble.difference(S.road))

    # ---- planting ------------------------------------------------------------
    wall_pts = list(B.curve([(-9.6, 16.4), (-6.8, 16.6), (-4.2, 17.8), (-2.6, 19.8), (-2.2, 21.4)], 1.0).coords)
    S.bed(P(wall_pts + [(-4.5, 22.5), (-8, 21.5), (-10.5, 18.5)]).buffer(0), 0.6, (0, 2))
    S.bed(B.between(LineString(wall_pts), -1.5, -0.35), 3.0, (4,), (0.35, 0.5))
    S.bed(B.soft(P([(-34, -11.6), (-26.5, -11.3), (-26.5, -14.0), (-34, -16.0)]), 0.5), 0.8, (0, 0, 3), (0.5, 0.8))
    S.bed(island_ne.intersection(box(26, 10, 34.5, 21)).buffer(-0.2), 0.5, (0, 1, 3))
    S.bed(Point(ring_c).buffer(4.6, quad_segs=8), 0.5, (0, 1, 2))
    S.bed(strip([(-70, -16.5), (-52, -15.5), (-50, -15.5)], [(-70, -22), (-60, -22.5), (-50, -20)]).buffer(0)
          .intersection(box(-70, -30, -50, 0)), 0.35, (0, 1, 3))
    S.bed(B.soft(P([(-30, -27), (-26, -26), (-25.5, -32), (-30, -40), (-36, -42), (-34, -35)]), 1.0), 0.3, (0, 1, 3))
    S.bed(box(33, -13.8, 38.6, -10.2), 0.5, (0, 1))
    S.bed(P([(43, -10.4), (52, -11.8), (52, -16.5), (46, -14.6), (43, -14)]), 0.5, (0, 1))

    # ---- markings ------------------------------------------------------------
    white, yellow, gaps = [], [], []
    for a, b, t in CROSSWALKS.values():
        bars, gap = crosswalk(a, b, t)
        white.append(bars)
        gaps.append(gap)

    # West approach (eastbound: left turn + two through lanes).
    yellow.append(double_yellow(col(WEST, 2, u1=-22.8)))
    white += [stroke(col(WEST, 1, u1=-21)), stroke(col(WEST, 3, u1=-22.8)), stroke(col(WEST, 4, u1=-23.4)),
              stroke(col(WEST, 0, u1=-21, dv=-0.45)), stroke(col(WEST, 5, u1=-23.6, dv=0.5))]
    white += [stroke([(-22.8, at(WEST, 2, -22.8) - 0.2), (-22.8, at(WEST, 4, -22.8))], 0.6),
              stroke([(-23.5, at(WEST, 4, -23.5)), (-23.5, at(WEST, 5, -23.5) + 0.5)], 0.6)]
    white += [arrow(mid(WEST, 2, -43.5), lanc_dir(WEST, 2, -43.5)), legend("ONLY", mid(WEST, 2, -56), lanc_dir(WEST, 2, -56))]

    # East approach (westbound: left turn + two through lanes; eastbound right-turn lane opens past u=50).
    yellow.append(double_yellow(col(EAST, 3, 30.0)))
    white += [stroke(col(EAST, 1, 27.0)), stroke(col(EAST, 2, 27.0)), stroke(col(EAST, 4, 28.5)),
              stroke(col(EAST, 0, 27.5, dv=-0.45)), stroke(col(EAST, 5, 28.5, dv=0.5))]
    white += [stroke([(27.0, at(EAST, 0, 27) - 0.45), (27.0, at(EAST, 2, 27))], 0.6),
              stroke([(30.0, at(EAST, 2, 30)), (30.0, at(EAST, 3, 30) + 0.2)], 0.6)]
    white += [arrow(mid(EAST, 2, 50), lanc_dir(EAST, 2, 50, -1)), legend("ONLY", mid(EAST, 2, 63), lanc_dir(EAST, 2, 63, -1))]
    right = sorted(EB_RIGHT.items())
    white.append(stroke(right))
    white.append(legend("ONLY", (67.3, -13.0), lanc_dir(EAST, 4, 67.3)))
    white.append(arrow((79.5, -14.0), lanc_dir(EAST, 4, 79.5), -1))

    # North Ithan (southbound: left turn + one lane), centreline on IA (b=0).
    south_d = (-IA[0], -IA[1])
    yellow.append(double_yellow(iline([(0.0, 28.6), (0.0, 70)])))
    white += [stroke(iline([(2.2, 14.5), (2.2, 70)])), stroke(iline([(0.0, 28.6), (0.0, 17)])),
              stroke(iline([(0.0, 28.6), (2.2, 28.6)]), 0.6), stroke(iline([(-4.5, 14.6), (0.0, 14.6)]), 0.6)]
    # South Ithan (northbound: left turn + one lane).
    yellow.append(double_yellow(iline([(-1.6, -31), (-2.0, -45), (-2.0, -70)])))
    white += [stroke(iline([(2.3, -20.6), (2.1, -33), (1.8, -70)])), stroke(iline([(-1.6, -31), (-1.6, -33)])),
              stroke(iline([(-1.6, -33.1), (2.1, -33.1)]), 0.6), stroke(iline([(2.3, -20.6), (5.9, -20.6)]), 0.6)]
    S.paint(B.PAINT, unary_union(white).intersection(S.road))
    S.paint(YELLOW, unary_union(yellow).intersection(S.road))
    S.curb(S.road, unary_union(gaps))

    # ---- walls, fences, furniture ---------------------------------------------
    S.wall(wall_pts, 1.75, 0.7, B.STONE, B.LIME)
    # Low inscribed wall beside the Mullen corner pole.
    S.wall([(12.6, -11.6), (17.5, -11.2)], 0.75, 0.5, B.LIME, B.LIME)
    ring = [(ring_c[0] + 5.0 * math.cos(t), ring_c[1] + 5.0 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 25)]
    S.wall(ring, 0.5, 0.45, 4, B.LIME)
    S.fence(col(WEST, 0, U0 + 0.5, -20, dv=5.6) + [(-12.5, 13.2), (-12.2, 22), (-13.2, 30)], 1.5)
    S.fence([(34, 12.6), (40, 12.6)] + col(EAST, 0, 46, U1 - 0.5, dv=5.2), 1.5)
    S.fence(col(WEST, 5, U0 + 0.5, -34.5, dv=-1.8), 1.5)

    banners = []
    for T, us in ((WEST, (-78, -61, -45, -24)), (EAST, (38, 57, 78))):
        for u in us:
            p = (u, at(T, 0, u) + 4.4)
            S.lamps.append(S.pt(p))
            banners.append([round(p[0], 2), round(p[1], 2)])
    for p in ((-31, -17.5), (-55, -24), (-24.5, -36), (13, -12.5), (6, -22), (I(7.5, -40)), (I(-6.5, 40))):
        S.lamps.append(S.pt(p))

    for t in [(-24, 18, 4.5, 11), (-17, 20, 4.0, 10), (-19, 28, 4.5, 11), (-28, 25, 5, 12), (-31, 32, 5, 12),
              (-36, 27, 5, 12), (-8, 44, 5, 12), (-1, 39.5, 3.5, 9), (-22, 46, 5, 13), (-12, 50, 5, 13), (-34, 21, 4, 10),
              (-52, 26, 6, 14), (-66, 28, 6, 14), (-80, 22, 6, 14), (2, 52, 5, 12), (-44.6, -29.3, 3.6, 8), (-29, -31, 3.2, 8), (-33, -40, 3.0, 8),
              (-44, -16.5, 3.0, 8), (-56, -18.5, 3.0, 8), (-68, -19.5, 3.0, 8), (52.5, 13.5, 2.4, 7), (40.5, 15, 2.2, 6.5),
              (30, 36, 4.5, 11), (36, 17, 2.5, 7), (54, -15, 2.0, 6), (24, 42, 4, 10), (36, 30, 3, 8), (2, -40, 2.5, 7), (26, -16, 2.2, 6)]:
        if not S.road.buffer(1).contains(Point(t[:2])):
            S.tree(*t)
    S.clear = box(-40, -52, 60, 52).intersection(zone)

    # ---- signals ---------------------------------------------------------------
    # Mast arms: pole, arm tip, facing of the heads, and fittings along the arm
    # (fraction from pole to tip, kind). "back" heads face the other way.
    E_, W_, N_, S_ = (1, 0), (-1, 0), IA, south_d
    lanc_fit = [[0.95, "dog"], [0.86, "yield"], [0.60, "head"], [0.52, "ntor"], [0.30, "blade"]]
    ith_fit = [[0.98, "back"], [0.88, "head"], [0.78, "ntor"], [0.66, "head"], [0.32, "blade"]]
    masts = [
        # Eastbound Lancaster: pole on the Mullen corner, arm north.
        {"p": (10.6, -11.0), "t": (10.6, -0.8), "f": W_, "fit": lanc_fit, "lit": "g", "name": "Ithan Ave", "mast": 1},
        # Westbound Lancaster: pole on the campus corner, arm south.
        {"p": (-12.2, 8.5), "t": (-12.2, -1.8), "f": E_, "fit": lanc_fit, "lit": "g", "name": "Ithan Ave", "border": 1},
        # Northbound Ithan: pole on the northeast corner (east of the recentered curb).
        {"p": I(6.8, 19.5), "t": I(0.0, 21.5), "f": S_, "fit": ith_fit, "lit": "r", "name": "Lancaster Ave"},
        # Southbound Ithan: pole on the Commons corner.
        {"p": I(-9.6, -22.0), "t": I(0.6, -23.5), "f": N_, "fit": ith_fit, "lit": "r", "name": "Lancaster Ave"},
    ]
    S.box(11.6, -12.0, 0.4, 0.3, 0, 1.5, 41)  # signal cabinet
    peds = []
    for (a, b, t) in CROSSWALKS.values():
        L = math.dist(a, b)
        d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        n = math.hypot(*t)
        t = (t[0] / n, t[1] / n)
        for p, s in ((a, -1), (b, 1)):
            q = (p[0] + t[0] * 2.2, p[1] + t[1] * 2.2)
            for _ in range(40):
                if S.road.distance(Point(q)) > 0.9:
                    break
                q = (q[0] + d[0] * s * 0.3, q[1] + d[1] * s * 0.3)
            # Heads near a mast pole hang on that pole.
            pole = min((m["p"] for m in masts), key=lambda c: math.dist(c, q))
            on_pole = math.dist(pole, q) < 9
            near = [(r[0], r[1]) for r in peds if math.dist(r[:2], q) < 6]
            if on_pole or near:
                q = pole if on_pole else near[0]
            peds.append([round(q[0], 2), round(q[1], 2), round(-d[0] * s, 3), round(-d[1] * s, 3), int(on_pole)])
    r2 = lambda p: [round(float(v), 3) for v in p]
    S.extra = {
        "signals": [{**m, "p": r2(m["p"]), "t": r2(m["t"]), "f": r2(m["f"])} for m in masts],
        "entrance": B.flat(wall_pts),
        "banners": banners,
        "peds": peds,
        # Roadside regulatory signs: u, v, facing.
        "signs": [[*r2(I(7.2, -24)), *r2(S_)], [*r2(I(-9.0, -27)), *r2(N_)]],
        "crosswalks": {k: [r2(a), r2(b)] for k, (a, b, _t) in CROSSWALKS.items()},
    }
    return S


SOURCE = (
    "Lancaster Ave & Ithan Ave, OSM node 109770688 (40.0337069, -75.3393088). Curbs, five-lane approaches with "
    "left-turn lanes, four skewed crosswalks, verges and plazas traced on the DVRPC 2025 orthophoto; signals, "
    "signs, fences and entrance wall from Sep 2024 Street View (refs/ledger.json). The centerline is a double "
    "yellow line; no raised or hatched median exists here."
)


def main():
    C = json.loads(B.CAMPUS.read_text())
    PR = json.loads(B.PROPS.read_text())
    D = json.loads(B.SITES.read_text())
    S = build(C)
    i = next(k for k, s in enumerate(D["sites"]) if s["name"] == S.name)
    D["sites"][i] = S.out()
    zone = S.F.geom_w(S.zone)
    keep = lambda rows: [r for r in rows if not zone.contains(Point(r[0], r[1]))]
    D["trees"] = keep(D["trees"]) + S.trees
    PR["lamps"] = keep(PR["lamps"]) + S.lamps
    PR["site_zones"][i] = B.flat(zone.exterior.coords)
    PR["sources"]["lancaster_ithan"] = SOURCE
    B.SITES.write_text(json.dumps(D, separators=(",", ":")))
    B.PROPS.write_text(json.dumps(PR, separators=(",", ":")))
    print("lancaster_ithan:", len(S.layers), "layers,", len(S.trees), "trees,", len(S.lamps), "lamps")


if __name__ == "__main__":
    main()
