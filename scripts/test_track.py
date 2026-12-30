#!/usr/bin/env python3
"""Elliott Track: a 400 m oval around the field, red D-zones, stands outside."""
import json
import math
import re
from pathlib import Path

from shapely.geometry import Polygon

from bake_fix6 import TRACK, track_ring

ROOT = Path(__file__).resolve().parents[1]
C = json.loads((ROOT / "data/campus.min.json").read_text())


def poly(fp):
    return Polygon([(p["x"], p["z"]) for p in fp]).buffer(0)


outer, inner = Polygon(track_ring(TRACK["r_out"])), Polygon(track_ring(TRACK["r_in"]))
lap = inner.buffer(0.3).length
assert abs(lap - 400) < 1, lap

surf = C["surfaces"]
track = [i for i, s in enumerate(surf) if s["kind"] == "track"]
field = [i for i, s in enumerate(surf) if s["kind"] == "football"]
assert len(track) == 1 and len(field) == 1 and track[0] < field[0], (track, field)
assert poly(surf[track[0]]["footprint"]).symmetric_difference(outer).area < 5
F = poly(surf[field[0]]["footprint"])
assert inner.contains(F), "football field leaves the infield"
for s in surf[track[0] + 1:]:
    if s.get("name") == "Elliott Track infield":
        apron = poly(s["footprint"])
        assert inner.contains(apron) and inner.difference(apron).area > 1000, "D-zone is covered"
    elif s["kind"] != "football":
        assert poly(s["footprint"]).intersection(outer).area < 5, s.get("name", s["kind"])

# Mapped stand footprints and the stands drawn by emit_stadium in hero.blood.
for b in C["buildings"]:
    if b["id"] != 27925494:
        assert poly(b["footprint"]).intersection(outer).area < 0.5, b["id"]
hero = (ROOT / "hero.blood").read_text().split("fn emit_stadium")[1].split("\n}\n")[0]
num = r"(-?[\d.]+)"
cx, cz, deg = map(float, re.search(rf"frame\({num}, {num}, {num}", hero).groups())
c, s_ = math.cos(math.radians(deg)), math.sin(math.radians(deg))
world = lambda u, v: (cx + u * c + v * s_, cz + u * s_ - v * c)
stands = re.findall(rf"stand\(mut m, f, {num}, {num}, {num}, {num}, (\d+)\)", hero)
assert len(stands) >= 2
gaps = []
for u0, u1, v0, d, rows in stands:
    u0, u1, v0, v1 = float(u0), float(u1), float(v0), float(v0) + float(d) * 1.6 * int(rows)
    S = Polygon([world(u0, v0), world(u1, v0), world(u1, v1), world(u0, v1)])
    assert not S.intersects(outer), (u0, u1, v0)
    gaps.append(round(S.distance(outer), 2))

gl = (ROOT / "web/gl.js").read_text()
assert f"vec2({TRACK['cx']:.2f}, {TRACK['cz']:.2f})" in gl
assert f"- {TRACK['half_straight']}, 0.0)" in gl
assert f"({TRACK['r_out']} - {TRACK['r_in']}) / 8.0" in gl
print(f"PASS track: lap {lap:.1f} m, stand clearance {gaps} m")
