#!/usr/bin/env python3
"""DVRPC aerial crop, trace overlay, and comparison for Lancaster/Ithan entrance."""
from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
AERIAL = Path("/tmp/ledger/aerial/dvrpc2025-john-and-joan-mullen-center-for-the-performing-arts.jpg")
SITES = ROOT / "data" / "sites.json"
OUT = Path("/opt/cursor/artifacts")
BUILDING_CX, BUILDING_CZ = 355.0, 318.9
IX, IZ = 339.32, 253.04
MPP = 0.3048  # ~1 ft DVRPC/Nearmap GSD (PASDA export)
CROP = 440


def px(x: float, z: float, center: tuple[float, float]) -> tuple[float, float]:
    cc, cr = center
    return cc + (x - BUILDING_CX) / MPP, cr + (BUILDING_CZ - z) / MPP


def ring_world(site: dict, mat: int):
    layers = [L for L in site["layers"] if L["m"] == mat]
    polys = []
    c, s, ox, oz = site["frame"][2], site["frame"][3], site["frame"][0], site["frame"][1]
    for L in layers:
        V = L["v"]
        idx = L["i"]
        for t in range(0, len(idx), 3):
            pts = []
            for k in idx[t : t + 3]:
                u, v = V[2 * k], V[2 * k + 1]
                x = ox + u * c + v * s
                z = oz + u * s - v * c
                pts.append((x, z))
            if len(pts) >= 3:
                polys.append(Polygon(pts))
    return unary_union(polys) if polys else Polygon()


def draw_geom(draw: ImageDraw.ImageDraw, geom, center, color, width=2):
    if geom.is_empty:
        return
    geoms = [geom] if geom.geom_type == "Polygon" else list(geom.geoms)
    for g in geoms:
        if g.geom_type != "Polygon":
            continue
        pts = [px(x, z, center) for x, z in g.exterior.coords]
        draw.line(pts + [pts[0]], fill=color, width=width)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    im_full = Image.open(AERIAL).convert("RGB")
    center_px = px(IX, IZ, (im_full.width / 2, im_full.height / 2))
    cx, cy = int(round(center_px[0])), int(round(center_px[1]))
    half = CROP // 2
    box = (cx - half, cy - half, cx + half, cy + half)
    crop = im_full.crop(box)
    crop.save(OUT / "fix4_intersection_aerial.jpg", quality=92)
    crop_center = (half, half)

    site = next(s for s in json.loads(SITES.read_text())["sites"] if s["name"] == "lancaster_ithan")
    overlay = crop.copy()
    draw = ImageDraw.Draw(overlay)
    for mat, color in ((45, (80, 180, 60)), (46, (40, 40, 40)), (47, (220, 220, 210)), (51, (250, 250, 250))):
        g = ring_world(site, mat)
        draw_geom(draw, g, crop_center, color, 2 if mat != 51 else 1)
    # Crosswalk hatch boxes from road polys + paint layer already drawn
    draw.text((8, 8), "OVERLAY: grass=green asphalt=gray sidewalk=tan crosswalk=white", fill=(255, 255, 0))
    draw.text((8, 24), "Lane counts UNVERIFIED (OSM widths only)", fill=(255, 220, 0))
    overlay.save(OUT / "fix4_intersection_overlay.jpg", quality=92)

    # Side-by-side: aerial | traced overlay
    panel = Image.new("RGB", (CROP * 2 + 12, CROP + 40), (24, 24, 28))
    panel.paste(crop, (0, 32))
    panel.paste(overlay, (CROP + 12, 32))
    d2 = ImageDraw.Draw(panel)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 16)
    except OSError:
        font = ImageFont.load_default()
    d2.text((8, 6), "DVRPC 2025 aerial crop @ Lancaster & Ithan (339.32, 253.04)", fill=(255, 255, 255), font=font)
    d2.text((CROP + 20, 6), "Traced site overlay (bake_sites lancaster_ithan)", fill=(255, 255, 255), font=font)
    d2.text((8, CROP + 34), "UNVERIFIED: per-direction lane counts", fill=(255, 200, 80), font=font)
    panel.save(OUT / "fix4_intersection.jpg", quality=92)
    print("wrote", OUT / "fix4_intersection_aerial.jpg")
    print("wrote", OUT / "fix4_intersection_overlay.jpg")
    print("wrote", OUT / "fix4_intersection.jpg")


if __name__ == "__main__":
    main()