#!/usr/bin/env python3
"""Compare the model with the DVRPC 2025 orthophoto over exact world rectangles.

  aerial_compare.py intersection SHOTS PHOTOS OUT   -> fix5_intersection_*.jpg
  aerial_compare.py tiles SHOTS OUT                 -> fix5_aerial_<tile>.jpg
"""
from __future__ import annotations

import io
import json
import math
import sys
import time
from pathlib import Path
from urllib import request

from PIL import Image, ImageDraw, ImageFont
from shapely.geometry import Polygon


from test_planting_beds import layer_poly, to_world

ROOT = Path(__file__).resolve().parents[1]
LAT0, LON0 = 40.03598, -75.34329
KX, KZ = 111320 * math.cos(math.radians(LAT0)), 111320
R = 20037508.34
CACHE = Path("/tmp/dvrpc2025_cache")
BG = (18, 20, 24)


def font(n):
    try:
        return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", n)
    except OSError:
        return ImageFont.load_default()


def merc(x, z):
    lon, lat = LON0 + x / KX, LAT0 - z / KZ
    return lon * R / 180, math.asinh(math.tan(math.radians(lat))) / math.pi * R


def dvrpc(x0, z0, x1, z1, w, h):
    """North-up DVRPC 2025 image covering exactly [x0, x1] x [z0, z1]."""
    CACHE.mkdir(exist_ok=True)
    f = CACHE / f"{x0}_{z0}_{x1}_{z1}_{w}x{h}.jpg"
    if not f.exists():
        (a, b), (c, d) = merc(x0, z1), merc(x1, z0)
        url = ("https://imagery.pasda.psu.edu/arcgis/rest/services/pasda/DVRPC2025/MapServer/export"
               f"?bbox={a},{b},{c},{d}&bboxSR=3857&imageSR=3857&size={w},{h}&format=jpg&transparent=false&f=image")
        for k in range(4):
            try:
                data = request.urlopen(request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=90).read()
                Image.open(io.BytesIO(data)).load()
                f.write_bytes(data)
                break
            except Exception:
                if k == 3:
                    raise
                time.sleep(3)
    return Image.open(f).convert("RGB")


