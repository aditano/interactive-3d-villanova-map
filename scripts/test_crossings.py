#!/usr/bin/env python3
"""Walk routes may cross a road centreline only at a mapped crossing or bridge.

Every road in campus.roads counts, whatever its class. Checks every graph edge,
the known routes, 60 random building pairs, and (when the wasm build and node
are available) the points the Blood router actually hands to the renderer.
"""
from __future__ import annotations

import heapq
import json
import math
import random
import shutil
import subprocess
import sys
from pathlib import Path

from shapely.geometry import LineString, Point
from shapely.strtree import STRtree

sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_site_integrity import ROUTE_PAIRS, find_building  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
TOL = 3.0
RANDOM_PAIRS = 60
SEED = 5
SOURCES = {"osm", "aerial", "site"}
TYPES = {"marked", "uncontrolled", "traffic_signals", "unmarked", "unspecified", "bridge", "underpass"}


def pairs(f):
    return [(f[i], f[i + 1]) for i in range(0, len(f), 2)]


def hit_points(g):
    if g.is_empty:
        return []
    if hasattr(g, "geoms"):
        return [p for q in g.geoms for p in hit_points(q)]
    return [g.coords[0]] if g.geom_type == "Point" else [g.coords[0], g.coords[-1]]


class Checker:
    def __init__(self, campus, crossings):
        self.roads = [r for r in campus["roads"] if len(r["pts"]) >= 2]
        self.L = [LineString([(p["x"], p["z"]) for p in r["pts"]]) for r in self.roads]
        self.T = STRtree(self.L)
        self.X = [LineString(pairs(x["pts"])) for x in crossings]
        self.XT = STRtree(self.X)
        self.count = 0

    def bad(self, a, b):
        seg = LineString([a, b])
        out = []
        for i in self.T.query(seg, predicate="intersects"):
            for p in hit_points(seg.intersection(self.L[i])):
                self.count += 1
                if len(self.XT.query(Point(p), predicate="dwithin", distance=TOL)) == 0:
                    r = self.roads[i]
                    out.append(f"crosses {r['name'] or r['cls']} (way {r['id']}) at ({p[0]:.1f}, {p[1]:.1f})")
        return out


def route(nodes, adj, s, t):
    dist, prev, pq = {s: 0}, {}, [(0, s)]
    while pq:
        d, u = heapq.heappop(pq)
        if u == t:
            path = [t]
            while path[-1] != s:
                path.append(prev[path[-1]])
            return [nodes[i] for i in reversed(path)]
        if d > dist[u]:
            continue
        for v, w in adj.get(u, ()):
            if d + w < dist.get(v, math.inf):
                dist[v], prev[v] = d + w, u
                heapq.heappush(pq, (d + w, v))
    return None


def main():
    campus = json.loads((ROOT / "data" / "campus.min.json").read_text())
    data = json.loads((ROOT / "data" / "crossings.json").read_text())
    X = data["crossings"]
    errors = []

    ids = [x["id"] for x in X]
    if len(ids) != len(set(ids)):
        errors.append("duplicate crossing ids")
    for x in X:
        if x["source"] not in SOURCES or x["type"] not in TYPES or not x.get("note"):
            errors.append(f"{x['id']}: bad source/type/note")
        if x["source"] == "osm" and not x.get("osm"):
            errors.append(f"{x['id']}: OSM crossing without an OSM reference")
        if x["source"] == "aerial" and x.get("seen_in") not in ("dvrpc", "google", "both"):
            errors.append(f"{x['id']}: aerial crossing without imagery source")
        if x["type"] == "unmarked" and x["pattern"] != "none":
            errors.append(f"{x['id']}: unmarked crossing has paint")
    logged = {r.get("notes", "").split(";")[0] for r in json.loads((ROOT / "refs" / "ledger.json").read_text())}
    errors += [f"{i}: no source row in refs/ledger.json" for i in ids if f"id={i}" not in logged]
    if not any(x["type"] == "bridge" and "Lancaster" in x["road_name"] for x in X):
        errors.append("Lancaster pedestrian bridge missing")
    if sum(x.get("drawn_by") == "lancaster_ithan" for x in X) != 4:
        errors.append("expected four Lancaster & Ithan crossings")

    G = campus["graph"]
    nodes = pairs(G["nodes"])
    chk = Checker(campus, X)
    adj = {}
    for e in G["edges"]:
        a, b = e["a"], e["b"]
        adj.setdefault(a, []).append((b, e["cm"]))
        adj.setdefault(b, []).append((a, e["cm"]))
        errors += [f"edge {a}-{b} {m}" for m in chk.bad(nodes[a], nodes[b])]
    print(f"graph: {len(G['edges'])} edges, {chk.count} road crossings")

    for x in X:
        if x.get("drawn_by") == "lancaster_ithan":
            a, b = pairs(x["pts"])[0], pairs(x["pts"])[-1]
            near = lambda q: min(range(len(nodes)), key=lambda i: math.dist(nodes[i], q))
            i, j = near(a), near(b)
            path = route(nodes, adj, i, j)
            if math.dist(nodes[i], a) > 1 or math.dist(nodes[j], b) > 1 or not path or LineString(path).length > math.dist(a, b) + 1:
                errors.append(f"{x['id']}: graph does not follow the crossing line")

    todo = [(find_building(campus, a)[0], find_building(campus, b)[0]) for a, b in ROUTE_PAIRS]
    named = [i for i, b in enumerate(campus["buildings"]) if b.get("name")]
    rng = random.Random(SEED)
    seen = set(todo)
    while len(todo) < len(ROUTE_PAIRS) + RANDOM_PAIRS:
        p = tuple(rng.sample(named, 2))
        if p not in seen:
            seen.add(p)
            todo.append(p)
    chk.count = 0
    name = lambda i: campus["buildings"][i]["name"]
    for a, b in todo:
        path = route(nodes, adj, G["building_nodes"][a], G["building_nodes"][b])
        if not path:
            errors.append(f"{name(a)} -> {name(b)}: no route")
            continue
        for u, v in zip(path, path[1:]):
            errors += [f"{name(a)} -> {name(b)}: {m}" for m in chk.bad(u, v)]
    print(f"routes: {len(todo)} pairs, {chk.count} road crossings")

    # The drawn route comes from the Blood router; check its output too.
    if shutil.which("node") and (ROOT / "docs" / "villanova_map.wasm").exists():
        r = subprocess.run(["node", str(ROOT / "scripts" / "crossings_test.mjs")], cwd=ROOT, capture_output=True, text=True)
        print(r.stdout.strip())
        if r.returncode:
            errors.append("crossings_test.mjs failed: " + r.stderr.strip()[-500:])
    else:
        print("SKIP drawn-route check (needs node and docs/villanova_map.wasm)")

    if errors:
        print("FAIL crossings:")
        for e in errors[:40]:
            print(" -", e)
        return 1
    print("PASS crossings")
    return 0


if __name__ == "__main__":
    sys.exit(main())
