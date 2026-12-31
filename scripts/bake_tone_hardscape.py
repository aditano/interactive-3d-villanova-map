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
STONE, STUCCO, GLASS, TRIM, GOLD = 1, 3, 12, 15, 18
# Leaf hedge volume (web/gl.js mats 56–59). MAT_LIME (40) is cream — do NOT use for hedges.
HEDGE = 56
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
    # Commons courtyards: REVERTED. fix8 already paints "concrete Commons courtyard
    # paving" + "brickpad Commons courtyard brick inlay". RAMSA courtyard photos
    # (2019-07-30) show pale concrete/bluestone walks with brick only as inlays,
    # not full herringbone ribbons. Do not force those path ids into brick_paths.
    # Long east–west walk past the cemetery that still tagged concrete.
    "church_e": [23547160],
    # Oreo / Riley Ellipse ring + spurs (Tone Google 3D 14_oreo_loop_brick): whole
    # ring is red herringbone brick, not MAT_PATH gray. fix8 had unbricked the ring.
    "oreo": [
        575595865,  # Riley Ellipse / Oreo loop ring
        98000007, 98000008, 98000009, 98000010, 98000011, 98000012, 98000013, 98000014,
        575595872, 575595874,  # Connelly / SAC plaza spurs
    ],
    # Church plaza → Mendel ring → Tolentine (Tone 2–3 + DVRPC 2025); not through monastery lot.
    "church_tolentine": [
        443469132, 443466775, 443466776, 443466777, 27030909, 443469133,
        864843284, 864843285, 864844352, 23547176,
    ],
}

# OSM footways that wrongly cut the monastery asphalt lot (phantoms in Tone model photo 2).
PHANTOM_CHURCH_TOLENTINE = {1059369115, 1059369116, 1059369117, 1059369118}

