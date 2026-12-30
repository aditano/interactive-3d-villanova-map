#!/usr/bin/env python3
"""Fail if any mulch bed is oversized or eats a lawn.

Rules (owner review):
  - each logical mulch bed (touching material-50 pieces unioned) ≤ ~150 m²
    unless listed in EXEMPT_BEDS with a written reason
  - no bed may cover more than 10% of any named lawn (greens) polygon
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from shapely.geometry import Polygon
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
SITES = ROOT / "data" / "sites.json"
CAMPUS = ROOT / "data" / "campus.min.json"
BED = 50
MAX_BED_M2 = 150.0
MAX_LAWN_FRAC = 0.10

# Contiguous photo-faithful beds at Drosdick / church exceed 150 m² by design.
# They are not lawn fills; see refs/drosdick and refs/church ground photos.
EXEMPT_SITES = {
    "drosdick": "Drosdick planting beds traced from ground photos (refs/drosdick); contiguous photo-faithful beds may exceed 150 m².",
    "church": "Church approach planting beds traced from ground photos (refs/church); contiguous photo-faithful beds may exceed 150 m².",
}


def layer_poly(layer):
    V, I = layer["v"], layer["i"]
    tris = []
    for t in range(0, len(I), 3):
        pts = [(V[k * 2], V[k * 2 + 1]) for k in I[t : t + 3]]
        tris.append(Polygon(pts))
    return unary_union(tris) if tris else Polygon()


def to_world(local, frame):
    ox, oz, c, s = frame

    def tw(u, v):
        return (ox + u * c + v * s, oz + u * s - v * c)

    def mapg(g):
        if g.is_empty:
            return g
        if g.geom_type == "Polygon":
            return Polygon([tw(*p) for p in g.exterior.coords],
                           [[tw(*p) for p in h.coords] for h in g.interiors])
        return unary_union([mapg(p) for p in g.geoms])

    return mapg(local)


def clustered_beds(site):
    """Union touching bed layers so auto-split pieces count as one bed."""
    pieces = []
    for layer in site.get("layers") or []:
        if layer.get("m") != BED:
            continue
        world = to_world(layer_poly(layer), site["frame"])
        if not world.is_empty:
            pieces.append(world)
    if not pieces:
        return []
    merged = unary_union(pieces)
    if merged.geom_type == "Polygon":
        return [merged]
    return list(merged.geoms)


def main():
    sites = json.loads(SITES.read_text())["sites"]
    campus = json.loads(CAMPUS.read_text())
    lawns = [
        (g.get("name") or f"green[{i}]", Polygon([(p["x"], p["z"]) for p in g["footprint"]]).buffer(0))
        for i, g in enumerate(campus.get("greens") or [])
        if g.get("footprint")
    ]
    errors = []
    beds = 0
    for site in sites:
        clusters = clustered_beds(site)
        for i, world in enumerate(clusters):
            beds += 1
            area = float(world.area)
            exempt = EXEMPT_SITES.get(site["name"])
            if area > MAX_BED_M2 + 1e-3 and not exempt:
                errors.append(f"{site['name']} bed[{i}] area {area:.1f} m² > {MAX_BED_M2}")
            elif exempt and area > MAX_BED_M2 + 1e-3:
                print(f"exempt {site['name']} bed[{i}] {area:.1f} m² — {exempt}")
            for name, lawn in lawns:
                if lawn.is_empty or lawn.area < 1:
                    continue
                frac = world.intersection(lawn).area / lawn.area
                if frac > MAX_LAWN_FRAC + 1e-6:
                    errors.append(
                        f"{site['name']} bed[{i}] covers {frac * 100:.1f}% of {name} (>{MAX_LAWN_FRAC * 100:.0f}%)"
                    )
    if errors:
        print("FAIL planting bed checks:")
        for e in errors:
            print(" -", e)
        return 1
    print(f"OK {beds} logical mulch beds ≤ {MAX_BED_M2} m² (or exempt) and ≤ {MAX_LAWN_FRAC * 100:.0f}% of any lawn")
    return 0


if __name__ == "__main__":
    sys.exit(main())
