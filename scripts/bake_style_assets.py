#!/usr/bin/env python3
"""Bake Textured 3D assets.

Packs CC0 Poly Haven diffuse and normal maps into detail textures
(R,G = tangent normal xy, B = relative luminance) and bakes a ground mask
from OpenStreetMap (R = ambient occlusion, G = tended lawn, B = woodland).

Usage: bake_style_assets.py [SRC_DIR]   (downloads missing 1k maps)
"""
from __future__ import annotations

import json
import sys
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
TEX = ROOT / "web/tex"
MAPS = {"stone": "castle_wall_slates", "brick": "red_brick_03", "slate": "roof_slates_02",
        "grass": "leafy_grass", "concrete": "concrete_floor_02", "asphalt": "asphalt_02"}
X0, Z0, S, N = -900.0, -1100.0, 2000.0, 1024


def fetch(src: Path, name: str, kind: str) -> Image.Image:
    f = src / f"{name}_{kind}_1k.jpg"
    if not f.exists():
        src.mkdir(parents=True, exist_ok=True)
        url = f"https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{name}/{name}_{kind}_1k.jpg"
        req = urllib.request.Request(url, headers={"User-Agent": "villanova-map-bake"})
        f.write_bytes(urllib.request.urlopen(req, timeout=60).read())
    return Image.open(f).convert("RGB").resize((512, 512), Image.LANCZOS)


def poly(fp):
    return Polygon([(p["x"], p["z"]) for p in fp]).buffer(0)


def mask(geoms, blur=0.0):
    im = Image.new("L", (N, N), 0)
    d = ImageDraw.Draw(im)
    k = N / S
    for g in geoms:
        for p in getattr(g, "geoms", [g]):
            if p.geom_type == "Polygon" and not p.is_empty:
                d.polygon([((x - X0) * k, (z - Z0) * k) for x, z in p.exterior.coords], fill=255)
    if blur:
        im = im.filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(im).astype(np.float32) / 255


def main():
    src = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/polyhaven")
    for out, name in MAPS.items():
        diff = np.asarray(fetch(src, name, "diff")).astype(np.float32) / 255
        nor = np.asarray(fetch(src, name, "nor_gl")).astype(np.float32) / 255
        lum = diff @ np.array([0.3, 0.59, 0.11], np.float32)
        rel = np.clip(0.5 + (lum / lum.mean() - 1) * 0.5, 0, 1)
        packed = np.dstack([nor[..., 0], nor[..., 1], rel])
        Image.fromarray((packed * 255).astype(np.uint8)).save(TEX / f"{out}.jpg", quality=88, subsampling=0)

    C = json.loads((ROOT / "data/campus.min.json").read_text())
    BU = unary_union([poly(b["footprint"]) for b in C["buildings"] if b["name"] != "Villanova Stadium"])
    tp = ROOT / "data/trees.min.json"
    trees = [t for t in json.loads(tp.read_text())["trees"] if BU.distance(Point(t[0], t[1])) > 3.5]
    tp.write_text(json.dumps({"trees": trees}, separators=(",", ":")))
    T = unary_union([Point(t[0], t[1]).buffer(t[2] * 0.8, quad_segs=4) for t in trees])
    ao = 1 - np.clip(mask([BU], 2.5) * 0.75 + mask([BU], 8) * 0.35 + mask([T], 2) * 0.35, 0, 0.8)
    lawn = mask([poly(g["footprint"]) for g in C["greens"] if g["kind"] != "wood"], 1.5)
    wood = mask([poly(g["footprint"]) for g in C["greens"] if g["kind"] == "wood"], 3)
    img = np.dstack([ao, lawn, wood])
    Image.fromarray((img * 255).astype(np.uint8)).save(TEX / "ground.jpg", quality=90, subsampling=0)
    print("trees", len(trees), "bytes", sum(f.stat().st_size for f in TEX.glob("*.jpg")))


if __name__ == "__main__":
    main()
