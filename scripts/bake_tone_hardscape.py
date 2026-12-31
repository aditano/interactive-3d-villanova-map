#!/usr/bin/env python3
"""Tone hardscape (2026-12-30): Bartley front stairs + brick approach, church–
cemetery edge, and main-campus brick walkways.

Idempotent: strips prior `_fix=tone_hardscape` surfaces/shells and removes
path ids listed in `tone_brick_added` before re-applying.

Refs (see docs/refs/tone_hardscape_ledger.md):
  - Wikimedia Bartley front 2014-06-10 (stairs: 7 + landing + 3; brick plaza)
  - DVRPC 2025 ortho (Bartley oval, church–cemetery, campus path colours)
  - Church notes: brick plaza + island near (35, -18)
"""
from __future__ import annotations

import json
import math
from pathlib import Path

from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
CAMPUS = DATA / "campus.min.json"
TAG = "tone_hardscape"

# Material codes matching bake_fix8_aerial / geom.blood
CONCRETE, METAL, PANEL, IRON, LIME = 4, 13, 32, 88, 40
BRICKPATH_MAT = 21  # unused in shell faces; surfaces use kind=brickpad

BARTLEY_ID = 23529504

# Path ids confirmed brick in DVRPC 2025 / Street View notes for main campus.
# Kept as an explicit allow-list so the test can assert membership.
BRICK_BY_ZONE = {
    # Bartley court + SE approach / oval feeds (all were concrete in the model).
    "bartley": [
        24007160, 24007164, 705830050, 705830051, 705834178, 705834179,
        705834180, 705834181, 705834185, 705834187, 705834200, 705834202,
        1521246495,
    ],
    # Connelly / Sullivan–Sheehan / east quad walks that read red in DVRPC 2025.
    "connelly": [
        575595871, 575595875, 575595880, 705834192, 705834194, 705834195,
        705834196, 705834198, 705834199, 705834203, 705834204, 705834205,
        705834206,
    ],
    # Commons courtyard footways (courtyard brickpad already exists; walks were grey).
    "commons": [
        864840016, 864840017, 864840018, 864840019, 864840020, 864840021,
        864840022, 864840023, 864840024, 864840025, 864840026, 864840027,
        864843253, 864843254, 864843255, 864843256, 864843257, 864843259,
        864843260, 864843261, 864843262, 864843263, 864843264, 864843265,
        864843266, 864843267, 864843268, 864843269, 864843270,
    ],
    # Long east–west walk past the cemetery that still tagged concrete.
    "church_e": [23547160],
}


def pts(seq, close=True):
    out = []
    for x, z in seq:
        p = {"x": round(float(x), 2), "z": round(float(z), 2)}
        if not out or out[-1] != p:
            out.append(p)
    if close and out and out[0] != out[-1]:
        out.append(dict(out[0]))
    return out


def xy(fp):
    return [(p["x"], p["z"]) for p in fp]


def parts(g):
    if g is None or g.is_empty:
        return []
    if g.geom_type == "Polygon":
        return [g]
    if g.geom_type in ("MultiPolygon", "GeometryCollection"):
        return [p for p in g.geoms if p.geom_type == "Polygon" and not p.is_empty and p.area >= 0.5]
    return []


def cut(g):
    """Flat triangle list for Surface.tris (same winding as bake_fix8_aerial)."""
    from shapely import constrained_delaunay_triangles
    from shapely.geometry.polygon import orient

    out = []
    for p in parts(g):
        for t in constrained_delaunay_triangles(p).geoms:
            out += [round(v, 2) for q in list(orient(t, 1.0).exterior.coords)[:3] for v in q]
    return out


def add_surf(surfaces, kind, name, g, with_tris=True):
    """Emit one surface record per polygon part (footprint = exterior)."""
    for i, p in enumerate(parts(g)):
        s = {
            "kind": kind,
            "name": name if i == 0 else f"{name} {i + 1}",
            "footprint": pts(list(p.exterior.coords)),
            "_fix": TAG,
        }
        if with_tris:
            s["tris"] = cut(p)
        surfaces.append(s)


class Shell:
    def __init__(self):
        self.f = []

    def face(self, P, mat, out=(0, 1, 0)):
        P = [tuple(p) for p in P]
        if len(P) == 3:
            P.append(P[2])
        a, b, c, d = P
        e1 = [c[k] - a[k] for k in range(3)]
        e2 = [d[k] - b[k] for k in range(3)]
        n = (e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0])
        if sum(v * v for v in n) < 1e-8:
            return
        if sum(n[k] * out[k] for k in range(3)) < 0:
            P = [a, d, c, b] if P[2] != P[3] else [a, c, b, b]
        self.f += [round(v, 2) for p in P for v in p] + [mat]


