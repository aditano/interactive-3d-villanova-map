#!/usr/bin/env python3
"""Bake Textured 3D ground + thinned trees (CC0 Poly Haven + OSM). Re-runnable."""
from __future__ import annotations

import json
import math
import os
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
random.seed(7)


def polys(g):
    if g.is_empty:
        return []
    if g.geom_type == "Polygon":
        return [g]
    return [p for x in getattr(g, "geoms", []) for p in polys(x)]


def main() -> None:
    C = json.loads((ROOT / "data/campus.min.json").read_text())
    scene_path = Path("/tmp/textured-ref/data/scene.json")
    if not scene_path.exists():
        raise SystemExit("Need prototype scene.json at /tmp/textured-ref/data/scene.json")
    scene = json.loads(scene_path.read_text())

    allP = []
    for b in C["buildings"]:
        try:
            P = Polygon([(p["x"], p["z"]) for p in b["footprint"]]).buffer(0)
            if P.is_empty:
                continue
            P = max(polys(P), key=lambda p: p.area)
            if P.area < 10:
                continue
            allP.append(P)
        except Exception:
            pass
    BU = unary_union(allP)

    X0, Z0, S = -900.0, -1100.0, 2000.0
    N = 2048
    k = N / S

    def px(x, z):
        return ((x - X0) * k, (z - Z0) * k)

    def mask_geoms(geoms, fill=255):
        im = Image.new("L", (N, N), 0)
        d = ImageDraw.Draw(im)
        for g in geoms:
            for p in polys(g):
                try:
                    d.polygon([px(*c) for c in p.exterior.coords], fill=fill)
                    for h in p.interiors:
                        d.polygon([px(*c) for c in h.coords], fill=0)
                except Exception:
                    pass
        return im

    def lines(items, wf=1.0, extra=0.0):
        segs = []
        for r in items:
            pts = r.get("pts") or []
            if len(pts) < 2:
                continue
            w = r.get("w", 3) * wf / 2 + extra
            try:
                segs.append(LineString([(p["x"], p["z"]) for p in pts]).buffer(max(w, 0.4), quad_segs=3))
            except Exception:
                pass
        return unary_union(segs) if segs else Polygon()

    rng = np.random.default_rng(3)
    n1 = np.asarray(Image.fromarray(rng.random((64, 64)).astype(np.float32)).resize((N, N), Image.BILINEAR))
    n2 = np.asarray(Image.fromarray(rng.random((256, 256)).astype(np.float32)).resize((N, N), Image.BILINEAR))
    lawn = np.stack([np.full((N, N), c, np.float32) for c in (0.42, 0.52, 0.30)], -1)
    lawn *= (1 + (n1 - 0.5) * 0.18 + (n2 - 0.5) * 0.12)[..., None]
    lawn[..., 0] += (n1 - 0.5) * 0.04
    img = np.clip(lawn, 0, 1)

    def paint(img, mask, col, amt=0.1):
        m = np.asarray(mask).astype(np.float32) / 255.0
        c = np.array(col, np.float32)[None, None, :] * (1 + (n2 - 0.5) * amt)[..., None]
        return img * (1 - m[..., None]) + c * m[..., None]

    roads_main = [r for r in C["roads"] if r.get("cls") not in ("service", "motorway", "motorway_link")]
    roads_srv = [r for r in C["roads"] if r.get("cls") == "service"]
    G_main = lines(roads_main)
    G_srv = lines(roads_srv)
    G_path = lines(C.get("paths", []), 1.0, 0.2)
    G_rail = lines([dict(r, w=5) for r in C.get("rail", [])])
    G_plaza = unary_union(
        [Polygon([(p["x"], p["z"]) for p in g["footprint"]]).buffer(0) for g in C.get("plazas", []) if len(g.get("footprint", [])) > 3]
        or [Polygon()]
    )
    G_water = unary_union(
        [Polygon([(p["x"], p["z"]) for p in g["footprint"]]).buffer(0) for g in C.get("water", []) if len(g.get("footprint", [])) > 3]
        or [Polygon()]
    )
    G_green = unary_union(
        [Polygon([(p["x"], p["z"]) for p in g["footprint"]]).buffer(0) for g in C.get("greens", []) if len(g.get("footprint", [])) > 3]
        or [Polygon()]
    )

    G_brick = Polygon()
    mend = [g for g in C["greens"] if g.get("name") == "Mendel Field"]
    if mend:
        MP = Polygon([(p["x"], p["z"]) for p in mend[0]["footprint"]])
        G_brick = MP.buffer(4.5).difference(MP.buffer(0.5))
        try:
            G_brick = unary_union([G_brick, G_path.intersection(box(-90, -230, 240, 30))])
        except Exception:
            pass

    img = paint(img, mask_geoms([G_green]), (0.38, 0.50, 0.28), 0.08)
    img = paint(img, mask_geoms([BU.buffer(1.5)]), (0.35, 0.32, 0.28), 0.05)
    img = paint(img, mask_geoms([G_water]), (0.30, 0.42, 0.48))
    img = paint(img, mask_geoms([G_plaza, G_path.buffer(0.15)]), (0.72, 0.70, 0.66), 0.08)
    img = paint(img, mask_geoms([G_brick]), (0.55, 0.40, 0.34), 0.12)
    img = paint(img, mask_geoms([G_srv.buffer(0.3), G_main.buffer(0.4)]), (0.58, 0.57, 0.55))
    img = paint(img, mask_geoms([G_srv, G_main]), (0.40, 0.40, 0.41))
    img = paint(img, mask_geoms([G_rail]), (0.42, 0.40, 0.38))
    ao = np.asarray(mask_geoms([BU]).filter(ImageFilter.GaussianBlur(4))).astype(np.float32) / 255
    img *= (1 - ao * 0.22)[..., None]

    out_dir = ROOT / "web/tex"
    out_dir.mkdir(parents=True, exist_ok=True)
    Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(out_dir / "ground.jpg", quality=82, optimize=True)

    # Resize Poly Haven sources if present
    src = Path("/tmp/textured-ref/tex")
    mapping = {
        "castle_wall_slates_diff.jpg": "stone.jpg",
        "red_brick_03_diff.jpg": "brick.jpg",
        "roof_slates_02_diff.jpg": "slate.jpg",
        "leafy_grass_diff.jpg": "grass.jpg",
        "concrete_floor_02_diff.jpg": "concrete.jpg",
        "asphalt_02_diff.jpg": "asphalt.jpg",
    }
    if src.is_dir():
        for old, new in mapping.items():
            im = Image.open(src / old).convert("RGB").resize((512, 512), Image.LANCZOS)
            im.save(out_dir / new, "JPEG", quality=78, optimize=True)

    block = unary_union([BU.buffer(4.0), G_main.buffer(2.5), G_path.buffer(1.8), G_rail.buffer(3), G_plaza.buffer(2)])

    def ok(x, z):
        if -30 < x < 12 and -5 < z < 90:
            return False
        if x < -850 or x > 1050 or z < -1050 or z > 850:
            return False
        try:
            return not block.contains(Point(x, z))
        except Exception:
            return False

    trees_in = sorted(scene["trees"], key=lambda t: math.hypot(t[0] - 20, t[1] + 40))
    keep = []
    cell = {}
    for t in trees_in:
        x, z, rad, h, s = t
        if not ok(x, z):
            continue
        ci, cj = int(x / 18), int(z / 18)
        dist = math.hypot(x - 20, z + 40)
        minsep = rad * 1.7 if dist < 450 else rad * 2.4
        conflict = False
        for i in range(-1, 2):
            for j in range(-1, 2):
                for o in cell.get((ci + i, cj + j), []):
                    if math.hypot(o[0] - x, o[1] - z) < minsep:
                        conflict = True
                        break
                if conflict:
                    break
            if conflict:
                break
        if conflict:
            continue
        if dist > 600 and len(keep) > 500:
            continue
        keep.append([round(x, 2), round(z, 2), round(rad, 2), round(h, 2), round(s, 3)])
        cell.setdefault((ci, cj), []).append((x, z))
        if len(keep) >= 900:
            break

    (ROOT / "data/trees.min.json").write_text(json.dumps({"trees": keep}, separators=(",", ":")))
    total = sum(f.stat().st_size for f in out_dir.glob("*.jpg"))
    total += (ROOT / "data/trees.min.json").stat().st_size
    print(f"trees={len(keep)} assets_bytes={total}")


if __name__ == "__main__":
    main()
