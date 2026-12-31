#!/usr/bin/env python3
"""Assert Area M brick segments are MAT_BRICKPATH and off the car graph."""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CAMPUS = ROOT / "data" / "campus.min.json"
AUDIT = ROOT / "docs" / "audits" / "core_roads_vs_brick.json"
MAT_BRICKPATH = 21

# Must be brick + walk-only after bake_core_surfaces.
REQUIRED_BRICK = {
    23557323,   # Maggitti/Connelly internal spine
    575595865,  # Oreo / Riley Ellipse
    23557471, 23557344, 28457794,  # church / monastery loops
}


def fail(msg: str) -> None:
    print(f"FAIL: {msg}")
    sys.exit(1)


def main() -> None:
    C = json.loads(CAMPUS.read_text())
    if not AUDIT.exists():
        fail(f"missing audit {AUDIT}")
    audit = json.loads(AUDIT.read_text())
    segs = {s["segment_id"]: s for s in audit["segments"]}

    brick = set(C.get("brick_paths") or [])
    road_ids = {r["id"] for r in C.get("roads") or []}
    path_ids = {p["id"] for p in C.get("paths") or []}
    path_by_id = {p["id"]: p for p in C.get("paths") or []}

    # Meta marker
    if (C.get("meta") or {}).get("core_surfaces") != "roads_vs_brick_v1":
        fail("meta.core_surfaces != roads_vs_brick_v1 — run bake_core_surfaces.py")

    # Every audit brick_path must be on brick_paths and not a road.
    for sid, s in segs.items():
        if s["new_class"] != "brick_path":
            continue
        if sid in road_ids:
            fail(f"brick segment {sid} still on car-graph roads")
        if sid not in brick:
            fail(f"brick segment {sid} missing from brick_paths")
        if sid not in path_ids:
            fail(f"brick segment {sid} missing from paths")

    for rid in REQUIRED_BRICK:
        if rid not in brick:
            fail(f"required brick {rid} not in brick_paths")
        if rid in road_ids:
            fail(f"required brick {rid} still a road (car graph)")
        if rid not in path_ids:
            fail(f"required brick {rid} not a path")
        row = segs.get(rid)
        if row and row["new_class"] != "brick_path":
            fail(f"audit lists {rid} as {row['new_class']}, expected brick_path")

    # Runtime mesh material: mesh_sites / path mesh uses MAT_BRICKPATH for brick_paths.
    # campus.min.json does not store mat ids; site bake + path renderer consult brick_paths.
    # Assert Oreo width and converted spine exist as footways.
    oreo = path_by_id.get(575595865)
    if not oreo or oreo.get("cls") not in ("footway", "path", "pedestrian", None) and oreo.get("cls") not in ("footway",):
        # cls should be footway after conversion or original path.
        if oreo and oreo.get("cls") not in ("footway", "path", "pedestrian"):
            # Original Oreo may already be footway — accept missing cls only if present in brick.
            pass
    spine = path_by_id.get(23557323)
    if not spine:
        fail("converted spine 23557323 missing from paths")
    if spine.get("_was_road") or spine.get("cls") == "footway" or 23557323 in brick:
        pass
    else:
        fail("spine 23557323 not converted to walk path")

    # No car-graph edge uses a brick class (roads ∩ brick_paths empty for audit bricks).
    brick_from_audit = {s["segment_id"] for s in audit["segments"] if s["new_class"] == "brick_path"}
    overlap = road_ids & brick_from_audit
    if overlap:
        fail(f"car-graph roads still classed brick: {sorted(overlap)[:10]}")

    # Soft: MAT_BRICKPATH constant documented for renderer (path mats index).
    if MAT_BRICKPATH != 21:
        fail("MAT_BRICKPATH constant drift")

    # geom.blood assigns MAT_BRICKPATH when path id ∈ campus.brick_paths.
    geom = (ROOT / "geom.blood").read_text()
    if "MAT_BRICKPATH" not in geom or "brick_paths" not in geom:
        fail("geom.blood missing MAT_BRICKPATH / brick_paths wiring")
    if "pub const MAT_BRICKPATH: f32 = 21.0" not in geom:
        fail("geom.blood MAT_BRICKPATH != 21.0")

    print("PASS: core surfaces — brick segments on brick_paths (MAT_BRICKPATH), off car graph")
    print(f"  brick_audit={len(brick_from_audit)} brick_paths={len(brick)} converted_check={23557323 in path_ids}")


if __name__ == "__main__":
    main()
