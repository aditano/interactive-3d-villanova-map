"""Area D: Stanford lot (South Campus Lot) and campus-wide stall striping.

Root cause. bake_geometry.py and bake_fix6.py gave every OSM parking polygon
one oriented bounding box (`rect`), and the lot shader tiles an endless grid
of 11.2 m stripes over that box. On the L-shaped South Campus Lot the box
(233 x 105 m, 22% filled) runs 5-30 degrees off both arms, so stripes cut
across the aisle, and the OSM outline itself sits about 3 m off the real
asphalt. Cars came from a second grid (place_cars: rows every 5.6/12.5 m from
the box edge) that never matched the shader's 18.1 m module.

Fix. Every striped surface is now an exact rectangle of whole 2.7 x 5.5 m
stalls beside a recorded aisle; the rest of each lot is plain asphalt.
"""
from __future__ import annotations

import bake_sites as bs
from tone_areas.common import *  # noqa: F403

NAME = "South Campus Lot"
AISLE = 27925465
# Frames on the OSM centreline of each arm; offsets measured on DVRPC 2025.
WEST = Frame.deg(93.3, 443.8, -29.68)
EAST = Frame.deg(202.5, 399.4, 54.91)
# (frame, aisle centre v, half width of aisle, north runs, south runs)
ARMS = [
    (WEST, -1.9, 3.4, [(0.5, 97.8)], [(-5.0, 28.0), (34.0, 53.0), (58.5, 96.5)]),
    (EAST, -1.4, 3.6, [(-6.0, 91.5), (95.0, 130.3), (134.5, 161.8)],
     [(-5.5, 13.6), (20.0, 88.0), (96.5, 126.5), (137.5, 145.8)]),
]


def stanford(cx):
    old = cx.drop_lot((150, 411.5))
    road = cx.road(AISLE)
    # Move the aisle centreline onto the real aisle.
    feed = cx.road(27925464)
    feed["pts"] = pts([*xy(feed["pts"])[:-1], WEST.w(-9, -1.9), WEST.w(0, -1.9)], close=False)
    line = [WEST.w(0, -1.9), WEST.w(100, -1.9), *list(smooth(
        [WEST.w(100, -1.9), WEST.w(108, -0.8), EAST.w(-9, -0.6), EAST.w(-2, -1.4)], 3).coords)[1:-1],
        EAST.w(-2, -1.4), EAST.w(157.4, -1.4)]
    road["pts"] = pts(line, close=False)
    cx.move({i: WEST.w(WEST.l(*cx.node(i))[0], -3.6) for i in cx.live()
             if -8 < WEST.l(*cx.node(i))[0] < 100 and -3.5 < WEST.l(*cx.node(i))[1] < -2.5})
    x = next(x for x in cx.X["crossings"] if x["id"] == "aer-w24")
    a, b = pairs(x["pts"])
    d = unit(b[0] - a[0], b[1] - a[1])
    x["pts"] = flat([(a[0] - d[0] * 1.2, a[1] - d[1] * 1.2), (b[0] + d[0] * 0.6, b[1] + d[1] * 0.6)])
    x["half"] = 4.0

    pave, rows = [], []
    for F, c, h, north, south in ARMS:
        u0 = min(r[0] for r in north + south)
        u1 = max(r[1] for r in north + south)
        aisle = [F.w(u0 - 4, c), F.w(u1 + 4, c)]
        pave.append(F.rect(u0 - 1, c - h - 0.3, u1 + 1, c + h + 0.3))
        for runs, s in ((north, -1), (south, 1)):
            for a, b in runs:
                g = cx.row(NAME, F, a, b, c + s * h, s * STALL_D, aisle=aisle, occ=0.62)
                rows.append(g)
                pave.append(g.buffer(0.35, join_style=2))
    # Bend between the arms, the entrance throat and the turnaround at the far end.
    bend = LineString(line).buffer(3.9, quad_segs=6)
    pave += [bend.intersection(WEST.rect(96, -12, 130, 30)), WEST.rect(-14, -3.2, 2, 3.0),
             fpoly(WEST, [(-14, -2.6), (-6, -5.3), (-6, 7.0), (-9, 4.0), (-14, 2.6)]),
             fpoly(EAST, [(157, -10.5), (163, -10.5), (166, -7), (166, 1), (160, 2.5), (157, 2.5)]),
             fpoly(EAST, [(126.5, 2), (137.5, 2), (137.5, 8), (133, 8), (131, 4), (126.5, 4)])]
    g = soft(unary_union(pave), 0.8).union(unary_union(rows)).difference(cx.bld.buffer(0.5))
    G = cx.ground("stanford_lot", g.buffer(6).envelope)
    g = cx.lot(G, NAME, g, rows, skip=WEST.rect(-20, -10, -12.5, 10))
    for F, c, h, _, south in ARMS:
        for (_, a), (b, _) in zip(south, south[1:]):
            if b - a < 9:
                isl = F.rect(a + 0.8, c + h + 1.0, b - 0.8, c + h + STALL_D).difference(g.buffer(0.4))
                G.bed(isl, 0.6, (0, 1))
    cx.info["d"] = {"lot": NAME, "old_area": round(old.area), "area": round(g.area),
                    "stalls": sum(s["stalls"] for s in cx.layers["stall"] if s["name"] == NAME)}


