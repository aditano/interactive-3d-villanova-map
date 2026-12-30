#!/usr/bin/env python3
"""Patch the big fix5 aerial gaps into campus data (fix6).

Adds the SAC garage, St. Augustine Center (open courtyards), Lower Bartley
garage (aligned to the visible deck), Higgins soccer complex, West Campus
tennis courts and two lots, Pike Field as grass with a separate softball
diamond, the stadium track, and West Campus canopy trees.

Idempotent. Leaves the walk graph alone. Run after bake_st_marys.py /
bake_crossings.py if those are ever re-run.
"""
from __future__ import annotations

import json
import math
import random
from pathlib import Path

import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
CAMPUS = ROOT / "data/campus.min.json"
PROPS = ROOT / "data/props.json"
TREES = ROOT / "data/trees.min.json"
OSM = Path("/tmp/fix6_osm.json")
TAG = "fix6"

# Materials from geom.blood
MAT_STONE, MAT_CONCRETE, MAT_FLAT, MAT_SLATE = 1.0, 4.0, 20.0, 5.0
MAT_GRASS, MAT_GROUND, MAT_TERRACOTTA, MAT_SEATS = 0.0, 14.0, 6.0, 37.0


def load(p):
    return json.loads(p.read_text())


def pts(ring):
    out = [{"x": round(float(x), 2), "z": round(float(z), 2)} for x, z in ring]
    if out[0] != out[-1]:
        out.append(dict(out[0]))
    return out


def xy(fp):
    return [(p["x"], p["z"]) for p in fp]


def centroid(ring):
    P = Polygon(ring)
    return P.centroid.x, P.centroid.y


def obb(P):
    """Oriented bbox: cx, cz, ux, uz, half_len, half_wid."""
    mrr = P.minimum_rotated_rectangle
    c = list(mrr.exterior.coords)
    edges = [(c[i], c[i + 1]) for i in range(4)]
    lens = [math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in edges]
    i = int(np.argmax(lens))
    (x0, z0), (x1, z1) = edges[i]
    L = lens[i]
    ux, uz = (x1 - x0) / L, (z1 - z0) / L
    W = lens[(i + 1) % 4]
    cx, cz = P.centroid.x, P.centroid.y
    return [round(cx, 3), round(cz, 3), round(ux, 4), round(uz, 4), round(L / 2, 3), round(W / 2, 3)]


def terrain():
    T = load(ROOT / "data/terrain.json")
    n, H = T["cols"], T["heights"]

    def th(x, z):
        fx, fz = (x - T["minX"]) / T["step"], (z - T["minZ"]) / T["step"]
        i, j = int(fx), int(fz)
        a, b = fx - i, fz - j
        k = j * n + i
        return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + n] * (1 - a) + H[k + n + 1] * a) * b

    return th


def drop_tagged(seq, key="id"):
    """Remove prior fix6 entries identified by osm/name markers."""
    out = []
    for item in seq:
        mark = str(item.get("osm", "")) + "|" + str(item.get("name", "")) + "|" + str(item.get("id", ""))
        if item.get("_fix") == TAG or mark.endswith("|fix6"):
            continue
        out.append(item)
    return out


def building(id_, osm, name, category, height, family, ring, th, **extra):
    cx, cz = centroid(ring)
    g0 = th(cx, cz)
    return {
        "id": id_,
        "osm": osm,
        "name": name,
        "category": category,
        "height": height,
        "family": family,
        "cx": round(cx, 2),
        "cz": round(cz, 2),
        "footprint": pts(ring),
        "ground": [round(g0 - 2.5, 2), 2.5],
        "_fix": TAG,
        **extra,
    }


