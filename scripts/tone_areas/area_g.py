"""Area G: the grounds of John Barry Hall, measured on DVRPC 2025.

The hall itself is rebuilt by data/fix8_buildings/john_barry.json. In front
of it a walled brick terrace wraps a planted bed between the two entrances
and opens onto the square V plaza on the Mendel Field oval. A diagonal brick
walk climbs from the oval to the junction plaza at the hall's west end and
on to the Chemical Engineering Building.
"""
from __future__ import annotations

from tone_areas.common import *  # noqa: F403

ORIGIN = (-57.0, -220.0, -30.3)
F = Frame.deg(*ORIGIN)
AX = -0.7  # axis between the two entrances
DOORS = (-10.1, 8.7)
TO_CHEM, SIDE, EAST, WEST_DOOR, EAST_DOOR = 864843282, 1059369119, 40532627, 864844350, 864844351
DIAGONAL = [(-31.0, 18.5), (-27.0, 27.0), (-22.4, 38.8)]
CHEM = [(-31.0, 18.5), (-35.5, 15.5), (-39.5, 12.5), (-43.4, 9.9), (-50.2, 9.0), (-57.0, 8.1)]
WEST = [(-57.0, 8.1), (-62.8, 13.7), (-76.5, 19.4), (-84.6, 22.8), (-93.0, 25.6)]
EAST_LINE = [(35.2, 6.1), (31.3, 12.7), (28.6, 17.5), (20.0, 32.6)]
TREES = [(-40.5, 33.0, 7.5, 18), (-36.0, 42.0, 5.5, 14), (-44.0, 44.0, 5.5, 14), (-12.5, 22.5, 2.4, 6), (11.5, 22.5, 2.4, 6),
         (26.5, 15.5, 3.6, 10), (29.0, 25.5, 3.6, 10), (-66.0, 9.5, 4.5, 12), (-62.0, 5.6, 3.0, 8), (-24.0, 28.5, 2.2, 5.5)]


def W(seq):
    return fline(F, seq)


def R(u0, v0, u1, v1):
    return F.rect(u0, v0, u1, v1)


def setpath(cx, i, seq, w):
    p = cx.path(i)
    p["pts"], p["w"] = pts(W(seq), close=False), w


