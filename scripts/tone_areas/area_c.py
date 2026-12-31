"""Area C: the access road and drop-off loop behind Connelly Center.

Measured on DVRPC 2025. The main drive passes a round planted island with a
one-way loop around its west side and a service apron toward Connelly. At
the junction a second drive curves north past the tennis courts, with one
long row of stalls on its west side and a short service spur to the east.
"""
from __future__ import annotations

from tone_areas.common import *  # noqa: F403

MAIN, EAST, LINK, LOOP, SOUTH = 23557323, 40532673, 575589687, 575589688, 84822486
NAME = "Connelly loop stalls"
ISLAND, R = (309.8, -14.6), 8.0
J = (344.5, 15.0)
J_N, J_S = (318.6, -31.0), (329.5, -8.0)
DRIVE = [(308.44, -56.25), (312.5, -49), (316.0, -39), J_N, (324.0, -19.5), J_S, (335.5, 2.0), J, (350.5, 26.5), (355.26, 34.46)]
TURN = [J_N, (311, -28.6), (304, -27.6), (298.6, -24.0), (295.8, -18.5), (295.6, -12.5), (298.0, -7.0), (302.5, -3.4),
        (308.5, -2.6), (315, -4.6), (322, -6.8), J_S]
BEND = [J, (348.5, 10.5), (352.12, 9.11)]
CURVE = [(352.12, 9.11), (355.5, 5.5), (358.3, 0.5), (359.6, -6), (360.0, -14), (360.6, -30.4), (362.15, -74.27)]
TREES = [(309.8, -14.6, 3.0, 8), (336, -32, 6.0, 15), (341, -14, 5.5, 14), (344, -66, 6.0, 15), (330, -48, 5.0, 13),
         (367.5, -58, 5.0, 13), (367.5, -22, 4.0, 12), (366, 6, 4.5, 12), (362, 18, 4.5, 12), (322, 6, 5.0, 13),
         (288, -4, 6.0, 15), (284, 8, 5.0, 13), (296, 12, 4.0, 11)]


def ease(seq):
    return list(smooth(seq, 2.5).simplify(0.05).coords)