def sac_wings(outer, holes, height):
    """Axis-aligned wing boxes in local UV that leave the courtyards open.

    Decompose in local frame (not world-then-reproject) so courtyard holes stay
    empty — a world AABB on a rotated polygon re-projected into UV can cover them.
    """
    from shapely import contains_xy

    xs, zs = zip(*outer)
    cx, cz = (min(xs) + max(xs)) / 2, (min(zs) + max(zs)) / 2
    edges = list(zip(outer, outer[1:] + outer[:1]))
    best = max(edges, key=lambda e: math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1]))
    ang = math.degrees(math.atan2(best[1][1] - best[0][1], best[1][0] - best[0][0])) % 180
    if ang > 90:
        ang -= 180
    a = math.radians(ang)
    c, s = math.cos(a), math.sin(a)

    def to_local(x, z):
        dx, dz = x - cx, z - cz
        return (dx * c + dz * s, dx * s - dz * c)

    local_outer = [to_local(x, z) for x, z in outer]
    local_holes = [[to_local(x, z) for x, z in h] for h in holes]
    R = Polygon(local_outer, local_holes).buffer(0)
    minx, miny, maxx, maxy = R.bounds
    cell = 1.5
    nx = max(1, int(math.ceil((maxx - minx) / cell)))
    ny = max(1, int(math.ceil((maxy - miny) / cell)))
    gx, gy = np.meshgrid(
        minx + (np.arange(nx) + 0.5) * cell,
        miny + (np.arange(ny) + 0.5) * cell,
    )
    M = contains_xy(R, gx, gy).astype(int)
    rects = []
    for _ in range(12):
        best_r, h = (0, None), np.zeros(nx, int)
        for j in range(ny):
            h = np.where(M[j] == 1, h + 1, 0)
            st = []
            for i in range(nx + 1):
                cur = h[i] if i < nx else 0
                start = i
                while st and st[-1][1] >= cur:
                    s0, hh = st.pop()
                    area = hh * (i - s0)
                    if area > best_r[0] and min(hh, i - s0) >= 2:
                        best_r = (area, (s0, j - hh + 1, i, j + 1))
                    start = s0
                st.append((start, cur))
        if best_r[0] < 6:
            break
        i0, j0, i1, j1 = best_r[1]
        M[j0:j1, i0:i1] = 0
        rects.append((
            minx + i0 * cell, miny + j0 * cell,
            minx + i1 * cell, miny + j1 * cell,
        ))

    wings, parts = [], []
    for (u0, v0, u1, v1) in rects:
        # Reject any box whose interior covers a courtyard centre.
        mid_u, mid_v = (u0 + u1) / 2, (v0 + v1) / 2
        if any(Polygon(h).contains(Point(mid_u, mid_v)) for h in local_holes):
            continue
        if any(
            u0 <= Polygon(h).centroid.x <= u1 and v0 <= Polygon(h).centroid.y <= v1
            for h in local_holes
        ):
            continue
        wings.append({
            "u0": round(u0, 2), "v0": round(v0, 2), "u1": round(u1, 2), "v1": round(v1, 2),
            "eave": height, "rise": 0.0, "along_u": True, "hip0": 0.0, "hip1": 0.0,
            "roof": MAT_FLAT, "wall": MAT_STONE,
        })
        parts += [4, round(u0, 2), round(v0, 2), round(u1, 2), round(v1, 2),
                  -2.5, height, MAT_STONE, MAT_FLAT, 0, 0, 0]
    return [round(cx, 2), round(cz, 2), round(ang, 2)], wings, parts


def rebuild_surfaces(C, PR):
    """Rebuild lot/pitch surfaces from props, preserving non-pitch kinds we keep."""
    keep = [s for s in C["surfaces"] if s["kind"] in ("water", "brickring", "drive", "concrete", "brickpad")]
    # Drop prior fix6 grass/track/dirt and re-add from pitches/parking below.
    keep = [s for s in keep if s.get("_fix") != TAG]

    surf = list(keep)
    cars = [c for c in PR.get("cars", [])]  # rebuilt for new lots only; keep existing then add
    # Existing cars were baked for existing lots; rebuild all cars from all parking.
    cars = []
    rng = np.random.default_rng(11)

    for lot in PR["parking"]:
        P = Polygon(lot["ring"]).buffer(0)
        if P.area < 150:
            continue
        entry = {"kind": "lot", "footprint": pts(lot["ring"]), "rect": obb(P)}
        if lot.get("_fix") == TAG:
            entry["_fix"] = TAG
        surf.append(entry)
        place_cars(cars, rng, P)

    for p in PR["pitches"]:
        P = Polygon(p["ring"]).buffer(0)
        s = p.get("sport", "")
        kind = p.get("kind")
        if not kind:
            if s == "tennis" or s == "basketball":
                kind = s
            elif s == "track":
                kind = "track"
            elif s in ("dirt", "softball"):
                kind = "dirt"
            elif s == "grass":
                kind = "grass"
            elif s == "forest":
                kind = "forest"
            elif "football" in s and P.area < 8000:
                kind = "football"
            else:
                kind = "turf"
        entry = {"kind": kind, "footprint": pts(p["ring"]), "rect": obb(P)}
        if p.get("_fix") == TAG:
            entry["_fix"] = TAG
        if p.get("name"):
            entry["name"] = p["name"]
        surf.append(entry)

    # Forest under trees, then lawn/turf, then dirt/track on top.
    order = ["forest", "grass", "turf", "dirt", "track", "lot", "concrete", "football", "tennis", "basketball", "water", "brickring", "drive"]
    surf.sort(key=lambda s: order.index(s["kind"]) if s["kind"] in order else 50)
    C["surfaces"] = surf
    PR["cars"] = cars
    return len(surf), len(cars)


