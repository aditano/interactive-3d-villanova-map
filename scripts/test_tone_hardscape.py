#!/usr/bin/env python3
"""Tone hardscape guards: Bartley stairs shell, church–cemetery surfaces, brick paths."""
from __future__ import annotations

import json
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
    "commons": [
        864840016, 864840017, 864840018, 864840019, 864840020, 864840021,
        864840022, 864840023, 864840024, 864840025, 864840026, 864840027,
        864843253, 864843254, 864843255, 864843256, 864843257, 864843259,
        864843260, 864843261, 864843262, 864843263, 864843264, 864843265,
        864843266, 864843267, 864843268, 864843269, 864843270,
    ],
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
    if "Church east brick plaza" not in names:
        fail("missing church east brick plaza")
    if "Church southeast foundation bed" not in names:
        fail("missing church SE mulch bed")
    if "Augustinian cemetery west curb" not in names:
        fail("missing cemetery west curb")

    brick = set(C.get("brick_paths") or [])
    path_ids = {p["id"] for p in C["paths"]}
    added = set(C.get("tone_brick_added") or [])
    if len(added) < 50:
        fail(f"expected ≥50 tone brick additions, got {len(added)}")
    for zone, ids in REQUIRED_BRICK.items():
        for i in ids:
            if i not in path_ids:
                fail(f"{zone} path {i} not in campus.paths")
            if i not in brick:
                fail(f"{zone} path {i} missing from brick_paths")
            if i not in added:
                fail(f"{zone} path {i} missing from tone_brick_added")

    # Concrete paths that should stay concrete (sample of SE concrete that is not in allow-list).
    # Church west apron / Mendel connectors are still concrete in DVRPC 2025.
    for keep in (23547159, 23547161):
        if keep in path_ids and keep in brick and keep in added:
            fail(f"path {keep} should not have been force-bricked by tone")

    print(
        "ok tone_hardscape:",
        f"stairs_faces={len(faces)//13}",
        f"surfaces={len(surfs)}",
        f"brick_added={len(added)}",
        f"brick_total={len(brick)}",
    )


if __name__ == "__main__":
    main()