class Cover:
    """Everything that would hide or block a stall."""

    def __init__(self, cx):
        C = cx.C
        geoms = [way(r).buffer(road_half(r) + 0.55, cap_style=2) for r in C["roads"] if len(r["pts"]) > 1]
        geoms += [way(p).buffer((p["w"] / 2 + 0.2 if p.get("w", 0) > 0.3 else 1.1) + 0.05, cap_style=2)
                  for p in C["paths"] if len(p["pts"]) > 1]
        geoms += [poly(xy(p["footprint"])) for p in C["plazas"]]
        geoms += [box(195, 13, 205.5, 25.5), cx.bld.buffer(0.3), cx.rail]
        geoms += [LineString(pairs(x["pts"])).buffer(1.8) for x in cx.X["crossings"] if x["type"] not in ("bridge", "underpass")]
        for s in cx.S["sites"]:
            geoms += [parking.layer(s, L) for L in s["layers"]]
        for G in cx.grounds:
            geoms += [G.W(g) for _, g in G.S.layers]
        geoms += [surf_geom(s) for s in C["surfaces"] + cx.layers["top"]
                  if s["kind"] in ("island", "brickring") or s["kind"].startswith("over_")]
        self.g = [p for g in geoms for p in parts(g)]
        self.t = STRtree(self.g)

    def near(self, g):
        return unary_union([self.g[i] for i in self.t.query(g)])


def later_cover(S, i, g):
    """Non-asphalt surfaces painted after surface i."""
    out = []
    for s in S[i + 1:]:
        if s["kind"] in ("lot", "drive", "paint"):
            continue
        f = s["footprint"]
        x0, z0, x1, z1 = g.bounds
        if max(p["x"] for p in f) < x0 or min(p["x"] for p in f) > x1 or max(p["z"] for p in f) < z0 or min(p["z"] for p in f) > z1:
            continue
        out.append(surf_geom(s))
    return unary_union(out)


def chords(L, tol=0.8, lo=8.0):
    """Straight pieces of a polyline."""
    q = list(L.simplify(tol).coords)
    return [(a, b) for a, b in zip(q, q[1:]) if math.dist(a, b) >= lo]