def place_cars(cars, rng, P):
    cx, cz, ux, uz, hl, hw = obb(P)
    inner = P.buffer(-1.2)
    if inner.is_empty:
        return
    v = -hw + 3.2
    row = 0
    while v < hw - 2.5:
        u = -hl + 2
        while u < hl - 1.5:
            x, z = cx + ux * u - uz * v, cz + uz * u + ux * v
            if inner.contains(Point(x - uz * 2.4, z + ux * 2.4)) and inner.contains(Point(x + uz * 2.4, z - ux * 2.4)):
                if rng.random() < 0.55:
                    yaw = math.atan2(-uz, ux) + (math.pi if rng.random() < 0.3 else 0)
                    cars.append([round(x, 1), round(z, 1), round(yaw, 3), int(rng.integers(0, 8))])
            u += 2.7
        v += 5.6 if row % 2 == 0 else 12.5
        row += 1


def resample_ring(coords, n):
    """Evenly resample a closed ring to n points (open list, no duplicate close)."""
    pts = list(coords)
    if len(pts) >= 2 and pts[0] == pts[-1]:
        pts = pts[:-1]
    if len(pts) < 3:
        return pts
    seg = []
    total = 0.0
    for i in range(len(pts)):
        a, b = pts[i], pts[(i + 1) % len(pts)]
        d = math.hypot(b[0] - a[0], b[1] - a[1])
        seg.append(d)
        total += d
    if total < 1e-6:
        return pts[:n]
    out = []
    for k in range(n):
        t = (k / n) * total
        acc = 0.0
        for i, d in enumerate(seg):
            if acc + d >= t - 1e-9 or i == len(seg) - 1:
                u = 0.0 if d < 1e-9 else (t - acc) / d
                a, b = pts[i], pts[(i + 1) % len(pts)]
                out.append((a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u))
                break
            acc += d
    return out


def rotate_nearest(pts, target):
    i = min(range(len(pts)), key=lambda j: (pts[j][0] - target[0]) ** 2 + (pts[j][1] - target[1]) ** 2)
    return pts[i:] + pts[:i]


def _ring_ccw(coords):
    pts = list(coords)
    if len(pts) >= 2 and pts[0] == pts[-1]:
        pts = pts[:-1]
    if len(pts) < 3:
        return pts
    if not Polygon(pts + [pts[0]]).exterior.is_ccw:
        pts = list(reversed(pts))
    return pts


def annular_band_quads(outer_ring, inner_ring, n=72):
    """Tessellate outer−inner into simple quads (renderer has no holes)."""
    outer = Polygon(outer_ring).buffer(0)
    inner = Polygon(inner_ring).buffer(0)
    if outer.is_empty or inner.is_empty:
        return []
    # Both CCW, then pair by nearest start so each sector is a thin trapezoid.
    o_pts = resample_ring(_ring_ccw(outer.exterior.coords), n)
    i_pts = rotate_nearest(resample_ring(_ring_ccw(inner.exterior.coords), n), o_pts[0])
    quads = []
    for k in range(n):
        j = (k + 1) % n
        ring = [o_pts[k], o_pts[j], i_pts[j], i_pts[k], o_pts[k]]
        P = Polygon(ring)
        if P.is_valid and P.area > 0.5:
            quads.append(ring)
    return quads