def unit(dx, dz):
    L = math.hypot(dx, dz) or 1.0
    return dx / L, dz / L


def bartley_frame(C):
    """Local frame at the SW entrance: +v out from the wall, +u along the facade."""
    b = next(x for x in C["buildings"] if x["id"] == BARTLEY_ID)
    # Door / walk junction from OSM approach paths.
    door = (409.2, 142.1)
    # Facade tangent from the nearby footprint edge (edge 15-ish).
    ring = xy(b["footprint"])
    best, best_d = None, 1e9
    for i in range(len(ring) - 1):
        a, c = ring[i], ring[i + 1]
        mid = ((a[0] + c[0]) * 0.5, (a[1] + c[1]) * 0.5)
        d = math.hypot(mid[0] - door[0], mid[1] - door[1])
        if d < best_d:
            best_d = d
            ux, uz = unit(c[0] - a[0], c[1] - a[1])
            # Outward normal (away from building centroid).
            nx, nz = uz, -ux
            cen = (b["cx"], b["cz"])
            if (mid[0] + nx - cen[0]) ** 2 + (mid[1] + nz - cen[1]) ** 2 < (mid[0] - nx - cen[0]) ** 2 + (mid[1] - nz - cen[1]) ** 2:
                nx, nz = -nx, -nz
                ux, uz = -ux, -uz
            best = (mid[0], mid[1], ux, uz, nx, nz)
    ox, oz, ux, uz, nx, nz = best
    # Nudge origin onto the wall at the door s-coordinate.
    # Project door onto the facade line through mid.
    s = (door[0] - ox) * ux + (door[1] - oz) * uz
    ox, oz = ox + ux * s, oz + uz * s
    return ox, oz, ux, uz, nx, nz, b


def emit_bartley_stairs(C, shells):
    ox, oz, ux, uz, nx, nz, b = bartley_frame(C)
    S = Shell()
    # y above building base; door sill ~1.65 m (7*0.165 + landing + 3*0.165).
    lower_n, upper_n = 7, 3
    rise, run = 0.165, 0.36
    lower_h = lower_n * rise
    upper_h = upper_n * rise
    land = 1.55  # mid landing depth (Wikimedia shows a clear break)
    half_w = 4.6  # ~9.2 m wide flight (matches arched bay)
    y0 = 0.05  # just above grade pad
    y_land = y0 + lower_h
    y_door = y_land + upper_h

    def W(x, z):
        return (ox + ux * x + nx * z, oz + uz * x + nz * z)

    def step_slab(s0, s1, y_top, o0, o1, mat=CONCRETE):
        a = W(s0, o0); b = W(s1, o0); c = W(s1, o1); d = W(s0, o1)
        S.face([(a[0], y_top, a[1]), (b[0], y_top, b[1]), (c[0], y_top, c[1]), (d[0], y_top, d[1])], mat, (0, 1, 0))
        # Outer riser (at o1) faces the approach so each tread reads when looking at the door.
        y_prev = max(y0 - 0.05, y_top - rise)
        S.face([(d[0], y_prev, d[1]), (c[0], y_prev, c[1]), (c[0], y_top, c[1]), (d[0], y_top, d[1])], mat, (nx, 0, nz))
        # cheeks
        for s, sgn in ((s0, -1), (s1, 1)):
            p0 = W(s, o0); p1 = W(s, o1)
            S.face([(p0[0], y0 - 0.05, p0[1]), (p1[0], y0 - 0.05, p1[1]), (p1[0], y_top, p1[1]), (p0[0], y_top, p0[1])],
                   mat, (sgn * ux, 0, sgn * uz))

    # Door sill slab just outside the wall.
    sill = 0.28
    step_slab(-half_w * 0.92, half_w * 0.92, y_door, 0.0, sill)

    # Upper flight: 3 risers door→landing → 2 intermediate treads (landing is the 3rd level).
    for i in range(upper_n - 1):
        top = y_door - (i + 1) * rise
        o0 = sill + i * run
        o1 = sill + (i + 1) * run
        step_slab(-half_w * 0.92, half_w * 0.92, top, o0, o1)

    # Mid landing
    land0 = sill + (upper_n - 1) * run
    land1 = land0 + land
    step_slab(-half_w, half_w, y_land, land0, land1)

    # Lower flight: 7 risers landing→grade → 7 treads below the landing.
    for i in range(lower_n):
        top = y_land - (i + 1) * rise
        o0 = land1 + i * run
        o1 = land1 + (i + 1) * run
        if top <= y0 + 1e-6:
            top = y0 + 0.04
        step_slab(-half_w, half_w, top, o0, o1)

    o_end = land1 + lower_n * run

    # Metal handrails: left edge + two inners (3 lanes); right side is the planter.
    rail_s = [-half_w + 0.18, -half_w / 3, half_w / 3]
    for s in rail_s:
        o_start = 0.12
        for o in (o_start, (land0 + land1) * 0.5, o_end - 0.12):
            p = W(s, o)
            S.face([(p[0] - 0.035, y0, p[1] - 0.035), (p[0] + 0.035, y0, p[1] - 0.035),
                    (p[0] + 0.035, y_door + 0.95, p[1] + 0.035), (p[0] - 0.035, y_door + 0.95, p[1] + 0.035)], IRON, (nx, 0, nz))
        a = W(s, o_start); b = W(s, o_end)
        yh = y_door + 0.9
        S.face([(a[0], yh, a[1]), (b[0], yh, b[1]), (b[0], yh + 0.05, b[1]), (a[0], yh + 0.05, a[1])], IRON, (0, 1, 0))
        # Mid rail
        ym = y_door + 0.45
        S.face([(a[0], ym, a[1]), (b[0], ym, b[1]), (b[0], ym + 0.03, b[1]), (a[0], ym + 0.03, a[1])], IRON, (0, 1, 0))

    # Low stone cheek / planter on the right of the flight
    s0, s1 = half_w + 0.1, half_w + 1.4
    a = W(s0, 0.0); b = W(s1, 0.0); c = W(s1, o_end); d = W(s0, o_end)
    S.face([(a[0], y_land * 0.55, a[1]), (b[0], y_land * 0.55, b[1]),
            (c[0], y_land * 0.55, c[1]), (d[0], y_land * 0.55, d[1])], LIME, (0, 1, 0))

    shells.append({"id": BARTLEY_ID, "replace": False, "faces": S.f, "_fix": TAG})
    return {
        "door": (round(ox, 2), round(oz, 2)),
        "out": (round(nx, 3), round(nz, 3)),
        "lower_n": lower_n,
        "upper_n": upper_n,
        "width_m": half_w * 2,
    }


