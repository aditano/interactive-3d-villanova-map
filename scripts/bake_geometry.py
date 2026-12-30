#!/usr/bin/env python3
"""Bake derived geometry into data/campus.min.json and data/props.json.

Adds per-building roof rectangles and terrain base heights, turns closed
footway loops into paths, and lays out parking rows, courts and fields.
Idempotent: safe to re-run on already baked data.
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
CAMPUS = ROOT / "data/campus.min.json"
PROPS = ROOT / "data/props.json"

# OSM ways tagged highway=footway without area=yes: loops around lawns.
LOOP_PATHS = {575595865, 864843273}
HERO = ("St. Thomas of Villanova Church", "Drosdick Hall", "Vic Maggitti Hall", "Villanova Stadium")
FLAT_WORDS = ("Garage", "Finneran", "Jake Nevin", "Davis Center", "Mullen Center", "Plant", "Greenhouse")
FLAT = {"Falvey Memorial Library", "Connelly Center", "John Barry Hall", "White Hall", "Driscoll Hall",
        "Bartley Hall", "Chemical Engineering Building", "Sheehan Hall", "Sullivan Hall", "Garey Hall"}
STANDS = {656586815, 656586816}


def frame(ox, oz, deg):
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    return lambda u, v: (ox + u * c + v * s, oz + u * s - v * c)


# Footprint of the rebuilt Drosdick Hall (CEER, 2022), traced from aerial
# imagery. The OSM outline predates construction.
DROS = frame(-204.56, -75.29, 58.34)
DROS_UV = [(-50, -17), (-50, 6), (4, 6), (4, 12), (18, 12), (18, 8), (37, 8), (37, 10), (52, 10),
           (52, 2), (54, 2), (54, -36), (52, -36), (52, -43), (-33, -43), (-33, -17)]


def pts(ring):
    return [{"x": round(x, 2), "z": round(z, 2)} for x, z in ring]


def xy(fp):
    return [(p["x"], p["z"]) for p in fp]


def poly(fp):
    g = Polygon(xy(fp)).buffer(0)
    if g.geom_type != "Polygon":
        g = max(g.geoms, key=lambda p: p.area)
    return g


def dom_angle(P):
    c = list(P.exterior.coords)
    acc = {}
    for (x0, z0), (x1, z1) in zip(c, c[1:]):
        L = math.hypot(x1 - x0, z1 - z0)
        a = math.degrees(math.atan2(z1 - z0, x1 - x0)) % 90
        k = round(a / 3) % 30
        acc.setdefault(k, [0, 0])
        acc[k][0] += L
        acc[k][1] += (a if not (k == 0 and a > 45) else a - 90) * L
    w, s = max(acc.values())
    return s / w


def decompose(P, ang, cell=1.0, maxr=7):
    R = affinity.rotate(P, -ang, origin=(0, 0))
    minx, miny, maxx, maxy = R.bounds
    nx, ny = int(math.ceil((maxx - minx) / cell)), int(math.ceil((maxy - miny) / cell))
    if nx * ny > 60000:
        return []
    from shapely import contains_xy
    gx, gy = np.meshgrid(minx + (np.arange(nx) + 0.5) * cell, miny + (np.arange(ny) + 0.5) * cell)
    M = contains_xy(R, gx, gy).astype(int)
    out = []
    for _ in range(maxr):
        best, h = (0, None), np.zeros(nx, int)
        for j in range(ny):
            h = np.where(M[j] == 1, h + 1, 0)
            st = []
            for i in range(nx + 1):
                cur = h[i] if i < nx else 0
                start = i
                while st and st[-1][1] >= cur:
                    s0, hh = st.pop()
                    a = hh * (i - s0)
                    if a > best[0] and min(hh, i - s0) >= 5:
                        best = (a, (s0, j - hh + 1, i, j + 1))
                    start = s0
                st.append((start, cur))
        if best[0] < 60:
            break
        i0, j0, i1, j1 = best[1]
        M[j0:j1, i0:i1] = 0
        out.append((minx + i0 * cell, miny + j0 * cell, minx + i1 * cell, miny + j1 * cell))
    return out


def rect_of(cx, cz, ang, L, W):
    """Oriented rectangle with its long axis along (ux, uz)."""
    a = math.radians(ang)
    ux, uz = math.cos(a), math.sin(a)
    if W > L:
        ux, uz, L, W = -uz, ux, W, L
    return [round(v, 3) for v in (cx, cz, ux, uz, L / 2, W / 2)]


def obb(P):
    c = list(P.minimum_rotated_rectangle.exterior.coords)
    (x0, z0), (x1, z1), (x2, z2) = c[:3]
    ang = math.degrees(math.atan2(z1 - z0, x1 - x0))
    return rect_of((x0 + x2) / 2, (z0 + z2) / 2, ang, math.dist(c[0], c[1]), math.dist(c[1], c[2]))


def main():
    C = json.loads(CAMPUS.read_text())
    PR = json.loads(PROPS.read_text())
    T = json.loads((ROOT / "data/terrain.json").read_text())
    n = T["cols"]
    H = np.array(T["heights"]).reshape(n, n)

    def th(x, z):
        fx = min(max((x - T["minX"]) / T["step"], 0), n - 1.001)
        fz = min(max((z - T["minZ"]) / T["step"], 0), n - 1.001)
        i, j = int(fx), int(fz)
        a, b = fx - i, fz - j
        return float((H[j, i] * (1 - a) + H[j, i + 1] * a) * (1 - b) + (H[j + 1, i] * (1 - a) + H[j + 1, i + 1] * a) * b)

    # Closed footway loops are paths around lawns.
    keep = []
    for p in C["plazas"]:
        if p["id"] in LOOP_PATHS:
            C["paths"].append({"id": p["id"], "cls": "footway", "w": 2.2, "pts": p["footprint"]})
        else:
            keep.append(p)
    C["plazas"] = keep

    rng = np.random.default_rng(5)
    for b in C["buildings"]:
        if b["name"] == "Drosdick Hall":
            ring = [DROS(*q) for q in DROS_UV]
            b["footprint"] = pts(ring + ring[:1])
            b["cx"], b["cz"] = [round(q, 2) for q in DROS(10, -12)]
        P = poly(b["footprint"])
        samples = [th(*q) for q in P.exterior.coords] + [th(P.centroid.x, P.centroid.y)]
        lo, hi = min(samples), max(samples)
        base = lo + (hi - lo) * 0.6
        b["ground"] = [round(base, 2), round(base - lo + 0.8, 2)]
        b.pop("roofs", None)
        b.pop("units", None)
        if b["name"] in HERO or b["id"] in STANDS:
            continue
        if b["name"] == "Greenhouse":
            b["height"] = 5.0
        if b["name"] in FLAT or b["category"] in ("Parking", "Athletics") or b["family"] in ("arena", "concrete") or b["id"] in STANDS or any(w in b["name"] for w in FLAT_WORDS) or P.area > 3500:
            core = P.buffer(-5)
            if not core.is_empty and P.area > 700 and b["category"] != "Parking":
                ang = dom_angle(P)
                rp = core.representative_point()
                a = math.radians(ang)
                units = []
                for k in range(12):
                    ou, ov = rng.uniform(-14, 14), rng.uniform(-10, 10)
                    x, z = rp.x + ou * math.cos(a) - ov * math.sin(a), rp.y + ou * math.sin(a) + ov * math.cos(a)
                    if core.contains(Point(x, z)) and all(math.dist((x, z), units[j:j + 2]) > 7 for j in range(0, len(units), 6)):
                        units += rect_of(x, z, ang, 4.4, 3.0)
                    if len(units) >= 6 * (int(min(4, P.area / 800)) + 1):
                        break
                if units:
                    b["units"] = units
            continue
        r = obb(P)
        roofs = []
        if P.area / (4 * r[4] * r[5]) > 0.86:
            if r[5] <= 13 and r[5] >= 2.5:
                roofs = r
        else:
            ang = dom_angle(P)
            a = math.radians(ang)
            for x0, z0, x1, z1 in decompose(P, ang):
                mx, mz = (x0 + x1) / 2, (z0 + z1) / 2
                rr = rect_of(mx * math.cos(a) - mz * math.sin(a), mx * math.sin(a) + mz * math.cos(a), ang, x1 - x0, z1 - z0)
                if rr[5] <= 13:
                    roofs += rr
        if roofs:
            b["roofs"] = roofs

    # Paths and drives that ran through the new Maggitti and Drosdick sites.
    sites = unary_union([poly(b["footprint"]) for b in C["buildings"] if b["name"] in HERO[1:3]])
    for key in ("roads", "paths"):
        out = []
        for r in C[key]:
            L = LineString(xy(r["pts"]))
            if L.intersection(sites).length < 4:
                out.append(r)
                continue
            rest = L.difference(sites.buffer(1.0))
            for g in getattr(rest, "geoms", [rest]):
                if not g.is_empty and g.length > 6:
                    out.append(dict(r, pts=pts(g.coords)))
        C[key] = out

    # Brick walks around Mendel Field and the core quad (as in the prototype).
    mend = [poly(g["footprint"]) for g in C["greens"] if g.get("name") == "Mendel Field"]
    core = box(-90, -230, 240, 30)
    zone = unary_union([core] + [m.buffer(5) for m in mend])
    C["brick_paths"] = []
    for r in C["paths"]:
        L = LineString(xy(r["pts"]))
        if r["id"] == 24007129:
            r["w"] = 4.0
        elif L.intersection(zone).length > 0.5 * L.length:
            C["brick_paths"].append(r["id"])
        elif L.distance(Point(*DROS(27.5, 8.0))) < 40.0 or L.distance(Point(-187.5, -85.8)) < 40.0:
            if r["id"] not in C["brick_paths"]:
                C["brick_paths"].append(r["id"])

    surf = []
    for m in mend:
        ring = m.buffer(2.5, join_style=2).exterior
        surf.append({"kind": "brickring", "footprint": pts(ring.coords)})
    for w in C["water"]:
        surf.append({"kind": "water", "footprint": w["footprint"]})

    # Drosdick NE entrance apron: photo shows a curving service drive and
    # planted terrace, not striped parking. Keep-out covers the gallery front
    # through the OSM lot at bounds ~[-179.8,-138.9,-160.9,-93.0].
    dros_ent = Point(-187.5, -85.8)
    dros_front = Polygon([DROS(u, v) for u, v in [
        (-38, 8), (6, 6), (62, 6), (72, 42), (48, 58), (-8, 74), (-42, 52),
    ]]).buffer(2.0)

    cars = []
    rng = np.random.default_rng(11)
    clipped_lots = 0
    for lot in PR["parking"]:
        P = Polygon(lot["ring"]).buffer(0)
        if P.area < 150:
            continue
        overlap = P.intersection(dros_front).area / P.area if P.area else 0.0
        # Skip whole rings that sit on the apron; leave props.json parking intact.
        if overlap > 0.30 or P.distance(dros_ent) < 35.0:
            clipped_lots += 1
            continue
        if P.intersects(dros_front):
            clipped_lots += 1
            rest = P.difference(dros_front)
            parts = [rest] if rest.geom_type == "Polygon" else list(getattr(rest, "geoms", []))
            for part in parts:
                if part.is_empty or part.area < 200:
                    continue
                surf.append({"kind": "lot", "footprint": pts(part.exterior.coords), "rect": obb(part)})
                _place_cars(cars, rng, part)
            continue
        surf.append({"kind": "lot", "footprint": pts(lot["ring"]), "rect": obb(P)})
        _place_cars(cars, rng, P)
    cars = [c for c in cars if not dros_front.contains(Point(c[0], c[1]))]

    # Curving two-lane drive + brick sidewalk in front of Drosdick (photo-matched).
    drive_uv = [(12, 28), (22, 32), (32, 34), (42, 33), (52, 29), (56, 24),
                (54, 20), (44, 24), (34, 26), (24, 24), (14, 22)]
    drive = Polygon([DROS(u, v) for u, v in drive_uv]).buffer(0)
    if drive.area > 40:
        surf.append({"kind": "drive", "footprint": pts(drive.exterior.coords), "rect": obb(drive)})
    # Narrow brick walk at the terrace edge; lawn stays between terrace and drive.
    brick_uv = [(8, 15.6), (54, 15.6), (54, 17.4), (8, 17.4)]
    brick = Polygon([DROS(u, v) for u, v in brick_uv]).buffer(0)
    if brick.area > 20:
        surf.append({"kind": "brickpad", "footprint": pts(brick.exterior.coords)})
    # Light concrete walk from the tower doors out to the curb.
    walk = Polygon([DROS(u, v) for u, v in [
        (9.0, 10.0), (13.4, 10.0), (13.6, 27.0), (8.8, 27.0),
    ]]).buffer(0)
    if walk.area > 5:
        surf.append({"kind": "concrete", "footprint": pts(walk.exterior.coords)})

    for p in PR["pitches"]:
        P = Polygon(p["ring"]).buffer(0)
        s = p["sport"]
        if s == "tennis" or s == "basketball":
            surf.append({"kind": s, "footprint": pts(p["ring"]), "rect": obb(P)})
        elif "football" in s and P.area < 8000:
            surf.append({"kind": "football", "footprint": pts(p["ring"]), "rect": obb(P)})
        else:
            surf.append({"kind": "turf", "footprint": pts(p["ring"]), "rect": obb(P)})
    order = ["turf", "drive", "lot", "football", "tennis", "basketball", "water", "brickring", "brickpad", "concrete"]
    surf.sort(key=lambda s: order.index(s["kind"]) if s["kind"] in order else 50)
    C["surfaces"] = surf
    PR["cars"] = cars
    PR["fountain"] = [61.8, -90.6, 2.9]
    # TODO: leave lights stripping until the props-lamp task owns PR["lights"].
    PR.pop("lights", None)
    PR["sources"].pop("lights", None)
    PR["sources"]["fountain"] = "OSM way/443469131 amenity=fountain"
    PR["sources"]["drosdick_front"] = (
        "Owner photo + aerial: curving drive/brick walk at NE entrance; "
        f"clipped {clipped_lots} OSM parking polygon(s) out of apron keep-out. "
        "S-2 Tolentine/Drosdick lots kept where they do not cover the entrance view."
    )
    PR["flag"]["x"], PR["flag"]["z"] = -47.6, -203.7
    # Photo-placed site furniture (OSM had no highway=street_lamp in bbox).
    dros_lamps = [DROS(u, v) for u, v in [
        (38, 18), (50, 16), (28, 20), (18, 14), (55, 12),
    ]]
    church_lamps = [(-8.0, 40.0), (5.0, 55.0), (-12.0, 70.0), (12.0, 48.0), (-18.0, 30.0)]
    PR["lamps"] = [[round(x, 2), round(z, 2)] for x, z in dros_lamps + church_lamps]
    PR["planters"] = [
        [round(x, 2), round(z, 2)] for x, z in
        [DROS(43.5, 10.5), DROS(45.5, 10.5), DROS(30, 10), DROS(35, 10)]
        + [(-8.0, 28.0), (6.0, 28.0)]
    ]
    PR["bollards"] = [
        [round(x, 2), round(z, 2)] for x, z in
        [DROS(40, 22), DROS(48, 21), DROS(36, 23)]
        + [(195.0, 12.0), (205.0, 12.0), (200.0, 26.0)]  # Oreo pad
    ]
    # Adirondack / movable chairs — Villanova quads (photos; not in OSM).
    PR["chairs"] = [
        # Mendel Field
        [-25, -140], [-20, -138], [-15, -142], [-5, -155], [0, -152], [8, -148],
        [-30, -160], [-12, -165], [5, -158], [15, -145], [-8, -135],
        # Riley Ellipse / Oreo
        [190, -10], [195, -8], [200, -12], [205, -6], [198, -20], [208, -18],
        [185, -25], [210, -5], [192, 5], [204, 8],
        # Connelly patio
        [260, 20], [268, 18], [275, 22], [270, 30], [255, 25], [280, 15],
        # Commons green
        [320, -260], [328, -255], [335, -248], [315, -270], [340, -265],
        # Church plaza edge
        [-15, 20], [10, 25], [-5, 35], [8, 40],
    ] + [[round(x, 1), round(z, 1)] for x, z in [DROS(48, 11), DROS(50, 12), DROS(52, 10)]]
    # Photo-placed bins near Drosdick + church (OSM waste_basket sparse).
    extra_bins = [DROS(46, 12), DROS(40, 11), (-10.0, 32.0), (200.0, 20.0), (270.0, 22.0)]
    bins = list(PR.get("bins") or [])
    for x, z in extra_bins:
        bins.append([round(x, 2), round(z, 2)])
    PR["bins"] = bins
    PR["sources"]["lamps"] = (
        "No OSM highway=street_lamp in campus bbox; photo-placed at Drosdick + church, "
        "remainder evenly along main paths/roads in sim.js (~28–36 m)."
    )
    PR["sources"]["chairs"] = (
        "Photo-placed Adirondack/movable seating on Mendel Field, Riley Ellipse, "
        "Connelly patio, Commons, church plaza, Drosdick patio — not in OSM."
    )
    PR["sources"]["planters"] = "Photo-placed at Drosdick entrance doors and church approach."
    PR["sources"]["bollards"] = "Photo-placed at Drosdick curb and Oreo plaza edge."
    CAMPUS.write_text(json.dumps(C, separators=(",", ":")))
    PROPS.write_text(json.dumps(PR, separators=(",", ":")))
    print("roofed", sum(1 for b in C["buildings"] if "roofs" in b), "of", len(C["buildings"]),
          "brick", len(C["brick_paths"]), "cars", len(cars), "surf", len(surf),
          "dros_clip", clipped_lots)


def _place_cars(cars, rng, P):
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


if __name__ == "__main__":
    main()
