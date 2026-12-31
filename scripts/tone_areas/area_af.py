"""Areas A and F: the drives on either side of St. Thomas of Villanova Church.

Outlines were traced on the DVRPC 2025 orthophoto in the church frame, with
u east and v south. The traced `church` site from bake_sites.py is rebuilt in
place so nothing of the old outline survives beneath the new one.
"""
from __future__ import annotations

import bake_tone_hardscape as th
from tone_areas.common import *  # noqa: F403

F = Frame.deg(0, 0, 13.56)
# Least-squares circle through the island edge on DVRPC 2025.
ISLAND, R = (-29.5, -3.4), 6.0

# Area A: the paved loop west of the nave.
WEST = [(-80, -15.8), (-70, -12.6), (-60, -9.2), (-52, -7.2), (-47, -8.6), (-42, -12.0), (-36, -15.6), (-30, -16.6),
        (-24.5, -15.4), (-20.5, -12.5), (-18.6, -8), (-18.4, -2), (-19.2, 4), (-19.6, 10), (-18.6, 16),
        (-16.2, 21.5), (-13.4, 25.4), (-10, 26.0), (-10, 31.2), (-14, 31.2), (-18, 28.6), (-22.5, 23.5),
        (-27, 18.6), (-32, 14.2), (-38, 10.2), (-44, 6.4), (-49, 3.0), (-53, 0.6), (-60, -1.8), (-70, -5.2), (-80, -8.4)]
# Unmarked kerbside spaces: (from, to, spaces, cars).
KERBSIDE = [((-48.6, 1.6), (-33.4, 11.0), 3, 3), ((-20.4, -11.5), (-20.2, 1.5), 2, 2), ((-50.5, -5.6), (-44.3, -8.0), 1, 1)]
WEST_WALK = [(-70, 26.8), (-58, 24.4), (-45, 20.6), (-36, 17.8), (-30, 15.6)]

# Area F: the brick drive east of the nave.
EAST_EDGE = [(7, 26.0), (12, 25.6), (17, 24.6), (21.5, 22.6), (24.6, 19.6), (26.0, 16.0), (25.8, 12.5), (24.4, 8),
             (22.6, 3), (20.8, -2), (20.4, -7), (20.0, -12), (18.8, -16.5), (16.4, -21), (13.6, -26), (11.2, -31)]
LAWN_I = [(34.0, 2.6), (37, 1.6), (42, 1.6), (45.6, 2.4), (47.4, 4.6), (47.6, 7.6), (46.2, 10.6), (44.0, 13.6),
          (41.6, 16.0), (39.0, 16.8), (36.8, 15.8), (35.2, 13.2), (33.8, 10), (32.8, 7), (32.8, 4.4)]
# East edge of the brick, along the cemetery.
CEM_EDGE = [(64, 1.4), (61, 2.6), (58.4, 5.6), (55.4, 9.8), (52.4, 14.0), (49.6, 18.0), (47.2, 21.6), (45.8, 25.0),
            (45.6, 28.6), (45.2, 32), (44.6, 36.6)]
EAST_WALK = [(44, 28.0), (52, 27.2), (58, 26.6), (70, 26.0)]
WALL = [(8.6, 21.8), (12.5, 21.2), (16.2, 19.4), (18.8, 16.6), (20.2, 13), (20.2, 9), (19.6, 4), (19.0, -1), (18.6, -6), (18.2, -11)]
NORTH = [(20.5, 4), (18.8, -2), (18.0, -8), (17.8, -13), (15.8, -17.5), (12.0, -23), (10.2, -27), (8.6, -32), (7.2, -38), (5.0, -45),
         (3.0, -51), (1.1, -58.2)]
ALUMNI = [(1.1, -58.2), (6, -52.5), (12, -49.6), (20, -48.6), (27, -47.8), (33, -46.0), (38.5, -43.4), (43, -40.6),
          (48, -38.8), (54, -38.6), (62, -39.2), (71.8, -39.9)]
ALUMNI_LINK = [(9.5, -29), (12.5, -36), (17, -41.5), (23, -45.2), (30, -46.6)]


def W(u, v):
    return F.w(u, v)


def L(g):
    """(u, v) geometry into the site frame (v north)."""
    return affinity.scale(g, 1, -1, origin=(0, 0))


def S2W(g):
    return bs.CHURCH.geom_w(L(g))


