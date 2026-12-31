#!/usr/bin/env python3
"""Campus-wide parking check: every stall stripe lies on asphalt and every parked car sits in a stall.

Stripes are rebuilt from the same formula the lot shader in web/gl.js uses
(uv.x = 0.65 + 2.7k, 0 <= mod(uv.y - 0.4, 18.1) < 11.2), so a lot that falls
back to the old endless grid fails here.
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from tone_areas.common import *  # noqa: E402,F403

load = lambda n: json.loads((ROOT / "data" / f"{n}.json").read_text())
PITCH, HALF, MODULE, RUN = 2.7, 0.06, 18.1, 11.2


def shader_stripes(s):
    """Every stripe segment the shader draws inside surface s."""
    r = s["rect"]
    F = Frame(r[0], r[1], r[2], r[3])
    g = surf_geom(s)
    u0, v0, u1, v1 = F.bounds(g)
    out = []
    for k in range(math.floor((u0 + r[4] - 0.65) / PITCH), math.ceil((u1 + r[4] - 0.65) / PITCH) + 1):
        u = 0.65 + k * PITCH - r[4]
        if not u0 - HALF <= u <= u1 + HALF:
            continue
        for m in range(math.floor((v0 + r[5] - 0.4) / MODULE), math.floor((v1 + r[5] - 0.4) / MODULE) + 1):
            a = 0.4 + m * MODULE - r[5]
            full = LineString([F.w(u, a), F.w(u, a + RUN)])
            for seg in lines(full.intersection(g)):
                if seg.length > 0.05:
                    out.append(seg)
    return out


def visible_asphalt(C, S, near):
    """Asphalt left visible after later surfaces, plazas, paths, road curbs and site layers."""
    geoms, kinds = [], []
    for s in C["surfaces"]:
        if s["kind"] in ("forest",):
            continue
        f = xy(s["footprint"])
        b = box(min(p[0] for p in f), min(p[1] for p in f), max(p[0] for p in f), max(p[1] for p in f))
        if near.intersects(b):
            geoms.append(surf_geom(s))
            kinds.append(s["kind"])
    late = [g for g, k in zip(geoms, kinds) if k in ("island", "brickring") or k.startswith("over_")]
    tree = STRtree(geoms)
    cover = [way(r).buffer(road_half(r) + 0.5, cap_style=2) for r in C["roads"]]
    cover += [way(p).buffer(p["w"] / 2 + 0.2 if p.get("w", 0) > 0.3 else 1.1, cap_style=2) for p in C["paths"] if len(p["pts"]) > 1]
    cover += [poly(xy(p["footprint"])) for p in C["plazas"]] + late
    for site in S["sites"]:
        cover += [q for L in site["layers"] for q in parts(parking.layer(site, L))]
    ctree = STRtree(cover)

    def at(g):
        A = Polygon()
        for i in sorted(tree.query(g)):
            k = kinds[i]
            if k in ("lot", "drive"):
                A = A.union(geoms[i])
            elif k not in ("paint",) and not A.is_empty:
                A = A.difference(geoms[i])
        return A.difference(unary_union([cover[i] for i in ctree.query(g)]))
    return at


def main():
    C, S, PR = load("campus.min"), load("sites"), load("props")
    errors = []

    def check(ok, msg, bad=()):
        print(("ok   " if ok else "FAIL ") + msg + (f" e.g. {list(bad)[:5]}" if bad else ""))
        if not ok:
            errors.append(msg)

    gl = (ROOT / "web" / "gl.js").read_text()
    check("mod(uv.y - 0.4, 18.1)" in gl and "mod(uv.x - 0.65 + 1.35, 2.7) - 1.35, 0.06" in gl and "step(row, 11.2)" in gl,
          "lot shader matches the stripe formula under test")

    lots = [s for s in C["surfaces"] if s["kind"] == "lot"]
    check(len(lots) > 50, f"{len(lots)} striped lot surfaces")
    near = prep(unary_union([box(*surf_geom(s).bounds).buffer(5) for s in lots]))
    asphalt = visible_asphalt(C, S, near)

    off, size, skew, count, cells, n = [], [], [], [], [], 0
    for s in lots:
        g = surf_geom(s)
        A = asphalt(g.buffer(1)).buffer(0.03)
        segs = shader_stripes(s)
        n += len(segs)
        tag = f"{s.get('name')} @({g.centroid.x:.0f},{g.centroid.y:.0f})"
        for seg in segs:
            if not A.contains(seg.buffer(HALF, cap_style=2)):
                off.append(tag)
                break
        if any(not 4.8 <= seg.length <= 6.0 for seg in segs):
            size.append(tag)
        if len(segs) != s.get("stalls", -9) + 1:
            count.append(f"{tag}: {len(segs)} stripes for {s.get('stalls')} stalls")
        if not s.get("aisle"):
            skew.append(tag + " (no aisle)")
            continue
        L = LineString(pairs(s["aisle"]))
        c = g.centroid
        k = L.project(c)
        p, q = L.interpolate(max(0, k - 2)), L.interpolate(min(L.length, k + 2))
        t = unit(q.x - p.x, q.y - p.y)
        along = abs(t[0] * s["rect"][2] + t[1] * s["rect"][3])
        if along < math.cos(math.radians(8)) or L.distance(g) > 12:
            skew.append(f"{tag}: {math.degrees(math.acos(min(1, along))):.0f} deg, {L.distance(g):.1f} m")
        # Stalls are the gaps between consecutive stripes.
        for a, b in zip(segs, segs[1:]):
            (a0, a1), (b0, b1) = (a.coords[0], a.coords[-1]), (b.coords[0], b.coords[-1])
            if abs(math.dist(a0, b0) - PITCH) > 0.1:
                size.append(tag)
            cells.append((Polygon([a0, b0, b1, a1]), unit(a1[0] - a0[0], a1[1] - a0[1])))
    check(not off, f"all {n} stripes lie inside visible asphalt", off)
    check(not size, "stalls are 2.7 m wide and about 5.5 m deep", size)
    check(not count, "every row holds whole stalls only", count)
    check(not skew, "every row runs along its aisle with stripes perpendicular to it", skew)

    # Hand-painted stalls in traced sites.
    soff, sn = [], 0
    for site in S["sites"]:
        if not site.get("stalls"):
            continue
        A = parking.asphalt(C, S, poly(parking.to_world(site["frame"], pairs(site["zone"])))).buffer(0.15)
        paint = prep(unary_union([parking.layer(site, L) for L in site["layers"] if L["m"] == 51]).buffer(0.1))
        for row in site["stalls"]:
            M = [tuple(pairs(m["cell"])) for m in row["marks"]]
            for m in row["marks"]:
                if not m["paint"]:
                    continue
                sn += 1
                seg = LineString(pairs(m["paint"]))
                if not A.contains(seg) or (seg.length > 1 and not paint.contains(seg.interpolate(0.5, normalized=True))):
                    soff.append(f"{site['name']} {m['paint']}")
            for (a0, a1), (b0, b1) in zip(M, M[1:]):
                if row.get("parallel"):  # kerbside spaces: the car lies along the row
                    cells.append((Polygon([a0, b0, b1, a1]), unit(b0[0] - a0[0], b0[1] - a0[1])))
                    continue
                cells.append((Polygon([a0, b0, b1, a1]), unit(a1[0] - a0[0], a1[1] - a0[1])))
    check(sn > 0 and not soff, f"all {sn} hand-painted site stripes lie inside asphalt", soff)

    tree = STRtree([c for c, _ in cells])
    used = set()
    for key in ("cars", "site_cars"):
        bad = []
        for c in PR[key]:
            body = parking.car_box(c)
            d = (math.sin(c[2]), math.cos(c[2]))
            hit = next((i for i in tree.query(Point(c[0], c[1]), predicate="within")
                        if cells[i][0].buffer(0.1).contains(body) and abs(d[0] * cells[i][1][0] + d[1] * cells[i][1][1]) > 0.98), None)
            if hit is None or hit in used:
                bad.append(c)
            used.add(hit)
        check(PR[key] and not bad, f"{key}: all {len(PR[key])} parked cars sit in their own stall", bad)

    # The Stanford lot itself.
    rows = [s for s in lots if s.get("name") == "South Campus Lot"]
    aisle = way(next(r for r in C["roads"] if r["id"] == 27925465))
    check(sum(s["stalls"] for s in rows) > 140, f"South Campus Lot has {sum(s.get('stalls', 0) for s in rows)} stalls")
    check(all(aisle.distance(surf_geom(s)) < 4.5 for s in rows), "every South Campus Lot row fronts the aisle")

    # The check must reject the old single-box layout of that L-shaped lot.
    old = {"kind": "lot", "rect": [211.035, 446.699, -0.9105, -0.4136, 116.556, 52.661],
           "footprint": pts([(93, 436), (190, 381), (305, 525), (285, 538), (185, 405), (100, 452)])}
    check(any(seg.length > 6 or seg.length < 4.8 for seg in shader_stripes(old)), "the old single-box layout is rejected")

    print(f"{len(errors)} failed" if errors else "lot stripe tests passed")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
