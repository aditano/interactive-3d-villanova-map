"""Area I: parking around the Commons, measured on DVRPC 2025.

Three lots show in Tone's view (ref 7):
  * the drive behind the Commons halls along the light-rail line: separate
    bays of perpendicular stalls split by planted islands and walled
    enclosures, on the rail side throughout and on both sides in the east;
  * the two-aisle lot west of the pedestrian bridge;
  * the small lot at the foot of the bridge stairs, south of the tracks.
"""
from __future__ import annotations

from tone_areas.common import *  # noqa: F403

DRIVE_ID = 728351484
DRIVE_NAME = "Commons drive stalls"
LOT_NAME = "Commons west lot"
STAIR_NAME = "Bridge stairs lot"

# Arc length from the west end of the drive; v is metres south of its centreline.
NORTH_EDGE, SOUTH_EDGE = -4.2, 2.7
SOUTH_BAYS = [(1.0, 28.2), (43.0, 70.2), (74.0, 95.8), (115.0, 134.0), (137.0, 164.2), (167.0, 186.0),
              (207.5, 251.0)]
NORTH_BAYS = [(167.5, 181.2), (184.8, 206.6), (210.5, 213.4), (225.5, 252.7)]
ENCLOSURES = [(38.0, 7.0), (100.5, 7.2), (110.5, 6.0), (197.0, 8.0), (259.5, 6.8)]
# Sidewalk centreline north of the drive.
WALK = [(0, -5.5), (40, -5.5), (60, -5.4), (80, -5.7), (110, -6.0), (140, -6.2), (148, -8.0), (156, -11.3),
        (268, -11.3), (276, -9.4)]

LOT = Frame.deg(-61.3, 153.1, 12.35)
STAIR = Frame.deg(-47.6, 237.3, 7.76)


class Along:
    def __init__(self, L):
        self.L = L

    def at(self, s, v=0.0):
        (x, z), (dx, dz) = bs.along(self.L, min(max(s, 0), self.L.length))
        return (x - dz * v, z + dx * v)

    def sv(self, p):
        s = self.L.project(Point(p))
        (x, z), (dx, dz) = bs.along(self.L, s)
        return s, -(p[0] - x) * dz + (p[1] - z) * dx

    def line(self, s0, s1, v, step=4.0):
        n = max(1, round((s1 - s0) / step))
        return [self.at(s0 + (s1 - s0) * k / n, v(s0 + (s1 - s0) * k / n) if callable(v) else v) for k in range(n + 1)]

    def band(self, s0, s1, v0, v1):
        return poly(self.line(s0, s1, v0) + self.line(s0, s1, v1)[::-1])


def walk_v(s):
    for (a, va), (b, vb) in zip(WALK, WALK[1:]):
        if s <= b:
            return va + (vb - va) * max(0.0, (s - a) / (b - a))
    return WALK[-1][1]


