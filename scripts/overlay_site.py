#!/usr/bin/env python3
"""Aerial, traced outlines, top-down render and a render/aerial blend for one site."""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
COL = {46: (70, 70, 80), 47: (215, 215, 210), 48: (200, 60, 45), 49: (90, 130, 170), 50: (150, 100, 40),
       51: (255, 255, 255), 52: (235, 225, 200), 53: (210, 190, 150)}


def main(site, aerial, render, out):
    m = json.loads((ROOT / "refs" / site / "aerial.json").read_text())
    data = json.loads((ROOT / "data/sites.json").read_text())
    s = next(q for q in data["sites"] if q["name"] == site)
    A = Image.open(aerial).convert("RGB")
    R = Image.open(render).convert("RGB").resize(A.size)
    k = m["px_per_m"]
    T = lambda u, v: ((u - m["u0"]) * k, (m["v1"] - v) * k)
    P = lambda a: [T(a[i], a[i + 1]) for i in range(0, len(a), 2)]
    fill = A.copy()
    g = ImageDraw.Draw(fill)
    for L in s["layers"]:
        if L["m"] in COL:
            V = P(L["v"])
            for i in range(0, len(L["i"]), 3):
                g.polygon([V[j] for j in L["i"][i:i + 3]], fill=COL[L["m"]])
    O = Image.blend(A, fill, 0.5)
    g = ImageDraw.Draw(O)
    for c in s["curbs"]:
        g.line(P(c), fill=(255, 230, 0), width=2)
    for w in s["walls"]:
        g.line(P(w["p"]), fill=(0, 255, 255), width=3)
    g.line(P(s["zone"]), fill=(255, 0, 255), width=2)
    ox, oz, c, sn = s["frame"]
    for x, z, r, *_ in data["trees"]:
        u, v = (x - ox) * c + (z - oz) * sn, (x - ox) * sn - (z - oz) * c
        px, py = T(u, v)
        g.ellipse([px - r * k, py - r * k, px + r * k, py + r * k], outline=(60, 255, 60), width=2)

    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 20)
    except OSError:
        font = ImageFont.load_default()
    panels = [(A, "Aerial"), (O, "Traced outlines (curbs yellow, walls cyan)"),
              (R, "3D model, top-down"), (Image.blend(A, R, 0.5), "3D model over aerial (50%)")]
    sheet = Image.new("RGB", (A.width * 2 + 8, (A.height + 40) * 2), (18, 20, 24))
    d = ImageDraw.Draw(sheet)
    for i, (im, label) in enumerate(panels):
        x, y = (i % 2) * (A.width + 8), (i // 2) * (A.height + 40)
        sheet.paste(im, (x, y + 40))
        d.text((x + 10, y + 8), label, fill=(235, 235, 235), font=font)
    sheet.save(out, quality=90)


if __name__ == "__main__":
    main(*sys.argv[1:])
