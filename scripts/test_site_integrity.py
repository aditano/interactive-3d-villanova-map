#!/usr/bin/env python3
"""Guardrails after the #7 site-cleanup regression.

Fails if:
  - drawn path length drops more than 2% below the pre-#7 baseline (6382690)
  - Adirondack chair count is below 21
  - a sample Go route runs off drawn paths/roads (segment farther than PATH_TOL)
"""
from __future__ import annotations

import json
import math
import subprocess
import sys
from pathlib import Path

from shapely.geometry import LineString, Point
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
CAMPUS = ROOT / "data" / "campus.min.json"
PROPS = ROOT / "data" / "props.json"
BASELINE_REV = "6382690"
MAX_PATH_DROP = 0.02
MIN_CHAIRS = 21
PATH_TOL = 4.0  # metres: route polyline must stay this close to drawn paths/roads

ROUTE_PAIRS = [
    ("St. Thomas of Villanova Church", "Drosdick Hall"),
    ("The Commons (McGuinn, Trinity, Canon)", "Connelly Center"),
    ("Falvey Memorial Library", "Mendel Science Center"),
    ("Bartley Hall", "Corr Hall"),
]


def load_rev(rev, name):
    return json.loads(subprocess.check_output(["git", "show", f"{rev}:data/{name}"], cwd=ROOT))


def path_length(campus):
    total = 0.0
    for key in ("paths", "brick_paths"):
        rows = campus.get(key) or []
        # brick_paths may be id list; prefer paths with pts
        if rows and isinstance(rows[0], (int, float)):
            continue
        for r in rows:
            pts = r.get("pts") or []
            if len(pts) < 2:
                continue
            total += LineString([(p["x"], p["z"]) for p in pts]).length
    return total


def drawn_network(campus):
    segs = []
    for key in ("paths", "roads"):
        for r in campus.get(key) or []:
            pts = r.get("pts") or []
            if len(pts) >= 2:
                segs.append(LineString([(p["x"], p["z"]) for p in pts]))
    # brick rings / surfaces that are walkable brick
    for s in campus.get("surfaces") or []:
        if s.get("kind") in ("brickring",) and s.get("footprint"):
            fp = s["footprint"]
            if len(fp) >= 2:
                segs.append(LineString([(p["x"], p["z"]) for p in fp]))
    return unary_union(segs) if segs else LineString()


def find_building(campus, name):
    for i, b in enumerate(campus["buildings"]):
        if name.lower() in b["name"].lower():
            return i, b
    return None, None


def route_points(campus, fi, ti):
    """Reconstruct a coarse route from the campus graph (Dijkstra)."""
    G = campus["graph"]
    nodes = [(G["nodes"][i], G["nodes"][i + 1]) for i in range(0, len(G["nodes"]), 2)]
    start, goal = G["building_nodes"][fi], G["building_nodes"][ti]
    adj = {}
    for e in G["edges"]:
        a, b = e["a"], e["b"]
        d = math.dist(nodes[a], nodes[b])
        adj.setdefault(a, []).append((b, d))
        adj.setdefault(b, []).append((a, d))
    # Dijkstra
    import heapq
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

    # Catch the #7 regression: route samples that sat on baseline drawn paths
    # must still sit on current drawn paths (deleted walkways under Go routes).
    base_net = drawn_network(baseline)
    cur_net = drawn_network(campus)
    for a, b in ROUTE_PAIRS:
        fi, _ = find_building(campus, a)
        ti, _ = find_building(campus, b)
        if fi is None or ti is None:
            errors.append(f"route pair missing buildings: {a} -> {b}")
            continue
        pts = route_points(campus, fi, ti)
        if not pts or len(pts) < 2:
            errors.append(f"no graph route {a} -> {b}")
            continue
        line = LineString(pts)
        bad = 0
        samples = max(8, int(line.length / 8))
        for i in range(samples + 1):
            p = line.interpolate(i / samples, normalized=True)
            on_base = base_net.distance(p) <= PATH_TOL
            on_cur = cur_net.distance(p) <= PATH_TOL
            if on_base and not on_cur:
                bad += 1
        if bad:
            errors.append(
                f"Go route {a} -> {b}: {bad}/{samples + 1} samples lost drawn path cover (>{PATH_TOL}m)"
            )
        else:
            print(f"route ok {a} -> {b} ({line.length:.0f}m)")

    if errors:
        print("FAIL site integrity:")
        for e in errors:
            print(" -", e)
        return 1
    print("OK site integrity")
    return 0


if __name__ == "__main__":
    sys.exit(main())