def build(cx):
    cx.drop_named("V plaza", "V plaza centre", "V plaza emblem")
    zone = fpoly(F, [(-96, -20), (48, -20), (48, 30), (40, 48), (-40, 60), (-96, 30)])
    G = cx.ground("john_barry", zone, *ORIGIN)
    bld = cx.bld

    # ---- the oval: a smooth ring about 5 m wide with pale edges
    ring = next(s for s in cx.C["surfaces"] if s["kind"] == "brickring" and way({"pts": s["footprint"]}).distance(Point(F.w(0, 31))) < 5)
    P = xy(ring["footprint"])[:-1]
    loop = list(smooth([P[-1], *P, P[0], P[1]], 3.0).coords)
    i0 = min(range(len(loop) // 2), key=lambda i: math.dist(loop[i], P[0]))
    i1 = max(range(len(loop) // 2, len(loop)), key=lambda i: -math.dist(loop[i], P[0]))
    loop = loop[i0:i1] + [P[0]]
    ring["footprint"] = pts(loop, close=False)
    oval = LineString(loop)
    near = oval.intersection(R(-45, 20, 42, 52))
    near = max(lines(shapely.line_merge(near) if near.geom_type == "MultiLineString" else near), key=lambda q: q.length)

    # ---- walks
    diag = LineString(W(DIAGONAL))
    chem = LineString(W(CHEM))
    west = LineString(W(WEST))
    east = LineString(W(EAST_LINE))
    junction = fpoly(F, [(-29.2, 3.0), (-36.5, 3.0), (-37.5, 7.4), (-46, 7.6), (-47, 11.2), (-40.5, 15.5), (-36, 19.5),
                         (-31.5, 21.5), (-28.8, 20.0), (-29.2, 14)])
    chem_door = band(W([(-53.5, 8.6), (-53.5, 2.4)]), 3.0)
    brick = unary_union([junction, band(diag, 2.8), band(chem, 3.0), chem_door, band(east, 2.4),
                         band(way(cx.path(864844349)), 2.6)])
    brick = unary_union([brick, band(near, 5.0)]).buffer(1.8, quad_segs=4).buffer(-1.8, quad_segs=4).difference(bld)

    # Terrace and V plaza.
    terrace = R(-12.2, 11.5, 10.8, 19.2)
    plaza = fpoly(F, [(AX - 5.6, 19.0), (AX + 5.6, 19.0), (AX + 5.6, 32), (AX - 5.6, 32)])
    bed = fpoly(F, [(-8.3, 11.5), (6.9, 11.5), (6.9, 15.6), (5.6, 16.6), (-7.0, 16.6), (-8.3, 15.6)])

    # ---- planting
    G.bed(bed, 0.8, (0, 0, 2, 3, 1), (0.4, 0.7))
    for a, b in ((-28.5, -13.0), (11.6, 26.5)):
        G.bed(R(a, 11.6, b, 13.4), 0.6, (0, 0, 1))
    keep = unary_union([brick.buffer(0.7), terrace.buffer(0.8), plaza.buffer(1.0), bld.buffer(0.2)])
    G.bed(soft(fpoly(F, [(-28.6, 13.8), (-24.5, 13.8), (-23.5, 20), (-25.5, 23), (-28.5, 17)]), 0.8).difference(keep), 0.5, (0, 1, 3))
    G.bed(soft(fpoly(F, [(-40.5, 16.5), (-34, 21.5), (-32.5, 25), (-38, 24), (-41, 20)]), 1.0).difference(keep), 0.45, (0, 1, 2))
    G.bed(R(-70, 3.2, -56, 6.2).difference(keep), 0.4, (0, 1))
    G.bed(R(-51.5, 3.0, -48.8, 6.8).difference(keep), 0.6, (0,))
    G.bed(soft(fpoly(F, [(22, 23), (25.5, 18), (26, 22), (21, 28.5), (17, 28.5)]), 0.8).difference(keep), 0.4, (0, 1, 3))
    for u, v, r, _ in TREES:
        if r < 3:
            G.bed(disc(*F.w(u, v), 1.1, 16).difference(keep), 0)

    # ---- paving
    G.paint(CONCRETE, band(west, 2.2).difference(cx.roads_geom(zone)))
    G.paint(CONCRETE, unary_union([brick.buffer(0.45, quad_segs=3), plaza.buffer(0.5, join_style=2)]).difference(bld))
    G.paint(BLUESTONE, unary_union([brick.buffer(0.15, join_style=2), terrace, plaza]).difference(bed))
    G.paint(BRICK, unary_union([brick, terrace.buffer(-0.2, join_style=2), plaza.buffer(-0.2, join_style=2)]).difference(bed))
    inner = R(AX - 3.6, 21.4, AX + 3.6, 28.2)
    grid = unary_union([R(AX - 5.4, 21.2, AX + 5.4, 21.4), R(AX - 5.4, 28.2, AX + 5.4, 28.4),
                        R(AX - 3.8, 19.2, AX - 3.6, 30), R(AX + 3.6, 19.2, AX + 3.8, 30)])
    G.paint(BLUESTONE, grid)
    G.paint(PAVERS, inner)
    k, cv = 2.3, 24.8
    vee = fpoly(F, [(AX + a * k, cv + b * k) for a, b in ((-1, -1), (-0.45, -1), (0, 0.35), (0.45, -1), (1, -1), (0.22, 1), (-0.22, 1))])
    G.paint(BLUESTONE, vee.buffer(0.16, join_style=2).difference(vee.buffer(-0.12, join_style=2)))
    G.paint(CONCRETE, R(AX - 2.6, 19.0, AX + 2.6, 19.5))

    # Square tree planter in the junction plaza.
    pl = R(-37.6, 10.6, -34.6, 13.6)
    G.paint(CONCRETE, pl.buffer(0.3, join_style=2))
    G.bed(pl, 0.8, (0, 3), (0.35, 0.5))
    G.wall(W([(-37.75, 10.45), (-34.45, 10.45), (-34.45, 13.75), (-37.75, 13.75), (-37.75, 10.45)]), 0.35, 0.3, GRANITE, GRANITE)

    # ---- seat walls, railings, memorial stones
    for sg, edge in ((-1, -12.2), (1, 10.8)):
        G.wall(W([(edge, 13.2), (edge, 19.2), (AX + sg * 3.9, 19.2)]), 0.45, 0.45, GRANITE, GRANITE)
        G.fence(W([(AX + sg * 7.6, 13.4), (AX + sg * 7.6, 15.6), (AX + sg * 6.3, 16.6), (AX + sg * 0.8, 16.6)]), 0.8)
        for v in (21.0, 25.6):
            G.wall(W([(AX + sg * 5.95, v), (AX + sg * 5.95, v + 2.8)]), 0.4, 0.5, GRANITE, GRANITE)
        G.box(*F.w(AX + sg * 7.6, 20.4), 0.4, 0.3, 0, 0.5, GRANITE)
        G.box(*F.w(AX + sg * 7.6, 20.4), 0.28, 0.2, 0.5, 0.54, 42)
        G.cyl(*F.w(AX + sg * 6.6, 29.0 if sg < 0 else 28.6), 0.3, 0.3, 0, 0.95, BLACK, 10)

    # ---- service court between the hall and Chemical Engineering
    cx.drop_lot(F.w(-28, -8))
    name = "John Barry service court"
    # Travelling south in this frame, the stalls against the hall lie on the left.
    A = Frame.along(F.w(-29, -13), F.w(-29, 0))
    rows = cx.row(name, A, 1.0, 12.0, 0.0, -STALL_D, occ=0.3)
    court = fpoly(F, [(-36.0, -16), (-22.6, -16), (-22.6, 1.2), (-29.5, 1.4), (-29.5, 4.0), (-36.0, 4.0)]).difference(bld)
    cx.lot(G, name, court, rows, skip=unary_union([R(-40, -20, -20, -13), R(-40, 3.0, -20, 6), bld.buffer(1.0)]))

    # ---- paths and walk graph
    setpath(cx, WEST_DOOR, [(AX, 31.8), (AX, 17.9), (DOORS[0], 17.9), (DOORS[0], 13.4)], 2.2)
    setpath(cx, EAST_DOOR, [(AX, 17.9), (DOORS[1], 17.9), (DOORS[1], 13.4)], 2.2)
    setpath(cx, TO_CHEM, CHEM, 3.0)
    cx.brick(TO_CHEM)
    cx.add_path(W(WEST), "White Hall west walk", 2.0)
    setpath(cx, SIDE, [(-31.0, 18.5), (-31.0, 12.0), (-31.0, 6.0), (-31.0, 3.0)], 2.6)
    cx.add_path(W(DIAGONAL), "Mendel Field to John Barry walk", 2.8, brick=True)
    cx.add_path(W([(-53.5, 8.6), (-53.5, 3.0)]), "Chemical Engineering south entrance", 2.6, brick=True)
    setpath(cx, EAST, EAST_LINE, 2.2)
    cx.move({442: F.w(AX, 17.9), 443: F.w(-5.4, 17.9), 444: F.w(DOORS[0], 17.9), 445: F.w(DOORS[0], 13.4),
             446: F.w(4.0, 17.9), 447: F.w(DOORS[1], 17.9), 448: F.w(DOORS[1], 13.4), 473: F.w(AX, 24.8),
             325: F.w(*DIAGONAL[0]), 326: F.w(*CHEM[1]), 336: F.w(-31.0, 12.0), 337: F.w(-31.0, 6.0), 338: F.w(-31.0, 3.0),
             586: F.w(28.6, 17.5), 587: F.w(24.3, 25.0)})
    cx.chain(325, W(DIAGONAL[1:2]), 707)
    door = cx.add_node(*F.w(-53.5, 8.6))
    cx.C["graph"]["edges"] = [e for e in cx.C["graph"]["edges"] if {e["a"], e["b"]} != {329, 330}]
    cx.link(329, door)
    cx.link(door, 330)
    cx.chain(door, W([(-53.5, 3.2)]))

    # ---- trees and lamps
    cx.clear += [unary_union([brick, terrace, plaza]).buffer(1.2), disc(*F.w(-33.5, 36.6), 2)]
    for u, v, r, h in TREES:
        cx.tree(*F.w(u, v), r, h)
    cx.tree(*F.w(-36.1, 12.1), 2.0, 5.5)
    lamps = [(AX - 8.0, 26.5), (AX + 8.0, 26.5), (-26.0, 22.0), (-26.8, 33.5), (-42.5, 16.0), (-60.5, 8.6), (-72, 15.6), (22.0, 25.0)]
    for u, v in lamps:
        cx.lamp(*F.w(u, v))
    cx.nolamp.append(F.rect(-45, 5, 30, 40))
    x, z = F.w(-4.0, 19.3)
    cx.PR["flag"] = {**cx.PR["flag"], "x": round(x, 2), "z": round(z, 2)}

    cx.info["g"] = {"plaza": flat(plaza.exterior.coords), "junction": flat([F.w(*DIAGONAL[0])]), "trees": len(TREES) + 1}