def build(cx):
    cx.drop_named(NAME, "Connelly loop approach", "Connelly junction")
    bld = cx.bld.intersection(box(260, -110, 400, 60))

    # ---- centrelines on the real paving
    r = cx.road(MAIN)
    P = xy(r["pts"])
    i0 = min(range(len(P)), key=lambda i: math.dist(P[i], DRIVE[-1]))
    i1 = min(range(len(P)), key=lambda i: math.dist(P[i], DRIVE[0]))
    main = ease(DRIVE)
    r["pts"] = pts([*P[:i0], *main[::-1], *P[i1 + 1:]], close=False)
    cx.road(SOUTH)["pts"] = pts([*xy(cx.road(SOUTH)["pts"])[:-1], J], close=False)
    bend = ease(BEND)
    cx.road(LINK).update(pts=pts(bend[::-1], close=False), w=6.5)
    r = cx.road(EAST)
    curve = ease(CURVE)
    r["pts"] = pts([*curve, *xy(r["pts"])[5:]], close=False)
    turn = ease(TURN)
    cx.road(LOOP).update(pts=pts(turn, close=False), w=6.5)

    # Walkers along the east drive keep to its east edge.
    E = LineString([*bend, *curve[1:]])
    moves = {2053: (354.5, 15.5), 3191: (356.5, 13.5), 3192: (360.0, 10.0), 3193: (363.0, 5.0), 3194: (364.3, 0.5),
             3195: (364.8, -3.5)}
    for i in range(3196, 3205):
        z = cx.node(i)[1]
        moves[i] = (365.2 + (-10 - z) * 0.045, z)
    cx.move(moves)
    p = cx.path(963880263)
    p["pts"] = pts([*xy(p["pts"])[:-2], (356.5, 13.5), (360.0, 10.0), (363.0, 5.0)], close=False)

    # ---- stalls west of the east drive
    A = Frame.along((360.0, -14), (362.15, -74.27))  # u north, v east
    rows = cx.row(NAME, A, 1.0, 47.0, -3.2, -STALL_D, aisle=[A.w(0, 0), A.w(50, 0)], occ=0.8)

    island = disc(*ISLAND, R, 64)
    M = LineString(main)
    south = LineString(xy(cx.road(SOUTH)["pts"]))
    south = substring(south, south.length - 22, south.length)
    tail = substring(way(cx.road(MAIN)), way(cx.road(MAIN)).project(Point(361.06, 41.51)), way(cx.road(MAIN)).project(Point(DRIVE[-1])))
    ring = unary_union([band(LineString(turn), 7.6), poly([*turn, *ease([J_S, (324.0, -19.5), J_N])[1:-1]]).buffer(0)])
    apron = poly([(295, -6), (313, -3), (309.5, 8.5), (298.5, 5.5)])
    spur = poly([(363, -68.5), (371, -69), (372, -62), (363, -60)])
    g = unary_union([band(M, 8.4), band(E, 7.2), band(south, 6.0), band(tail, 7.0), ring, apron, spur,
                     rows.buffer(0.35, join_style=2), A.rect(0, -4, 48, 0), disc(345.5, 13, 7.5)])
    g = soft(g.buffer(0.05).buffer(-0.05), 2.5).difference(island).difference(bld.buffer(0.5))

    zone = box(278, -82, 380, 46)
    G = cx.ground("connelly_back", zone)

    # ---- sidewalks
    west = unary_union([band(smooth([(297.5, -2), (293.2, -8), (291.0, -15), (292.5, -22.5), (297, -28.5), (304, -32), (310.5, -35)], 2), 2.4),
                        band([(286.5, -16.9), (292, -16.5)], 2.6), band([(289.4, -23.9), (290.5, -20.5), (292, -17.5)], 2.4),
                        band(smooth([(299, 4), (301, 12), (300, 20), (298.5, 23)], 2), 3.0),
                        band([(308, 7), (311.5, 11.5)], 3.0)])
    east = unary_union([band(smooth([(363.0, 5.0), (364.8, -3.5), (365.2, -10), (367.0, -50), (368.0, -74)], 3), 2.2),
                        band(way(cx.path(963880263)), 2.4), band(way(cx.path(963880264)), 2.4),
                        band(way(cx.path(27030855)), 2.4)])
    walks = unary_union([west, east]).buffer(0.6).buffer(-0.6).difference(g).difference(bld).intersection(box(280, -80, 378, 40))

    # ---- planting
    G.paint(LAWN, island)
    G.bed(disc(*ISLAND, 5.6, 48), 0.5, (0, 0, 1, 3, 2), (0.45, 0.85))
    for k in range(22):
        a = 2 * math.pi * k / 22
        G.shrub(ISLAND[0] + 6.8 * math.cos(a), ISLAND[1] + 6.8 * math.sin(a), 0.6, 0)
    free = lambda q: q.difference(g.buffer(0.5)).difference(walks.buffer(0.4)).difference(bld.buffer(0.2))
    G.bed(free(soft(poly([(313.5, -1), (326, -3.5), (333, 8), (331, 18), (311, 8.5)]), 1.5)), 0.4, (0, 0, 1, 3))
    G.bed(free(soft(poly([(338, 3), (343, -6), (352, -6), (351, 1), (345, 6)]), 1.2)), 0.5, (0, 1, 3))
    G.bed(free(A.rect(47.8, -8.5, 52, -4.2)), 0.6, (0, 1))
    G.bed(free(A.rect(-5, -8.5, 0.2, -4.2)), 0.6, (0, 1))
    G.bed(free(soft(poly([(303, 14), (308, 11), (305, 20), (301, 22)]), 0.8)), 0.5, (0, 1))

    G.paint(CONCRETE, walks)
    ends = unary_union([disc(*DRIVE[0], 6), disc(361.06, 41.51, 6), disc(*south.coords[0], 5), disc(*CURVE[-1], 5),
                        box(370.5, -72, 380, -58), walks.buffer(0.3)])
    g = cx.lot(G, "Connelly back drive", g, rows, skip=ends)
    G.wall(list(smooth([(289.8, -19.5), (290.8, -23.5), (295.8, -30.2), (303.5, -34), (310, -37)], 2).simplify(0.1).coords), 0.7, 0.5)

    # ---- trees and lamps
    cx.clear += [g.buffer(2.5), walks.buffer(1.0), island, *[disc(x, z, 5) for x, z, _, _ in TREES]]
    for x, z, rr, hh in TREES:
        cx.tree(x, z, rr, hh)
    for q in ((292.5, -3.5), (300, -35.5), (322, -40), (334, -14), (346, 1.5), (353, -9), (352.5, -64), (370, -40),
              (337, 24), (358, 22.5), (314, 5)):
        cx.lamp(*q)
    cx.nolamp.append(g.buffer(3))
    cx.info["c"] = {"island": list(ISLAND), "radius": R,
                    "stalls": sum(s["stalls"] for s in cx.layers["stall"] if s["name"] == NAME)}
