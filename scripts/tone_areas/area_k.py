"""Area K: the Norristown High Speed Line bridge over South Ithan Avenue at Stadium station.

OSM tags both tracks here bridge=yes, layer=1 (ways 26315441 and 232067990)
and the road beneath them maxheight=10'0" (way 335442826). The rail and road
profiles are USGS 3DEP lidar (2015 Delaware Valley survey), shifted onto the
datum of data/terrain.json. web/ithan_bridge.js grades the terrain and builds
the structure from the `ithan_bridge` record written to data/sites.json.

Frame: t along the tracks toward the southeast, o toward the southwest.
"""
from __future__ import annotations

from shapely.ops import linemerge

import bake_intersection as bi
from tone_areas.common import *  # noqa: F403

ORIGIN = (195.27, 340.42, 52.27)
Q = Frame.deg(*ORIGIN)
H = Frame.deg(226.6, 321.9, -31.44)  # frame of area H, whose paving ends at u = -22
ROADS = (12157539, 335442826, 335442828)
SW_TRACK, NE_TRACK = (232067980, 26315441, 26315442), (27925326, 232067990, 232067977)
PLATFORMS = (539886140, 539886141)
OLD_PATHS = range(672695730, 672695736)
OLD_NODES = {1575, 1576, 1577, 1578, 1602, 1603, 1654, 1655, 1656, 1657, 1658, 1671, 1672, 1673, 1674}

# Lidar heights minus 141.09 m, the median offset to data/terrain.json around the crossing.
RAIL_Y = [(-100, -10.12), (-60, -10.19), (-20, -10.21), (0, -10.24), (20, -10.47), (40, -10.67), (60, -10.94),
          (80, -11.19), (100, -11.45), (130, -11.89)]
# Along the road, u positive toward the garage (northeast).
ROAD_Y = [(-80, -14.90), (-40, -14.79), (-20, -14.69), (-10, -14.65), (0, -14.50), (10, -14.14), (20, -13.49),
          (30, -12.90), (40, -12.33), (60, -11.16)]
DEPTH = 0.95     # rail bed to girder underside
LIFT = 0.6       # platform above the rail bed
SPAN = (-5.0, 7.0)  # abutment faces, metres across the road (positive southeast)
WALK = 5.6       # sidewalk centre under the span
T0, T1 = 20.0, 66.0
REACH = (-110.0, 140.0)
RAMP_T, RAMP_OFF = 26.0, 6.7  # foot of the ramp behind the southwest platform