def stadium_ring(cx, cz, ux, uz, half_straight, radius, n_arc=28):
    """IAAF-style stadium oval: two straights + semicircular caps (CCW)."""
    L = math.hypot(ux, uz) or 1.0
    ux, uz = ux / L, uz / L
    vx, vz = -uz, ux
    pts = []
    # +u cap (−π/2 → +π/2 through +u), then −u cap (+π/2 → +3π/2 through −u).
    # Cap centers sit at ±half_straight; the ±v endpoints form the straights.
    for sign in (1.0, -1.0):
        ccx = cx + sign * half_straight * ux
        ccz = cz + sign * half_straight * uz
        if sign > 0:
            angles = [-math.pi / 2 + math.pi * i / n_arc for i in range(n_arc + 1)]
        else:
            angles = [math.pi / 2 + math.pi * i / n_arc for i in range(1, n_arc + 1)]
        for a in angles:
            lx, lz = math.cos(a) * radius, math.sin(a) * radius
            pts.append((ccx + lx * ux + lz * vx, ccz + lx * uz + lz * vz))
    if pts[0] != pts[-1]:
        pts.append(pts[0])
    return pts


def field_fitted_track(campus):
    """Fit an 8-lane stadium oval to the football field axis.

    OSM outer/inner rings (ways 27925475 / 881069687) are ~8 m off the painted
    field. DVRPC 2025 shows the track hugging the field with stands outside —
    so center/axis come from the football OBB, and the outer radius is clamped
    just inside the nearest bleacher footprints (full IAAF 46.26 m outer would
    cut through both stands here).
    """
    fb = next(s for s in campus["surfaces"] if s.get("kind") == "football")
    rect = fb.get("rect")
    if rect and len(rect) >= 6:
        cx, cz, ux, uz, hl, hw = rect[:6]
    else:
        P = Polygon(xy(fb["footprint"]))
        cx, cz, ux, uz, hl, hw = obb(P)
    L = math.hypot(ux, uz) or 1.0
    ux, uz = ux / L, uz / L
    vx, vz = -uz, ux
    half_straight = 84.39 / 2.0  # IAAF straight half-length
    lane_band = 8 * 1.22
    # Clearance: outer edge just inside bleacher footprints flanking the field.
    stand_d_min = 1e9
    for b in campus["buildings"]:
        if abs(b["cx"] - cx) > 90 or abs(b["cz"] - cz) > 90:
            continue
        P = Polygon(xy(b["footprint"]))
        if P.area < 500 or P.area > 5000:
            continue
        for x, z in list(P.exterior.coords)[:-1]:
            du = (x - cx) * ux + (z - cz) * uz
            dv = (x - cx) * vx + (z - cz) * vz
            au = abs(du) - half_straight
            d = abs(dv) if au < 0 else math.hypot(au, dv)
            stand_d_min = min(stand_d_min, d)
    # Keep ~0.8 m air gap to stands; keep infield outside the football + runoff.
    r_outer = min(36.50 + lane_band, stand_d_min - 0.8) if stand_d_min < 1e8 else 36.50 + lane_band
    r_inner = max(hw + 3.5, r_outer - lane_band)
    if r_inner + lane_band > r_outer:
        r_outer = r_inner + lane_band
    # Long axis must clear the football end zones.
    if half_straight + r_inner < hl + 3.0:
        half_straight = hl + 3.0 - r_inner
    outer = stadium_ring(cx, cz, ux, uz, half_straight, r_outer, n_arc=28)
    inner = stadium_ring(cx, cz, ux, uz, half_straight, r_inner, n_arc=28)
    return {
        "cx": cx, "cz": cz, "ux": ux, "uz": uz,
        "half_straight": half_straight, "r_inner": r_inner, "r_outer": r_outer,
        "outer": outer, "inner": inner,
    }


def simple_floor_rings(geom, min_area=100.0):
    """Emit simple rings for forest floor.

    Renderer has no holes, so holey canopy pieces (roads/buildings cut through)
    use the exterior only — buildings cover their holes; road cuts are small.
    """
    if geom.is_empty:
        return []
    parts = list(geom.geoms) if geom.geom_type == "MultiPolygon" else [geom]
    out = []
    for g in parts:
        if g.is_empty or g.area < min_area:
            continue
        out.append(list(g.exterior.coords))
    return out