def refit_fix8(cx, cover, S, i, s):
    """Re-cut a fix8 row into whole stalls of standard depth."""
    r = s["rect"]
    F = Frame(r[0], r[1], r[2], r[3])
    g = surf_geom(s)
    u0, v0, u1, v1 = F.bounds(g)
    sign = 1 if abs(r[5] - 0.6) < 0.01 else -1
    d = v1 if sign > 0 else -v0
    name = s["name"]
    # Nearest road beside the row decides which edge faces the aisle.
    mid = F.w((u0 + u1) / 2, sign * d / 2)
    best = None
    for rd in cx.C["roads"]:
        L = way(rd)
        dist = L.distance(Point(mid))
        if dist < 14:
            k = L.project(Point(mid))
            p, q = L.interpolate(max(0, k - 3)), L.interpolate(min(L.length, k + 3))
            t = unit(q.x - p.x, q.y - p.y)
            if abs(t[0] * F.ux + t[1] * F.uz) > 0.94:
                v = F.l(*L.interpolate(k).coords[0])[1]
                if best is None or abs(v - sign * d / 2) < best[0]:
                    best = (abs(v - sign * d / 2), v)
    edge, out = 0.0, sign
    if best and (best[1] - sign * d / 2) * sign > 0:
        edge, out = sign * d, -sign
    av = best[1] if best and (best[1] - edge) * out < 0 else edge - out * 3.5
    depth = min(STALL_D, max(5.0, d))
    a, b = sorted((edge, edge + out * depth))
    span = F.rect(u0 - 1, a - 1, u1 + 1, b + 1)
    clip = g.buffer(0.6, join_style=2).union(F.rect(u0, a, u1, b).intersection(g.buffer(0.6 + max(0, depth - d), join_style=2)))
    clip = clip.intersection(F.rect(u0 - 0.05, a - 0.1, u1 + 0.05, b + 0.1)).difference(cover.near(span)).difference(later_cover(S, i, span))
    n = len(cx.layers["stall"])
    cx.row(name, F, u0, u1 + 0.01, edge, out * depth, aisle=[F.w(u0, av), F.w(u1, av)], clip=clip, occ=0.0)
    return cx.layers["stall"][n:]


