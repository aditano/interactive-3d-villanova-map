"""Area L: the VILLANOVA monument sign on the Dougherty lawn.

The walled bed measures 16 x 4 m on DVRPC 2025, 10 m south of the hall. The
September 2024 Street View from Lancaster Avenue shows the lettered wall
spanning most of that bed, about 1.5 m tall, facing the avenue.
"""
from __future__ import annotations

from tone_areas.common import *  # noqa: F403

ORIGIN = (180.4, 66.8, 25.75)  # Dougherty Hall's frame; +v runs toward Lancaster Avenue
F = Frame.deg(*ORIGIN)
BED_RECT = (-8.0, 30.0, 8.0, 34.0)


def build(cx):
    G = cx.ground("dougherty_sign", F.rect(-14, 26, 14, 40), *ORIGIN)
    a, b, c, d = BED_RECT
    G.bed(F.rect(a, b, c, d), 0)
    G.wall(fline(F, [(a, b), (c, b), (c, d), (a, d), (a, b)]), 0.3, 0.35, STONE, LIME)
    R = rng("dougherty_sign")
    # Low flowers in front so the letters stay clear; shrubs behind and at the ends.
    for k in range(30):
        u = a + 0.6 + k * (c - a - 1.2) / 29
        G.shrub(*F.w(u, d - 0.55 + R.uniform(-0.1, 0.1)), 0.42, (2, 3, 4)[k % 3], 0.45)
        if k % 2 == 0:
            G.shrub(*F.w(u, b + 0.6), 0.5, (0, 1)[k // 2 % 2], 0.6)
    for u in (a + 0.7, c - 0.7):
        G.shrub(*F.w(u, 31.6), 0.55, 0, 0.8)
    # Site frames run +v north, so (0, -1) faces Lancaster Avenue.
    G.extra["monument"] = {"p": G.local(*F.w(0, 31.6)), "f": [0, -1], "w": 12.0, "d": 0.6, "h": 1.6,
                           "text": "VILLANOVA", "relief": 0.08, "lights": 5}
    cx.clear.append(F.rect(a - 1, b - 1, c + 1, d + 1))
    cx.info["l"] = {"site": "dougherty_sign"}