def west_canopy_trees(existing, n_max=1400, pitches=None, parking=None, buildings=None, paths=None):
    """Instanced trees from a Google-imagery green canopy mask on West Campus."""
    gpath = Path("/tmp/cross5/g.npy")
    if not gpath.exists():
        print("WARN: no google mosaic; skipping canopy trees")
        return existing, 0, []
    G = np.load(gpath, mmap_mode="r")
    X0, Z0 = -740, -1210
    E = json.loads(Path("/tmp/cross5/osm_all.json").read_text())
    nodes = {e["id"]: e for e in E if e["type"] == "node"}
    ways = {e["id"]: e for e in E if e["type"] == "way"}
    LAT0, LON0 = 40.03598, -75.34329
    KX = 111320 * math.cos(math.radians(LAT0))

    def P(n):
        e = nodes[n]
        return ((e["lon"] - LON0) * KX, -(e["lat"] - LAT0) * 111320)

    campus = Polygon([P(n) for n in ways[68730290]["nodes"]]).buffer(0)
    # Prefer in-memory campus state so new pitches/lots/buildings block trees.
    C_b = buildings if buildings is not None else load(CAMPUS)["buildings"]
    PR_p = pitches if pitches is not None else load(PROPS)["pitches"]
    PR_lot = parking if parking is not None else load(PROPS)["parking"]
    C_paths = paths if paths is not None else load(CAMPUS)["paths"]
    block_parts = [Polygon(xy(b["footprint"])).buffer(3.5) for b in C_b]
    block_parts += [Polygon(p["ring"]).buffer(6.0) for p in PR_p if "ring" in p]
    block_parts += [Polygon(p["ring"]).buffer(3.0) for p in PR_lot if "ring" in p]
    for p in C_paths:
        cls = p.get("cls", "")
        w = float(p.get("w") or 0)
        if cls in ("road", "service", "driveway", "unclassified", "residential", "tertiary", "secondary") or w >= 4.0:
            pts = [(q["x"], q["z"]) for q in p.get("pts", [])]
            if len(pts) >= 2:
                block_parts.append(LineString(pts).buffer(max(2.0, w * 0.55), cap_style=2, join_style=2))
    block = unary_union(block_parts)
    cand = []
    rng = random.Random(6)
    # Dense grid so the west woods read as continuous canopy, not scattered trees.
    for z in np.arange(-900, -500, 3.5):
        for x in np.arange(-420, 380, 3.5):
            pt = Point(x, z)
            if not campus.contains(pt) or block.contains(pt):
                continue
            i, j = int(round((x - X0) * 4)), int(round((z - Z0) * 4))
            if j < 0 or i < 0 or j >= G.shape[0] or i >= G.shape[1]:
                continue
            c = G[j, i].astype(float)
            # Prefer textured canopy over flat turf: require green dominance but
            # reject near-uniform bright green (synthetic turf / mown pitch).
            if c[1] > c[0] + 12 and c[1] > c[2] + 8 and 70 < c[1] < 170:
                spread = abs(float(c[0]) - float(c[2]))
                if spread < 4 and c[1] > 140:
                    continue
                cand.append((x + rng.uniform(-1.5, 1.5), z + rng.uniform(-1.5, 1.5)))
    rng.shuffle(cand)
    kept = []
    for x, z in cand:
        if any((x - ox) ** 2 + (z - oz) ** 2 < 5.0 ** 2 for ox, oz, *_ in kept):
            continue
        r = rng.uniform(4.0, 8.5)
        h = rng.uniform(9.0, 18.0)
        kept.append([round(x, 2), round(z, 2), round(r, 2), round(h, 2), round(rng.random() * math.pi, 3)])
        if len(kept) >= n_max:
            break
    # Forest floor = canopy disk union minus buildings/roads/pitches/lots (no MRR spill).
    floor_pts = [(t[0], t[1]) for t in kept]
    floors = []
    if floor_pts:
        cover = unary_union([Point(x, z).buffer(10.0) for x, z in floor_pts]).buffer(0)
        floor = cover.difference(block).buffer(0)
        floors = simple_floor_rings(floor, min_area=100.0)
    old = [t for t in existing if not (isinstance(t, list) and len(t) >= 5 and t[1] < -500)]
    return old + kept, len(kept), floors


