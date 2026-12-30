"""Villanova Station: Spring Mill Road bridge, realigned tracks, walk graph.

Frames match web/station_site.js. Bridge frame (u along the road to the NE,
v to the NW); rail frame (t along the tracks to the SE, o toward Mendel).
"""
import json
import math
from pathlib import Path

SRC = json.loads((Path(__file__).parent / "station_src.json").read_text())

A, B = (-4.68, -285.20), (88.70, -345.05)
_L = math.dist(A, B)
C, S = (B[0] - A[0]) / _L, (B[1] - A[1]) / _L


def bw(u, v):
    return (A[0] + u * C + v * S, A[1] + u * S - v * C)


def bl(x, z):
    return ((x - A[0]) * C + (z - A[1]) * S, (x - A[0]) * S - (z - A[1]) * C)


RO = bw(61.8, 0)
_p = bw(61.8 + 42, -90.7)
_l = math.dist(RO, _p)
RC = ((_p[0] - RO[0]) / _l, (_p[1] - RO[1]) / _l)


def rw(t, o):
    return (RO[0] + t * RC[0] - o * RC[1], RO[1] + t * RC[1] + o * RC[0])


def rl(x, z):
    dx, dz = x - RO[0], z - RO[1]
    return (dx * RC[0] + dz * RC[1], -dx * RC[1] + dz * RC[0])


# Track centres measured on DVRPC 2025 (OSM tracks 1-4).
TRACKS = [4.1, 0.35, -3.4, -7.15]
TRACK_OF = {705860148: 0, 1107866898: 0, 92988046: 1, 1107866897: 1,
            121297825: 2, 1107866896: 2, 16391556: 3, 1107866895: 3}
T_FULL = (-120, 200)
T_BLEND = 140
WALK_V = -6.6
SW_TOP, SW_FOOT, SW_V = 50.0, 41.0, -9.4
SW_J = (38.5, -10.8)
# Switchback stair beside the pier: upper flight runs back to the landing.
NE_TOP, NE_MID, NE_V1, NE_V2 = 92.0, 84.0, -9.1, -11.3
SW_STAIR = [(SW_TOP, SW_V), ((SW_TOP + SW_FOOT) / 2, SW_V), (SW_FOOT, SW_V)]
NE_STAIR = [(NE_TOP, NE_V1), (NE_MID, NE_V1), (NE_MID, NE_V2), (NE_TOP, NE_V2)]
S_WALK = [(34.3, 8.6), (56.0, 8.6), (58.8, 10.0), (59.2, 15.0)]
N_WALK = [(40.9, -10.6), (57.0, -10.6), (58.4, -13.5)]
S_RAMP = [(77.8, 13.2), (129.8, 13.3), (129.7, 11.8), (73.4, 11.8)]
N_RAMP = [(72.5, -14.7), (121.1, -15.5), (121.0, -17.0), (75.6, -17.0)]
OLD_TUNNEL = {705834881, 26944744, 705834880}


def pts(P):
    return [{"x": round(x, 2), "z": round(z, 2)} for x, z in P]


