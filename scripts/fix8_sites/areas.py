"""Write the campus areas shown by web/areas.js into data/areas.json.

Only the entries in D["areas"]["areas"] are owned here. "places" (written by
other groups) and any other top-level key pass through untouched.
"""
from __future__ import annotations

import copy
import json
from pathlib import Path

SRC = Path(__file__).with_name("areas_src.json")


def inside(x, z, ring):
    hit = False
    for (x0, z0), (x1, z1) in zip(ring, ring[1:] + ring[:1]):
        if (z0 > z) != (z1 > z) and x < x0 + (z - z0) * (x1 - x0) / (z1 - z0):
            hit = not hit
    return hit


def bake(D):
    doc = D.setdefault("areas", {})
    doc.setdefault("places", [])
    old = {a.get("id"): a for a in doc.get("areas", [])}
    named = [b for b in D["campus.min"]["buildings"] if b.get("name")]
    out = []
    for src in json.loads(SRC.read_text()):
        a = old.pop(src["id"], {})
        a.update(copy.deepcopy(src))
        members = [b for b in named if inside(b["cx"], b["cz"], a["polygon"])]
        # The Commons reads west to east, in campus map order.
        members.sort(key=(lambda b: b["cx"]) if a["id"] == "commons" else (lambda b: b["name"].lower()))
        a["buildings"] = [{"id": b["id"], "name": b["name"]} for b in members]
        out.append(a)
    doc["areas"] = out + list(old.values())
