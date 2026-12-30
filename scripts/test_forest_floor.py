#!/usr/bin/env python3
"""Assert West Campus forest floor stays under the canopy mask (spill < 5%)."""
from __future__ import annotations

import json
import sys
from pathlib import Path

from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
CAMPUS = ROOT / "data/campus.min.json"
TREES = ROOT / "data/trees.min.json"


def main() -> int:
    C = json.loads(CAMPUS.read_text())
    T = json.loads(TREES.read_text())
    trees = [t for t in T["trees"] if isinstance(t, list) and len(t) >= 2 and t[1] < -500]
    floors = [s for s in C["surfaces"] if s.get("kind") == "forest"]
    if not floors:
        print("FAIL: no forest floor surfaces")
        return 1
    if not trees:
        print("FAIL: no west-campus trees")
        return 1
    cover = unary_union([Point(t[0], t[1]).buffer(10.5) for t in trees]).buffer(0)
    floor = unary_union([
        Polygon([(p["x"], p["z"]) for p in s["footprint"]]).buffer(0)
        for s in floors if len(s.get("footprint", [])) >= 3
    ]).buffer(0)
    total = floor.area
    if total < 100:
        print("FAIL: forest floor area too small", total)
        return 1
    outside = floor.difference(cover).area
    ratio = outside / total
    print(
        "forest_floor_area=%.1f outside_canopy=%.1f spill=%.2f%% trees=%d floors=%d"
        % (total, outside, 100 * ratio, len(trees), len(floors))
    )
    if ratio >= 0.05:
        print("FAIL: spill %.2f%% >= 5%%" % (100 * ratio))
        return 1
    print("PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
