"""Area B: the drive behind the church, past the Monastery, to the Tolentine lot.

Measured on DVRPC 2025. Behind the Monastery the drive carries separate bays
of stalls on both sides and a paved plaza up to the Mendel Field oval. Past
the Tolentine corner it widens at two zebra crossings beside a brick plaza.
The Tolentine lot is a U of two aisles with four rows of stalls.
"""
from __future__ import annotations

from tone_areas.common import *  # noqa: F403

DRIVE_ID, LOOP_ID = 23557344, 44963191
MON_NAME, LOT_NAME = "Monastery north lot", "Tolentine lot"
MON = (-10.6, -66.7, 22.3)   # u along the drive behind the Monastery, v toward it
LOT = (-124.0, -118.0, 15.9)  # u across the Tolentine courtyard, v into it
CORNER = (-75.0, -111.0, 48.5)

NORTH, SOUTH = -3.6, 3.0
SOUTH_BAYS = [(-36.0, -25.0), (-12.6, -1.6), (1.6, 9.9), (14.8, 17.7)]
NORTH_BAYS = [(-26.0, -20.4), (1.6, 15.3)]
# Brick link from the oval down to the east end of the drive.
LINK = [(-6.3, -25.4), (2, -23.5), (9, -20.5), (15, -17.5), (20.5, -13.5), (24.9, -10.9)]
# Walks behind the Monastery.
WALK_W = [(-44.1, 14.4), (-32.5, 13.9), (-22.2, 15.9)]
WALK_E = [(-15.8, 17.1), (-5.9, 17.9), (0.2, 17.6), (12.5, 15.6), (21.5, 14.2), (27.4, 10.0), (30.7, 6.9)]
TREES = [(-58, -99, 6.0, 15), (-49, -93.5, 4.0, 11), (-68.5, -113, 4.5, 12), (-72.5, -124, 4.0, 11),
         (-82, -141, 6.5, 16), (-31, -62, 4.5, 12), (-4, -59, 4.0, 10), (-1, -79, 4.5, 12), (-17, -84, 4.5, 12),
         (-57, -80, 4.0, 11), (12, -51, 4.0, 10)]