def drive(cx):
    cx.drop_named(DRIVE_NAME)
    A = Along(LineString(xy(cx.road(DRIVE_ID)["pts"])[::-1]))
    L = A.L

    # Put the sidewalk on its real line, clear of the asphalt.
    def fit(p):
        s, v = A.sv(p)
        if 0 <= s <= 272 and L.distance(Point(p)) < 12 and -12.5 < v < -3 and (s > 150 or v > -7):
            return A.at(s, walk_v(s))
        return p

    for i in (864840016, 864843261, 864843257, 864843259, 864843260, 864843268):
        p = cx.path(i)
        q = [fit(t) for t in xy(p["pts"])]
        if i == 864843261:
            q = [q[0], *A.line(152, 128, walk_v), q[-1]]
        if i == 864843259:
            q = [A.at(220.4, NORTH_EDGE), *q[1:]]
        p["pts"] = pts(q, close=False)
    cx.move({i: fit(cx.node(i)) for i in cx.live() if L.distance(Point(cx.node(i))) < 12 and fit(cx.node(i)) != cx.node(i)})

    rows, pave = [], [A.band(0, 276, NORTH_EDGE, SOUTH_EDGE), L.buffer(3.0)]
    kinks = [L.project(Point(p)) for p in L.simplify(0.3).coords]

    def bay(a, b, edge, d):
        cuts = [a, *[k for k in kinks if a + 6 < k < b - 6], b]
        for s0, s1 in zip(cuts, cuts[1:]):
            p, q = A.at(s0), A.at(s1)
            F = Frame.along(p, q)
            n = math.dist(p, q)
            g = cx.row(DRIVE_NAME, F, 0, n, edge, d, aisle=[p, q], occ=0.7)
            rows.append(g)
            pave.append(g.buffer(0.3, join_style=2).union(F.rect(0, edge - math.copysign(1, d), n, edge + math.copysign(0.5, d))))

    for a, b in SOUTH_BAYS:
        bay(a, b, SOUTH_EDGE, STALL_D)
    for a, b in NORTH_BAYS:
        bay(a, b, NORTH_EDGE, -STALL_D)
    # Service apron north of the drive at mid length.
    pave.append(A.band(140, 148, -9.5, NORTH_EDGE + 0.5))
    g = soft(unary_union(pave), 0.7).difference(cx.bld.buffer(0.5))

    zone = A.band(0, 280, -16, 14).union(L.buffer(16, cap_style=2)).buffer(3)
    G = cx.ground("commons_drive", zone)
    walk = A.band(0, 274, lambda s: walk_v(s) - 1.1, lambda s: walk_v(s) + 1.1)
    walk = walk.difference(cx.bld.buffer(0.2)).difference(g)
    cx.carve(unary_union([g, A.band(150, 268, -10.2, 0)]), names=("Commons courtyard paving", "Commons courtyard beds"))
    g = cx.lot(G, DRIVE_NAME, g, rows, skip=unary_union([A.band(0, 0.6, -8, 12).buffer(0.5), A.band(274, 298, -12, 12),
                                                         A.band(218.5, 222.3, -6, -3), A.band(139, 149, -11, -8)]))
    G.paint(CONCRETE, walk)
    G.paint(CONCRETE, A.band(218.9, 221.9, -11, NORTH_EDGE))

    clear = g.buffer(0.5)
    for a, v in ENCLOSURES:
        c = A.at(a, v)
        _, (dx, dz) = bs.along(L, a)
        t = unit(dx - dz, dz + dx)
        ring = list(bs.obox(c, t, 2.0, 1.7).exterior.coords)
        G.paint(CONCRETE, poly(ring).buffer(0.3))
        G.wall(ring[1:] + [ring[1]], 1.8, 0.25, STONE, LIME)
        G.paint(CONCRETE, band([A.at(a, SOUTH_EDGE - 0.2), c], 2.4).difference(g))
        clear = clear.union(poly(ring).buffer(1.0)).union(band([A.at(a, SOUTH_EDGE), c], 3))

    for (_, a), (b, _) in zip(SOUTH_BAYS, SOUTH_BAYS[1:]):
        if b - a > 2.5:
            for s0 in range(int(a), int(b), 12):
                isl = A.band(s0 + 0.3, min(b, s0 + 11.5), SOUTH_EDGE + 0.6, SOUTH_EDGE + 5.8).difference(clear)
                G.bed(isl, 0.35, (0, 0, 1))
    for a, b in ((181.2, 184.8), (206.6, 210.5), (213.4, 218.4), (222.4, 225.5)):
        G.bed(A.band(a, b, -9.8, NORTH_EDGE - 0.5).difference(clear), 0.5, (0, 1))
    # Planting between the walk and the halls, and the hedge along the rail side.
    for s0 in range(4, 136, 22):
        G.bed(A.band(s0, s0 + 16, lambda s: walk_v(s) - 3.0, lambda s: walk_v(s) - 1.3)
              .difference(cx.bld.buffer(0.2)).difference(cx.paths_geom(zone, 0.4)), 0.4, (0, 1))
    for s in range(3, 262, 3):
        G.shrub(*A.at(s, 9.6), 0.8, 0, 1.2)
    for s, v in ((31.5, 6.5), (72, 7.5), (105.5, 9.5), (135.5, 8.0), (165.6, 8.0), (190.5, 6.5), (203, 6.5),
                 (254, 7.5), (266, 6.5), (215.8, -7.5), (183, -8.0), (100, -9.0), (112, -9.5), (130, -9.5), (30, -10)):
        p = A.at(s, v)
        if not g.buffer(0.8).contains(Point(p)) and cx.bld.distance(Point(p)) > 2:
            cx.tree(*p, 2.6, 7.0)
    for s in (12, 40, 70, 100, 128, 158, 190, 216, 240, 264):
        cx.lamp(*A.at(s, walk_v(s) - 1.5))
    cx.nolamp.append(A.band(0, 276, -13, 10))
    return {"drive_bays": len(SOUTH_BAYS) + len(NORTH_BAYS)}


