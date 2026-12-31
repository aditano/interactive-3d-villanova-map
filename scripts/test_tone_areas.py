#!/usr/bin/env python3
"""Data checks for Tone areas A, B, C, F, G, H and I (scripts/bake_tone_areas.py)."""
from __future__ import annotations

import math
import sys
from collections import deque
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from tone_areas.common import *  # noqa: E402,F403
from tone_areas import area_af, area_b, area_c, area_g, area_h, area_i  # noqa: E402

load = lambda n: json.loads((ROOT / "data" / f"{n}.json").read_text())
C, S, PR, X = load("campus.min"), load("sites"), load("props"), load("crossings")
INFO = C["tone_areas"]
SITES = {s["name"]: s for s in S["sites"]}
ROADS = {r["id"]: r for r in C["roads"]}
PATHS = {p["id"]: p for p in C["paths"]}
BLD = {b["id"]: b for b in C["buildings"]}
NODES = pairs(C["graph"]["nodes"])
ADJ = {}
for e in C["graph"]["edges"]:
    ADJ.setdefault(e["a"], []).append(e["b"])
    ADJ.setdefault(e["b"], []).append(e["a"])
errors = []


def check(ok, msg):
    print(("ok   " if ok else "FAIL ") + msg)
    if not ok:
        errors.append(msg)


class Site:
    def __init__(self, name):
        self.s = SITES[name]
        self.layers = [(L["m"], parking.layer(self.s, L)) for L in self.s["layers"]]
        w = lambda f: parking.to_world(self.s["frame"], pairs(f))
        self.zone = poly(w(self.s["zone"]))
        self.curbs = [LineString(w(c)) for c in self.s["curbs"]]
        self.walls = [LineString(w(q["p"])) for q in self.s["walls"]]
        sh = self.s["shrubs"]
        self.shrubs = w([t for i in range(0, len(sh), 5) for t in sh[i:i + 2]])

    def of(self, *m):
        return unary_union([g for k, g in self.layers if k in m])

    def at(self, p):
        """Material on top at p."""
        q = Point(p)
        return next((m for m, g in reversed(self.layers) if g.contains(q)), None)

    def visible(self, m):
        out = Polygon()
        for k, g in self.layers:
            out = out.union(g) if k == m else out.difference(g)
        return out

    def count(self, seq, g=None):
        g = prep(g or self.zone)
        return sum(1 for p in seq if g.contains(Point(p[0], p[1])))


def spread(ring):
    """(max - min) / mean of the radius of a ring about its centroid."""
    c = Polygon(ring).centroid
    r = [math.dist((c.x, c.y), p) for p in ring]
    return (max(r) - min(r)) / (sum(r) / len(r)), sum(r) / len(r)


def hole(g, c):
    for p in parts(g):
        for h in p.interiors:
            if Polygon(h).contains(Point(c)):
                return list(h.coords)[:-1]
    return None


def rows(name):
    return [s for s in C["surfaces"] if s.get("name") == name and s["kind"] == "lot"]


def stalls(name):
    return sum(s["stalls"] for s in rows(name))


def nearest(p):
    return min(ADJ, key=lambda i: math.dist(NODES[i], p))


def route(a, b):
    prev, q = {a: None}, deque([a])
    while q:
        n = q.popleft()
        if n == b:
            out = []
            while n is not None:
                out.append(NODES[n])
                n = prev[n]
            return LineString(out[::-1])
        for m in ADJ[n]:
            if m not in prev:
                prev[m] = n
                q.append(m)
    return None


def joined(a, b):
    return bool({tuple(p) for p in xy(ROADS[a]["pts"])} & {tuple(p) for p in xy(ROADS[b]["pts"])})


