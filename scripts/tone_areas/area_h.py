"""Area H: the roads into Ithan Garage, measured on DVRPC 2025.

South Ithan Avenue is about 11.6 m between curbs here and carries three
lanes: one each way and a centre turn lane that becomes the left-turn lane
at Lancaster Avenue. The garage's main entry is at its west corner; a second
drive leaves Lancaster Avenue south of the Mullen Center and ends in a
turnaround court at the garage's southeast corner. A paved walk and a
planted strip run between the garage and the light-rail line.
"""
from __future__ import annotations

import bake_intersection as bi
from tone_areas.common import *  # noqa: F403

# u runs northeast along South Ithan Avenue from the garage entry; v runs southeast.
ORIGIN = (226.6, 321.9, -31.44)
F = Frame.deg(*ORIGIN)
ITHAN, ENTRY, MULLEN, COMMONS = 12157539, 864843279, 770603607, 728351484
HALF = 5.8
U0, U1 = -22.0, 84.0
DRIVE_W = 7.6
# Centreline of the Mullen drive from the Lancaster flare to the turnaround.
MULLEN_LINE = [(150, 105.5), (140, 107.6), (125, 108.2), (100, 108.0), (84, 108.0)]
RAIL_WALK = [(-20.5, 7.5), (-20.5, 30), (-19.5, 60), (-18.0, 90), (-16.5, 102), (-12, 108.5), (-4, 113), (8, 118.5)]
FIELD_WALK = [(8, 118.5), (13, 114), (20, 111.2), (40, 111.5), (60, 112), (71.5, 113)]


def W(seq):
    return fline(F, seq)


def mark(g):
    """A marking drawn in (u, -v) so that +y is the driver's left."""
    return affinity.affine_transform(g, [F.ux, F.uz, F.uz, -F.ux, F.cx, F.cz])


def arrow(u, v, du, dv, turn=1, k=1.5):
    g = affinity.scale(bi.arrow((0, 0), (1, 0), turn), k, k, origin=(0, 0))
    return mark(bi.place(g, (u, -v), (du, -dv)))


def ahead(u, v, du, dv):
    g = unary_union([box(-2.2, -0.15, 0.8, 0.15), Polygon([(0.6, -0.7), (2.2, 0), (0.6, 0.7)])])
    return mark(bi.place(g, (u, -v), (du, -dv)))


def portal(G, u, v, half, along_u=True):
    """Dark vehicle opening with a lintel on the garage wall, centred on (u, v)."""
    def b(a, d, ha, hd, y0, y1, m):
        x, z = F.w(u + a, v + d) if along_u else F.w(u + d, v + a)
        G.box(x, z, *((ha, hd) if along_u else (hd, ha)), y0, y1, m)
    b(0, 0, half, 0.25, 0, 3.4, BLACK)
    b(0, 0, half + 0.6, 0.45, 3.4, 4.2, WALLCONC)
    for s in (-1, 1):
        b(s * (half + 0.3), 0, 0.3, 0.45, 0, 3.4, WALLCONC)
    b(0, -0.3, half * 0.6, 0.2, 3.2, 3.35, LAMP)