def main():
    assert OSM.exists(), "missing /tmp/fix6_osm.json"
    O = load(OSM)
    C = load(CAMPUS)
    PR = load(PROPS)
    th = terrain()

    # --- Remove prior fix6 buildings ---
    C["buildings"] = [b for b in C["buildings"] if b.get("_fix") != TAG]

    # 1. SAC Lot garage (OSM way 23547151)
    sac_g = O["23547151"]["ring"]
    C["buildings"].append(building(
        23547151, "way/23547151", "SAC Lot", "Parking", 12.0, "concrete", sac_g, th,
        desc="Parking garage south of the rail line next to the St. Augustine Center.",
        sources=["OpenStreetMap way/23547151", "DVRPC 2025 orthophoto"],
    ))

    # 2. St. Augustine Center with open courtyards
    outer, h1, h2 = O["23547374"]["ring"], O["104042690"]["ring"], O["104042689"]["ring"]
    # Height: room numbers go to the fourth floor (SAC 451); UNVERIFIED exact eave.
    frame, wings, parts = sac_wings(outer, [h1, h2], 16.0)
    C["buildings"].append(building(
        1474025, "relation/1474025", "Saint Augustine Center for the Liberal Arts", "Academic",
        16.0, "stone", outer, th,
        aliases="SAC; St. Augustine Center; Saint Augustine Center",
        desc="Home of the College of Liberal Arts and Sciences, with seminar rooms and faculty offices around two courtyards.",
        sources=["OpenStreetMap relation/1474025", "DVRPC 2025 orthophoto",
                 "https://en.wikipedia.org/wiki/Villanova_University"],
        wing_frame=frame, wings=wings, wing_parts=parts,
    ))

    # 3. Lower Bartley garage aligned to the visible deck (OSM sits ~15 m south).
    lb = Polygon(O["26944734"]["ring"])
    # Visible deck centre from aerial audit ≈ (534, 62); OSM centroid ≈ (541, 77).
    dx, dz = 534.0 - lb.centroid.x, 62.0 - lb.centroid.y
    lb2 = affinity.translate(lb, xoff=dx, yoff=dz)
    C["buildings"].append(building(
        26944734, "way/26944734", "Lower Bartley Lot", "Parking", 10.0, "concrete",
        list(lb2.exterior.coords), th,
        desc="Parking deck east of Bartley Hall, aligned to the deck visible in DVRPC 2025 (OSM outline was ~15 m south).",
        sources=["OpenStreetMap way/26944734", "DVRPC 2025 orthophoto"],
        note="OSM outline translated by (%.1f, %.1f) m to match the visible deck." % (dx, dz),
    ))

    # --- Pitches ---
    # Drop prior fix6 pitches and rewrite Pike Field / softball / Higgins / tennis / track.
    def is_fix6_pitch(p):
        return p.get("_fix") == TAG or p.get("name") in {
            "Pike Field", "Villanova Softball Complex", "Higgins Soccer Complex",
            "Higgins Soccer Complex West", "Higgins Soccer Complex East",
            "Elliott Track", "Elliott Track infield", "Higgins bleachers",
            "Higgins Tennis Complex",
        } or (
            p.get("sport") == "tennis" and Polygon(p["ring"]).centroid.x < -200
        ) or str(p.get("name", "")).startswith("Higgins Tennis court")

    kept_pitches = [p for p in PR["pitches"] if not is_fix6_pitch(p)]
    # Also drop the old Pike Field and softball entries that are not tagged.
    kept_pitches = [p for p in kept_pitches if p.get("name") not in ("Pike Field", "Villanova Softball Complex")]

    # 6. Pike Field as grass (not turf). Soft ball diamond separate.
    pike = Polygon(O["22171609"]["ring"]).buffer(0)
    soft_poly = Polygon(O["575589682"]["ring"]).buffer(0)
    # Keep Pike as grass but cut out the softball footprint so dirt shows cleanly.
    pike_grass = pike.difference(soft_poly.buffer(2.0))
    if pike_grass.geom_type == "MultiPolygon":
        pike_grass = max(pike_grass.geoms, key=lambda g: g.area)
    kept_pitches.append({
        "name": "Pike Field", "sport": "grass", "kind": "grass", "_fix": TAG,
        "ring": list(pike_grass.exterior.coords),
    })
    # Dirt infield ~30 m square near home plate (western tip of OSM soft outline).
    soft_coords = list(soft_poly.exterior.coords)[:-1]
    home = min(soft_coords, key=lambda p: p[0])  # western tip ≈ home
    toward = soft_poly.centroid
    hx, hz = home[0] * 0.35 + toward.x * 0.65, home[1] * 0.35 + toward.y * 0.65
    # Orient the square toward the outfield.
    dx, dz = toward.x - home[0], toward.y - home[1]
    L = math.hypot(dx, dz) or 1.0
    ux, uz = dx / L, dz / L
    vx, vz = -uz, ux
    half = 15.0
    infield = []
    for su, sv in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
        infield.append((hx + ux * su * half + vx * sv * half,
                        hz + uz * su * half + vz * sv * half))
    infield.append(infield[0])
    kept_pitches.append({
        "name": "Villanova Softball Complex", "sport": "softball", "kind": "dirt", "_fix": TAG,
        "ring": infield,
    })
    # Foul lines + fence arc as footways (renderer has no dedicated foul/fence type).
    C["paths"] = [p for p in C["paths"] if p.get("_fix") != TAG]
    # Fence arc: the long outfield edge of the OSM soft outline (drop the home-side chord).
    # Points with x > home+25 form the arc.
    arc = [p for p in soft_coords if p[0] > home[0] + 25]
    if len(arc) >= 2:
        C["paths"].append({
            "id": 90000010, "cls": "footway", "w": 0.6, "_fix": TAG,
            "name": "Softball fence arc",
            "pts": [{"x": round(x, 2), "z": round(z, 2)} for x, z in arc],
        })
    # Foul lines from home toward the two ends of the arc.
    if len(arc) >= 2:
        for i, end in enumerate((arc[0], arc[-1])):
            C["paths"].append({
                "id": 90000011 + i, "cls": "footway", "w": 0.45, "_fix": TAG,
                "name": "Softball foul line",
                "pts": [
                    {"x": round(home[0], 2), "z": round(home[1], 2)},
                    {"x": round(end[0], 2), "z": round(end[1], 2)},
                ],
            })

    # 4. Higgins: two turf pitches + bleacher strip between them.
    H = Polygon(O["22173363"]["ring"])
    # Split along the long axis into west/east halves.
    cx, cz, ux, uz, hl, hw = obb(H)
    # Long axis is along the pitches (roughly N-S in campus z).
    # From aerial: pitches sit side by side east-west, so split on short axis.
    # OBB half_wid is the across-pitch direction when hl > hw for long side.
    # Build two rectangles inset from the complex outline.
    def pitch_rect(sign):
        # sign -1 west, +1 east; place centre halfway across the short axis.
        ox = cx + (-uz) * sign * (hw * 0.52)
        oz = cz + (ux) * sign * (hw * 0.52)
        # Local half sizes for one pitch.
        phl, phw = hl * 0.92, hw * 0.42
        corners = []
        for su, sv in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
            corners.append((ox + ux * su * phl - uz * sv * phw, oz + uz * su * phl + ux * sv * phw))
        corners.append(corners[0])
        return corners

    kept_pitches.append({
        "name": "Higgins Soccer Complex West", "sport": "soccer", "kind": "turf", "_fix": TAG,
        "ring": pitch_rect(-1),
    })
    kept_pitches.append({
        "name": "Higgins Soccer Complex East", "sport": "soccer", "kind": "turf", "_fix": TAG,
        "ring": pitch_rect(1),
    })
    # Bleachers between pitches: a thin concrete pad (as a dirt/plaza stand-in via seats material surface).
    bx = cx
    bz = cz
    bhl, bhw = hl * 0.55, 3.5
    bleacher = []
    for su, sv in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
        bleacher.append((bx + ux * su * bhl - uz * sv * bhw, bz + uz * su * bhl + ux * sv * bhw))
    bleacher.append(bleacher[0])
    # Represent bleachers as a low concrete building rather than a pitch.
    C["buildings"].append(building(
        90000001, "fix6/higgins-bleachers", "Higgins Soccer Complex Bleachers", "Athletics",
        3.5, "concrete", bleacher, th,
        desc="Spectator bleachers between the two Higgins turf pitches.",
        sources=["DVRPC 2025 orthophoto", "Google satellite"],
    ))

    # 8. Tennis: paved pad + exactly 8 courts (no full-block tennis = no crosswise 9th).
    # Block OBB fitted to the OSM tennis union / DVRPC 2025 fenced footprint (~135×38 m).
    tennis_union = unary_union([Polygon(t["ring"]).buffer(0) for t in O["tennis"]])
    tcx, tcz, tux, tuz, thl, thw = obb(tennis_union)
    pad = []
    for su, sv in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
        pad.append((
            tcx + tux * su * thl * 0.99 - tuz * sv * thw * 0.99,
            tcz + tuz * su * thl * 0.99 + tux * sv * thw * 0.99,
        ))
    pad.append(pad[0])
    kept_pitches.append({
        "name": "Higgins Tennis Complex",
        "sport": "pad", "kind": "concrete", "_fix": TAG,
        "ring": pad, "id": 90000020,
    })
    # Standard court 23.77×10.97; one row of 8 with long axis across the short block side.
    COURT_LEN, COURT_WID = 23.77, 10.97
    avail_u, avail_v = 2 * thl * 0.94, 2 * thw * 0.90
    scale = min(1.0, avail_u / (8 * COURT_WID), avail_v / COURT_LEN)
    cl, cw = COURT_LEN * scale * 0.5, COURT_WID * scale * 0.5
    gap = (avail_u - 8 * (cw * 2)) / 9
    for i in range(8):
        u = -avail_u / 2 + gap + cw + i * (2 * cw + gap)
        corners = []
        for su, sv in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
            # u along block long axis (court width); v along short axis (court length).
            corners.append((
                tcx + tux * (u + su * cw) - tuz * (sv * cl),
                tcz + tuz * (u + su * cw) + tux * (sv * cl),
            ))
        corners.append(corners[0])
        kept_pitches.append({
            "name": "Higgins Tennis court %d" % (i + 1),
            "sport": "tennis", "kind": "tennis", "_fix": TAG,
            "ring": corners, "id": 90000021 + i,
        })
    # Fence edge around the pad (thin footway).
    C["paths"].append({
        "id": 90000030, "cls": "footway", "w": 0.45, "_fix": TAG,
        "name": "Higgins Tennis fence",
        "pts": [{"x": round(x, 2), "z": round(z, 2)} for x, z in pad],
    })

    # 7. Stadium track: field-fitted 400 m / 8-lane oval + grass infield.
    # OSM rings 27925475/881069687 disagree with the painted football (~8 m offset);
    # DVRPC 2025 shows the track hugging the field with stands outside — fit to field.
    track = field_fitted_track(C)
    for qi, ring in enumerate(annular_band_quads(track["outer"], track["inner"], n=96)):
        kept_pitches.append({
            "name": "Elliott Track", "sport": "track", "kind": "track", "_fix": TAG,
            "ring": ring, "id": 90000040 + qi,
        })
    kept_pitches.append({
        "name": "Elliott Track infield", "sport": "grass", "kind": "grass", "_fix": TAG,
        "ring": track["inner"], "id": 90000039,
    })
    print(
        "track fit: center=(%.2f,%.2f) u=(%.4f,%.4f) r_in=%.2f r_out=%.2f quads=%d"
        % (
            track["cx"], track["cz"], track["ux"], track["uz"],
            track["r_inner"], track["r_outer"],
            sum(1 for p in kept_pitches if p.get("name") == "Elliott Track"),
        )
    )

    PR["pitches"] = kept_pitches

    # 9. West Campus parking: Higgins L-lot and St. Clare lot
    PR["parking"] = [p for p in PR["parking"] if p.get("_fix") != TAG]
    PR["parking"].append({"name": "Higgins Lot", "ring": O["28457661"]["ring"], "_fix": TAG})
    PR["parking"].append({"name": "St. Clare Lot", "ring": O["29008258"]["ring"], "_fix": TAG})

    # 5. West Campus woods trees (block with in-memory pitches/lots/buildings)
    T = load(TREES)
    trees, n_new, floors = west_canopy_trees(
        T["trees"], n_max=1400,
        pitches=PR["pitches"], parking=PR["parking"], buildings=C["buildings"],
        paths=C["paths"],
    )
    T["trees"] = trees
    TREES.write_text(json.dumps(T, separators=(",", ":")))

    # Forest-floor surfaces under the canopy (darker grass, not dirt/orange).
    for i, ring in enumerate(floors):
        kept_pitches.append({
            "name": "West Campus forest floor %d" % i,
            "sport": "forest", "kind": "forest", "_fix": TAG,
            "ring": ring,
        })
    PR["pitches"] = kept_pitches
    n_surf, n_cars = rebuild_surfaces(C, PR)

    # Strip private markers before write? Keep _fix for idempotency.
    C["meta"] = dict(C.get("meta") or {}, fix6=TAG)
    CAMPUS.write_text(json.dumps(C, separators=(",", ":")))
    PR.setdefault("sources", {})
    PR["sources"]["fix6"] = "scripts/bake_fix6.py from OSM + DVRPC 2025 / Google canopy"
    PROPS.write_text(json.dumps(PR, separators=(",", ":")))

    print("buildings", len(C["buildings"]),
          "surfaces", n_surf, "cars", n_cars,
          "pitches", len(PR["pitches"]), "parking", len(PR["parking"]),
          "trees", len(trees), "new_west_trees", n_new,
          "sac_wings", len(wings))


if __name__ == "__main__":
    main()