def round_island(tag, site, info, lo, hi):
    c = info["island"]
    ring = hole(site.of(ASPHALT), c)
    check(ring is not None, f"{tag}: asphalt surrounds the island")
    if ring is None:
        return
    v, r = spread(ring)
    check(v < 0.10, f"{tag}: island radius varies {v * 100:.1f}% (< 10%)")
    check(lo <= 2 * r <= hi, f"{tag}: island is {2 * r:.1f} m across")
    curb = [k for k in site.curbs if math.dist(k.coords[0], k.coords[-1]) < 0.2 and Polygon(k.coords).contains(Point(c))]
    check(curb and spread(list(curb[0].coords)[:-1])[0] < 0.10, f"{tag}: a round curb rings the island")
    loop = [(c[0] + (r + 2.5) * math.cos(k * math.pi / 12), c[1] + (r + 2.5) * math.sin(k * math.pi / 12)) for k in range(24)]
    check(all(site.at(p) == ASPHALT for p in loop), f"{tag}: the loop surface is asphalt all the way round")
    check(not site.of(BRICK).intersects(disc(*c, r + 3)), f"{tag}: no brick on the loop")
    check(site.count(site.shrubs, disc(*c, r)) >= 15, f"{tag}: the island is planted")


def check_a(site):
    round_island("A", site, INFO["a"], 11, 15)
    c = INFO["a"]["island"]
    check(site.at((c[0] + 2, c[1])) == BED, "A: mulch bed in the island")
    check(site.count(S["trees"], disc(*c, 6)) == 0, "A: no tree stands in the island")
    cars = [k for k in PR["site_cars"] if math.dist(k[:2], c) < 30]
    A = site.visible(ASPHALT).buffer(0.1)
    check(len(cars) >= 4 and all(A.contains(parking.car_box(k)) for k in cars), f"A: {len(cars)} cars parked on the drive")


def check_f(site):
    W = area_af.F.w
    brick = site.visible(BRICK)
    body = next((p for p in parts(brick.buffer(0.05)) if p.contains(Point(W(10, 28.5)))), Polygon())
    for name, p in (("the loop", (29, 8)), ("the drive north to St. Rita", (11, -27)), ("the drive east", (60, -2))):
        check(body.contains(Point(W(*p))), f"F: brick runs unbroken from the plaza to {name}")
    narrow = min(LineString([W(u, 20), W(u, 36)]).intersection(body).length for u in (12, 16, 20, 24))
    check(narrow >= 4.5, f"F: the connection is at least {narrow:.1f} m wide")
    ring = hole(body, W(40, 8))
    check(ring is not None and site.at(W(40, 8)) == LAWN and 120 < Polygon(ring).area < 220, "F: lawn island inside the brick loop")
    bed = next(surf_geom(s) for s in C["surfaces"] if s.get("name") == "Church southeast foundation bed")
    check(bed.area > 60 and site.count(site.shrubs, bed) > 20 and bed.distance(body) < 1.5, "F: planted bed between the church wall and the drive")
    check(sum(k.intersection(body.buffer(0.5)).length for k in site.curbs) > 100, "F: curbs edge the brick drive")
    fence = next(s["faces"] for s in C["shells"] if s.get("_fix") == "tone_hardscape" and s.get("id") == 0)
    segs = [LineString([(fence[i + k], fence[i + k + 2]) for k in (0, 3, 6, 9)]) for i in range(0, len(fence), 13)]
    inside = prep(brick.buffer(-0.1))
    check(segs and not any(inside.intersects(q) for q in segs), f"F: none of {len(segs)} cemetery fence faces cross the brick")
    check(1060027517 in C["brick_paths"] and 1060027517 not in ROADS, "F: the drive north continues as a brick path")


def check_b():
    site = Site("monastery_tolentine")
    check(len(rows(area_b.MON_NAME)) >= 5 and stalls(area_b.MON_NAME) >= 15, f"B: {stalls(area_b.MON_NAME)} stalls in {len(rows(area_b.MON_NAME))} bays behind the Monastery")
    check(len(rows(area_b.LOT_NAME)) == 4 and stalls(area_b.LOT_NAME) >= 40, f"B: {stalls(area_b.LOT_NAME)} stalls in four rows at Tolentine")
    pave = unary_union([surf_geom(s) for s in C["surfaces"] if s.get("_fix") == TAG and s.get("name") in
                        ("Monastery and Tolentine drive", area_b.MON_NAME, area_b.LOT_NAME)]).buffer(0.1)
    F, T = Frame.deg(*area_b.MON), Frame.deg(*area_b.LOT)
    check(any(p.contains(Point(F.w(20, 0))) and p.contains(Point(T.w(-6.4, 10))) for p in parts(pave)),
          "B: one continuous drive from behind the Monastery into the Tolentine lot")
    check(joined(area_b.DRIVE_ID, area_b.LOOP_ID) or way(ROADS[area_b.DRIVE_ID]).distance(way(ROADS[area_b.LOOP_ID])) < 0.5,
          "B: the lot entrance stays on the car graph")
    check(site.of(CONCRETE).area > 300 and site.of(BRICK).area > 300, "B: sidewalks and brick walks beside the drive")
    check(sum(k.length for k in site.curbs) > 150, "B: curbs along the drive")
    check(site.count(S["trees"]) >= 8, f"B: {site.count(S['trees'])} trees along the corridor")