def west_lot(cx):
    F = LOT
    cx.drop_lot(F.w(0, 0))
    M, h = -0.8, 3.1
    W, E = M - STALL_D - h, M + STALL_D + h
    r = cx.road(864840009)
    head = xy(r["pts"])[:2]
    r["pts"] = pts([*head, F.w(W, 18.6), F.w(W, -19.2), F.w(E, -19.2), F.w(E, 18.6), F.w(W, 18.6)], close=False)

    # Rows run north-south, so turn the frame a quarter: u runs south, v runs west.
    R = Frame(F.cx, F.cz, -F.uz, F.ux)
    west, east = [F.w(W, -20), F.w(W, 20)], [F.w(E, -20), F.w(E, 20)]
    front = [F.w(-20, 33.8), F.w(24, 33.8)]
    rows = [cx.row(LOT_NAME, R, -22.6, 20.7, -(W - h), STALL_D, aisle=west, occ=0.8),
            cx.row(LOT_NAME, R, -22.6, 20.7, -(E + h), -STALL_D, aisle=east, occ=0.8),
            cx.row(LOT_NAME, R, -12.9, 11.5, -(M - STALL_D), -STALL_D, aisle=west, occ=0.8),
            cx.row(LOT_NAME, R, -12.9, 11.5, -(M + STALL_D), STALL_D, aisle=east, occ=0.8),
            cx.row(LOT_NAME, F, -1.2, 20.5, 30.2, -STALL_D, aisle=front, occ=0.8),
            cx.row(LOT_NAME, F, -14.0, 18.5, 37.9, STALL_D, aisle=front, occ=0.7)]
    islands = [soft(F.rect(M - 5.3, -16.0, M + 5.3, -13.2), 1.0), soft(F.rect(M - 5.3, 11.8, M + 5.3, 15.2), 1.0)]
    u0, u1 = W - h - STALL_D - 0.3, E + h + STALL_D + 0.3
    g = unary_union([F.rect(u0, -22.9, u1, 21.0), F.rect(W - h, 20, W + h, 32),
                     F.rect(W - h, 20, E + h, 22.0), F.rect(-1.5, 24.4, 20.8, 31), F.rect(-14.3, 36, 18.8, 43.7),
                     fpoly(F, [(-24, 29.5), (-16, 30.2), (24, 30.2), (33, 30.5), (33, 36.6), (24, 37.9), (-16, 37.9), (-24, 39.8)])])
    g = soft(g, 1.2).difference(unary_union(islands))

    # The walk crosses the entrance and runs between the two lots.
    p = cx.path(672695720)
    q = xy(p["pts"])
    i0 = next(i for i, t in enumerate(q) if math.dist(F.l(*t), (-29.6, 26.7)) < 0.5)
    i1 = next(i for i, t in enumerate(q) if math.dist(F.l(*t), (19.7, 23.3)) < 0.5)
    mid = fline(F, [(-14, 25.2), (-6, 25.0), (-3.5, 23.4), (18.5, 23.0), (19.7, 21.0)])
    p["pts"] = pts([*q[:i0 + 1], *mid, *q[i1 + 1:]], close=False)
    cx.move({339: F.w(-7.5, 25.2), 2624: F.w(-5.7, 24.8), 340: F.w(-1.1, 23.35), 341: F.w(5.8, 23.25),
             342: F.w(12.8, 23.1), 343: F.w(19.4, 22.0)})
    if "e" not in cx.info:  # area E replaces this link with the station stair
        cx.path(672695724)["pts"] = pts(fline(F, [(17.3, 48.7), (17.4, 46.6), (20.6, 44.6), (21.4, 40.5), (25.2, 39.1)]), close=False)
    # Drop the shortcut that ran through the new stalls.
    cx.C["graph"]["edges"] = [e for e in cx.C["graph"]["edges"] if {e["a"], e["b"]} != {341, 2877}]

    zone = F.rect(-27, -32, 36, 50)
    G = cx.ground("commons_west_lot", zone, -61.3, 153.1, 12.35)
    g = cx.lot(G, LOT_NAME, g, rows, skip=unary_union([F.rect(-30, 20, -23, 45), F.rect(32, 25, 40, 45)]))
    walk = band(fline(F, [(-25, 26.3), (-14, 25.2), (-6, 25.0), (-3.5, 23.4), (18.5, 23.0), (19.7, 21.0), (19.8, -27.3), (-24, -29.2)]), 2.2)
    G.paint(CONCRETE, walk.difference(g))
    for isl in islands:
        G.bed(isl.buffer(-0.3), 0.6, (0, 1))
        cx.lamp(*F.w(M, F.l(*isl.centroid.coords[0])[1]))
    G.bed(soft(F.rect(-21, 27.2, -13.6, 29.6), 0.8).difference(g.buffer(0.4)), 0.6, (0, 1))
    G.bed(soft(F.rect(-5.4, 25.6, -2.0, 29.6), 0.8).difference(g.buffer(0.4)), 0.6, (0, 1))
    cx.tree(*F.w(-3.7, 27.6), 2.4, 6.5)
    cx.tree(*F.w(-17.5, 28.3), 2.4, 6.5)
    for u in (-19, -8, 3, 12):
        cx.tree(*F.w(u, 46.0), 3.2, 8.5)
    for u, v in ((u0 - 1.2, -8), (u0 - 1.2, 10), (-8, -24.2), (8, -24.2)):
        cx.lamp(*F.w(u, v))
    cx.nolamp.append(F.rect(-22, -25, 22, 44))
    return {"west_lot_aisles": 2}


