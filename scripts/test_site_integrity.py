#!/usr/bin/env python3
"""Guardrails after the #7 site-cleanup regression and #8 routing holes.

Fails if:
  - drawn path length drops more than 2% below the pre-#7 baseline (6382690)
  - Adirondack chair count is below 21
  - any Go route segment for the known pairs, or for ≥50 random building pairs,
    leaves drawn paths / plazas / bridges by more than PATH_TOL, or passes through
    a building interior that is not the start or end building
"""
from __future__ import annotations

import heapq
import json
import math
import random
import subprocess
import sys
from pathlib import Path

from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from shapely.strtree import STRtree

ROOT = Path(__file__).resolve().parents[1]
CAMPUS = ROOT / "data" / "campus.min.json"
PROPS = ROOT / "data" / "props.json"
BASELINE_REV = "6382690"
MAX_PATH_DROP = 0.02
MIN_CHAIRS = 21
PATH_TOL = 14.0
RANDOM_PAIRS = 50
SEED = 42
# Site materials treated as drawn walkable surfaces (see web/site.js materials).
WALK_SITE_MATERIALS = {46, 47, 48, 49, 52, 53}  # asphalt, concrete, brick, bluestone, pavers, drive
SITES = ROOT / "data" / "sites.json"
BED = 50

ROUTE_PAIRS = [
    ("St. Thomas of Villanova Church", "Drosdick Hall"),
    ("McGuinn Hall", "Connelly Center"),
    ("Falvey Memorial Library", "Mendel Science Center"),
    ("Bartley Hall", "Corr Hall"),
    ("Finneran Pavilion", "St. Thomas of Villanova Church"),
]


def load_rev(rev, name):
    return json.loads(subprocess.check_output(["git", "show", f"{rev}:data/{name}"], cwd=ROOT))


def path_length(campus):
    total = 0.0
    for key in ("paths", "brick_paths"):
        rows = campus.get(key) or []
        if rows and isinstance(rows[0], (int, float)):
            continue
        for r in rows:
            pts = r.get("pts") or []
            if len(pts) < 2:
                continue
            total += LineString([(p["x"], p["z"]) for p in pts]).length
    return total


def _site_hard_surfaces():
    """Hardscape painted by bake_sites (drives, plazas, walks) — drawn in the model."""
    if not SITES.exists():
        return []
    sys.path.insert(0, str(ROOT / "scripts"))
    from test_planting_beds import layer_poly, to_world
    sites = json.loads(SITES.read_text())["sites"]
    parts = []
    for site in sites:
        for layer in site.get("layers") or []:
            if layer.get("m") not in WALK_SITE_MATERIALS:
                continue
            world = to_world(layer_poly(layer), site["frame"])
            if not world.is_empty:
                parts.append(world)
    return parts


def walk_network(campus):
    """Paths/plazas/sidewalks/bridges/site hardscape — not road carriageways."""
    parts = []
    for r in campus.get("paths") or []:
        pts = r.get("pts") or []
        if len(pts) >= 2:
            half = max(2.5, float(r.get("w") or 2.0) * 0.5)
            parts.append(LineString([(p["x"], p["z"]) for p in pts]).buffer(half))
    for r in campus.get("roads") or []:
        pts = r.get("pts") or []
        if len(pts) < 2:
            continue
        w = float(r.get("w") or 2.0)
        line = LineString([(p["x"], p["z"]) for p in pts])
        fringe = line.buffer(w * 0.5 + 2.0).difference(line.buffer(max(0.5, w * 0.5 - 0.4)))
        if not fringe.is_empty:
            parts.append(fringe)
    for pl in campus.get("plazas") or []:
        fp = pl.get("footprint") or []
        if len(fp) >= 3:
            parts.append(Polygon([(p["x"], p["z"]) for p in fp]).buffer(0))
    for s in campus.get("surfaces") or []:
        if s.get("kind") in ("brickring",) and s.get("footprint"):
            fp = s["footprint"]
            if len(fp) >= 2:
                parts.append(LineString([(p["x"], p["z"]) for p in fp]).buffer(2.5))
    parts.extend(_site_hard_surfaces())
    # The Lancaster bridge deck and its north ramp are drawn by web/site.js.
    crossings = ROOT / "data" / "crossings.json"
    if crossings.exists():
        for x in json.loads(crossings.read_text())["crossings"]:
            if x.get("drawn_by") == "site.js":
                f = x["pts"]
                parts.append(LineString(list(zip(f[::2], f[1::2]))).buffer(2.5))
    # The station tunnel, ramps and platforms are drawn by web/station_site.js.
    if SITES.exists():
        for f in (json.loads(SITES.read_text()).get("station") or {}).get("walks", []):
            parts.append(LineString(list(zip(f[::2], f[1::2]))).buffer(2.5))
    return unary_union([p for p in parts if not p.is_empty]) if parts else LineString()


def building_interiors(campus):
    out = []
    for b in campus["buildings"]:
        fp = b.get("footprint") or []
        if len(fp) < 3:
            continue
        g = Polygon([(p["x"], p["z"]) for p in fp]).buffer(0).buffer(-0.75)
        if not g.is_empty:
            out.append((b["name"], g, g.buffer(-2.0)))
    return out, STRtree([g for _, g, _ in out])