def build(cx):
    site = next(s for s in cx.S["sites"] if s["name"] == "lancaster_ithan")
    taken = poly(parking.to_world(site["frame"], pairs(site["zone"])))
    garage = poly(xy(cx.building(700139005)["footprint"]))
    mullen = poly(xy(cx.building(864843280)["footprint"]))
    cx.drop_named("South Ithan junction", "Crosswalk apron aer-s-ithan-garage", "Crosswalk apron aer-commons-drive")

    zone = fpoly(F, [(-28, -30), (90, -30), (90, 90), (160, 90), (160, 128), (-28, 128)])
    G = cx.ground("ithan_garage_access", zone, *ORIGIN)

    # ---- carriageways
    main = fpoly(F, [(U0, -HALF), (60, -HALF), (73, -5.4), (U1, -5.4), (U1, 6.2), (73, 6.2), (60, HALF), (U0, HALF)])
    commons = way(cx.road(COMMONS))
    mouth = unary_union([substring(commons, 0, 30).buffer(4.6, cap_style=2),
                         fpoly(F, [(-12, -5), (-8, -12), (-7, -22), (3, -22), (5, -14), (12, -8), (18, -5)])])
    mouth = mouth.intersection(F.rect(-20, -26, 30, 0))
    entry = fpoly(F, [(-9, 5), (-6, 7.5), (-5.5, 13), (6.5, 13), (7, 7.5), (10, 5)])
    road = soft(unary_union([main, mouth, entry]), 2.0).union(main).difference(garage)
    # Service drive along the back of Hovnanian and Friar Halls.
    service = soft(fpoly(F, [(-4, -26), (52, -30.5), (56, -27), (55, -17), (33, -16.5), (31, -19.5), (10, -19.5), (-2, -17)]), 1.5)
    road = road.union(service.difference(cx.bld.buffer(0.3)))

    # The passage between the garage and the Mullen Center is closed to through traffic at Lancaster.
    r = cx.road(MULLEN)
    old = xy(r["pts"])
    drive_line = smooth(W(MULLEN_LINE), 3)
    r["pts"] = pts([old[0], *list(drive_line.coords), *W([(80, 104), (78.5, 96), (79, 40)])], close=False)
    court = fpoly(F, [(72.5, 100.5), (76, 97), (84, 97), (90, 104), (90, 112), (85, 116), (70, 116), (70, 107.6), (72.5, 107.4)])
    lane = F.rect(75.5, 20, 82.5, 100)
    drive = soft(unary_union([band(drive_line, DRIVE_W), court, lane]), 2.0).difference(garage).difference(mullen)
    drive = drive.difference(F.rect(146, 80, 200, 130))

    # ---- walks
    north = smooth(W([(6.5, -16.5), (10, -12.5), (16, -9.6), (24, -9.0), (60, -8.8), (76, -8.4)]), 3)
    south = smooth(W([(U0, 7.6), (-12, 7.8), (0, 8.0), (30, 8.2), (60, 8.4), (82, 8.0)]), 3)
    rail = smooth(W(RAIL_WALK), 3)
    field = smooth(W(FIELD_WALK), 3)
    mwalk = LineString(W([(86, 102.8), (100, 102.6), (125, 102.8), (138, 102.2), (146, 99.5), (152, 97.5)]))
    walks = unary_union([band(north, 2.4), band(south, 2.6), band(rail, 2.6), band(field, 2.4), band(mwalk, 2.4),
                         F.rect(-12, -9.5, -7.5, -5), F.rect(-12, 5, -7.5, 9), F.rect(83, 94, 93, 103),
                         F.rect(82.5, 30, 84.6, 96)])
    paved = unary_union([road, drive])
    walks = walks.difference(paved).difference(cx.bld).difference(taken)

    # ---- planting
    strip_w = fpoly(F, [(-26, 10), (-12.5, 10), (-12.5, 66), (-10.5, 66), (-10.5, 104), (-16, 106), (-22, 100), (-24, 60)])
    strip_w = strip_w.difference(walks.buffer(0.4)).difference(garage.buffer(0.6)).difference(cx.paths_geom(zone, 0.6))
    for v in range(11, 100, 15):
        for piece in parts(strip_w.intersection(F.rect(-30, v, 0, v + 14.6))):
            if piece.area > 4:
                G.bed(piece, 0.22, (0, 1, 0, 3), (0.5, 0.9))
    for u in range(12, 70, 15):
        G.bed(F.rect(u, 10.0, u + 13.5, 13.5).difference(garage.buffer(0.3)).difference(walks.buffer(0.3)), 0.5, (0, 1))
    for u in range(20, 66, 16):
        G.bed(F.rect(u, -13.5, u + 14, -10.8).difference(cx.bld.buffer(0.5)), 0.3, (0, 1, 3))
    for u in (36, 52):
        G.bed(F.rect(u, 113.5, u + 13, 116.5), 0.3, (0, 1))

    G.paint(CONCRETE, walks)
    G.road(road.difference(taken.buffer(-0.3)))
    G.road(drive.difference(taken))
    cx.clear.append(unary_union([paved, walks]).buffer(1.0))

    gaps = unary_union([F.rect(U0 - 2, -8, U0 + 0.5, 8), F.rect(60, -30, 100, 30).intersection(taken.buffer(0.6)),
                        F.rect(70, -8, 100, 8), F.rect(-20, -32, 30, -25), cx.bld.buffer(1.0), F.rect(-11.5, -8, -7.5, 8),
                        F.rect(-6, 6, 7, 10), garage.buffer(0.8), F.rect(145, 80, 200, 130), taken.buffer(0.6),
                        F.rect(66, 110, 74, 116)])
    G.curb(road, gaps)
    G.curb(drive, gaps)

    # ---- markings: three lanes on South Ithan, two on the Mullen drive
    clip = road.difference(taken.buffer(0.2))
    yellow = [(-7, -3.0), (10, -3.2), (38, -3.2), (52, -1.8), (U1, -1.8)]
    G.paint(YELLOW, mark(bi.double_yellow([(u, -v) for u, v in yellow])).intersection(clip))
    G.paint(YELLOW, mark(bi.double_yellow([(u, -v) for u, v in [(-7, 1.2), (10, 0.6), (40, 0.6), (52, 1.9)]])).intersection(clip))
    G.paint(YELLOW, mark(bi.double_yellow([(U0, 1.2), (-12, 1.2)])).intersection(clip))
    G.line(W([(52, 1.9), (U1, 2.1)]), 0.15, clip=clip)
    G.line(W([(12, -5.3), (60, -5.3)]), 0.12, clip=clip)
    G.line(W([(12, 5.3), (60, 5.3)]), 0.12, clip=clip)
    G.paint(PAINT, unary_union([arrow(14, -1.3, -1, 0), arrow(64, 0.1, 1, 0), ahead(64, 4.1, 1, 0),
                                ahead(-2.6, 10.2, 0, 1), ahead(3.4, 10.2, 0, -1)]).intersection(clip))
    G.line(W([(0.5, 9.6), (0.5, 11.5)]), 0.15, YELLOW, clip=clip)

    dclip = drive.difference(taken).difference(court)
    G.paint(YELLOW, bi.double_yellow(drive_line).intersection(dclip))
    G.paint(PAINT, unary_union([ahead(112, 106.2, -1, 0), ahead(112, 110.0, 1, 0), ahead(77, 103.8, -1, 0)]).intersection(drive))

    # ---- garage portals
    portal(G, 0.5, 11.2, 5.0)
    portal(G, 72.7, 103.8, 3.0, along_u=False)
    G.box(*F.w(0.5, 10.6), 0.35, 0.8, 0, 0.15, GRANITE)
    G.box(*F.w(0.5, 10.4), 0.2, 0.2, 0.15, 1.3, BLUE)

    # ---- crossings
    for x in cx.X["crossings"]:
        if x["id"] == "aer-w20":
            x["pts"] = flat(W([(-8.5, 8.0), (9.5, 8.0)]))
            x["c"] = [round(t, 2) for t in F.w(0, 8.0)]
            x["half"] = 6.0
        elif x["id"] == "aer-s-ithan-garage":
            x["pts"] = flat(W([(-9.5, -7.6), (-9.5, 7.6)]))
            x["c"] = [round(t, 2) for t in F.w(-9.5, 0)]
            x["half"] = HALF
        elif x["id"] == "aer-commons-drive":
            s = commons.project(Point(x["c"]))
            (px, pz), (dx, dz) = bs.along(commons, s)
            x["pts"] = flat([(px - dz * 7.5, pz + dx * 7.5), (px + dz * 7.5, pz - dx * 7.5)])
            x["c"] = [round(px, 2), round(pz, 2)]
            x["half"] = 5.5

    # ---- walk graph along the new sidewalks
    cx.move({2737: F.w(-7.5, 8.0), 2738: F.w(8.5, 8.0), 1709: F.w(-9.5, 7.8), 1710: F.w(-15, 7.7), 1711: F.w(-20.5, 7.6)})
    end = cx.chain(2738, W([(25, 8.2), (45, 8.3), (65, 8.3), (85, 8.2), (105, 9), (119, 12.2)]))
    cx.link(end, 1942)
    a = cx.chain(1711, W(RAIL_WALK[1:]))
    b = cx.chain(a, W(FIELD_WALK[1:]))
    cx.chain(b, W([(78, 112), (86, 108), (90, 102.7), (110, 102.7), (130, 102.6), (140, 101.5), (147, 99)]), 1957)
    cx.crossing("aer-ithan-garage-court", F.w(74, 112.5), F.w(90, 102.7), MULLEN,
                "Unmarked walk across the turnaround court at the southeast corner of Ithan Garage.", "none", "unmarked")
    cx.add_path(south, "South Ithan Avenue south sidewalk", 2.2)
    cx.add_path(rail, "Ithan Garage rail-side walk", 2.2)
    cx.add_path(field, "Softball field walk", 2.0)
    cx.add_path(mwalk, "Mullen drive sidewalk", 2.0)

    # ---- trees and lamps
    cx.clear.append(strip_w)
    trees = [(-23.5, 22), (-16, 16), (-15.5, 30), (-16, 44), (-15.5, 58), (-14, 74), (-13.5, 88), (-21.5, 78), (-21, 92),
             (-14, 118), (-4, 121), (20, 116), (42, 116), (58, 116), (100, 116), (118, 116.5), (132, 116)]
    for u, v in trees:
        cx.tree(*F.w(u, v), 3.0, 8.5)
    lamps = [(-14, 9.8), (14, 10.2), (36, 10.2), (58, 10.3), (20, -10.8), (44, -10.8), (66, -10.6),
             (-18.4, 30), (-17.4, 60), (-15.8, 90), (2, 113.6), (30, 113.4), (60, 114), (96, 113.2), (124, 113.4), (140, 113)]
    for u, v in lamps:
        cx.lamp(*F.w(u, v))
    cx.nolamp += [F.rect(U0, -12, 80, 12), F.rect(-24, 10, -10, 110), F.rect(-10, 108, 150, 122), F.rect(70, 98, 150, 115)]

    cx.info["h"] = {"lanes": 3, "width": 2 * HALF, "drive_width": DRIVE_W, "trees": len(trees), "lamps": len(lamps)}