def flat(P):
    return [round(c, 2) for p in P for c in p]


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def realign(P, target):
    L = [rl(*p) for p in P]
    out = []
    for i, ((t, o), p) in enumerate(zip(L, P)):
        if i:
            t0, o0 = L[i - 1]
            n = int(abs(t - t0) // 10)
            if n > 1 and max(t, t0) > T_FULL[0] - T_BLEND and min(t, t0) < T_FULL[1] + T_BLEND:
                for k in range(1, n):
                    out.append(shift(t0 + (t - t0) * k / n, o0 + (o - o0) * k / n, target))
        q = shift(t, o, target)
        out.append(q if q else tuple(p))
    return [q for q in out if q]


def shift(t, o, target):
    d = max(T_FULL[0] - t, t - T_FULL[1], 0)
    w = 1 - smooth(d / T_BLEND)
    return rw(t, o + (target - o) * w) if w > 0 else None


def far_walk(t, o):
    """Keep the far underpass sidewalk (way 40532642) off the access road."""
    if -6 < t < 44 and -42.5 < o < -37:
        k = smooth((t + 4) / 8) * (1 - smooth((t - 34) / 9))
        return o + (-41.2 - o) * k
    return o


class Graph:
    def __init__(self, G):
        self.G = G
        self.N = G["nodes"]

    def p(self, i):
        return (self.N[2 * i], self.N[2 * i + 1])

    def find(self, q, tol=0.6):
        best, bd = None, tol
        for i in range(len(self.N) // 2):
            d = math.dist(self.p(i), q)
            if d < bd:
                best, bd = i, d
        return best

    def move(self, i, q):
        self.N[2 * i], self.N[2 * i + 1] = round(q[0], 2), round(q[1], 2)

    def add(self, q):
        self.N += [round(q[0], 2), round(q[1], 2)]
        return len(self.N) // 2 - 1

    def drop(self, pred):
        self.G["edges"] = [e for e in self.G["edges"] if not pred(e["a"], e["b"])]

    def link(self, a, b, k=1.0):
        if a is None or b is None or a == b:
            return
        for e in self.G["edges"]:
            if {e["a"], e["b"]} == {a, b}:
                return
        self.G["edges"].append({"a": a, "b": b, "cm": max(1, round(math.dist(self.p(a), self.p(b)) * 100 * k))})

    def chain(self, a, P, b, k=1.0):
        prev = a
        for q in P:
            i = self.add(q)
            self.link(prev, i, k)
            prev = i
        self.link(prev, b, k)

    def deg(self, i):
        return sum(1 for e in self.G["edges"] if i in (e["a"], e["b"]))


def seg(a, b, n):
    return [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(1, n)]


def fix_graph(G):
    g = Graph(G)
    if g.find(bw(SW_TOP, WALK_V), 0.05) is not None and g.find(bw(NE_TOP, WALK_V), 0.05) is not None:
        return
    L = lambda i: bl(*g.p(i))
    R = lambda i: rl(*g.p(i))
    start = g.find(bw(-0.5, -5.9))
    end = g.find(bw(114.5, -9.0))
    sw_j = g.find(bw(37.7, -8.9))
    ne_j = g.find(bw(101.5, -15.5))
    near_a = g.find(bw(93.3, 1.3))
    far_a = g.find(bw(101.6, 7.1))
    far_b = g.find(bw(111.1, -12.9))
    if None in (start, end, sw_j, ne_j, near_a, far_a, far_b):
        print("station: walk graph not recognised; left unchanged")
        return

    # The original graph welded the underpass footways to the deck sidewalk.
    sw_next, sw_west = g.find(bw(47.0, -18.1)), g.find(bw(30.8, -10.5))
    inside = lambda i: i not in (start, end, sw_j) and 1 < L(i)[0] < 114 and -13.6 < L(i)[1] < 0.5
    g.drop(lambda a, b: inside(a) or inside(b))
    g.drop(lambda a, b: {a, b} == {far_a, g.find(bw(103.8, 2.4))} or far_a in (a, b) and L(b if a == far_a else a)[1] < 5)

    # Far sidewalk off the carriageway.
    for i in range(len(g.N) // 2):
        t, o = R(i)
        o2 = far_walk(t, o)
        if o2 != o:
            g.move(i, rw(t, o2))

    # Southwest ramp head moves off the embankment edge.
    g.move(sw_j, bw(*SW_J))
    g.link(sw_j, sw_next)
    g.link(sw_j, sw_west)
    g.move(end, bw(114.5, WALK_V))

    top1, top2 = g.add(bw(SW_TOP, WALK_V)), g.add(bw(NE_TOP, WALK_V))
    g.chain(start, seg(g.p(start), g.p(top1), 7), top1)
    g.chain(top1, seg(g.p(top1), g.p(top2), 6), top2)
    g.chain(top2, seg(g.p(top2), g.p(end), 3), end)
    g.chain(top1, [bw(*q) for q in SW_STAIR], sw_j)
    g.chain(top2, [bw(*q) for q in NE_STAIR], ne_j)
    g.chain(near_a, seg(g.p(near_a), g.p(ne_j), 4), ne_j)
    g.chain(far_a, seg(g.p(far_a), g.p(far_b), 4), far_b)

    # Replace the former tunnel (t = 49) with the 2019 tunnel and its ramps.
    old = lambda i: 40 < R(i)[0] < 51 and -12.8 < R(i)[1] < 10.3
    south_pl, north_pl = g.find(rw(34.3, 10.6)), g.find(rw(40.9, -11.6))
    g.drop(lambda a, b: old(a) or old(b))
    g.drop(lambda a, b: {a, b} == {g.find(rw(34.3, 10.6)), g.find(rw(34.1, 8.7))})

    s_stair, s_well, n_well = g.find(rw(60.8, 15.1)), g.find(rw(73.4, 11.8)), g.find(rw(72.5, -13.4))
    s_in, s_out = g.find(rw(97.8, 11.8)), g.find(rw(102.2, 13.2))
    s_turn = g.find(rw(124.4, 13.3))
    s_side = g.find(rw(90.4, 19.2))
    n_stair = g.find(rw(59.8, -16.9))
    n_x, n_top, n_pl = g.find(rw(75.6, -14.8)), g.find(rw(75.6, -17.0)), g.find(rw(75.6, -12.3))
    n_turn, n_lot = g.find(rw(121.0, -17.0)), g.find(rw(119.1, -21.6))
    if None in (south_pl, north_pl, s_stair, s_well, n_well):
        return
    s_cross = g.find(rw(73.9, 17.6))
    bad = [{g.find(rw(72.8, 15.1)), s_cross}, {g.find(rw(77.8, 13.2)), s_cross}, {s_turn, g.find(rw(134.8, 13.2))},
           {s_in, s_out}, {g.find(rw(90.0, 13.2)), s_side}, {n_x, n_top}, {n_x, n_pl}, {n_turn, n_lot},
           {s_well, g.find(rw(73.3, 9.2))}, {n_well, g.find(rw(72.7, -8.2))}]
    g.drop(lambda a, b: {a, b} in bad)
    g.chain(s_well, seg(g.p(s_well), g.p(n_well), 4), n_well, 0.8)
    g.move(south_pl, rw(*S_WALK[0]))
    g.move(north_pl, rw(*N_WALK[0]))
    g.chain(south_pl, [rw(*q) for q in S_WALK[1:]], s_stair)
    g.chain(g.find(rw(77.8, 13.2)), [rw(77.6, 15.6), rw(77.4, 17.4)], s_cross)
    g.chain(g.find(rw(77.8, 13.2)), [rw(77.6, 9.4)], g.find(rw(*S_WALK[1])))
    if None not in (s_in, s_out, s_turn):
        turn = g.find(rw(129.7, 11.8))
        g.chain(s_in, seg(g.p(s_in), g.p(turn), 5), turn)
        g.chain(s_out, seg(g.p(s_out), g.p(s_turn), 4), s_turn)
    if None not in (n_stair, n_top, n_pl):
        g.chain(north_pl, [rw(*q) for q in N_WALK[1:]], g.find(rw(60.0, -13.3)))
        g.chain(n_top, [rw(75.6, -14.6)], n_pl)
        head = rw(*N_WALK[1])
        g.chain(n_pl, seg(g.p(n_pl), head, 3), g.find(head))
        if n_lot is not None:
            side = g.find(rw(75.3, -19.1))
            g.chain(side, seg(g.p(side), g.p(n_lot), 6), n_lot)


def spec():
    return {
        "name": "villanova_station",
        "kind": "road_over_rail",
        "osm_road": "way/27925309",
        "osm_sidewalk": "way/40532651",
        "osm_tunnel": ["way/1573497194"],
        "nbi": "14979",
        "road": [-4.68, -285.20, 18.89, -300.31, 42.47, -315.42, 66.04, -330.53, 88.70, -345.05],
        "sidewalk": flat([bw(-0.5, -5.9), bw(SW_TOP, WALK_V), bw(NE_TOP, WALK_V), bw(114.5, WALK_V)]),
        "half": 5.0,
        "sidewalk_w": 1.8,
        "clearance": 5.21,
        "tracks": TRACKS,
        # Walks drawn by web/station_site.js: tunnel, stairs, ramps, platforms.
        "walks": [flat([rw(*q) for q in W]) for W in (
            [(73.4, 11.8), (72.5, -13.4)],
            [(26.7, 11.5), *S_WALK, (60.8, 15.1), (72.8, 15.1), (73.4, 11.8)],
            S_RAMP,
            [(77.8, 13.2), (77.6, 15.6), (77.4, 17.4), (73.9, 17.6)],
            [(56.0, 8.6), (77.6, 9.4), (77.8, 13.2)],
            [(16, -11), *N_WALK, (60.0, -13.3), (72.5, -13.4)],
            [(57, -11.0), (179, -11.0)],
            [*N_RAMP, (75.6, -12.3)],
            [(75.6, -17.0), (75.3, -19.1), (119.1, -21.6)])],
        "clear": [flat([bw(u, v) for u, v in ((-10, 9), (150, 9), (150, -14), (-10, -14))]),
                  flat([rw(t, o) for t, o in ((-40, 13), (190, 13), (190, -15), (-40, -15))]),
                  flat([rw(t, o) for t, o in ((-10, -15), (30, -15), (30, -46), (-10, -46))]),
                  flat([rw(t, o) for t, o in ((55, 19), (142, 19), (142, 10), (55, 10))]),
                  flat([rw(t, o) for t, o in ((55, -12), (126, -12), (126, -21), (55, -21))])],
    }


def bake(D):
    Cm, PR, ST, X = D["campus.min"], D["props"], D["sites"], D["crossings"]
    for r in Cm["rail"]:
        if r["id"] in TRACK_OF:
            r["pts"] = pts(realign(SRC["rail"][str(r["id"])], TRACKS[TRACK_OF[r["id"]]]))
        elif r["id"] == 195422929:
            r["pts"] = pts([rw(8, 8.0), rw(108, 8.0)])
        elif r["id"] == 195422915:
            r["pts"] = pts([rw(16, -10.8), rw(179, -10.8)])

    Cm["paths"] = [p for p in Cm["paths"] if p["id"] not in OLD_TUNNEL and p["id"] != 694705131]
    for p in Cm["paths"]:
        i = p["id"]
        if i == 40532651:
            p["pts"] = pts([bw(-0.5, -5.9), bw(8, WALK_V), bw(111, WALK_V), bw(140, WALK_V - 1.04), bw(165, -8.8)])
        elif i == 40532645:
            p["pts"] = pts([bw(SW_TOP, WALK_V), bw(SW_TOP, SW_V), bw(SW_FOOT, SW_V)])
        elif i == 40532650:
            p["pts"] = pts([bw(SW_FOOT, SW_V), bw(*SW_J)])
        elif i == 40532646:
            p["pts"] = pts([bw(NE_TOP, WALK_V), *[bw(*q) for q in NE_STAIR]])
        elif i == 40532638:
            p["pts"] = pts([rw(26.7, 11.5), rw(*S_WALK[0]), rw(*S_WALK[1])])
        elif i == 40532639:
            P = [tuple(q) for q in SRC["paths"][str(i)]]
            P[1] = bw(*SW_J)
            P[2] = bw(30.8, -10.8)
            p["pts"] = pts(P)
        elif i == 40532642:
            P = [tuple(q) for q in SRC["paths"][str(i)]]
            P[0] = bw(165, -8.8)
            out = P[:12]
            for q in P[12:]:
                t, o = rl(*q)
                out.append(rw(t, far_walk(t, o)))
            p["pts"] = pts(out)

    # The tunnel ramps keep their OSM ids; web/station_site.js draws them.
    # The aerial bake adds its own copies when it runs first.
    Cm["paths"] = [p for p in Cm["paths"] if p.get("name") not in ("Villanova Station south ramp", "Villanova Station north ramp")]
    have = {p["id"] for p in Cm["paths"]}
    for i, W in ((1573497192, S_RAMP), (1573497198, N_RAMP)):
        if i not in have:
            Cm["paths"].append({"id": i, "cls": "footway", "w": 1.8, "pts": pts([rw(*q) for q in W])})

    fix_graph(Cm["graph"])
    # Re-cost edges touched above.
    G = Cm["graph"]
    N = G["nodes"]
    for e in G["edges"]:
        a, b = (N[2 * e["a"]], N[2 * e["a"] + 1]), (N[2 * e["b"]], N[2 * e["b"] + 1])
        u, v = bl(*a)
        if 20 < u < 125 and -30 < v < 15:
            e["cm"] = max(1, round(math.dist(a, b) * 100))

    for x in X["crossings"]:
        if x["id"] == "osm-w40532651-23547629":
            x["pts"] = flat([bw(NE_TOP, WALK_V), bw(114.5, WALK_V)])
            x["c"] = flat([bw(103, WALK_V)])
            x["drawn_by"] = "site.js"
        elif x["id"] == "osm-r27925309-40532642":
            x["pts"] = flat([rw(10.3, -41.2), rw(32.4, -41.2)])
            x["c"] = flat([rw(19.6, -41.2)])

    S_ = spec()
    ST["station"] = S_
    zones = PR.setdefault("site_zones", [])
    for z in S_["clear"]:
        if z not in zones:
            zones.append(z)
    PR["sources"]["station_bridge"] = (
        "North Spring Mill Road (PA 320) bridge, NBI 14979 (1993), two continuous steel girder spans over the "
        "Keystone Corridor and the station access road (OSM way/27925309). Tracks realigned to DVRPC 2025. "
        "Platforms connect by the 2019 pedestrian tunnel (OSM way/1573497194)."
    )