def stair_lot(cx):
    F = STAIR
    cx.drop_lot(F.w(0, 0))
    c = -1.2
    feed = cx.road(26315099)
    j = F.w(9.6, 9.5)
    feed["pts"] = pts([j, *xy(feed["pts"])[1:]], close=False)
    cx.road(578765777)["pts"] = pts([j, F.w(9.6, c), F.w(-22, c)], close=False)
    cx.road(578765776)["pts"] = pts([F.w(9.6, c), F.w(18, c)], close=False)

    # Walkers keep to the north edge and the east side of the lot.
    route = [(-0.8, -8.6), (-0.8, -7.2), (20.5, -7.2), (23.6, -4.5), (24.6, 6.0), (24.8, 9.3)]
    p = cx.path(335047552)
    p["pts"] = pts(fline(F, route), close=False)
    cx.move({451: F.w(8, -7.2), 452: F.w(20.5, -7.2), 2759: F.w(23.6, -4.5), 2758: F.w(23.9, -2.5), 2757: F.w(24.1, -0.5),
             2756: F.w(24.3, 1.5), 2755: F.w(24.4, 3.5), 2754: F.w(24.5, 5.0), 2753: F.w(24.6, 6.5)})
    dead = {465, 466, 515, 516}
    cx.C["graph"]["edges"] = [e for e in cx.C["graph"]["edges"] if e["a"] not in dead and e["b"] not in dead]

    aisle = [F.w(-25, c), F.w(24, c)]
    rows = [cx.row(STAIR_NAME, F, -25.0, 4.8, 2.6, STALL_D, aisle=aisle, occ=0.7),
            cx.row(STAIR_NAME, F, 14.0, 19.5, 2.6, STALL_D, aisle=aisle, occ=0.7)]
    g = soft(unary_union([F.rect(-25.5, -6.0, 22.0, 3.0), F.rect(-25.5, 2, 20.0, 8.4), F.rect(6.4, 6, 12.8, 16)]), 1.0)
    zone = F.rect(-30, -12, 30, 18)
    G = cx.ground("bridge_stairs_lot", zone, -47.6, 237.3, 7.76)
    g = cx.lot(G, STAIR_NAME, g, rows, skip=F.rect(4, 15, 15, 20))
    G.paint(CONCRETE, band(fline(F, route), 2.2).difference(g))
    for u in (-20, -8, 17):
        cx.lamp(*F.w(u, 9.6))
    cx.nolamp.append(g.buffer(2))
    return {}


def build(cx):
    info = {**drive(cx), **west_lot(cx), **stair_lot(cx)}
    for n in (DRIVE_NAME, LOT_NAME, STAIR_NAME):
        info[n] = sum(s["stalls"] for s in cx.layers["stall"] if s["name"] == n)
    cx.info["i"] = info