def build(cx):
    F, T, K = Frame.deg(*MON), Frame.deg(*LOT), Frame.deg(*CORNER)
    cx.drop_named(MON_NAME, "Tolentine drive", "Tolentine brick plaza", "Crosswalk apron aer-w06", "Crosswalk apron aer-w07")
    cx.drop_lot(T.w(0, 0))
    bld = cx.bld.intersection(box(-170, -170, 40, -30))

    # ---- paths
    link = list(smooth(fline(F, LINK), 2.0).simplify(0.08).coords)
    p = cx.path(864843284)
    p["pts"], p["w"] = pts(link, close=False), 4.6
    p = cx.path(864843285)
    p["w"] = 4.6
    L = LineString(link)
    cx.move({i: L.interpolate(L.project(Point(cx.node(i)))).coords[0] for i in (709, 710, 755, 756, 757)})
    cross = fline(F, [(6.0, -21.6), (2.5, -15.5), (0.0, -11.3), (0.0, 0.0), (0.2, 17.6), (0.9, 23.6)])
    cx.path(1059369115)["pts"] = pts(cross, close=False)
    cx.move({758: F.w(2.5, -15.5)})
    cx.cut_path(1059369115, F.rect(-3, NORTH - 0.1, 3, SOUTH + 0.1))
    cx.cut_path(443469133, F.rect(20, -10.5, 40, 5))

    # ---- Tolentine lot: two aisles joined at the back of the courtyard
    M, h, d = 2.0, 3.0, 5.4
    W, E = M - d - h, M + d + h
    r = cx.road(LOOP_ID)
    head, tail = xy(r["pts"])[0], xy(r["pts"])[-1]
    r["pts"] = pts([head, T.w(W, -20.5), T.w(W, 14.2), T.w(E, 14.2), T.w(E, -20.5), tail], close=False)
    cx.move({**{i: T.w(W - 0.6, T.l(*cx.node(i))[1]) for i in range(2922, 2927)},
             2927: T.w(W, 15.4), 2928: T.w(W + 1, 16.2), 2929: T.w(W + 2.5, 16.4),
             2932: T.w(E - 2.5, 16.2), 2933: T.w(E - 1, 15.8), 2934: T.w(E, 15.0),
             **{i: T.w(E + 0.6, T.l(*cx.node(i))[1]) for i in range(2935, 2940)}, 2940: T.w(E + 1.5, -19.0)})
    Q = Frame(T.cx, T.cz, -T.uz, T.ux)  # u runs into the courtyard, v runs west
    west, east = [T.w(W, -18), T.w(W, 15)], [T.w(E, -18), T.w(E, 15)]
    rows = [cx.row(LOT_NAME, Q, -16.5, 16.0, -(W - h), d, aisle=west, occ=0.7),
            cx.row(LOT_NAME, Q, -16.5, 16.0, -(E + h), -d, aisle=east, occ=0.7),
            cx.row(LOT_NAME, Q, -17.2, 9.9, -(M - d), -d, aisle=west, occ=0.7),
            cx.row(LOT_NAME, Q, -17.2, 9.9, -(M + d), d, aisle=east, occ=0.7)]
    u0, u1 = W - h - d - 0.3, E + h + d + 0.3
    island = soft(T.rect(M - d + 0.2, 10.2, M + d - 0.2, 11.6), 0.5)
    lot = unary_union([T.rect(u0, -18.5, u1, 17.4), T.rect(u0, -23, u1, -17)])

    # ---- Monastery bays
    aisle = [F.w(-40, -0.3), F.w(24, -0.3)]
    pave = [F.rect(-40, NORTH, 25.5, SOUTH), lot]
    for bays, edge, dd in ((SOUTH_BAYS, SOUTH, STALL_D), (NORTH_BAYS, NORTH, -STALL_D)):
        for a, b in bays:
            g = cx.row(MON_NAME, F, a, b, edge, dd, aisle=aisle, occ=0.75)
            rows.append(g)
            pave.append(g.buffer(0.3, join_style=2))
    pave += [fpoly(F, [(-44, -5), (-36, NORTH), (-36, 8.8), (-40, 10.5), (-43.5, 9.5)]),
             F.rect(9.9, 2, 14.8, 8.8)]

    # ---- the drive between them
    D = way(cx.road(DRIVE_ID))
    s0 = D.project(Point(F.w(-36, 0)))
    mid = smooth(list(substring(D, s0, D.length).simplify(0.3).coords), 3.0)
    pave += [band(mid, 7.0), band(substring(mid, mid.project(Point(K.w(12, 0))), mid.project(Point(K.w(-20, 0)))), 10.8),
             fpoly(K, [(-12, 2), (10, 2), (13, 9), (8, 11), (2, 10), (-4, 12), (-9, 8)]),
             T.rect(-17, -26.5, 10, -19.5), fpoly(T, [(8, -28), (22, -28.5), (26, -24), (24, -16), (18, -17), (8, -19)])]
    g = soft(unary_union(pave), 1.2).difference(bld.buffer(0.4)).difference(island)

    zone = unary_union([g.buffer(14), F.rect(-50, -30, 36, 30), K.rect(-30, -28, 30, 20)]).convex_hull
    G = cx.ground("monastery_tolentine", zone, *MON)

    # ---- walks and plazas
    ring = next(s for s in cx.C["surfaces"] if s["kind"] == "brickring" and way({"pts": s["footprint"]}).distance(Point(F.w(-20, -21))) < 6)
    oval = band(way({"pts": ring["footprint"]}), 4.6)
    plaza = fpoly(F, [(-20.2, -3), (-13.2, -3), (-13.2, -14), (-11, -19), (-14, -22), (-24, -21), (-22.5, -15), (-20.2, -12)])
    plaza = soft(plaza, 1.0).difference(g).difference(oval)
    walks = unary_union([band(smooth(fline(F, WALK_W), 2), 2.6), band(smooth(fline(F, WALK_E), 2), 2.6),
                         disc(*F.w(-19, 16.5), 4.4), band(fline(F, [(12.4, 8), (12.5, 16)]), 3.6),
                         band(cross[1:3] + [F.w(0, NORTH)], 2.4), band([F.w(0, SOUTH), cross[4]], 2.4),
                         band([cross[4], cross[5]], 2.4)]).difference(g).difference(bld)
    brick = unary_union([band(L, 5.0), band(way(cx.path(864843285)), 5.0),
                         fpoly(F, [(19, -16), (24, -22), (30, -18), (33, -8), (31, 9), (26, 9), (24.5, -5), (21, -9)]),
                         fpoly(K, [(-16, -4), (-2, -4), (1, -10), (8, -18), (4, -22), (-3, -14), (-9, -14), (-10, -24),
                                   (-16, -24), (-18, -14), (-17, -8)])])
    brick = soft(brick.union(oval.intersection(zone)), 2.0).difference(oval.buffer(-0.3)).difference(g).difference(plaza).difference(bld)
    # Sidewalk along the back of the Tolentine lot.
    back = T.rect(u0, 17.4, u1, 19.5).difference(bld)

    hard = unary_union([g, walks, plaza, brick, back])
    free = lambda q: q.difference(hard.buffer(0.4)).difference(bld.buffer(0.2)).difference(oval.buffer(0.5))
    for a, b in ((-25, -12.6), (17.7, 24)):
        G.bed(free(F.rect(a, SOUTH + 0.8, b, SOUTH + 5.5)), 0.45, (0, 1, 3))
    G.bed(free(F.rect(-13, -10, -1.5, NORTH - 0.8)), 0.45, (0, 1, 3))
    G.bed(free(F.rect(-36, -10, -26.5, NORTH - 0.8)), 0.45, (0, 1))
    G.bed(island.buffer(-0.15), 0.8, (0, 1), (0.35, 0.5))
    G.bed(free(fpoly(F, [(-30, 19), (-24, 21), (-10, 21.5), (8, 20.5), (9, 22.5), (-32, 27.5)])), 0.4, (0, 1))
    G.wall(fline(F, [(-43, -7.4), (-34, -7.6), (-27, -8.0)]), 0.8, 0.45)

    G.paint(CONCRETE, unary_union([plaza, walks, back]))
    G.paint(CONCRETE, brick.buffer(0.35, quad_segs=3).difference(g).difference(bld).difference(oval))
    G.paint(BRICK, brick)
    open_ends = unary_union([F.rect(24, -8, 40, 8), T.rect(-30, -35, -16, -15), T.rect(8, -35, 30, -26.5),
                             T.rect(21, -30, 30, -25), cx.xing_geom(2.0), walks.buffer(0.3), plaza.buffer(0.3), brick.buffer(0.3)])
    g = cx.lot(G, "Monastery and Tolentine drive", g, rows, skip=open_ends)

    # ---- trees and lamps
    cx.clear += [hard.buffer(1.5), *[disc(x, z, 4) for x, z, _, _ in TREES]]
    for x, z, rr, hh in TREES:
        if g.distance(Point(x, z)) > 1.0 and bld.distance(Point(x, z)) > 1.5:
            cx.tree(x, z, rr, hh)
    for q in (F.w(-21.5, -6), F.w(-12, -6), F.w(-2.2, 10), F.w(16, 10.5), F.w(-38, 11.5), K.w(14, -5.5), K.w(26, -5.5),
              K.w(-1, -7.5), T.w(u0 - 1.2, -14), T.w(u1 + 0.8, -14)):
        cx.lamp(*q)
    cx.nolamp.append(g.buffer(2))
    cx.info["b"] = {n: sum(s["stalls"] for s in cx.layers["stall"] if s["name"] == n) for n in (MON_NAME, LOT_NAME)}