# Widen brick legs that read too narrow in Tone 3D (metres, path centreline width).
CHURCH_TOLENTINE_WIDTHS = {
    443469132: 3.4,
    27030909: 3.2,
    443466776: 3.4,
    23547176: 3.0,
    443469133: 3.0,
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


def _turn_deg(a, b, c):
    v1 = (b[0] - a[0], b[1] - a[1])
    v2 = (c[0] - b[0], c[1] - b[1])
    n1 = math.hypot(*v1)
    n2 = math.hypot(*v2)
    if n1 < 1e-9 or n2 < 1e-9:
        return 180.0
    return abs(math.degrees(math.atan2(v1[0] * v2[1] - v1[1] * v2[0], v1[0] * v2[0] + v1[1] * v2[1])))


def _catmull(p0, p1, p2, p3, t):
    t2 = t * t
    t3 = t2 * t
    return (
        0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t
               + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2
               + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t
               + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
               + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
    )


def _edge_faces_sw(a, c, cen, out_dir):
    mid = ((a[0] + c[0]) * 0.5, (a[1] + c[1]) * 0.5)
    nx, nz = unit(c[1] - a[1], -(c[0] - a[0]))
    if (mid[0] + nx - cen[0]) ** 2 + (mid[1] + nz - cen[1]) ** 2 < (mid[0] - nx - cen[0]) ** 2 + (mid[1] - nz - cen[1]) ** 2:
        nx, nz = -nx, -nz
    return nx * out_dir[0] + nz * out_dir[1] > 0.35


def _soft_sw_chain(ring, door, cen, out_dir, soft_turn=40.0):
    """Longest soft SW facade chain through original control points (entrance bay)."""
    best_i, best_d = 0, 1e9
    for i in range(len(ring)):
        a, c = ring[i], ring[(i + 1) % len(ring)]
        mid = ((a[0] + c[0]) * 0.5, (a[1] + c[1]) * 0.5)
        d = math.hypot(mid[0] - door[0], mid[1] - door[1])
        if d < best_d:
            best_d, best_i = d, i
    lo = hi = best_i
    n = len(ring)
    while True:
        nxt = (hi + 1) % n
        if _turn_deg(ring[hi], ring[nxt], ring[(nxt + 1) % n]) < soft_turn and _edge_faces_sw(ring[nxt], ring[(nxt + 1) % n], cen, out_dir):
            hi = nxt
            if hi == lo:
                break
        else:
            break
    while True:
        prv = (lo - 1) % n
        if _turn_deg(ring[prv], ring[lo], ring[(lo + 1) % n]) < soft_turn and _edge_faces_sw(ring[prv], ring[lo], cen, out_dir):
            lo = prv
            if lo == hi:
                break
        else:
            break
    idxs = []
    i = lo
    while True:
        idxs.append(i)
        if i == (hi + 1) % n:
            break
        i = (i + 1) % n
        if len(idxs) > n:
            break
    return idxs


def _sample_cr_curve(ctrl, max_turn_deg=5.5, min_seg=0.22):
    """Catmull-Rom through ctrl (with phantom end pads already applied); max adjacent turn."""
    dense = []
    for i in range(1, len(ctrl) - 2):
        p0, p1, p2, p3 = ctrl[i - 1], ctrl[i], ctrl[i + 1], ctrl[i + 2]
        L = math.hypot(p2[0] - p1[0], p2[1] - p1[1])
        n = max(24, int(math.ceil(L / 0.2)))
        for k in range(n):
            dense.append(_catmull(p0, p1, p2, p3, k / n))
    dense.append(ctrl[-2])
    out = [dense[0]]
    for p in dense[1:]:
        if math.hypot(p[0] - out[-1][0], p[1] - out[-1][1]) >= min_seg:
            out.append(p)
    # Ensure max turn: insert midpoints until under budget.
    guard = 0
    while guard < 8:
        guard += 1
        turns = []
        for i in range(1, len(out) - 1):
            turns.append((_turn_deg(out[i - 1], out[i], out[i + 1]), i))
        if not turns or max(t for t, _ in turns) <= max_turn_deg:
            break
        _, i = max(turns)
        m1 = ((out[i - 1][0] + out[i][0]) * 0.5, (out[i - 1][1] + out[i][1]) * 0.5)
        m2 = ((out[i][0] + out[i + 1][0]) * 0.5, (out[i][1] + out[i + 1][1]) * 0.5)
        out = out[:i] + [m1, m2] + out[i + 1:]
    return out


def _laplacian_smooth(pts_list, passes=2):
    """Kill cm-scale rounding zigzag; keep endpoints fixed."""
    out = [tuple(p) for p in pts_list]
    for _ in range(passes):
        nxt = [out[0]]
        for i in range(1, len(out) - 1):
            nxt.append((
                (out[i - 1][0] + out[i][0] + out[i + 1][0]) / 3.0,
                (out[i - 1][1] + out[i][1] + out[i + 1][1]) / 3.0,
            ))
        nxt.append(out[-1])
        out = nxt
    return out


def _pts_hi(seq, close=True):
    """Like pts() but 3-decimal rounding so short curve segs do not zigzag."""
    out = []
    for x, z in seq:
        p = {"x": round(float(x), 3), "z": round(float(z), 3)}
        if not out or out[-1] != p:
            out.append(p)
    if close and out and out[0] != out[-1]:
        out.append(dict(out[0]))
    return out


def densify_bartley_curve(C):
    """Fit one continuous Catmull-Rom through the original SW facade control points.

    Replaces the soft entrance-bay chain (not courtyard jogs) so adjacent segment
    turns stay under 6°. Stores endpoint coordinates (`tone_sw_ends`) so Blood can
    locate the chain after `clean_ring` may reverse winding. Idempotent via
    `tone_bartley_footprint`.
    """
    b = next(x for x in C["buildings"] if x["id"] == BARTLEY_ID)
    door = (409.2, 142.1)
    out_dir = (-0.799, -0.601)
    cen = (float(b["cx"]), float(b["cz"]))
    backup = C.get("tone_bartley_footprint")
    if backup:
        b["footprint"] = [dict(p) for p in backup]
    else:
        C["tone_bartley_footprint"] = [dict(p) for p in b["footprint"]]
    ring = xy(b["footprint"])
    if len(ring) < 4:
        return 0
    if ring[0] == ring[-1]:
        ring = ring[:-1]
    idxs = _soft_sw_chain(ring, door, cen, out_dir)
    if len(idxs) < 3:
        return 0
    ctrl = [ring[i] for i in idxs]
    # Reflected phantom pads keep end tangents along the first/last control
    # segment — neighbor-wall pads pulled the curve into inward hooks.
    before = (2 * ctrl[0][0] - ctrl[1][0], 2 * ctrl[0][1] - ctrl[1][1])
    after = (2 * ctrl[-1][0] - ctrl[-2][0], 2 * ctrl[-1][1] - ctrl[-2][1])
    curve = _sample_cr_curve([before] + ctrl + [after], max_turn_deg=5.0, min_seg=0.2)
    curve[0] = ctrl[0]
    curve[-1] = ctrl[-1]
    curve = _laplacian_smooth(curve, passes=2)
    curve[0] = ctrl[0]
    curve[-1] = ctrl[-1]
    lo0, hi0 = idxs[0], idxs[-1]
    if lo0 <= hi0:
        new_ring = ring[:lo0] + curve + ring[hi0 + 1:]
    else:
        new_ring = curve
    # High-precision curve points; coarser pts() on the rest of the ring.
    head = pts(new_ring[:lo0], close=False) if lo0 > 0 else []
    mid = _pts_hi(curve, close=False)
    tail = pts(new_ring[lo0 + len(curve):], close=False) if lo0 <= hi0 else []
    body = head + mid + tail
    fp = pts([(p["x"], p["z"]) for p in body], close=True)
    # Re-apply hi-precision on the curve span after final close/dedupe.
    final = xy(fp)
    if final[0] == final[-1]:
        final = final[:-1]

    def nearest(target):
        return min(range(len(final)), key=lambda i: math.hypot(final[i][0] - target[0], final[i][1] - target[1]))

    sw_lo = nearest(ctrl[0])
    sw_hi = nearest(ctrl[-1])
    if sw_hi < sw_lo:
        sw_lo, sw_hi = sw_hi, sw_lo
    # Smooth any residual zigzag on the spliced span, then snap ends.
    span = _laplacian_smooth(final[sw_lo : sw_hi + 1], passes=1)
    span[0] = ctrl[0]
    span[-1] = ctrl[-1]
    final = final[:sw_lo] + span + final[sw_hi + 1 :]
    # Keep max turn under 5.5° after smoothing.
    sw_hi = sw_lo + len(span) - 1
    guard = 0
    while guard < 6:
        guard += 1
        worst = (-1.0, -1)
        for i in range(sw_lo + 1, sw_hi):
            t = _turn_deg(final[i - 1], final[i], final[i + 1])
            if t > worst[0]:
                worst = (t, i)
        if worst[1] < 0 or worst[0] <= 5.5:
            break
        i = worst[1]
        m1 = ((final[i - 1][0] + final[i][0]) * 0.5, (final[i - 1][1] + final[i][1]) * 0.5)
        m2 = ((final[i][0] + final[i + 1][0]) * 0.5, (final[i][1] + final[i + 1][1]) * 0.5)
        final = final[:i] + [m1, m2] + final[i + 1 :]
        sw_hi += 1
    fp = _pts_hi(final, close=True)
    # Coarser rounding on non-curve verts for file size / stability.
    final = xy(fp)
    if final[0] == final[-1]:
        final = final[:-1]
    sw_lo = nearest(ctrl[0])
    sw_hi = nearest(ctrl[-1])
    if sw_hi < sw_lo:
        sw_lo, sw_hi = sw_hi, sw_lo
    rebuilt = []
    for i, p in enumerate(final):
        if sw_lo <= i <= sw_hi:
            rebuilt.append({"x": round(p[0], 3), "z": round(p[1], 3)})
        else:
            rebuilt.append({"x": round(p[0], 2), "z": round(p[1], 2)})
    if rebuilt[0] != rebuilt[-1]:
        rebuilt.append(dict(rebuilt[0]))
    # Drop accidental dupes from mixed rounding.
    cleaned = []
    for p in rebuilt:
        if not cleaned or cleaned[-1] != p:
            cleaned.append(p)
    if cleaned[0] != cleaned[-1]:
        cleaned.append(dict(cleaned[0]))
    final = xy(cleaned)
    if final[0] == final[-1]:
        final = final[:-1]
    sw_lo = nearest(ctrl[0])
    sw_hi = nearest(ctrl[-1])
    if sw_hi < sw_lo:
        sw_lo, sw_hi = sw_hi, sw_lo
    chain = final[sw_lo : sw_hi + 1]
    arc = sum(
        math.hypot(chain[i + 1][0] - chain[i][0], chain[i + 1][1] - chain[i][1])
        for i in range(max(0, len(chain) - 1))
    )
    b["footprint"] = cleaned
    b["_tone_curve"] = "bartley_sw_catmull"
    b["tone_sw_arc"] = round(arc, 3)
    b["tone_sw"] = [round(arc, 3)]
    # Endpoint coordinates — Blood resolves indices after clean_ring.
    b["tone_sw_ends"] = [
        round(ctrl[0][0], 3), round(ctrl[0][1], 3),
        round(ctrl[-1][0], 3), round(ctrl[-1][1], 3),
    ]
    C["tone_sw_pre17_windows"] = 56  # per-segment SW count before #17 densify
    return max(0, (sw_hi - sw_lo + 1) - len(ctrl))


def emit_bartley_stairs(C, shells):
    ox, oz, ux, uz, nx, nz, b = bartley_frame(C)
    S = Shell()
    # Villanovan 2025 walkup: wide shallow flight spanning the entrance bay,
    # fieldstone cheek walls, four rail lanes, brick plaza in front.
    # Rise kept readable from ~25 m eye-height (slightly prouder than prior bake).
    lower_n, upper_n = 7, 3
    rise, run = 0.165, 0.40
    lower_h = lower_n * rise
    upper_h = upper_n * rise
    land = 1.2
    half_w = 7.4  # ~14.8 m wide — full central bay
    y0 = 0.04
    y_land = y0 + lower_h
    y_door = y_land + upper_h
    h_bldg = float(b.get("height") or 16.0)
    base_h = 1.35  # fieldstone water table

    def W(x, z):
        return (ox + ux * x + nx * z, oz + uz * x + nz * z)

    def step_slab(s0, s1, y_top, o0, o1, mat=CONCRETE):
        a = W(s0, o0); b = W(s1, o0); c = W(s1, o1); d = W(s0, o1)
        S.face([(a[0], y_top, a[1]), (b[0], y_top, b[1]), (c[0], y_top, c[1]), (d[0], y_top, d[1])], mat, (0, 1, 0))
        # Outer riser (at o1) faces the approach so each tread reads when looking at the door.
        y_prev = max(y0 - 0.05, y_top - rise)
        S.face([(d[0], y_prev, d[1]), (c[0], y_prev, c[1]), (c[0], y_top, c[1]), (d[0], y_top, d[1])], mat, (nx, 0, nz))
        # Side cheeks of each tread
        for s, sgn in ((s0, -1), (s1, 1)):
            p0 = W(s, o0); p1 = W(s, o1)
            S.face([(p0[0], y0 - 0.05, p0[1]), (p1[0], y0 - 0.05, p1[1]), (p1[0], y_top, p1[1]), (p0[0], y_top, p0[1])],
                   mat, (sgn * ux, 0, sgn * uz))

    # Door sill slab just outside the wall.
    sill = 0.35
    step_slab(-half_w * 0.92, half_w * 0.92, y_door, 0.0, sill)

    # Upper flight: 3 risers door→landing → 2 intermediate treads.
    for i in range(upper_n - 1):
        top = y_door - (i + 1) * rise
        o0 = sill + i * run
        o1 = sill + (i + 1) * run
        step_slab(-half_w * 0.92, half_w * 0.92, top, o0, o1)

    # Mid landing
    land0 = sill + (upper_n - 1) * run
    land1 = land0 + land
    step_slab(-half_w, half_w, y_land, land0, land1)

    # Lower flight: 7 risers landing→grade.
    for i in range(lower_n):
        top = y_land - (i + 1) * rise
        o0 = land1 + i * run
        o1 = land1 + (i + 1) * run
        if top <= y0 + 1e-6:
            top = y0 + 0.05
        step_slab(-half_w, half_w, top, o0, o1)

    o_end = land1 + lower_n * run

    # Four handrail lanes (Villanovan 2025: side rails + two centre pairs).
    rail_s = [-half_w + 0.3, -half_w * 0.28, half_w * 0.28, half_w - 0.3]
    for s in rail_s:
        o_start = 0.12
        for o in (o_start, (land0 + land1) * 0.5, o_end - 0.12):
            p = W(s, o)
            S.face([(p[0] - 0.03, y0, p[1] - 0.03), (p[0] + 0.03, y0, p[1] - 0.03),
                    (p[0] + 0.03, y_door + 0.95, p[1] + 0.03), (p[0] - 0.03, y_door + 0.95, p[1] + 0.03)], IRON, (nx, 0, nz))
        a = W(s, o_start); bpt = W(s, o_end)
        yh = y_door + 0.90
        S.face([(a[0], yh, a[1]), (bpt[0], yh, bpt[1]), (bpt[0], yh + 0.04, bpt[1]), (a[0], yh + 0.04, a[1])], IRON, (0, 1, 0))
        ym = y_door + 0.45
        S.face([(a[0], ym, a[1]), (bpt[0], ym, bpt[1]), (bpt[0], ym + 0.03, bpt[1]), (a[0], ym + 0.03, a[1])], IRON, (0, 1, 0))

    # Fieldstone cheek / planter walls on both sides (Villanovan 2025 base).
    # Chunky enough to read from ~25 m: ~1.1 m tall, 1.5 m wide.
    cheek_h = max(1.05, y_land + 0.05)
    for s0, s1 in ((-half_w - 1.7, -half_w - 0.08), (half_w + 0.08, half_w + 1.7)):
        a = W(s0, 0.05); bpt = W(s1, 0.05); c = W(s1, o_end + 0.15); d = W(s0, o_end + 0.15)
        S.face([(a[0], cheek_h, a[1]), (bpt[0], cheek_h, bpt[1]), (c[0], cheek_h, c[1]), (d[0], cheek_h, d[1])], STONE, (0, 1, 0))
        S.face([(a[0], y0 - 0.1, a[1]), (d[0], y0 - 0.1, d[1]), (d[0], cheek_h, d[1]), (a[0], cheek_h, a[1])],
               STONE, (-ux if s0 < 0 else ux, 0, -uz if s0 < 0 else uz))
        # Inner cheek face (toward stairs)
        S.face([(bpt[0], y0 - 0.1, bpt[1]), (bpt[0], cheek_h, bpt[1]), (c[0], cheek_h, c[1]), (c[0], y0 - 0.1, c[1])],
               STONE, (ux if s0 < 0 else -ux, 0, uz if s0 < 0 else -uz))
        # Front cheek face (toward plaza)
        S.face([(d[0], y0 - 0.1, d[1]), (c[0], y0 - 0.1, c[1]), (c[0], cheek_h, c[1]), (d[0], cheek_h, d[1])], STONE, (nx, 0, nz))

    # --- Entrance bay (Villanovan 2025): projecting arched frame, glass doors,
    # columned glass flanks, cross at the peak. Additive so generic extrusion
    # still provides the cream curved shell behind.
    bay = half_w * 0.55  # central arched bay half-width
    proj = 0.55  # projection past the wall plane
    # Fieldstone base strip along the front curve (±18 m).
    for s0, s1 in ((-18.0, -bay - 0.4), (bay + 0.4, 18.0)):
        a = W(s0, 0.02); bpt = W(s1, 0.02); c = W(s1, 0.35); d = W(s0, 0.35)
        S.face([(a[0], base_h, a[1]), (bpt[0], base_h, bpt[1]), (c[0], base_h, c[1]), (d[0], base_h, d[1])], STONE, (0, 1, 0))
        S.face([(d[0], 0.0, d[1]), (c[0], 0.0, c[1]), (c[0], base_h, c[1]), (d[0], base_h, d[1])], STONE, (nx, 0, nz))

    # Projecting side pilasters of the central bay.
    for s0, s1 in ((-bay - 0.55, -bay), (bay, bay + 0.55)):
        a = W(s0, 0.0); bpt = W(s1, 0.0); c = W(s1, proj); d = W(s0, proj)
        y1 = h_bldg * 0.72
        S.face([(d[0], base_h, d[1]), (c[0], base_h, c[1]), (c[0], y1, c[1]), (d[0], y1, d[1])], STUCCO, (nx, 0, nz))
        S.face([(a[0], base_h, a[1]), (d[0], base_h, d[1]), (d[0], y1, d[1]), (a[0], y1, a[1])],
               STUCCO, (-ux if s0 < 0 else ux, 0, -uz if s0 < 0 else uz))

    # Central glass entry (doors + sidelights) in the projecting plane.
    a = W(-bay * 0.92, proj * 0.92); bpt = W(bay * 0.92, proj * 0.92)
    door_top = y_door + 3.2
    S.face([(a[0], y_door, a[1]), (bpt[0], y_door, bpt[1]), (bpt[0], door_top, bpt[1]), (a[0], door_top, a[1])], GLASS, (nx, 0, nz))
    # Mullion columns on the glass.
    for s in (-bay * 0.46, 0.0, bay * 0.46):
        p = W(s, proj * 0.95)
        S.face([(p[0] - 0.06, y_door, p[1] - 0.04), (p[0] + 0.06, y_door, p[1] - 0.04),
                (p[0] + 0.06, door_top, p[1] + 0.04), (p[0] - 0.06, door_top, p[1] + 0.04)], TRIM, (nx, 0, nz))

    # Pointed arch / gable head above the glass (segmented).
    arch_y0 = door_top
    arch_peak = h_bldg * 0.78
    n_arch = 8
    for i in range(n_arch):
        t0, t1 = i / n_arch, (i + 1) / n_arch
        # Parametric pointed arch: |s| from -bay..bay, height rises to peak at centre.
        def arch_pt(t):
            s = -bay + 2 * bay * t
            # Equilateral-ish rise
            rise_a = arch_peak - arch_y0
            h = arch_y0 + rise_a * (1.0 - abs(2 * t - 1.0) ** 1.35)
            return W(s, proj * 0.85), h
        p0, y_a = arch_pt(t0)
        p1, y_b = arch_pt(t1)
        # Outer stucco face of the arch panel
        S.face([(p0[0], arch_y0, p0[1]), (p1[0], arch_y0, p1[1]), (p1[0], y_b, p1[1]), (p0[0], y_a, p0[1])], STUCCO, (nx, 0, nz))
        # Glass arched window inset
        if 0.12 < t0 and t1 < 0.88:
            q0 = W((-bay + 2 * bay * t0) * 0.78, proj * 0.98)
            q1 = W((-bay + 2 * bay * t1) * 0.78, proj * 0.98)
            S.face([(q0[0], arch_y0 + 0.15, q0[1]), (q1[0], arch_y0 + 0.15, q1[1]),
                    (q1[0], y_b - 0.2, q1[1]), (q0[0], y_a - 0.2, q0[1])], GLASS, (nx, 0, nz))

    # Cross at the peak (larger so it reads from plaza / 25 m).
    peak = W(0.0, proj * 0.85)
    cy = arch_peak + 0.05
    S.face([(peak[0] - 0.06, cy, peak[1] - 0.06), (peak[0] + 0.06, cy, peak[1] - 0.06),
            (peak[0] + 0.06, cy + 1.7, peak[1] + 0.06), (peak[0] - 0.06, cy + 1.7, peak[1] + 0.06)], GOLD, (nx, 0, nz))
    S.face([(peak[0] - 0.45, cy + 1.15, peak[1] - 0.06), (peak[0] + 0.45, cy + 1.15, peak[1] - 0.06),
            (peak[0] + 0.45, cy + 1.3, peak[1] + 0.06), (peak[0] - 0.45, cy + 1.3, peak[1] + 0.06)], GOLD, (nx, 0, nz))

    # Columned glass bays flanking the central entry (both sides, proud of wall).
    for side in (-1, 1):
        s0 = side * (bay + 0.65)
        s1 = side * (bay + 5.5)
        a = W(min(s0, s1), 0.35); bpt = W(max(s0, s1), 0.35)
        y_g0, y_g1 = base_h + 0.1, h_bldg * 0.65
        S.face([(a[0], y_g0, a[1]), (bpt[0], y_g0, bpt[1]), (bpt[0], y_g1, bpt[1]), (a[0], y_g1, a[1])], GLASS, (nx, 0, nz))
        # Vertical mullion/column rhythm
        n_col = 5
        for k in range(n_col + 1):
            t = k / n_col
            s = min(s0, s1) + (max(s0, s1) - min(s0, s1)) * t
            p = W(s, 0.42)
            S.face([(p[0] - 0.09, y_g0, p[1] - 0.06), (p[0] + 0.09, y_g0, p[1] - 0.06),
                    (p[0] + 0.09, y_g1, p[1] + 0.06), (p[0] - 0.09, y_g1, p[1] + 0.06)], TRIM, (nx, 0, nz))
        # Horizontal transoms
        for y_t in (y_g0 + (y_g1 - y_g0) * 0.33, y_g0 + (y_g1 - y_g0) * 0.66):
            S.face([(a[0], y_t, a[1]), (bpt[0], y_t, bpt[1]),
                    (bpt[0], y_t + 0.08, bpt[1]), (a[0], y_t + 0.08, a[1])], TRIM, (0, 1, 0))

    shells.append({"id": BARTLEY_ID, "replace": False, "faces": S.f, "_fix": TAG})
    return {
        "door": (round(ox, 2), round(oz, 2)),
        "out": (round(nx, 3), round(nz, 3)),
        "lower_n": lower_n,
        "upper_n": upper_n,
        "width_m": half_w * 2,
        "o_end": round(o_end, 2),
        "y_door": round(y_door, 2),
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
    """SE church → cemetery joint (findagrave + sacred-spaces walk photos).

    Confirmed condition: black iron picket fence with posts ~2.5 m, optional low
    gray fieldstone curb, hedge strip, tombstones at grade. Do NOT build a tall
    retaining / cream slab wall — MAT_LIME hedge volumes previously read as one.
    Do NOT pave the grass strip between plaza and graves with brick.
    """
    cem = Polygon([(34.84, 38.12), (47.28, 27.87), (55.32, 16.17), (102.16, 25.08), (97.77, 49.95), (34.84, 38.12)])
    church = next(b for b in C["buildings"] if b["name"] == "St. Thomas of Villanova Church")
    ch = Polygon(xy(church["footprint"])).buffer(0)

    # East lawn island inside the brick loop (Tone photo 8 / bake_sites local
    # (36, −8) → world ≈ (33.1, 16.2)). Keep circular for the variance test.
    east_island = Point(33.12, 16.22).buffer(5.2, quad_segs=32)
    add_surf(surfaces, "island", "Church east plaza island", east_island, with_tris=False)

    # Monastery-side circular drive island (Area A). World centre of church-local
    # (−30, 4.5); asphalt loop is painted in sites.json — this surface is the
    # planted circle for the radius-variance test.
    west_island = Point(-28.11, -11.41).buffer(6.5, quad_segs=32)
    add_surf(surfaces, "island", "Church west circle island", west_island, with_tris=False)
    # Mulch ring + asphalt annulus marker (kind=drive) so tests can assert asphalt.
    west_mulch = west_island.difference(Point(-28.11, -11.41).buffer(2.4, quad_segs=16))
    add_surf(surfaces, "mulch", "Church west circle planted bed", west_mulch)
    west_loop = Point(-28.11, -11.41).buffer(12.0, quad_segs=32).difference(west_island.buffer(0.2))
    add_surf(surfaces, "drive", "Church west circle asphalt", west_loop)

    # Campus green near the circle was the full planted island (~160 m²). Shrink to
    # the inner lawn only so bake_sites mulch ring beds pass test_planting_beds.
    west_lawn = Point(-28.11, -11.41).buffer(2.4, quad_segs=16)
    cx, cz = -28.11, -11.41
    for g in C.get("greens") or []:
        fp = g.get("footprint")
        if not fp or len(fp) < 4:
            continue
        gp = Polygon(xy(fp))
        if math.hypot(gp.centroid.x - cx, gp.centroid.y - cz) > 4.0 or gp.area < 80:
            continue
        if not C.get("tone_church_circle_green"):
            C["tone_church_circle_green"] = {
                "footprint": [dict(p) for p in fp],
                "_cx": gp.centroid.x,
                "_cz": gp.centroid.y,
            }
        g["footprint"] = pts(list(west_lawn.exterior.coords))
        break

    # Mulch / planting bed along the SE foundation (replaces undefined dirt).
    bed = ch.buffer(2.8).difference(ch.buffer(0.25)).intersection(box(5, -5, 42, 28))
    bed = bed.difference(cem.buffer(1.0))
    if bed.area > 3:
        add_surf(surfaces, "mulch", "Church southeast foundation bed", bed)

    # West cemetery edge — offset INTO the cemetery so the iron fence never
    # cuts the brick road (Tone photo 8 vs model photo 9).
    west_pts = [(35.98, 39.51), (48.42, 29.26), (56.80, 17.19)]
    west = LineString(west_pts)
    # Low gray curb pad only (not a raised wall footprint).
    curb_pad = west.buffer(0.35, cap_style=2, join_style=2).intersection(box(28, 12, 60, 44))
    add_surf(surfaces, "concrete", "Augustinian cemetery west curb", curb_pad)

    # Hedge bed on the cemetery side of the fence line.
    hedge = west.buffer(1.6, cap_style=2).difference(west.buffer(0.45)).intersection(cem.buffer(0.5))
    hedge = hedge.intersection(box(30, 14, 62, 46))
    if hedge.area > 2:
        add_surf(surfaces, "mulch", "Cemetery west hedge strip", hedge)
    # 3D: low fieldstone curb + black iron picket fence + green hedge volume.
    S = Shell()
    curb_h = 0.22
    fence_h = 1.35
    hedge_h = 0.90
    post_spacing = 2.5
    picket_spacing = 0.14
    segs = []
    for i in range(len(west_pts) - 1):
        a, b = west_pts[i], west_pts[i + 1]
        if min(a[0], b[0]) > 52:
            continue
        segs.append((a, b))
    for a, b in segs:
        ux, uz = unit(b[0] - a[0], b[1] - a[1])
        px, pz = -uz, ux
        mid = ((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5)
        if not cem.buffer(0.5).contains(Point(mid[0] + px * 0.8, mid[1] + pz * 0.8)):
            px, pz = -px, -pz

        def P(s, n, y):
            return (a[0] + ux * s + px * n, y, a[1] + uz * s + pz * n)

        length = min(math.hypot(b[0] - a[0], b[1] - a[1]), 18.0)
        # Low gray fieldstone curb (~0.22 m), plaza side of the fence.
        half_c = 0.18
        S.face([P(0, -half_c, curb_h), P(length, -half_c, curb_h), P(length, half_c * 0.4, curb_h), P(0, half_c * 0.4, curb_h)], STONE, (0, 1, 0))
        S.face([P(0, -half_c, -0.05), P(0, -half_c, curb_h), P(length, -half_c, curb_h), P(length, -half_c, -0.05)], STONE, (-px, 0, -pz))

        # Hedge volume just inside the fence (cemetery side) — mat 56 green.
        h0, h1 = 0.35, 1.25
        S.face([P(0.15, h0, hedge_h), P(length - 0.15, h0, hedge_h), P(length - 0.15, h1, hedge_h), P(0.15, h1, hedge_h)], HEDGE, (0, 1, 0))
        S.face([P(0.15, h1, 0.05), P(length - 0.15, h1, 0.05), P(length - 0.15, h1, hedge_h), P(0.15, h1, hedge_h)], HEDGE, (px, 0, pz))
        S.face([P(0.15, h0, 0.05), P(0.15, h0, hedge_h), P(length - 0.15, h0, hedge_h), P(length - 0.15, h0, 0.05)], HEDGE, (-px, 0, -pz))

        # Iron posts every ~2.5 m.
        n_posts = max(2, int(round(length / post_spacing)) + 1)
        for i in range(n_posts):
            t = 0.0 if n_posts == 1 else i / (n_posts - 1) * length
            x, _, z = P(t, 0.0, 0.0)
            # Square post
            S.face([(x - 0.05, curb_h - 0.02, z - 0.05), (x + 0.05, curb_h - 0.02, z - 0.05),
                    (x + 0.05, fence_h, z + 0.05), (x - 0.05, fence_h, z + 0.05)], IRON, (px, 0, pz))
            # Post cap / finial nub
            S.face([(x - 0.04, fence_h, z - 0.04), (x + 0.04, fence_h, z - 0.04),
                    (x + 0.04, fence_h + 0.12, z + 0.04), (x - 0.04, fence_h + 0.12, z + 0.04)], IRON, (0, 1, 0))

        # Top + mid rails between posts.
        for y_rail in (fence_h - 0.08, fence_h * 0.55):
            p0 = P(0.05, 0.0, y_rail)
            p1 = P(length - 0.05, 0.0, y_rail)
            S.face([(p0[0], y_rail, p0[2]), (p1[0], y_rail, p1[2]),
                    (p1[0], y_rail + 0.04, p1[2]), (p0[0], y_rail + 0.04, p0[2])], IRON, (0, 1, 0))

        # Vertical pickets (~0.14 m spacing) with pointed tops.
        n_pick = max(4, int(length / picket_spacing))
        for i in range(n_pick):
            t = (i + 0.5) / n_pick * length
            # Skip exactly on posts.
            near_post = False
            for j in range(n_posts):
                pt = 0.0 if n_posts == 1 else j / (n_posts - 1) * length
                if abs(t - pt) < 0.08:
                    near_post = True
                    break
            if near_post:
                continue
            x, _, z = P(t, 0.0, 0.0)
            S.face([(x - 0.012, curb_h, z - 0.012), (x + 0.012, curb_h, z - 0.012),
                    (x + 0.012, fence_h - 0.02, z + 0.012), (x - 0.012, fence_h - 0.02, z + 0.012)], IRON, (px, 0, pz))
            # Pointed finial
            S.face([(x - 0.012, fence_h - 0.02, z - 0.012), (x + 0.012, fence_h - 0.02, z - 0.012),
                    (x, fence_h + 0.10, z), (x, fence_h + 0.10, z)], IRON, (px, 0, pz))
    if S.f:
        shells.append({"id": 0, "replace": False, "faces": S.f, "_fix": TAG})


def trim_bartley_approach(C, meta):
    """Pull the SW approach path back to the stair foot so ribbons don't bury treads."""
    ox, oz = meta["door"]
    nx, nz = meta["out"]
    o_end = meta.get("o_end") or (0.35 + 2 * 0.40 + 1.2 + 7 * 0.40)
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


def church_tolentine_corridor(C, surfaces):
    """Area B: church–Mendel–Tolentine walks (Tone refs 2–3, DVRPC 2025).

    Drop phantom brick stubs across the monastery north asphalt lot; keep the
    brick ring south of Mendel Field and widen main legs. Paint asphalt where
    OSM footways were removed so the walk graph does not grass-cut the lot.
    """
    drop = PHANTOM_CHURCH_TOLENTINE
    backup = [p for p in C.get("paths", []) if p.get("id") in drop]
    if backup:
        C["tone_path_backup"] = backup
    C["paths"] = [p for p in C.get("paths", []) if p.get("id") not in drop]
    width_backup = {}
    for p in C["paths"]:
        wid = CHURCH_TOLENTINE_WIDTHS.get(p.get("id"))
        if wid is not None:
            width_backup[p["id"]] = p.get("w")
            p["w"] = wid
    if width_backup:
        C["tone_width_backup"] = width_backup

    # Monastery north lot interior is asphalt only (DVRPC 2025); not herringbone.
    monastery_lot = box(-58, -88, 14, -44).difference(Point(-28.11, -11.41).buffer(13.2))
    west_circle = Point(-28.11, -11.41).buffer(13.4)
    paved_lot = monastery_lot.difference(west_circle.buffer(0.35))
    if paved_lot.area > 80:
        add_surf(surfaces, "drive", "Monastery north lot interior asphalt", paved_lot)

    # Narrow asphalt service strip along Tolentine drive east of the monastery (not brick).
    tolentine_strip = LineString([(-8, -66), (15, -56), (34, -48)]).buffer(5.0, cap_style=2, join_style=2)
    tolentine_strip = tolentine_strip.intersection(box(-15, -72, 40, -42))
    if tolentine_strip.area > 15:
        add_surf(surfaces, "drive", "Tolentine monastery apron asphalt", tolentine_strip)


def connelly_maggitti_roundabout(C, surfaces):
    """Area C: rear turnaround behind Connelly / Maggitti / tennis (Tone 4–5).

    Small circular asphalt loop with landscaped island, concrete curb, and brick
    sidewalk ribbon on the Maggitti / Connelly side per DVRPC 2025.
    """
    cx, cz = 265.0, -81.0
    r_island, r_outer, r_walk = 4.8, 11.5, 12.8
    island = Point(cx, cz).buffer(r_island, quad_segs=32)
    ring = Point(cx, cz).buffer(r_outer, quad_segs=32).difference(island.buffer(0.2))
    walk_ribbon = (
        Point(cx, cz).buffer(r_walk, quad_segs=32).difference(Point(cx, cz).buffer(r_outer - 0.2, quad_segs=32))
    )
    maggitti_side = box(248, -98, 286, -62)
    brick_walk = walk_ribbon.intersection(maggitti_side)
    add_surf(surfaces, "drive", "Connelly–Maggitti rear roundabout", ring)
    add_surf(surfaces, "island", "Connelly–Maggitti roundabout island", island, with_tris=False)
    add_surf(surfaces, "mulch", "Connelly–Maggitti roundabout planted bed", island.difference(Point(cx, cz).buffer(2.0, quad_segs=16)))
    if brick_walk.area > 6:
        add_surf(surfaces, "brickpad", "Connelly–Maggitti roundabout brick walk", brick_walk)
    curb = ring.buffer(0.45).difference(ring.buffer(-0.12))
    if curb.area > 4:
        add_surf(surfaces, "concrete", "Connelly–Maggitti roundabout curb", curb.intersection(maggitti_side.buffer(18)))


def oreo_loop_brick(C, surfaces):
    """Area J: Oreo / Riley Ellipse ring is red brick pavers (Tone 14 + DVRPC 2025).

    fix8 painted the ring as gray MAT_PATH + concrete overlays. Re-brick the ring
    path (via BRICK_BY_ZONE['oreo']), strip those concrete overlays, keep the
    inner lawn, and add the pale concrete band on the Connelly-plaza inner edge.
    """
    RING_ID = 575595865
    ring = next((p for p in C["paths"] if p["id"] == RING_ID), None)
    if not ring or len(ring.get("pts") or []) < 4:
        return

    # Convert fix8 gray concrete ellipse walks to brickpad (idempotent via backup).
    for s in C.get("surfaces", []):
        if (
            s.get("_fix") == "fix8"
            and s.get("kind") == "concrete"
            and str(s.get("name") or "").startswith("Riley Ellipse walk")
        ):
            s["_tone_oreo_was"] = "concrete"
            s["kind"] = "brickpad"
            s["_tone_oreo"] = True
    # Expand the existing south brick surround name for the ledger / tests.
    for s in C.get("surfaces", []):
        if s.get("name") == "Riley Ellipse brick surround":
            s["name"] = "Oreo / Riley Ellipse brick surround"
            s["_tone_oreo"] = True

    coords = [(p["x"], p["z"]) for p in ring["pts"]]
    poly = Polygon(coords).buffer(0)
    if poly.is_empty:
        return
    half = float(ring.get("w") or 4.6) * 0.5 + 0.2
    # Inner lawn stays terrain grass inside the ring; mark as island for tests.
    lawn = poly.buffer(-half)
    if lawn.area > 50:
        add_surf(surfaces, "island", "Oreo loop lawn", lawn, with_tris=False)

    # Pale concrete soldier band on the inner brick edge toward Connelly plaza
    # (Tone 14: light band where the ring meets the plaza, cz ≳ −12).
    inner = poly.buffer(-(half - 0.2))
    if inner.is_empty:
        return
    band = inner.buffer(0.55).difference(inner.buffer(-0.05))
    # Connelly / SAC side of the ellipse (+z / east-south arc).
    plaza_side = box(178.0, -14.0, 232.0, 22.0)
    band = band.intersection(plaza_side).intersection(poly.buffer(0.5))
    if band.area > 2:
        # over_pave draws after path ribbons so the band sits on the brick edge.
        add_surf(surfaces, "over_pave", "Oreo loop inner concrete band", band)


def apply_brick_paths(C):
    existing = set(C.get("brick_paths") or [])
    added = []
    known = {p["id"] for p in C["paths"]}
    # Tone allow-list wins over fix8_unbrick (Oreo ring was unbricked in fix8;
    # Tone 14 + DVRPC 2025 show it as brick).
    force = {i for ids in BRICK_BY_ZONE.values() for i in ids}
    for zone, ids in BRICK_BY_ZONE.items():
        for i in ids:
            if i not in known:
                continue
            if i not in existing:
                existing.add(i)
                added.append(i)
    # Drop other fix8-unbricked ids, but never the Tone allow-list.
    for pair in C.get("fix8_unbrick") or []:
        if isinstance(pair, list) and len(pair) == 2 and pair[1] not in force:
            existing.discard(pair[1])
    C["brick_paths"] = sorted(existing)
    C["tone_brick_added"] = sorted(added)
    C["tone_brick_zones"] = {k: [i for i in v if i in known] for k, v in BRICK_BY_ZONE.items()}
    return added


def strip_prior(C):
    C["surfaces"] = [s for s in C.get("surfaces", []) if s.get("_fix") != TAG]
    C["shells"] = [s for s in C.get("shells", []) if s.get("_fix") != TAG]
    # Restore Oreo concrete→brickpad overrides so re-runs stay idempotent.
    for s in C.get("surfaces", []):
        was = s.pop("_tone_oreo_was", None)
        if was:
            s["kind"] = was
        if s.pop("_tone_oreo", None) and s.get("name") == "Oreo / Riley Ellipse brick surround":
            s["name"] = "Riley Ellipse brick surround"
    # Remove previously added brick ids so re-runs stay idempotent.
    prev = set(C.pop("tone_brick_added", []) or [])
    if prev:
        C["brick_paths"] = [i for i in C.get("brick_paths", []) if i not in prev]
    C.pop("tone_brick_zones", None)
    backup_paths = C.pop("tone_path_backup", None)
    if backup_paths:
        have = {p["id"] for p in C.get("paths", [])}
        C["paths"] = C.get("paths", []) + [p for p in backup_paths if p["id"] not in have]
    width_backup = C.pop("tone_width_backup", None) or {}
    if width_backup:
        for p in C.get("paths", []):
            if p.get("id") in width_backup:
                p["w"] = width_backup[p["id"]]
    # Restore Bartley footprint if a prior densify left a backup.
    backup = C.get("tone_bartley_footprint")
    if backup:
        b = next((x for x in C["buildings"] if x["id"] == BARTLEY_ID), None)
        if b:
            b["footprint"] = [dict(p) for p in backup]
            b.pop("_tone_curve", None)
            b.pop("tone_sw_arc", None)
            b.pop("tone_sw", None)
            b.pop("tone_sw_ends", None)
    C.pop("tone_sw_pre17_windows", None)
    backup = C.pop("tone_church_circle_green", None)
    if backup:
        cx, cz = backup.get("_cx"), backup.get("_cz")
        for g in C.get("greens") or []:
            fp = g.get("footprint")
            if not fp:
                continue
            gp = Polygon(xy(fp))
            if math.hypot(gp.centroid.x - cx, gp.centroid.y - cz) < 5.0:
                g["footprint"] = [dict(p) for p in backup["footprint"]]
                break


def main():
    C = json.loads(CAMPUS.read_text())
    strip_prior(C)
    surfaces, shells = [], []
    n_curve = densify_bartley_curve(C)
    meta = emit_bartley_stairs(C, shells)
    trim_bartley_approach(C, meta)
    bartley_brick_plaza(C, surfaces)
    church_cemetery_patch(C, surfaces, shells)
    oreo_loop_brick(C, surfaces)
    church_tolentine_corridor(C, surfaces)
    connelly_maggitti_roundabout(C, surfaces)
    added = apply_brick_paths(C)
    # Insert tone surfaces after under/grass layers but with other paving.
    C["surfaces"] = C.get("surfaces", []) + surfaces
    C["shells"] = C.get("shells", []) + shells
    C.setdefault("meta", {})["tone_hardscape"] = (
        "bartley_stairs,church_cemetery,brick_paths,oreo_loop,"
        "church_tolentine,connelly_roundabout"
    )
    CAMPUS.write_text(json.dumps(C, separators=(",", ":")))
    # Stage for GitHub Pages.
    docs = ROOT / "docs" / "data" / "campus.min.json"
    if docs.parent.exists():
        docs.write_text(CAMPUS.read_text())
    print("bartley stairs", meta, "curve_pts_added", n_curve)
    print("brick added", len(added), added[:12], "..." if len(added) > 12 else "")
    print("surfaces", len(surfaces), "shells", len(shells),
          "cem_faces", len(shells[1]["faces"]) // 13 if len(shells) > 1 else 0)
    print("brick_paths total", len(C["brick_paths"]))


if __name__ == "__main__":
    main()
