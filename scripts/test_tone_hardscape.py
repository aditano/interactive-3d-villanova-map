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
    # Oreo / Riley Ellipse ring + Connelly/SAC spurs (Tone 14 — red brick, not gray).
    "oreo": [
        575595865, 98000007, 98000008, 98000009, 98000010, 98000011, 98000012,
        98000013, 98000014, 575595872, 575595874,
    ],
    "church_tolentine": [
        443469132, 443466775, 443466776, 443466777, 27030909, 443469133,
        864843284, 864843285, 864844352, 23547176,
    ],
}

PHANTOM_CHURCH_TOLENTINE = {1059369115, 1059369116, 1059369117, 1059369118}


def fail(msg):
    print("FAIL:", msg)
    sys.exit(1)


def main():
    C = json.loads(CAMPUS.read_text())
    meta_th = C.get("meta", {}).get("tone_hardscape") or ""
    for need in (
        "bartley_stairs", "church_cemetery", "brick_paths", "oreo_loop",
        "church_tolentine", "connelly_roundabout",
    ):
        if need not in meta_th.split(","):
            fail(f"meta.tone_hardscape missing {need}: {meta_th!r}")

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
    if "oreo loop lawn" not in names.lower():
        fail("missing Oreo loop lawn island")
    if "oreo loop inner concrete band" not in names.lower():
        fail("missing Oreo inner concrete band")
    if "over_pave" not in kinds:
        fail("missing tone over_pave (Oreo inner concrete band)")
    names_l = names.lower()
    if "monastery north lot interior" not in names_l:
        fail("missing monastery north lot asphalt (area B)")
    if "connelly–maggitti rear roundabout" not in names_l:
        fail("missing Connelly–Maggitti roundabout (area C)")

    path_ids = {p["id"] for p in C["paths"]}
    for pid in PHANTOM_CHURCH_TOLENTINE:
        if pid in path_ids:
            fail(f"phantom church–tolentine path {pid} still present")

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

    # Bartley SW facade: continuous Catmull-Rom through original control points.
    bartley = next(x for x in C["buildings"] if x["id"] == BARTLEY_ID)
    if len(bartley.get("footprint") or []) < 35:
        fail(f"Bartley footprint not densified: {len(bartley.get('footprint') or [])} pts")
    if not C.get("tone_bartley_footprint"):
        fail("missing tone_bartley_footprint backup")
    sw = bartley.get("tone_sw") or []
    if len(sw) < 1:
        fail("missing bartley tone_sw [arc]")
    arc = float(sw[0])
    if abs(float(bartley.get("tone_sw_arc") or 0) - arc) > 0.05:
        fail("tone_sw_arc mismatch with tone_sw[0]")
    ends = bartley.get("tone_sw_ends") or []
    if len(ends) < 4:
        fail("missing bartley tone_sw_ends [ax,az,bx,bz]")
    ring = [(p["x"], p["z"]) for p in bartley["footprint"]]
    if ring[0] == ring[-1]:
        ring = ring[:-1]
    # Resolve endpoints the same way Blood does (after possible winding flip).
    area = sum(ring[i][0] * ring[(i + 1) % len(ring)][1] - ring[(i + 1) % len(ring)][0] * ring[i][1] for i in range(len(ring))) / 2
    cleaned = list(reversed(ring)) if area < 0 else list(ring)

    def nearest(tx, tz):
        return min(range(len(cleaned)), key=lambda i: math.hypot(cleaned[i][0] - tx, cleaned[i][1] - tz))

    lo, hi = nearest(float(ends[0]), float(ends[1])), nearest(float(ends[2]), float(ends[3]))
    if hi < lo:
        lo, hi = hi, lo
    if hi <= lo:
        fail(f"tone_sw_ends resolve to invalid span lo={lo} hi={hi}")
    # Max angle between adjacent facade segments on the continuous curve < 6°.
    max_turn = 0.0
    for i in range(lo + 1, hi):
        a, bpt, c = cleaned[i - 1], cleaned[i], cleaned[i + 1]
        v1 = (bpt[0] - a[0], bpt[1] - a[1])
        v2 = (c[0] - bpt[0], c[1] - bpt[1])
        n1 = math.hypot(*v1)
        n2 = math.hypot(*v2)
        if n1 < 1e-9 or n2 < 1e-9:
            continue
        turn = abs(math.degrees(math.atan2(v1[0] * v2[1] - v1[1] * v2[0], v1[0] * v2[0] + v1[1] * v2[1])))
        max_turn = max(max_turn, turn)
    if max_turn >= 6.0:
        fail(f"Bartley SW max adjacent segment angle {max_turn:.2f}° (want < 6°)")

    # SW window count ≥ pre-#17 (56): continuous arc uses L=arc once; other SW
    # edges keep per-segment L>1.8 layout. Full mesh check is test_bartley_curve_mesh.mjs.
    PRE17 = int(C.get("tone_sw_pre17_windows") or 56)
    door = (409.2, 142.1)
    out_dir = (-0.799, -0.601)
    cen = (float(bartley["cx"]), float(bartley["cz"]))
    H = float(bartley.get("height") or 16.0) - 0.45
    bay = 3.4

    def wins_for(L):
        if L <= 1.8:
            return 0
        nb = max(1, math.floor((L - 0.8) / bay))
        nf = max(1, math.floor((H - 1.0) / 3.5 + 0.3))
        return int(nb * nf)

    sw_wins = wins_for(arc)  # continuous chain counted once
    for i in range(len(cleaned)):
        if lo <= i < hi:
            continue  # inside continuous chain
        a, c = cleaned[i], cleaned[(i + 1) % len(cleaned)]
        L = math.hypot(c[0] - a[0], c[1] - a[1])
        mid = ((a[0] + c[0]) * 0.5, (a[1] + c[1]) * 0.5)
        d = math.hypot(mid[0] - door[0], mid[1] - door[1])
        nx, nz = (c[1] - a[1]), -(c[0] - a[0])
        ln = math.hypot(nx, nz) or 1.0
        nx, nz = nx / ln, nz / ln
        if (mid[0] + nx - cen[0]) ** 2 + (mid[1] + nz - cen[1]) ** 2 < (mid[0] - nx - cen[0]) ** 2 + (mid[1] - nz - cen[1]) ** 2:
            nx, nz = -nx, -nz
        if d < 32.0 and nx * out_dir[0] + nz * out_dir[1] > 0.3:
            sw_wins += wins_for(L)
    if sw_wins < PRE17:
        fail(f"Bartley SW windows {sw_wins} < pre-#17 count {PRE17}")

    brick = set(C.get("brick_paths") or [])
    added = set(C.get("tone_brick_added") or [])
    if len(added) < 20:
        fail(f"expected ≥20 tone brick additions, got {len(added)}")
    for zone, ids in REQUIRED_BRICK.items():
        for i in ids:
            if i not in path_ids:
                fail(f"{zone} path {i} not in campus.paths")
            if i not in brick:
                fail(f"{zone} path {i} missing from brick_paths")
            if zone != "church_tolentine" and i not in added:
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