def sheet(panels, cols, size=22):
    w, h = panels[0][0].size
    bar, gap = size + 20, 8
    rows = math.ceil(len(panels) / cols)
    S = Image.new("RGB", (cols * w + (cols - 1) * gap, rows * (h + bar)), BG)
    d = ImageDraw.Draw(S)
    for i, (im, label) in enumerate(panels):
        x, y = (i % cols) * (w + gap), (i // cols) * (h + bar)
        S.paste(im.resize((w, h), Image.LANCZOS), (x, y + bar))
        d.text((x + 12, y + 9), label, fill=(235, 235, 235), font=font(size))
    return S


def scale_bar(im, m_per_px, metres):
    d = ImageDraw.Draw(im)
    L, x, y = metres / m_per_px, 20, im.height - 24
    d.rectangle([x - 8, y - 30, x + L + 8, y + 10], fill=(0, 0, 0))
    d.rectangle([x, y, x + L, y + 4], fill=(255, 255, 255))
    d.text((x, y - 26), f"{metres} m", fill=(255, 255, 255), font=font(18))
    return im


OUTLINES = {46: (255, 70, 70), 47: (0, 210, 255), 52: (60, 255, 120), 50: (255, 150, 0), 81: (190, 120, 255),
            51: (255, 0, 255), 80: (255, 240, 0)}
LEGEND = [(46, "curb / asphalt"), (51, "white paint"), (80, "double yellow"), (47, "sidewalk"), (52, "plaza"),
          (50, "planting"), (81, "cobble")]


def intersection(shots, photos, out):
    shots, photos, out = Path(shots), Path(photos), Path(out)
    cx, cz, half, N = 339.32, 253.04, 60, 1200
    x0, z0 = cx - half, cz - half
    A = dvrpc(x0, z0, cx + half, cz + half, N, N)
    k = N / (2 * half)
    T = lambda x, z: ((x - x0) * k, (z - z0) * k)

    marked = A.copy()
    d = ImageDraw.Draw(marked)
    c = N / 2
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        d.line([(c + dx * 8, c + dy * 8), (c + dx * 26, c + dy * 26)], fill=(255, 40, 40), width=3)
    scale_bar(marked, 1 / k, 20)
    sheet([(marked, "DVRPC 2025, centred on OSM node 109770688 (40.0337069, -75.3393088), north up")], 1).save(
        out / "fix5_intersection_aerial.jpg", quality=92)

    site = next(s for s in json.loads((ROOT / "data/sites.json").read_text())["sites"] if s["name"] == "lancaster_ithan")
    ox, oz, co, si = site["frame"]
    W = lambda u, v: T(ox + u * co + v * si, oz + u * si - v * co)
    O = A.copy()
    d = ImageDraw.Draw(O)
    for L in sorted((L for L in site["layers"] if L["m"] in OUTLINES), key=lambda L: list(OUTLINES).index(L["m"])):
        G = to_world(layer_poly(L), site["frame"])
        for p in getattr(G, "geoms", [G]):
            if not isinstance(p, Polygon) or p.is_empty:
                continue
            for r in [p.exterior, *p.interiors]:
                d.line([T(*q) for q in r.coords], fill=OUTLINES[L["m"]], width=1 if L["m"] in (51, 80) else 2)
    for m in site["signals"]:
        d.line([W(*m["p"]), W(*m["t"])], fill=(40, 90, 255), width=4)
    d.rectangle([10, 10, 210, 40 + 26 * (len(LEGEND) + 1)], fill=(0, 0, 0))
    for i, (col, name) in enumerate([(OUTLINES[m], n) for m, n in LEGEND] + [((40, 90, 255), "signal mast arm")]):
        d.rectangle([20, 24 + 26 * i, 44, 38 + 26 * i], fill=col)
        d.text((54, 20 + 26 * i), name, fill=(255, 255, 255), font=font(18))
    scale_bar(O, 1 / k, 20)
    sheet([(O, "Model outlines over DVRPC 2025 (same extent, north up)")], 1).save(out / "fix5_intersection_overlay.jpg", quality=92)

    top = shots / "model_top.png"
    if top.exists():
        M = Image.open(top).convert("RGB").resize(A.size, Image.LANCZOS)
        sheet([(A, "DVRPC 2025"), (O, "Model outlines on DVRPC 2025"), (M, "Model, orthographic top-down"),
               (Image.blend(A, M, 0.5), "50% blend")], 2).save(out / "fix5_intersection_aerial_compare.jpg", quality=90)

    rows = []
    for p in json.loads((ROOT / "refs/intersection/photos.json").read_text()):
        pid = p["file"][:-4]
        f = shots / f"model_{pid}.png"
        if not f.exists():
            continue
        P = Image.open(photos / p["file"]).convert("RGB").resize((1120, 700), Image.LANCZOS)
        M = Image.open(f).convert("RGB")
        cap = p["description"].split(".")[0]
        pair = [(P, f"Street View Sep 2024, heading {p['heading_deg']}°: {cap}"[:88]), (M, "Model, same position, heading and field of view")]
        sheet(pair, 2, 19).save(out / f"fix5_intersection_{pid}.jpg", quality=90)
        rows += pair
    if rows:
        sheet(rows, 2, 19).save(out / "fix5_intersection.jpg", quality=88)


def tiles(shots, out):
    shots, out = Path(shots), Path(out)
    spec = json.loads((shots / "tiles.json").read_text())
    for t in spec:
        f = shots / f"{t['id']}.png"
        if not f.exists():
            continue
        x0, z0, x1, z1 = t["rect"]
        M = Image.open(f).convert("RGB")
        A = dvrpc(x0, z0, x1, z1, *M.size)
        mpp = (x1 - x0) / M.width
        blend = Image.blend(A, M, 0.5)
        sheet([(scale_bar(A, mpp, 50), f"DVRPC 2025 orthophoto: {t['name']}"),
               (scale_bar(M, mpp, 50), f"Model, top-down ({x1 - x0:.0f} x {z1 - z0:.0f} m, {mpp:.2f} m/px)"),
               (scale_bar(blend, mpp, 50), "50% blend")], 3).save(out / f"fix5_aerial_{t['id']}.jpg", quality=90)
        print(t["id"])


if __name__ == "__main__":
    {"intersection": intersection, "tiles": tiles}[sys.argv[1]](*sys.argv[2:])