def loop(seq, step=1.0):
    """Closed smooth outline."""
    q = list(seq)
    c = list(smooth([q[-1], *q, q[0], q[1]], step).coords)
    a = min(range(len(c) // 2 + 1), key=lambda i: math.dist(c[i], q[0]))
    b = min(range(len(c) // 2, len(c)), key=lambda i: math.dist(c[i], q[0]))
    return Polygon(c[a:b]).buffer(0)


def ribbon(seq, w):
    return band(smooth(seq, 1.0), w)


def east_brick():
    edge = lambda seq: list(smooth(seq, 1.0).coords)
    south = edge([(37.4, 36.6), (37.0, 33.5), (35.2, 31.0), (32, 29.6), (27, 29.6), (20, 30.4), (12, 31.0), (7, 31.2)])
    north = edge([(15, -24), (20, -17), (22.5, -12), (25, -8.2), (27.5, -5.4), (30.5, -4.2), (33, -5.0), (36, -6.4),
                  (42, -6.6), (50, -6.6), (57, -6.4), (61, -5.4), (70, -5.2)])
    body = Polygon(edge(EAST_EDGE) + north + [(70, 0.8)] + edge(CEM_EDGE) + south).buffer(0)
    return soft(body.union(ribbon(NORTH[1:], 6.2)), 1.5)


def build(cx):
    S = bs.church()
    old = S.layers
    # Layers of bs.church(): 0 lawn, 1-2 walk beds, 3-4 east beds, 5-6 brick, 7 west drive, 8 road, 9+ walks.
    assert [m for m, _ in old[5:9]] == [BLUESTONE, BRICK, DRIVE, ASPHALT]
    zone = unary_union([S.zone, L(box(-64, -17, 64, 0)), L(box(-76, -17, -60, 0)), L(box(4, -34, 26, 0))]).buffer(0.01).buffer(-0.01)
    S.zone = zone = Polygon(max(parts(zone), key=lambda p: p.area).exterior)
    bld = affinity.scale(bs.CHURCH.geom_l(cx.bld.intersection(F.rect(-90, -80, 90, 60))), 1, -1, origin=(0, 0))

    # ---- A
    island = disc(*ISLAND, R, 72)
    west = loop(WEST).difference(bld.buffer(0.4))
    west = west.difference(island)
    wwalk = ribbon(WEST_WALK, 2.4).difference(west)

    # ---- F
    lawn_i = loop(LAWN_I)
    east = east_brick().difference(bld.buffer(0.3)).difference(lawn_i)
    ewalk = ribbon(EAST_WALK, 2.4).difference(east)
    wall = smooth(WALL, 1.0)
    outside = Polygon([*wall.coords, (18.2, -14), (30, -14), (30, 28), (8.6, 28)]).buffer(0).intersection(box(0, -4, 30, 30))
    bed = outside.difference(east.buffer(0.45)).difference(wall.buffer(0.45)).difference(box(0, 25.5, 30, 40))
    bed = max(parts(bed.buffer(-0.2).buffer(0.2)), key=lambda p: p.area)
    inside = Polygon([*wall.coords, (5, -10), (5, 21.8)]).buffer(0).difference(wall.buffer(0.5)).difference(bld.buffer(0.2))

    road = old[8][1]
    S.layers = [(LAWN, zone), *old[1:3]]
    S.shrubs = [t for i in range(0, len(S.shrubs), 5) if S.shrubs[i + 1] < -36 for t in S.shrubs[i:i + 5]]
    S.curbs, S.walls = [], S.walls[1:]
    S.rng = bs.np.random.default_rng(1842)

    S.bed(L(bed), 0.7, (0, 0, 1, 3, 2), (0.45, 0.85))
    S.bed(L(max(parts(inside.intersection(box(0, 6, 30, 30))), key=lambda p: p.area).buffer(-0.3)), 0.3, (0, 1), (0.5, 0.9))
    brick = unary_union([east, ewalk])
    S.paint(CONCRETE, L(brick.buffer(0.4, quad_segs=6)))
    S.paint(BRICK, L(brick))
    S.paint(CONCRETE, L(wwalk))
    S.paint(ASPHALT, L(west))
    S.paint(LAWN, L(island))
    S.paint(BED, L(disc(*ISLAND, 3.6, 48)))
    S.layers += [old[8], *old[9:]]

    S.curb(L(west), L(unary_union([box(-90, -30, -75, 10), box(-12, 20, 0, 40)])))
    S.curb(road, box(30, -112, 50, -106).union(box(30, -37, 50, -35)))
    S.curb(L(east.intersection(box(8.6, -33, 63, 36.4))),
           L(unary_union([box(0, 20, 9.2, 40), box(62.5, -10, 80, 10), box(0, -40, 20, -32.5), box(36, 35.8, 47, 40), ewalk.buffer(0.2)])))
    S.wall([(u, -v) for u, v in wall.simplify(0.05).coords], 0.9, 0.55)

    # Planting of the round island around a small stone pedestal.
    cu, cv = ISLAND
    for k in range(20):
        a = 2 * math.pi * k / 20
        S.shrubs += [round(cu + 4.9 * math.cos(a), 2), round(-(cv + 4.9 * math.sin(a)), 2), 0.62, 0.6, 0]
    for k in range(12):
        a = 2 * math.pi * (k + 0.5) / 12
        S.shrubs += [round(cu + 2.6 * math.cos(a), 2), round(-(cv + 2.6 * math.sin(a)), 2), 0.6, 0.7, (2, 4, 3)[k % 3]]
    posts = []
    for r0, r1, y0, y1, m in ((1.1, 1.1, 0, 0.25, GRANITE), (0.7, 0.6, 0.25, 1.5, LIME), (0.8, 0.8, 1.5, 1.7, LIME),
                              (0.35, 0.22, 1.7, 3.0, 16), (0.16, 0.14, 3.0, 3.35, 16)):
        posts += [cu, -cv, r0, r1, y0, y1, m, 12]
    S.extra = {"posts": posts, "stalls": []}

    # Kerbside parking, recorded as unmarked spaces.
    R_ = rng("church circle")
    for a, b, n, cars in KERBSIDE:
        d = unit(b[0] - a[0], b[1] - a[1])
        nrm = (-d[1], d[0])
        marks = []
        for k in range(n + 1):
            c = (a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)
            marks.append({"cell": flat([W(c[0] - nrm[0] * 1.3, c[1] - nrm[1] * 1.3), W(c[0] + nrm[0] * 1.3, c[1] + nrm[1] * 1.3)]), "paint": []})
        S.extra["stalls"].append({"depth": 2.6, "pitch": round(math.dist(a, b) / n, 2), "parallel": True, "marks": marks})
        for k in range(cars):
            c = W(a[0] + (b[0] - a[0]) * (k + 0.5) / n, a[1] + (b[1] - a[1]) * (k + 0.5) / n)
            t = W(*d)  # the frame origin is the world origin
            cx.site_cars.append([round(c[0], 2), round(c[1], 2), round(math.atan2(t[0], t[1]), 3), R_.randrange(8)])

    S.road = unary_union([S.road, L(west).intersection(zone)])
    cx.S["sites"] = [S.out() if s["name"] == "church" else s for s in cx.S["sites"]]

    # The unnamed OSM green under the island is this garden.
    here = Point(W(*ISLAND))
    cx.C["greens"] = [g for g in cx.C["greens"] if g.get("name") or not poly(xy(g["footprint"])).contains(here)]
    cx.greens = [g for g in cx.greens if not g.contains(here)]

    # North of the site the same brick continues as paths.
    for i, seq, w in ((1060027517, NORTH[::-1], 6.2), (23557471, ALUMNI, 5.4)):
        p = next((p for p in cx.C["paths"] if p["id"] == i), None)
        if not p:
            continue
        q = [F.l(*t) for t in xy(p["pts"])]
        head = list(smooth(seq, 2.0).simplify(0.06).coords)
        if i == 23557471:
            head += [t for t in q if t[0] > 75]
        p["pts"], p["w"] = pts([W(*t) for t in head], close=False), w - 0.4
        cx.clear.append(way(p).intersection(F.rect(-10, -70, 75, 10)).buffer(w / 2 + 1))
        if i == 23557471:
            cx.add_path([W(*t) for t in smooth(ALUMNI_LINK, 2.0).simplify(0.06).coords], "St. Rita north brick link", 4.2, brick=True)
            cx.surface("brickpad", S2W(soft(unary_union([ribbon(ALUMNI_LINK, 4.6), ribbon(ALUMNI[:7], 5.4), ribbon(NORTH[6:], 6.2)]), 3)),
                       "St. Rita north junction", clear=False)
    p = next((p for p in cx.C["paths"] if p["id"] == 28457794), None)
    if p:
        q = xy(p["pts"])
        p["pts"], p["w"] = pts([W(56, -2.4), W(66, -2.2), *[t for t in q if F.l(*t)[0] > 70]], close=False), 5.4

    # Trees and the lamp.
    cx.S["trees"] = [t for t in cx.S["trees"] if math.dist(F.l(t[0], t[1]), (39, 8)) > 1]
    cx.clear.append(S2W(unary_union([west.buffer(2.5), east.buffer(3), lawn_i])))
    cx.tree(*W(40.5, 8.0), 4.5, 11)
    cx.tree(*W(-50, 12), 4.5, 11)
    cx.tree(*W(22, -34), 4.0, 10)
    cx.tree(*W(-46, -15), 3.5, 9)
    cx.PR["lamps"] = [l for l in cx.PR["lamps"] if math.dist(F.l(l[0], l[1]), (27, 22)) > 1]
    cx.lamp(*W(23.2, 18.6))
    cx.lamp(*W(-17.2, 12))

    cemetery(cx, lawn_i, bed)
    cx.info["a"] = {"island": [round(t, 2) for t in W(*ISLAND)], "radius": R, "cars": sum(k[3] for k in KERBSIDE)}
    cx.info["f"] = {"lawn_island": round(lawn_i.area, 1), "bed": round(bed.area, 1)}


def cemetery(cx, lawn_i, bed):
    """Move the earlier church-cemetery patch onto the traced edges."""
    edge = smooth(CEM_EDGE[1:9], 1.0)
    sgn = min((1.0, -1.0), key=lambda k: edge.offset_curve(k).distance(Point(70, 20)))  # toward the graves
    fence = edge.offset_curve(sgn)
    fence = substring(fence, 1.5, fence.length - 2.0)
    hedge = edge.offset_curve(sgn * 2.0)
    hedge = substring(hedge, 2.0, hedge.length - 2.5)
    # Leave a gateway where the east walk passes through.
    gate = ribbon(EAST_WALK, 4.4)
    runs = lambda q: [LineString([W(*t) for t in r.simplify(0.1).coords]) for r in lines(q.difference(gate)) if r.length > 1]
    fw, hw = runs(fence), runs(hedge)
    segs = lambda rs: [(a, b) for r in rs for a, b in zip(r.coords, list(r.coords)[1:])]

    gone = [s for s in cx.C["surfaces"] if s.get("_fix") == th.TAG and not s["name"].startswith("Bartley")]
    cx.drop(gone)
    new = []
    th.add_surf(new, "island", "Church east plaza island", S2W(lawn_i))
    th.add_surf(new, "mulch", "Church southeast foundation bed", S2W(bed))
    th.add_surf(new, "concrete", "Augustinian cemetery west curb", unary_union([r.buffer(0.3, cap_style=2) for r in fw]))
    th.add_surf(new, "mulch", "Cemetery west hedge strip", unary_union([r.buffer(0.6, cap_style=2) for r in hw]))
    cx.C["surfaces"] += new

    sh = th.Shell()
    for a, b in segs(fw):
        n = math.dist(a, b)
        ux, uz = unit(b[0] - a[0], b[1] - a[1])
        P = lambda s, y: (a[0] + ux * s, y, a[1] + uz * s)
        o = (-uz, 0, ux)
        sh.face([P(0, -0.1), P(n, -0.1), P(n, 0.2), P(0, 0.2)], th.STONE, o)
        for y in (0.35, 1.15):
            sh.face([P(0, y), P(n, y), P(n, y + 0.05), P(0, y + 0.05)], th.IRON, o)
        for k in range(max(1, round(n / 0.15))):
            s = (k + 0.5) * n / max(1, round(n / 0.15))
            sh.face([P(s - 0.015, 0.2), P(s + 0.015, 0.2), P(s + 0.015, 1.3), P(s - 0.015, 1.3)], th.IRON, o)
    for a, b in segs(hw):
        ux, uz = unit(b[0] - a[0], b[1] - a[1])
        nx, nz = -uz * 0.45, ux * 0.45
        c = [(a[0] + nx, a[1] + nz), (b[0] + nx, b[1] + nz), (b[0] - nx, b[1] - nz), (a[0] - nx, a[1] - nz)]
        sh.face([(x, 0.8, z) for x, z in c], th.HEDGE)
        for k in range(4):
            (x0, z0), (x1, z1) = c[k], c[(k + 1) % 4]
            mx, mz = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            sh.face([(x0, -0.1, z0), (x1, -0.1, z1), (x1, 0.8, z1), (x0, 0.8, z0)], th.HEDGE, ((x0 + x1) / 2 - mx, 0, (z0 + z1) / 2 - mz))
    for s in cx.C["shells"]:
        if s.get("_fix") == th.TAG and s.get("id") == 0:
            s["faces"] = sh.f