def check_c():
    site = Site("connelly_back")
    round_island("C", site, INFO["c"], 14, 18)
    check(joined(area_c.MAIN, area_c.LOOP) and joined(area_c.MAIN, area_c.LINK) and joined(area_c.LINK, area_c.EAST)
          and joined(area_c.MAIN, area_c.SOUTH), "C: loop and drives stay joined on the car graph")
    A = parking.asphalt(C, S, site.zone).buffer(0.3)
    check(all(A.contains(way(ROADS[i])) for i in (area_c.LOOP, area_c.LINK)), "C: the car graph follows the asphalt")
    check(stalls(area_c.NAME) >= 15, f"C: {stalls(area_c.NAME)} stalls along the drive")
    check(site.of(CONCRETE).area > 300, "C: sidewalks")
    check(sum(k.length for k in site.curbs) > 250, "C: curbs")
    check(site.count(S["trees"]) >= 10, f"C: {site.count(S['trees'])} trees")
    check(site.count(PR["lamps"]) >= 8, f"C: {site.count(PR['lamps'])} lamp posts")


def check_g():
    site, F = Site("john_barry"), area_g.F
    b = BLD[26314863]
    check(b["family"] == "stone" and all(w["wall"] == 64 for w in b["wings"]), "G: John Barry Hall is tan stone")
    P = b["wing_parts"]
    roofs = [P[i:i + 12] for i in range(0, len(P), 12) if P[i] == 16]
    pitched = [r for r in roofs if r[10] == 5 and r[6] > 1.5]
    check(len(pitched) >= 5 and {r[7] for r in pitched} == {0, 1}, f"G: {len(pitched)} pitched slate roof sections in both directions")
    fp = poly(xy(b["footprint"]))
    check(fp.area < 0.9 * fp.minimum_rotated_rectangle.area and len(fp.exterior.coords) > 12, "G: stepped footprint with projecting entrances")
    plaza = poly(pairs(INFO["g"]["plaza"]))
    check(site.at(plaza.centroid.coords[0]) in (PAVERS, BLUESTONE) and site.of(PAVERS).intersection(plaza).area > 40, "G: V plaza in front of the hall")
    check(site.at(F.w(area_g.AX, 14)) == BED, "G: the planted bed shows inside the terrace")
    brick = site.of(BRICK).buffer(0.4)
    chem = poly(xy(BLD[574627789]["footprint"]))
    check(any(p.distance(plaza) < 1 and p.distance(chem) < 2 for p in parts(brick)), "G: brick runs unbroken from the plaza to Chemical Engineering")
    check(area_g.TO_CHEM in C["brick_paths"], "G: the walk to Chemical Engineering is a brick path")
    r = route(nearest(F.w(*area_g.DIAGONAL[-1])), nearest(F.w(-53.5, 3.2)))
    check(r is not None and r.difference(brick.buffer(1)).length < 3, "G: the walk graph follows that brick")
    check(site.of(BED).area > 150 and len(site.shrubs) > 60, "G: planting beds along the walks")
    check(site.count(S["trees"]) >= 10, f"G: {site.count(S['trees'])} trees")