def build(cx):
    rail = {r["id"]: r for r in cx.C["rail"]}
    road = linemerge([way(cx.road(i)) for i in ROADS])
    k0 = road.project(Point(ORIGIN[:2]))
    a, b = road.interpolate(k0 - 30).coords[0], road.interpolate(k0 + 30).coords[0]
    if b[0] < a[0]:
        a, b = b, a
    (ta, oa), (tb, ob) = Q.l(*a), Q.l(*b)
    du = unit(tb - ta, ob - oa)          # along the road, northeast
    ds = (-du[1], du[0])                 # across the road, southeast
    if ds[0] < 0:
        ds = (-ds[0], -ds[1])
    c0 = Q.l(*road.interpolate(k0).coords[0])
    R = lambda u, s: (c0[0] + du[0] * u + ds[0] * s, c0[1] + du[1] * u + ds[1] * s)
    RW = lambda u, s: Q.w(*R(u, s))

    def track(ids):
        L = linemerge([way(rail[i]) for i in ids])
        return lambda t: Q.l(*L.intersection(LineString([Q.w(t, -60), Q.w(t, 140)])).coords[0])[1]

    sw, ne = track(SW_TRACK), track(NE_TRACK)
    ts = [REACH[0] + 5 * i for i in range(int((REACH[1] - REACH[0]) / 5) + 1)]

    # ---- retire the at-grade station
    cx.drop_named("Stadium-Ithan platform")
    cx.drop([rail[i] for i in PLATFORMS], "rail")
    cx.drop([p for p in cx.C["paths"] if p["id"] in OLD_PATHS], "paths")
    for s in cx.C["shells"]:
        if s.get("id") == 0:
            f = s["faces"]
            keep = []
            for i in range(0, len(f), 13):
                t, o = Q.l(f[i], f[i + 2])
                if not (10 < t < 80 and -12 < o < 12):
                    keep += f[i:i + 13]
            s["faces"] = keep
    G = cx.C["graph"]
    G["edges"] = [e for e in G["edges"] if e["a"] not in OLD_NODES and e["b"] not in OLD_NODES]

    # ---- stairs from the sidewalk up to each platform end
    stairs = []
    for f, sign in ((sw, 1), (ne, -1)):
        o = f(T0) + sign * 4.0  # clear of the fill behind the abutment
        # Foot beside the sidewalk, head at the platform end.
        foot_t = next(t / 10 for t in range(0, 200) if (t / 10 - c0[0]) * ds[0] + (o - c0[1]) * ds[1] > SPAN[1] + 1.6)
        stairs.append({"a": [round(foot_t, 2), round(o, 2)], "b": [T0, round(o, 2)]})

    # ---- road and sidewalk beneath the span
    u_h = (Q.l(*H.w(-22, 0))[0] - c0[0]) * du[0] + (Q.l(*H.w(-22, 0))[1] - c0[1]) * du[1]
    side_h = lambda v: (Q.l(*H.w(-22, v))[0] - c0[0]) * ds[0] + (Q.l(*H.w(-22, v))[1] - c0[1]) * ds[1]
    s_lo, s_hi, s_walk = side_h(-5.8), side_h(5.8), side_h(7.6)
    U_SW = -34.0
    edge = lambda pts_: Polygon([RW(u, s) for u, s in pts_]).buffer(0)
    pave = edge([(u_h + 0.6, s_lo), (u_h, s_lo), (6, -4.6), (-8, -4.5), (U_SW, -4.5), (U_SW, 4.5), (-8, 4.5), (6, 4.4),
                 (u_h, s_hi), (u_h + 0.6, s_hi)])
    walk = [RW(u_h + 1.0, s_walk), RW(u_h, s_walk), RW(7, WALK), RW(-12, WALK), RW(-16, WALK + 0.4)]
    p = cx.path(26944750)
    rest = xy(p["pts"])[1:]
    bend = list(smooth([walk[-1], RW(-20, WALK + 2.5), RW(-27, 17), rest[0]], 2).coords)
    walk += bend[1:]
    p["pts"] = pts(rest, close=False)
    # Apron from the sidewalk to the foot of the ramp behind the southwest platform.
    ramp_o = sw(T0) + RAMP_OFF
    apron = [RW(-16, WALK + 0.4), Q.w(12, ramp_o + 0.6), Q.w(RAMP_T + 1, ramp_o)]
    zone = unary_union([pave.buffer(6), LineString(walk).buffer(6), LineString(apron).buffer(6)]).convex_hull
    S = cx.ground("ithan_underpass", zone, *ORIGIN)
    feet = [band([Q.w(*st["a"]), RW((st["a"][0] - c0[0]) * du[0] + (st["a"][1] - c0[1]) * du[1], WALK)], 2.4, cap=1) for st in stairs]
    walks = unary_union([band(walk, 2.4), band(smooth(apron, 2), 3.0), *feet]).difference(pave)
    S.paint(CONCRETE, walks)
    S.road(pave)
    S.curb(pave, unary_union([edge([(u_h - 0.3, -9), (u_h + 3, -9), (u_h + 3, 9), (u_h - 0.3, 9)]),
                              edge([(U_SW - 2, -9), (U_SW + 0.3, -9), (U_SW + 0.3, 9), (U_SW - 2, 9)])]))
    S.paint(YELLOW, bi.double_yellow([RW(u_h, side_h(1.2)), RW(2, 0.5), RW(-16, 0), RW(U_SW, 0)]).intersection(pave))
    cx.clear.append(unary_union([pave, walks]).buffer(1.0))

    # ---- walk graph: under the span, with a stair up to each platform
    u_of = lambda q: (q[0] - c0[0]) * du[0] + (q[1] - c0[1]) * du[1]
    north = cx.nearest(*RW(u_h, s_walk))
    cx.move({1489: RW(-16, WALK + 0.4)})
    prev = north
    for st in sorted(stairs, key=lambda st: -u_of(st["a"])):
        n = cx.chain(prev, [RW(u_of(st["a"]), WALK)])
        cx.chain(n, [Q.w(*st["a"]), Q.w(*st["b"]), Q.w(T0 + 8, st["b"][1])])
        prev = n
    cx.chain(prev, [RW(-12, WALK)], 1489)

    # ---- keep trees and generated lamps off the structure
    crest = Polygon([Q.w(t, ne(t) - 5) for t in ts[8:-4]] + [Q.w(t, sw(t) + 5) for t in ts[8:-4][::-1]]).buffer(0)
    station = fpoly(Q, [(4, -11), (T1 + 4, -8), (T1 + 4, 15), (4, 15)])
    cx.clear += [crest, station]
    cx.nolamp += [crest, station, edge([(U_SW, -8), (u_h, -8), (u_h, 10), (U_SW, 10)])]

    r2 = lambda v: round(v, 2)
    cx.S["ithan_bridge"] = {
        "frame": [Q.cx, Q.cz, round(Q.ux, 6), round(Q.uz, 6)],
        "road": [r2(c0[0]), r2(c0[1]), round(du[0], 6), round(du[1], 6), round(ds[0], 6), round(ds[1], 6)],
        "t0": REACH[0], "step": 5, "sw": [r2(sw(t)) for t in ts], "ne": [r2(ne(t)) for t in ts],
        "rail_y": [list(q) for q in RAIL_Y], "road_y": [list(q) for q in ROAD_Y],
        "depth": DEPTH, "lift": LIFT, "span": list(SPAN), "walk": WALK, "platforms": [T0, T1], "stairs": stairs,
        "ramp": [RAMP_T, RAMP_OFF], "paved": [U_SW, r2(u_h)],
        "posted_clearance": 3.05,
    }
    cx.info["k"] = {"carries": "rail", "crosses": "South Ithan Avenue", "osm": [26315441, 232067990, 335442826],
                    "rail_y": -10.24, "road_y": -14.50, "clearance": round(-10.24 - DEPTH + 14.50, 2)}
