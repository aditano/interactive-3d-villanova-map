"""Split the two aggregate Commons footprints into six named residence halls.

The first hall of each aggregate keeps that aggregate's index and id; the
others are appended. Geometry, roofs and the graph node are written only when
a hall is created, so a rerun keeps whatever other streams changed later.
"""
from __future__ import annotations

import copy
import json
import math
from pathlib import Path

SRC = Path(__file__).with_name("commons_src.json")
YEAR_SOURCE = "https://www.villanova.edu/university/residence-life/residence-halls/commons.html"
# Fields that describe the whole aggregate and must not leak onto one hall.
AGGREGATE_ONLY = ("roofs", "units", "wings", "wing_frame", "wing_parts", "pad_ring", "_fix8_orig")
OWNED = ("name", "category", "cx", "cz", "footprint", "desc", "inside", "sources", "aliases") + AGGREGATE_ONLY


def _live_nodes(G):
    adj = {}
    for e in G["edges"]:
        adj.setdefault(e["a"], []).append(e["b"])
        adj.setdefault(e["b"], []).append(e["a"])
    root = G["building_nodes"][0]
    seen, todo = {root}, [root]
    while todo:
        for v in adj.get(todo.pop(), ()):
            if v not in seen:
                seen.add(v)
                todo.append(v)
    return sorted(seen)


def _nearest(G, live, q):
    N = G["nodes"]
    return min(live, key=lambda i: math.dist((N[2 * i], N[2 * i + 1]), q))


def _merge(mine, theirs):
    return list(mine) + [a for a in theirs if a and a not in mine]


def _shape(b, h):
    b["name"] = h["name"]
    b["category"] = "Residence"
    b["cx"], b["cz"] = h["anchor"]
    b["footprint"] = [{"x": x, "z": z} for x, z in h["footprint"]]
    b["desc"] = h["summary"]
    b["sources"] = list(h["sources"])
    b["roofs"] = list(h["roofs"])
    b["aliases"] = "; ".join(h["aliases"])
    b["inside"] = h["inside"]
    return b


def bake(D):
    C = D["campus.min"]
    B, G, info = C["buildings"], C["graph"], D["building_info"]
    halls = json.loads(SRC.read_text())
    index = {b["id"]: i for i, b in enumerate(B)}
    parents = {h["parent_id"]: copy.deepcopy(B[index[h["parent_id"]]]) for h in halls if h["parent_id"] in index}
    live = None
    for h in halls:
        parent = parents.get(h["parent_id"])
        if parent is None:
            continue
        i = index.get(h["id"])
        fresh = i is None or B[i]["name"] != h["name"] and h["id"] == h["parent_id"] and "Commons" in B[i]["name"]
        if i is None:
            # `ground` stays the parent's, so adjoining halls share one base.
            b = {k: copy.deepcopy(v) for k, v in parent.items() if k not in AGGREGATE_ONLY}
            b["id"], b["osm"] = h["id"], h["osm"]
            b["pad_parent"] = h["parent_id"]
            i = index[h["id"]] = len(B)
            B.append(_shape(b, h))
            G["building_nodes"].append(0)
        elif fresh:
            b = B[i]
            for k in AGGREGATE_ONLY:
                b.pop(k, None)
            # Keep the aerial baker's undo record for fields this split leaves alone.
            undo = {k: v for k, v in parent.get("_fix8_orig", {}).items() if k not in OWNED}
            if undo:
                b["_fix8_orig"] = undo
            _shape(b, h)
            # web/terrain.js grades one pad over the whole aggregate, as before the split.
            b["pad_ring"] = parent["footprint"]
        if fresh:
            live = live or _live_nodes(G)
            G["building_nodes"][i] = _nearest(G, live, h["door"])
        b = B[i]
        # Building.aliases is a "; "-joined string in campus.blood.
        b["aliases"] = "; ".join(_merge(h["aliases"], (b.get("aliases") or "").split("; ")))

        key = str(h["id"])
        e = {} if fresh else info.get(key, {})
        e.update({
            "name": h["name"],
            "kind": "Residence hall",
            "summary": h["summary"],
            "year": h["year"],
            "year_label": "Opened",
            "year_source": YEAR_SOURCE,
            "sources": list(h["sources"]),
            "aliases": _merge(h["aliases"], e.get("aliases", [])),
        })
        info[key] = e
