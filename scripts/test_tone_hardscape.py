#!/usr/bin/env python3
"""Tone hardscape guards: Bartley stairs shell, church–cemetery surfaces, brick paths."""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CAMPUS = ROOT / "data" / "campus.min.json"
TAG = "tone_hardscape"
BARTLEY_ID = 23529504

# Must stay in sync with scripts/bake_tone_hardscape.py BRICK_BY_ZONE.
REQUIRED_BRICK = {
    "bartley": [
        24007160, 24007164, 705830050, 705830051, 705834178, 705834179,
        705834180, 705834181, 705834185, 705834187, 705834200, 705834202,
        1521246495,
    ],
    "connelly": [
        575595871, 575595875, 575595880, 705834192, 705834194, 705834195,
        705834196, 705834198, 705834199, 705834203, 705834204, 705834205,
        705834206,
    ],
    # Commons courtyards stay concrete (RAMSA 2019 + fix8 concrete paving / brick inlay).
    "church_e": [23547160],
}


def fail(msg):
    print("FAIL:", msg)
    sys.exit(1)


def main():
    C = json.loads(CAMPUS.read_text())
    if C.get("meta", {}).get("tone_hardscape") != "bartley_stairs,church_cemetery,brick_paths":
        fail("meta.tone_hardscape missing or wrong")

    shells = [s for s in C.get("shells", []) if s.get("_fix") == TAG and s.get("id") == BARTLEY_ID]
    if len(shells) != 1:
        fail(f"expected 1 Bartley tone shell, got {len(shells)}")
    faces = shells[0].get("faces") or []
    # Each face is 13 floats (4×xyz + mat). Stairs+rails need a solid block of quads.
    if len(faces) < 13 * 20:
        fail(f"Bartley stairs shell too small: {len(faces)//13} faces")

    surfs = [s for s in C.get("surfaces", []) if s.get("_fix") == TAG]
    kinds = {s["kind"] for s in surfs}
    for need in ("brickpad", "island", "mulch", "concrete"):
        if need not in kinds:
            fail(f"missing tone surface kind {need}")
    names = " ".join(s.get("name", "") for s in surfs)
    if "Bartley Hall entrance plaza" not in names:
        fail("missing Bartley brick plaza")
    if "Church southeast foundation bed" not in names:
        fail("missing church SE mulch bed")
    if "cemetery west" not in names.lower():
        fail("missing cemetery west curb/hedge")

    # Iron picket fence + hedge shell (site id 0) — pickets make many faces.
    cem_shells = [s for s in C.get("shells", []) if s.get("_fix") == TAG and s.get("id") == 0]
    if len(cem_shells) != 1:
        fail(f"expected 1 church–cemetery tone shell, got {len(cem_shells)}")
    cem_faces = cem_shells[0].get("faces") or []
    if len(cem_faces) < 13 * 40:
        fail(f"cemetery picket/hedge shell too small: {len(cem_faces)//13} faces")
    # Must be black iron pickets, not a tall cream/stone slab wall.
    mats = {cem_faces[i + 12] for i in range(0, len(cem_faces), 13)}
    if 88 not in mats:  # IRON
        fail(f"cemetery shell missing IRON pickets, mats={sorted(mats)}")
    if 56 not in mats:  # HEDGE green
        fail(f"cemetery shell missing HEDGE green volume, mats={sorted(mats)}")
    # No cream-slab look: reject tall STUCCO/LIME wall volumes as the joint.
    if 3 in mats or 40 in mats:
        fail(f"cemetery shell must not use STUCCO/LIME slab mats, mats={sorted(mats)}")

    # Bartley SW facade densified (smoother curve).
    bartley = next(x for x in C["buildings"] if x["id"] == BARTLEY_ID)
    if len(bartley.get("footprint") or []) < 35:
        fail(f"Bartley footprint not densified: {len(bartley.get('footprint') or [])} pts")
    if not C.get("tone_bartley_footprint"):
        fail("missing tone_bartley_footprint backup")

    brick = set(C.get("brick_paths") or [])
    path_ids = {p["id"] for p in C["paths"]}
    added = set(C.get("tone_brick_added") or [])
    if len(added) < 20:
        fail(f"expected ≥20 tone brick additions, got {len(added)}")
    for zone, ids in REQUIRED_BRICK.items():
        for i in ids:
            if i not in path_ids:
                fail(f"{zone} path {i} not in campus.paths")
            if i not in brick:
                fail(f"{zone} path {i} missing from brick_paths")
            if i not in added:
                fail(f"{zone} path {i} missing from tone_brick_added")

    # Commons courtyard ribbons must NOT be force-bricked (concrete + brick inlay).
    commons_ids = [
        864840016, 864840017, 864840018, 864840019, 864840020, 864840021,
        864843253, 864843260, 864843270,
    ]
    for i in commons_ids:
        if i in added:
            fail(f"Commons path {i} must not be in tone_brick_added")

    # Concrete paths that should stay concrete (sample of SE concrete that is not in allow-list).
    for keep in (23547159, 23547161):
        if keep in path_ids and keep in brick and keep in added:
            fail(f"path {keep} should not have been force-bricked by tone")

    # Bartley stairs width guard (Villanovan 2025: full-bay shallow flight).
    if C.get("meta", {}).get("tone_hardscape"):
        sh = next(s for s in C["shells"] if s.get("_fix") == TAG and s.get("id") == BARTLEY_ID)
        # Rough footprint span of stair faces along facade.
        xs, zs = [], []
        f = sh["faces"]
        for i in range(0, len(f), 13):
            for j in range(4):
                xs.append(f[i + j * 3]); zs.append(f[i + j * 3 + 2])
        door = (409.23, 142.12)
        near = [(x, z) for x, z in zip(xs, zs) if math.hypot(x - door[0], z - door[1]) < 20]
        if near:
            wmax = max(math.hypot(a[0] - b[0], a[1] - b[1]) for a in near for b in near)
            if wmax < 12.0:
                fail(f"Bartley stairs too narrow: span≈{wmax:.1f}m (want ≥12m)")

    print(
        "ok tone_hardscape:",
        f"stairs_faces={len(faces)//13}",
        f"surfaces={len(surfs)}",
        f"brick_added={len(added)}",
        f"brick_total={len(brick)}",
    )


if __name__ == "__main__":
    main()