def bartley_brick_plaza(C, surfaces):
    """Oval brick plaza in front of Bartley (DVRPC 2025) + pad under the stairs."""
    ox, oz, ux, uz, nx, nz, _ = bartley_frame(C)
    # Plaza sits outward from the stairs, slightly SE along the approach.
    cx = ox + nx * 14 + ux * 6
    cz = oz + nz * 14 + uz * 6
    # Ellipse ~22 x 14 m
    ring = []
    for i in range(24):
        a = 2 * math.pi * i / 24
        # Local ellipse then rotate into world (u along facade, n outward).
        lu, ln = 11 * math.cos(a), 7 * math.sin(a)
        ring.append((cx + ux * lu + nx * ln, cz + uz * lu + nz * ln))
    oval = Polygon(ring).buffer(0)
    island = Point(cx, cz).buffer(3.2)
    paved = oval.difference(island)
    add_surf(surfaces, "brickpad", "Bartley Hall entrance plaza", paved)
    add_surf(surfaces, "island", "Bartley Hall plaza island", island, with_tris=False)
    # Bluestone-ish concrete edge ring
    edge = oval.buffer(0.55).difference(oval.buffer(-0.15))
    add_surf(surfaces, "concrete", "Bartley Hall plaza edging", edge)


def church_cemetery_patch(C, surfaces, shells):
    """Fill the SE church → cemetery undefined patch: brick apron, mulch, curb."""
    # Cemetery polygon from OSM (already in fix8 src / notes).
    cem = Polygon([(34.84, 38.12), (47.28, 27.87), (55.32, 16.17), (102.16, 25.08), (97.77, 49.95), (34.84, 38.12)])
    church = next(b for b in C["buildings"] if "Villanova Church" in b["name"])
    ch = Polygon(xy(church["footprint"])).buffer(0)
    # Gap band between church east wall and cemetery west edge.
    gap = box(15, -8, 55, 45).difference(ch.buffer(0.4)).difference(cem.buffer(0.3))
    # Brick plaza + round lawn island east of the church (notes: ~35, -18).
    island = Point(35.0, -18.0).buffer(4.5)
    plaza = Point(35.0, -18.0).buffer(12.0).difference(island).difference(ch.buffer(0.5))
    # Curving brick apron linking plaza toward the cemetery path.
    apron = gap.intersection(box(18, 5, 50, 40)).buffer(0)
    brick = unary_union([plaza, apron.buffer(0)]).buffer(0)
    if brick.area > 5:
        add_surf(surfaces, "brickpad", "Church east brick plaza", brick)
    if island.area > 2:
        add_surf(surfaces, "island", "Church east plaza island", island, with_tris=False)
    # Mulch planting strip along the church SE wall (replaces undefined dirt).
    bed = ch.buffer(3.2).difference(ch.buffer(0.3)).intersection(box(8, -15, 40, 25))
    if brick.area:
        bed = bed.difference(brick.buffer(0.2))
    if bed.area > 4:
        add_surf(surfaces, "mulch", "Church southeast foundation bed", bed)
    # Low stone edge / curb along the cemetery west boundary.
    west = LineString([(34.84, 38.12), (47.28, 27.87), (55.32, 16.17)])
    curb = west.buffer(0.45, cap_style=2, join_style=2)
    add_surf(surfaces, "concrete", "Augustinian cemetery west curb", curb)
    # Short iron fence posts along the curb (site shell id 0).
    S = Shell()
    for i in range(10):
        t = i / 9
        x = 34.84 + (55.32 - 34.84) * t * 0.7
        z = 38.12 + (16.17 - 38.12) * t * 0.7
        # Keep posts near the western third of the cemetery.
        if not cem.buffer(1.0).contains(Point(x, z)):
            continue
        S.face([(x - 0.04, -0.2, z - 0.04), (x + 0.04, -0.2, z - 0.04),
                (x + 0.04, 1.1, z + 0.04), (x - 0.04, 1.1, z + 0.04)], IRON, (1, 0, 0))
    if S.f:
        shells.append({"id": 0, "replace": False, "faces": S.f, "_fix": TAG})