def layout(cx, cover, g, name, block):
    """Rows along the aisles mapped inside a lot, or along its long axis."""
    free = g.buffer(0.4).difference(cover.near(g.buffer(2))).difference(block)
    n0 = len(cx.layers["stall"])
    segs = []
    for rd in cx.C["roads"]:
        L = way(rd)
        if rd["cls"] != "service" or not L.intersects(g.buffer(-1)):
            continue
        for piece in lines(L.intersection(g.buffer(2))):
            segs += [(math.dist(a, b), a, b, road_half(rd)) for a, b in chords(piece)]
    segs.sort(key=lambda t: -t[0])
    aisles = unary_union([strip([a, b], 6.0) for _, a, b, _ in segs]) if segs else Polygon()
    for ln, a, b, h in segs:
        F = Frame.along(a, b)
        for s in (1, -1):
            cx.row(name, F, -2, ln + 2, s * max(3.2, h + 0.7), s * STALL_D, aisle=[a, b], clip=free.difference(aisles), occ=0.0)
    if len(cx.layers["stall"]) == n0:
        o = obb(g)
        F = Frame(*o[:4])
        hl, hw = o[4], o[5]
        if hw * 2 < 11.5:
            # A single row: the aisle is whichever side has a road nearer.
            roads = unary_union([way(rd) for rd in cx.C["roads"] if way(rd).distance(g) < 30])
            dn, dp = (roads.distance(Point(F.w(0, k * (hw + 3)))) if not roads.is_empty else k for k in (-1, 1))
            s = 1 if dn <= dp else -1
            e = -s * (STALL_D / 2)
            cx.row(name, F, -hl, hl + 0.01, e, s * STALL_D, aisle=[F.w(-hl, e - s * 3.5), F.w(hl, e - s * 3.5)],
                   clip=g.buffer(0.6).difference(cover.near(g.buffer(2))).difference(block), occ=0.0)
        else:
            # Double-loaded modules of 18 m centred in the lot.
            mods = max(1, int((2 * hw + 1) // 17.5))
            for m in range(mods):
                c = (m - (mods - 1) / 2) * 18.0
                for s in (1, -1):
                    cx.row(name, F, -hl, hl, c + s * 3.4, s * STALL_D, aisle=[F.w(-hl, c), F.w(hl, c)], clip=free, occ=0.0)
    return cx.layers["stall"][n0:]


def park(cx, rows, count, seed):
    cells = [c for s in rows for c in stalls_of(s)]
    R = rng(seed)
    R.shuffle(cells)
    for (x, z), _, yaw in cells[:count]:
        cx.cars.append([round(x, 2), round(z, 2), round(yaw + (math.pi if R.random() < 0.25 else 0), 3), R.randrange(8)])


def site_stalls(cx):
    """Record the hand-painted Drosdick stalls so the campus-wide test covers them."""
    site = next((s for s in cx.S["sites"] if s["name"] == "drosdick"), None)
    if not site:
        return
    rec, orig = [], bs.Site.stalls

    def spy(self, line, depth, side, fill=0.5, pitch=2.7):
        W = lambda p: [round(t, 2) for t in self.F.w(*p)]
        marks = []
        for i in range(int(line.length / pitch) + 1):
            (x, y), (dx, dy) = bs.along(line, i * pitch)
            nx, ny = -dy * side, dx * side
            seg = LineString([(x, y), (x + nx * depth, y + ny * depth)])
            # bake_sites clips each mark to the asphalt; keep the painted piece.
            cutp = max(lines(seg.intersection(self.road)), key=lambda q: q.length, default=None)
            piece = W(cutp.coords[0]) + W(cutp.coords[-1]) if cutp else []
            marks.append({"cell": W((x, y)) + W((x + nx * depth, y + ny * depth)), "paint": piece})
        rec.append({"depth": depth, "pitch": pitch, "marks": marks})
        return orig(self, line, depth, side, fill, pitch)

    bs.Site.stalls = spy
    try:
        bs.drosdick()
    finally:
        bs.Site.stalls = orig
    site["stalls"] = rec


def build(cx):
    stanford(cx)
    site_stalls(cx)
    cover = Cover(cx)
    S = cx.C["surfaces"]
    gone = prep(unary_union(cx.nocar))
    cars = [c for c in cx.PR["cars"] if not gone.contains(Point(c[0], c[1]))]
    tree = STRtree([Point(c[0], c[1]) for c in cars])
    names = [(poly(p["ring"]), p.get("name")) for p in cx.PR["parking"] if p.get("name")]
    out, fixed, generic = [], 0, 0
    for i, s in enumerate(S):
        if s["kind"] != "lot" or s.get("_fix") == TAG:
            out.append(s)
            continue
        g = surf_geom(s)
        n = len(tree.query(g, predicate="contains"))
        if s.get("_fix") == "fix8":
            rows = refit_fix8(cx, cover, S, i, s)
            name = s["name"]
            fixed += 1
        else:
            name = next((nm for p, nm in names if p.contains(g.representative_point())), f"Lot at {g.centroid.x:.0f},{g.centroid.y:.0f}")
            # A lot that a later bake already laid rows over keeps only those rows.
            over = any(t["kind"] == "drive" and t.get("_fix") == "fix8" and g.contains(Point(xy(t["footprint"])[1]))
                       and surf_geom(t).intersection(g).area > 0.8 * g.area for t in S[i + 1:])
            rows = [] if over else layout(cx, cover, g, name, later_cover(S, i, g))
            generic += 1
            cx.nolamp.append(g)
        park(cx, rows, n, f"{name}{i}")
        # The old outline stays as plain asphalt beneath the new rows.
        out.append({**{k: v for k, v in s.items() if k != "rect"}, "kind": "drive", "name": name})
    cx.C["surfaces"] = out
    cx.PR["cars"] = []
    cx.PR["sources"]["tone_areas"] = ("scripts/tone_areas/area_d.py: every lot is plain asphalt plus rows of whole "
                                      "2.7 x 5.5 m stalls; each parked car sits in one stall.")
    cx.info["d"].update({"generic_lots": generic, "fix8_rows": fixed})