def find_building(campus, name):
    for i, b in enumerate(campus["buildings"]):
        if name.lower() in b["name"].lower():
            return i, b
    return None, None


def route_points(campus, fi, ti):
    G = campus["graph"]
    nodes = [(G["nodes"][i], G["nodes"][i + 1]) for i in range(0, len(G["nodes"]), 2)]
    start, goal = G["building_nodes"][fi], G["building_nodes"][ti]
    adj = {}
    for e in G["edges"]:
        a, b = e["a"], e["b"]
        d = math.dist(nodes[a], nodes[b])
        adj.setdefault(a, []).append((b, d))
        adj.setdefault(b, []).append((a, d))
    dist = {start: 0.0}
    prev = {}
    pq = [(0.0, start)]
    while pq:
        d, u = heapq.heappop(pq)
        if u == goal:
            break
        if d > dist.get(u, 1e18):
            continue
        for v, w in adj.get(u, []):
            nd = d + w
            if nd < dist.get(v, 1e18):
                dist[v] = nd
                prev[v] = u
                heapq.heappush(pq, (nd, v))
    if goal not in prev and start != goal:
        return None
    path = [goal]
    while path[-1] != start:
        path.append(prev[path[-1]])
    path.reverse()
    return [nodes[i] for i in path]


def check_route(campus, walk, interiors, a_name, b_name, errors, label):
    fi, fa = find_building(campus, a_name)
    ti, tb = find_building(campus, b_name)
    if fi is None or ti is None:
        errors.append(f"{label}: missing buildings {a_name} -> {b_name}")
        return
    pts = route_points(campus, fi, ti)
    if not pts or len(pts) < 2:
        errors.append(f"{label}: no graph route {a_name} -> {b_name}")
        return
    line = LineString(pts)
    off_edges = []
    through = []
    allow = {fa["name"], tb["name"]}
    start, end = Point(pts[0]), Point(pts[-1])
    # Check every route segment (graph edge between consecutive nodes).
    for u, v in zip(pts, pts[1:]):
        seg = LineString([u, v])
        mid = seg.interpolate(0.5, normalized=True)
        # Facade access spurs sit near door hubs; allow a wider endpoint window.
        near_end = start.distance(mid) < 16.0 or end.distance(mid) < 16.0
        shapes, tree = interiors
        for k in sorted(tree.query(seg)):
            name, g, core = shapes[k]
            if name in allow:
                continue
            if (not core.is_empty) and (core.contains(mid) or seg.intersection(core).length > 2.0):
                through.append(name)
                continue
            # Outer shell clip only counts when also off the walk net.
            hit = g.contains(mid) or seg.intersection(g).length > 1.0
            if hit and walk.distance(mid) > 2.0:
                through.append(name)
        if near_end:
            continue
        if walk.distance(mid) > PATH_TOL:
            off_edges.append((round(seg.length, 1), round(walk.distance(mid), 1)))
    if through:
        uniq = sorted(set(through))
        errors.append(f"{label}: {a_name} -> {b_name}: passes through {', '.join(uniq)}")
    elif off_edges:
        errors.append(
            f"{label}: {a_name} -> {b_name}: {len(off_edges)} segments >{PATH_TOL}m from paths/plazas/bridges "
            f"(e.g. len={off_edges[0][0]}m d={off_edges[0][1]}m)"
        )
    else:
        print(f"route ok {a_name} -> {b_name} ({line.length:.0f}m) [{label}]")


def main():
    campus = json.loads(CAMPUS.read_text())
    props = json.loads(PROPS.read_text())
    baseline = load_rev(BASELINE_REV, "campus.min.json")
    base_len = path_length(baseline)
    cur_len = path_length(campus)
    drop = 1.0 - (cur_len / base_len if base_len else 0)
    errors = []
    print(f"path length baseline={base_len:.0f}m current={cur_len:.0f}m drop={drop * 100:.2f}%")
    if drop > MAX_PATH_DROP + 1e-9:
        errors.append(f"drawn path length dropped {drop * 100:.2f}% > {MAX_PATH_DROP * 100:.0f}%")

    chairs = props.get("chairs") or []
    print(f"chairs={len(chairs)} (min {MIN_CHAIRS})")
    if len(chairs) < MIN_CHAIRS:
        errors.append(f"chair count {len(chairs)} < {MIN_CHAIRS}")

    walk = walk_network(campus)
    interiors = building_interiors(campus)

    for a, b in ROUTE_PAIRS:
        check_route(campus, walk, interiors, a, b, errors, "known")

    named = [b["name"] for b in campus["buildings"] if b.get("name")]
    rng = random.Random(SEED)
    pairs = set()
    while len(pairs) < min(RANDOM_PAIRS, len(named) * (len(named) - 1)):
        a, b = rng.sample(named, 2)
        pairs.add((a, b))
    for a, b in sorted(pairs):
        check_route(campus, walk, interiors, a, b, errors, "random")

    if errors:
        print("FAIL site integrity:")
        for e in errors:
            print(" -", e)
        return 1
    print(f"OK site integrity ({len(ROUTE_PAIRS)} known + {len(pairs)} random pairs)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