def trim_bartley_approach(C, meta):
    """Pull the SW approach path back to the stair foot so ribbons don't bury treads."""
    ox, oz = meta["door"]
    nx, nz = meta["out"]
    # Match emit_bartley_stairs run lengths.
    o_end = 0.28 + 2 * 0.36 + 1.55 + 7 * 0.36
    foot = (ox + nx * o_end, oz + nz * o_end)
    for p in C["paths"]:
        if p["id"] != 705834185:
            continue
        pts = p.get("pts") or []
        if len(pts) < 2:
            continue
        # Replace the door-end vertex with the stair foot.
        d0 = math.hypot(pts[0]["x"] - ox, pts[0]["z"] - oz)
        d1 = math.hypot(pts[-1]["x"] - ox, pts[-1]["z"] - oz)
        if d0 <= d1:
            pts[0] = {"x": round(foot[0], 2), "z": round(foot[1], 2)}
        else:
            pts[-1] = {"x": round(foot[0], 2), "z": round(foot[1], 2)}
        p["pts"] = pts
        p["_tone_trim"] = "bartley_stair_foot"
        meta["approach_trimmed"] = p["id"]
        break


def apply_brick_paths(C):
    existing = set(C.get("brick_paths") or [])
    added = []
    known = {p["id"] for p in C["paths"]}
    for zone, ids in BRICK_BY_ZONE.items():
        for i in ids:
            if i not in known:
                continue
            if i not in existing:
                existing.add(i)
                added.append(i)
    # Drop the Riley Ellipse spoke that fix8 explicitly unbricked, if present.
    for pair in C.get("fix8_unbrick") or []:
        if isinstance(pair, list) and len(pair) == 2:
            existing.discard(pair[1])
    C["brick_paths"] = sorted(existing)
    C["tone_brick_added"] = sorted(added)
    C["tone_brick_zones"] = {k: [i for i in v if i in known] for k, v in BRICK_BY_ZONE.items()}
    return added


def strip_prior(C):
    C["surfaces"] = [s for s in C.get("surfaces", []) if s.get("_fix") != TAG]
    C["shells"] = [s for s in C.get("shells", []) if s.get("_fix") != TAG]
    # Remove previously added brick ids so re-runs stay idempotent.
    prev = set(C.pop("tone_brick_added", []) or [])
    if prev:
        C["brick_paths"] = [i for i in C.get("brick_paths", []) if i not in prev]
    C.pop("tone_brick_zones", None)


def main():
    C = json.loads(CAMPUS.read_text())
    strip_prior(C)
    surfaces, shells = [], []
    meta = emit_bartley_stairs(C, shells)
    trim_bartley_approach(C, meta)
    bartley_brick_plaza(C, surfaces)
    church_cemetery_patch(C, surfaces, shells)
    added = apply_brick_paths(C)
    # Insert tone surfaces after under/grass layers but with other paving.
    C["surfaces"] = C.get("surfaces", []) + surfaces
    C["shells"] = C.get("shells", []) + shells
    C.setdefault("meta", {})["tone_hardscape"] = "bartley_stairs,church_cemetery,brick_paths"
    CAMPUS.write_text(json.dumps(C, separators=(",", ":")))
    # Stage for GitHub Pages.
    docs = ROOT / "docs" / "data" / "campus.min.json"
    if docs.parent.exists():
        docs.write_text(CAMPUS.read_text())
    print("bartley stairs", meta)
    print("brick added", len(added), added[:12], "..." if len(added) > 12 else "")
    print("surfaces", len(surfaces), "shells", len(shells))
    print("brick_paths total", len(C["brick_paths"]))


if __name__ == "__main__":
    main()
