#!/usr/bin/env python3
"""Every props.cars entry must sit on asphalt/lot paving.

Also guards the Drosdick NE lawn: OSM parking[13] once spawned cars on grass
(x≈-192..-154, z≈-8..-43). DVRPC 2025 shows lawn there, not a lot.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from shapely.geometry import Point, Polygon, LineString, box
from shapely.ops import unary_union
from shapely.prepared import prep

ROOT = Path(__file__).resolve().parents[1]
CAMPUS = ROOT / "data" / "campus.min.json"
PROPS = ROOT / "data" / "props.json"

LOT_KINDS = {"lot", "asphalt", "drive", "concrete", "gravel"}
TOL = 2.5

# Grass corridor NE of Drosdick (between the building and the access road).
DROSDICK_GRASS = Polygon([
    (-200, -8), (-185, -2), (-170, -12), (-160, -28), (-168, -38),
    (-185, -32), (-198, -18), (-200, -8),
])


def poly(fp):
    if not fp or len(fp) < 3:
        return None
    pts = [(p["x"], p["z"]) for p in fp] if isinstance(fp[0], dict) else [(p[0], p[1]) for p in fp]
    g = Polygon(pts).buffer(0)
    return None if g.is_empty else g


def main():
    C = json.loads(CAMPUS.read_text())
    P = json.loads(PROPS.read_text())
    parts = []
    for s in C.get("surfaces", []):
        if s.get("kind") not in LOT_KINDS:
            continue
        g = poly(s.get("footprint"))
        if g is not None:
            parts.append(g.buffer(TOL))
    for r in C.get("roads", []):
        pts = r.get("pts") or []
        if len(pts) < 2:
            continue
        L = LineString([(p["x"], p["z"]) for p in pts])
        parts.append(L.buffer(max(3.0, (r.get("w") or 6) * 0.55) + TOL))
    cover = prep(unary_union(parts)) if parts else prep(Polygon())

    grass_hits = [i for i, c in enumerate(P["cars"]) if DROSDICK_GRASS.contains(Point(c[0], c[1]))]
    bad = [(i, c[0], c[1]) for i, c in enumerate(P["cars"]) if not cover.contains(Point(c[0], c[1]))]

    ok = True
    if grass_hits:
        ok = False
        print(f"FAIL drosdick-grass-cars: {len(grass_hits)} cars on NE lawn: {grass_hits[:20]}")
    else:
        print("ok   drosdick-grass-cars: 0 cars on Drosdick NE lawn")

    if bad:
        ok = False
        print(f"FAIL parked-cars-on-pave: {len(bad)} / {len(P['cars'])} cars not over lot/asphalt (tol={TOL}m)")
        for i, x, z in bad[:20]:
            print(f"  #{i} ({x}, {z})")
    else:
        print(f"ok   parked-cars-on-pave: all {len(P['cars'])} cars over lot/asphalt")

    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
