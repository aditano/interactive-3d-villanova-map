#!/usr/bin/env python3
"""North Ithan Avenue under the Keystone Corridor, by Lower Bartley Lot.

OSM way 97852425 is tagged tunnel=yes, layer=-1, maxheight=10'4\" (~3.15 m);
the Keystone tracks over it are bridge=yes, layer=1. Lidar (USGS Delaware
Valley 2015) puts the rails level near 128.4 m abs while the road approaches
sit near 123.5–124.8 m — about 4.5 m of structural clearance. The campus DEM
instead carries the road nearly at rail height through the embankment (the
deck returns pull the coarse terrain up), so the underpass reads as at-grade.

This baker writes the `keystone_underpass` record consumed by
web/keystone_underpass.js (terrain cut, deck, abutments, wing walls, sidewalk
and under-deck lamps) and a ground site that paints the cut pavement. Heights
are lidar absolute minus the median DEM offset (~140.85 m).

Run:  python3 scripts/bake_keystone_underpass.py
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

import bake_sites as B

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"

# Crossing of North Ithan (way 97852425) under the Keystone Corridor.
ORIGIN = (605.67, 74.195)
# t along the rails toward the southeast; o toward Lower Bartley Lot.
RAIL_C, RAIL_S = 0.800981, 0.598690
# Road travel toward the northeast (continuation of North Ithan).
ROAD_U = (0.447722, -0.894173)
# Across-road toward the southeast. The sidewalk tunnel and Lower Bartley Lot
# sit on the northwest side, so walk offsets are negative. +s keeps the
# rail-frame s·t component positive, matching web/ithan_bridge.js.
ROAD_S = (0.894173, 0.447722)

# Lidar rail bed, relative to terrain.json (abs − 140.85).
RAIL_Y = [(-40, -12.48), (-20, -12.46), (-5, -12.45), (0, -12.45), (5, -12.44), (20, -12.42), (40, -12.40)]
# Road profile along u (metres from ORIGIN toward NE). Deck-occluded midspan
# filled from the approach returns so the cut stays low under the rails.
ROAD_Y = [(-40, -15.58), (-30, -15.58), (-20, -16.09), (-10, -16.57), (-5, -16.83),
          (0, -17.04), (5, -17.10), (10, -17.18), (15, -17.22), (20, -17.25),
          (30, -17.31), (40, -17.47), (55, -17.52)]
DEPTH = 0.90          # rail bed to girder underside
POSTED = 3.15         # OSM maxheight 10'4"
HALF = 4.2            # asphalt half-width under the span
WALK = -5.5           # sidewalk centre on the campus / lot side (northwest, −s)
SPAN = (-8.2, 8.2)    # abutment faces across the road (s), covering four tracks
TRACKS = (5.53, 1.66, -2.21, -5.87)  # o of the four Keystone tracks
REACH = (-50.0, 55.0)
FILL = 6.0


SOURCE = (
    "North Ithan Ave under the Keystone Corridor by Lower Bartley Lot. OSM way "
    "97852425 (tunnel=yes, layer=-1, maxheight=10'4\"), sidewalk tunnel 963880267, "
    "Keystone tracks bridge=yes layer=1. Rail and road profiles from USGS 3DEP "
    "lidar (2015 Delaware Valley), shifted onto data/terrain.json. Root cause: "
    "the DEM carried the road at rail height through the embankment (deck "
    "returns); the rails stay level and the road is cut to posted clearance."
)


def main():
    C = json.loads((DATA / "campus.min.json").read_text())
    D = json.loads((DATA / "sites.json").read_text())
    PR = json.loads((DATA / "props.json").read_text())

    ox, oz = ORIGIN
    # World road basis (u toward NE, s toward SE).
    uw, us = ROAD_U
    swx, swz = ROAD_S
    # Same basis expressed in the rail frame (t, o), as web/keystone_underpass.js expects.
    t_hat, o_hat = (RAIL_C, RAIL_S), (-RAIL_S, RAIL_C)
    ut = uw * t_hat[0] + us * t_hat[1]
    uo = uw * o_hat[0] + us * o_hat[1]
    st = swx * t_hat[0] + swz * t_hat[1]
    so = swx * o_hat[0] + swz * o_hat[1]
    n = math.hypot(ut, uo)
    ut, uo, st, so = ut / n, uo / n, st / n, so / n
    rt = ro = 0.0

    def RW(u, s):
        return (ox + u * uw + s * swx, oz + u * us + s * swz)

    # ---- ground site: asphalt cut + sidewalk through the underpass
    u0, u1 = -34.0, 40.0
    pave = Polygon([RW(u, s) for u, s in ((u0, -HALF), (u1, -HALF), (u1, HALF), (u0, HALF))]).buffer(0)
    walk = LineString([RW(u, WALK) for u in (u0, -8, 8, u1)])
    walks = walk.buffer(1.8, cap_style=2)
    # Tie the Lower Bartley lot entrance (west of the SW approach) into the cut grade.
    lot = next(b for b in C["buildings"] if b["id"] == 26944734)
    lot_edge = Point(lot["cx"] + 40, lot["cz"] + 15)
    apron = LineString([RW(-18, -HALF - 1), (lot_edge.x, lot_edge.y)]).buffer(3.5, cap_style=2)
    zone = unary_union([pave.buffer(10), walks.buffer(4), apron.buffer(2)]).convex_hull

    # Site frame: +u along the road toward NE (bake_sites.Frame angle from +x).
    bearing = math.degrees(math.atan2(us, uw))
    F = B.Frame(ox, oz, bearing)
    S = B.Site("keystone_cut", F, F.geom_l(zone))
    S.paint(B.LAWN, F.geom_l(zone))
    S.road = F.geom_l(pave)
    S.paint(B.ASPHALT, S.road)
    S.paint(B.CONCRETE, F.geom_l(walks.difference(pave)))
    S.paint(B.ASPHALT, F.geom_l(apron.difference(pave)))
    S.curb(S.road, F.geom_l(Polygon([RW(u, s) for u, s in
                                     ((SPAN[0] - 1, -HALF - 2), (SPAN[1] + 1, -HALF - 2),
                                      (SPAN[1] + 1, HALF + 2), (SPAN[0] - 1, HALF + 2))])))
    # Centreline stripe through the cut.
    yellow = B.band(LineString([RW(u, 0) for u in (u0 + 2, u1 - 2)]), 0.26)
    S.paint(80, F.geom_l(yellow).intersection(S.road))

    # Replace any prior keystone_cut site.
    sites = [s for s in D["sites"] if s["name"] != "keystone_cut"]
    sites.append(S.out())
    D["sites"] = sites

    # Keep lamps/trees off the structure.
    clear = unary_union([pave, walks]).buffer(1.5)
    D["trees"] = [t for t in D.get("trees", []) if not clear.contains(Point(t[0], t[1]))]
    PR["lamps"] = [p for p in PR.get("lamps", []) if not clear.buffer(2).contains(Point(p[0], p[1]))]
    PR["site_zones"] = [z for z in PR.get("site_zones", []) if True]
    PR["site_zones"].append(B.flat(zone.exterior.coords))
    PR.setdefault("sources", {})["keystone_underpass"] = SOURCE

    # Track o-offsets sampled along t for the deck ribbon.
    t0, t1 = REACH
    step = 5.0
    ts = [t0 + step * i for i in range(int((t1 - t0) / step) + 1)]
    sw = [round(min(TRACKS) - 0.05, 2)] * len(ts)  # constant across the short bridge
    ne = [round(max(TRACKS) + 0.05, 2)] * len(ts)

    r2 = lambda v: round(float(v), 2)
    D["keystone_underpass"] = {
        "frame": [ox, oz, round(RAIL_C, 6), round(RAIL_S, 6)],
        "road": [r2(rt), r2(ro), round(ut, 6), round(uo, 6), round(st, 6), round(so, 6)],
        "t0": t0, "step": step, "sw": sw, "ne": ne,
        "rail_y": [list(q) for q in RAIL_Y],
        "road_y": [list(q) for q in ROAD_Y],
        "depth": DEPTH, "span": list(SPAN), "walk": WALK, "half": HALF,
        "tracks": list(TRACKS), "fill": FILL, "paved": [u0, u1],
        "posted_clearance": POSTED,
        "lot": [r2(lot["cx"]), r2(lot["cz"])],
    }

    # Walk graph: keep the sidewalk tunnel path continuous under the deck.
    G = C["graph"]
    nodes = [(G["nodes"][i], G["nodes"][i + 1]) for i in range(0, len(G["nodes"]), 2)]
    live = {e[k] for e in G["edges"] for k in "ab"}

    def nearest(p):
        return min(live, key=lambda i: math.dist(nodes[i], p))

    # Snap sidewalk-tunnel nodes onto the graded walk centreline. Stay on the
    # campus side of the road so the path never crosses the North Ithan
    # centreline. Only add an under-deck chain when the approaches are not
    # already linked.
    tunnel_path = next(p for p in C["paths"] if p["id"] == 963880267)
    for p in tunnel_path["pts"]:
        i = nearest((p["x"], p["z"]))
        u = (p["x"] - ox) * uw + (p["z"] - oz) * us
        s = (nodes[i][0] - ox) * swx + (nodes[i][1] - oz) * swz
        if s * WALK < 0:
            continue
        G["nodes"][2 * i] = round(RW(u, WALK)[0], 2)
        G["nodes"][2 * i + 1] = round(RW(u, WALK)[1], 2)
    nodes = [(G["nodes"][i], G["nodes"][i + 1]) for i in range(0, len(G["nodes"]), 2)]
    live = {e[k] for e in G["edges"] for k in "ab"}
    # Idempotent: if a node already sits on the mid-span walk, the chain is in place.
    if not any(math.dist(nodes[i], RW(0, WALK)) < 1.0 for i in live):
        def nearest2(p):
            return min(live, key=lambda i: math.dist(nodes[i], p))

        a = nearest2(RW(-12, WALK))
        b = nearest2(RW(12, WALK))
        if a != b:
            cur = a
            for p in (RW(u, WALK) for u in (-6, 0, 6)):
                n = len(G["nodes"]) // 2
                G["nodes"] += [round(p[0], 2), round(p[1], 2)]
                G["edges"].append({"a": cur, "b": n, "cm": max(1, round(math.dist(nodes[cur], p) * 100))})
                nodes.append(p)
                live.add(n)
                cur = n
            G["edges"].append({"a": cur, "b": b, "cm": max(1, round(math.dist(nodes[cur], nodes[b]) * 100))})


    (DATA / "sites.json").write_text(json.dumps(D, separators=(",", ":")))
    (DATA / "props.json").write_text(json.dumps(PR, separators=(",", ":")))
    (DATA / "campus.min.json").write_text(json.dumps(C, separators=(",", ":")))
    clear_m = DEPTH + POSTED
    print(f"keystone_underpass: rails {RAIL_Y[3][1]:.2f}, road under {ROAD_Y[5][1]:.2f}, "
          f"structural clearance {RAIL_Y[3][1] - DEPTH - ROAD_Y[5][1]:.2f} m "
          f"(posted {POSTED} m, need ≥ {clear_m:.2f} m rail-to-road)")


if __name__ == "__main__":
    main()