def check_h():
    site, F = Site("ithan_garage_access"), area_h.F
    road = site.of(ASPHALT)
    w = LineString([F.w(40, -10), F.w(40, 10)]).intersection(road).length
    check(11 <= w <= 12.5, f"H: South Ithan Avenue is {w:.1f} m between curbs")
    cuts = sorted(F.l(*p.centroid.coords[0])[1] for p in parts(LineString([F.w(40, -5), F.w(40, 5)]).buffer(0.2).intersection(site.of(YELLOW)).buffer(0.5)))
    check(len(cuts) == 2 and cuts[1] - cuts[0] > 3, "H: three lanes split by two double yellow lines")
    check(sum(k.length for k in site.curbs) > 400, "H: curbs")
    walk = site.of(CONCRETE).buffer(0.3)
    check(walk.contains(LineString([F.w(u, 8.3) for u in (15, 40, 60)])), "H: sidewalk along the garage")
    garage = poly(xy(BLD[700139005]["footprint"]))
    check(any(p.distance(garage) < 1 and p.contains(Point(F.w(0, 0))) for p in parts(road)), "H: the entry apron reaches the garage")
    check(any(p.distance(garage) < 1.5 and p.contains(Point(F.w(120, 108))) for p in parts(road)), "H: the Mullen drive reaches the turnaround court")
    check(road.contains(way(ROADS[area_h.MULLEN]).intersection(F.rect(70, 30, 140, 120))), "H: the car graph follows the Mullen drive")
    strip = F.rect(-24, 10, -8, 106)
    check(site.of(BED).intersection(strip).area > 50 and site.count(S["trees"], strip) >= 6, "H: planted strip with trees on the rail side")
    check(site.count(PR["lamps"]) >= 12, f"H: {site.count(PR['lamps'])} lamp posts")
    X_ = {x["id"]: x for x in X["crossings"]}
    ids = ("aer-s-ithan-garage", "aer-commons-drive", "aer-w20")
    check(all(road.contains(Point(X_[i]["c"])) for i in ids), "H: crosswalks lie on the new paving")
    r = route(nearest(F.w(-20.5, 7.6)), nearest(F.w(40, 111.5)))
    check(r is not None and r.length < 200, "H: the walk graph follows the rail-side walk")


def check_i():
    d = rows(area_i.DRIVE_NAME)
    drive = LineString(xy(ROADS[area_i.DRIVE_ID]["pts"])[::-1])

    def side(s):
        c = surf_geom(s).centroid
        (px, pz), (dx, dz) = bs.along(drive, drive.project(c))
        return dx * (c.y - pz) - dz * (c.x - px) > 0
    check(len(d) >= 10 and stalls(area_i.DRIVE_NAME) >= 80, f"I: {stalls(area_i.DRIVE_NAME)} stalls in {len(d)} separate rows behind the Commons")
    check({side(s) for s in d} == {True, False}, "I: stalls on both sides of the drive")
    site = Site("commons_drive")
    check(len(parts(site.of(BED))) >= 8 and len(site.walls) >= 4, "I: planted islands and enclosures split the bays")
    check(site.of(CONCRETE).area > 500 and sum(k.length for k in site.curbs) > 400, "I: sidewalk and curbs along the drive")
    check(site.count(S["trees"]) >= 8, f"I: {site.count(S['trees'])} trees along the drive")
    w = rows(area_i.LOT_NAME)
    axes = []
    for q in sorted((LineString(pairs(s["aisle"])) for s in w), key=lambda q: -q.length):
        if not any(a.buffer(0.5).contains(q) for a in axes):
            axes.append(q)
    aisles = len(axes)
    check(len(w) >= 6 and aisles >= 3, f"I: {len(w)} rows on {aisles} aisles in the lot west of the bridge")
    lot = Site("commons_west_lot")
    check(len(parts(lot.of(BED))) >= 2 and lot.of(CONCRETE).area > 150, "I: islands and sidewalk in that lot")
    check(stalls(area_i.STAIR_NAME) >= 10, "I: stalls at the foot of the bridge stairs")


def main():
    check(set("abcdefghiklm") <= set(INFO), "every area was baked")
    church = Site("church")
    check_a(church)
    check_f(church)
    for f in (check_b, check_c, check_g, check_h, check_i):
        f()
    print(f"{len(errors)} failed" if errors else "tone area tests passed")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
