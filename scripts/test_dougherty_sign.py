#!/usr/bin/env python3
"""Area L: Dougherty lawn VILLANOVA monument faces Lancaster Ave correctly."""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = ROOT / "data" / "fix8_buildings" / "dougherty.json"
CAMPUS = ROOT / "data" / "campus.min.json"
DOUGHERTY_ID = 23547271


def fail(msg):
    print("FAIL:", msg)
    sys.exit(1)


def main():
    S = json.loads(SPEC.read_text())
    sign = S.get("monument_sign") or {}
    if sign.get("text") != "VILLANOVA":
        fail(f"monument_sign.text must be VILLANOVA, got {sign.get('text')!r}")

    n = sign.get("face_normal_world") or []
    if len(n) != 2:
        fail("monument_sign.face_normal_world missing")
    nx, nz = float(n[0]), float(n[1])
    ln = math.hypot(nx, nz) or 1.0
    nx, nz = nx / ln, nz / ln
    # Lancaster lies south of Dougherty (+z). Face must point generally south.
    if nz < 0.7:
        fail(f"face normal must point toward Lancaster (+z); got ({nx:.3f},{nz:.3f})")

    # Frame −v maps to world (−sin θ, cos θ); must match stored normal.
    deg = float(S["frame"]["deg"])
    expect = (-math.sin(math.radians(deg)), math.cos(math.radians(deg)))
    if abs(nx - expect[0]) > 0.05 or abs(nz - expect[1]) > 0.05:
        fail(f"face_normal_world {nx,nz} != frame −v {expect}")

    C = json.loads(CAMPUS.read_text())
    b = next((x for x in C["buildings"] if x["id"] == DOUGHERTY_ID), None)
    if not b:
        fail("Dougherty Hall missing from campus")
    # Rebuild must have wing_parts (detailed shell), not a flat extrusion only.
    parts = b.get("wing_parts") or []
    if len(parts) < 12 * 40:
        fail(f"Dougherty wing_parts too small for monument rebuild: {len(parts)//12} parts")

    # Navy letter material (37) and lime/precast stone should appear in parts.
    # wing_parts packing: groups of 12 floats ending with mats — sample mats.
    mats = set()
    for i in range(0, len(parts) - 11, 12):
        mats.add(int(parts[i + 10]))
        mats.add(int(parts[i + 11]))
    if 37 not in mats:  # navy letters
        fail(f"Dougherty parts missing navy (37) letter mat; mats sample={sorted(mats)[:20]}")
    if 40 not in mats and 62 not in mats:  # lime or precast stone
        fail(f"Dougherty parts missing pale stone mat (40/62); mats={sorted(mats)[:20]}")

    print("PASS dougherty monument: text=VILLANOVA face→Lancaster navy+stone mats present")


if __name__ == "__main__":
    main()
