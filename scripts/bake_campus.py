#!/usr/bin/env python3
"""Bake OSM-derived Villanova campus JSON for Blood std.Json decode.

Scope: Villanova main, south, and west campus plus the Commons.
Cabrini campus (Radnor) is out of scope and is outside data/raw's bbox.
Do not trim south, west, or Commons footprints from the extract.
"""

from __future__ import annotations

import heapq
import json
import math
import sys
from collections import defaultdict
from pathlib import Path

WORKSPACE = Path(__file__).resolve().parents[1]
SRC_DEFAULT = WORKSPACE / "data" / "raw" / "villanova_osm.json"
CURATED_PATH = Path(__file__).resolve().parent / "curated_buildings.json"
OUT_JSON = WORKSPACE / "data" / "campus.json"
OUT_MIN = WORKSPACE / "data" / "campus.min.json"
OUT_ATTR = WORKSPACE / "data" / "ATTRIBUTION.md"

SAMPLE_STEP_M = 8.0
# Merge polyline samples that land on the same physical junction.
NODE_MERGE_M = 2.5
# Bridge way endpoints that meet at junctions (OSM gaps are often 4–8 m).
ENDPOINT_LINK_M = 9.0
# T-junctions: endpoint of one way meets the middle of another.
JUNCTION_LINK_M = 10.0
BUILDING_CONNECT_M = 45.0
# Each building hub links to several nearby path nodes so Dijkstra can pick exits.
BUILDING_EXIT_COUNT = 8

WALKABLE_ROAD = frozenset(
    {
        "footway",
        "path",
        "pedestrian",
        "steps",
        "residential",
        "service",
        "living_street",
        "unclassified",
        "tertiary",
    }
)


def pt(x: float, z: float) -> dict:
    return {"x": round(float(x), 2), "z": round(float(z), 2)}


def ring_from_raw(coords: list) -> list[dict]:
    out = []
    for c in coords:
        if isinstance(c, dict):
            out.append(pt(c["x"], c["z"]))
        else:
            out.append(pt(c[0], c[1]))
    return out


def raw_pts(coords: list) -> list[tuple[float, float]]:
    pts = []
    for c in coords:
        if isinstance(c, dict):
            pts.append((float(c["x"]), float(c["z"])))
        else:
            pts.append((float(c[0]), float(c[1])))
    return pts


def dist(a: tuple[float, float], b: tuple[float, float]) -> float:
    return math.hypot(a[0] - b[0], a[1] - b[1])


def polyline_length(pts: list[tuple[float, float]]) -> float:
    total = 0.0
    for i in range(1, len(pts)):
        total += dist(pts[i - 1], pts[i])
    return total


def sample_polyline(pts: list[tuple[float, float]], step: float) -> list[tuple[float, float]]:
    if len(pts) < 2:
        return list(pts)
    if polyline_length(pts) < 1e-6:
        return [pts[0]]
    out: list[tuple[float, float]] = []
    acc = 0.0
    seg_i = 0
    while seg_i < len(pts) - 1:
        p0, p1 = pts[seg_i], pts[seg_i + 1]
        seg_len = dist(p0, p1)
        if seg_len < 1e-9:
            seg_i += 1
            continue
        while acc <= seg_len + 1e-9:
            t = acc / seg_len
            x = p0[0] + t * (p1[0] - p0[0])
            z = p0[1] + t * (p1[1] - p0[1])
            if not out or dist(out[-1], (x, z)) > 0.5:
                out.append((x, z))
            acc += step
        acc -= seg_len
        seg_i += 1
    if not out or dist(out[-1], pts[-1]) > 0.5:
        out.append(pts[-1])
    return out


def centroid(ring: list[tuple[float, float]]) -> tuple[float, float]:
    if not ring:
        return (0.0, 0.0)
    xs = [p[0] for p in ring]
    zs = [p[1] for p in ring]
    return (sum(xs) / len(xs), sum(zs) / len(zs))


def point_in_polygon(px: float, pz: float, ring: list[tuple[float, float]]) -> bool:
    inside = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, zi = ring[i]
        xj, zj = ring[j]
        if ((zi > pz) != (zj > pz)) and (
            px < (xj - xi) * (pz - zi) / (zj - zi + 1e-12) + xi
        ):
            inside = not inside
        j = i
    return inside


def closest_point_on_ring(
    point: tuple[float, float], ring: list[tuple[float, float]]
) -> tuple[float, float]:
    best = ring[0]
    best_d = float("inf")
    for i in range(len(ring)):
        p0 = ring[i]
        p1 = ring[(i + 1) % len(ring)]
        seg = sample_polyline([p0, p1], 2.0)
        for s in seg:
            d = dist(point, s)
            if d < best_d:
                best_d = d
                best = s
    return best


def category_for(kind: str, name: str) -> str:
    k = (kind or "").lower()
    n = (name or "").lower()
    if k == "dormitory":
        return "Residence"
    if k in ("church",):
        return "Worship"
    if k in ("parking",):
        return "Parking"
    if k in ("stadium",):
        return "Athletics"
    if k in ("university", "school"):
        return "Academic"
    if "library" in n:
        return "Library"
    if any(w in n for w in ("church", "monastery", "chapel")):
        return "Worship"
    if any(w in n for w in ("garage", "parking")):
        return "Parking"
    if any(
        w in n
        for w in (
            "stadium",
            "pavilion",
            "athletic",
            "fitness",
            "recreation",
        )
    ):
        return "Athletics"
    if k == "retail" or "dining" in n:
        return "Dining"
    if any(w in n for w in ("facilities", "administration", "management")):
        return "Admin"
    if k == "train_station" or "station" in n:
        return "Other"
    if "hall" in n or "center" in n or "centre" in n or "building" in n:
        return "Academic"
    return "Other"


class WalkGraph:
    def __init__(self) -> None:
        self.nodes: list[tuple[float, float]] = []
        self.edges: dict[tuple[int, int], int] = {}
        self.endpoints: set[int] = set()
        self._buckets: dict[tuple[int, int], list[int]] = defaultdict(list)
        self._cell = NODE_MERGE_M

    def _key(self, x: float, z: float) -> tuple[int, int]:
        return (int(math.floor(x / self._cell)), int(math.floor(z / self._cell)))

    def add_node(self, x: float, z: float) -> int:
        i = len(self.nodes)
        self.nodes.append((x, z))
        self._buckets[self._key(x, z)].append(i)
        return i

    def add_or_merge_node(self, x: float, z: float, merge_r: float = NODE_MERGE_M) -> int:
        cx, cz = self._key(x, z)
        best_i = None
        best_d = merge_r
        for dx in (-1, 0, 1):
            for dz in (-1, 0, 1):
                for j in self._buckets.get((cx + dx, cz + dz), []):
                    d = dist((x, z), self.nodes[j])
                    if d <= best_d:
                        best_d = d
                        best_i = j
        if best_i is not None:
            return best_i
        return self.add_node(x, z)

    def add_edge(self, a: int, b: int, max_m: float | None = 90.0) -> None:
        if a == b:
            return
        if a > b:
            a, b = b, a
        d_m = dist(self.nodes[a], self.nodes[b])
        if max_m is not None and d_m > max_m:
            return
        d_cm = int(round(d_m * 100))
        if d_cm <= 0:
            d_cm = 1
        prev = self.edges.get((a, b))
        if prev is None or d_cm < prev:
            self.edges[(a, b)] = d_cm

    def add_bridge(self, a: int, b: int) -> None:
        """Allow a longer spur for stranded buildings / components."""
        self.add_edge(a, b, max_m=900.0)

    def add_polyline(self, pts: list[tuple[float, float]], step: float) -> list[int]:
        samples = sample_polyline(pts, step)
        idxs: list[int] = []
        for s in samples:
            idxs.append(self.add_or_merge_node(s[0], s[1]))
        for i in range(1, len(idxs)):
            self.add_edge(idxs[i - 1], idxs[i])
        if idxs:
            self.endpoints.add(idxs[0])
            self.endpoints.add(idxs[-1])
        return idxs

    def link_nearby_endpoints(self, radius: float = ENDPOINT_LINK_M) -> None:
        """Connect way endpoints that meet at junctions — not every nearby sample."""
        ends = sorted(self.endpoints)
        cell = radius
        buckets: dict[tuple[int, int], list[int]] = defaultdict(list)
        for i in ends:
            x, z = self.nodes[i]
            buckets[(int(x // cell), int(z // cell))].append(i)
        for i in ends:
            x, z = self.nodes[i]
            cx, cz = int(x // cell), int(z // cell)
            for dx in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    for j in buckets.get((cx + dx, cz + dz), []):
                        if j <= i:
                            continue
                        if dist(self.nodes[i], self.nodes[j]) <= radius:
                            self.add_edge(i, j)

    def link_endpoints_to_nearby_nodes(self, radius: float = JUNCTION_LINK_M) -> None:
        """T-junction stitch: an endpoint may meet a mid-segment sample of another way."""
        cell = max(radius, self._cell)
        buckets: dict[tuple[int, int], list[int]] = defaultdict(list)
        for i, (x, z) in enumerate(self.nodes):
            buckets[(int(x // cell), int(z // cell))].append(i)
        for i in sorted(self.endpoints):
            x, z = self.nodes[i]
            cx, cz = int(x // cell), int(z // cell)
            for dx in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    for j in buckets.get((cx + dx, cz + dz), []):
                        if j == i:
                            continue
                        if dist(self.nodes[i], self.nodes[j]) <= radius:
                            self.add_edge(i, j)

    def stitch_near_miss_components(self, limit: int, max_gap: float = 22.0) -> None:
        """Bridge path islands separated by small OSM gaps (keeps oval corridors continuous)."""
        comps = self.components()
        groups: dict[int, list[int]] = defaultdict(list)
        for i in range(min(limit, len(self.nodes))):
            groups[comps[i]].append(i)
        # Prefer stitching meaningful path islands, not tiny stubs.
        roots = [r for r, members in groups.items() if len(members) >= 6]
        roots.sort(key=lambda r: -len(groups[r]))
        cell = max_gap
        buckets: dict[tuple[int, int], list[int]] = defaultdict(list)
        for r in roots:
            for i in groups[r]:
                x, z = self.nodes[i]
                buckets[(int(x // cell), int(z // cell))].append(i)
        # One shortest bridge per component pair when the gap is small.
        best_pair: dict[tuple[int, int], tuple[float, int, int]] = {}
        for r in roots:
            for i in groups[r]:
                x, z = self.nodes[i]
                cx, cz = int(x // cell), int(z // cell)
                for dx in (-1, 0, 1):
                    for dz in (-1, 0, 1):
                        for j in buckets.get((cx + dx, cz + dz), []):
                            rj = comps[j]
                            if rj == r:
                                continue
                            key = (r, rj) if r < rj else (rj, r)
                            d = dist((x, z), self.nodes[j])
                            if d > max_gap:
                                continue
                            prev = best_pair.get(key)
                            if prev is None or d < prev[0]:
                                best_pair[key] = (d, i, j)
        for _d, a, b in best_pair.values():
            self.add_bridge(a, b)

    def stitch_spatial_detours(self, limit: int, max_gap: float = 20.0) -> None:
        """If two nearby path nodes only connect via a long detour, add a short bridge."""
        n = min(limit, len(self.nodes))
        adj: dict[int, list[int]] = defaultdict(list)
        edged: set[tuple[int, int]] = set()
        for a, b in self.edges:
            if a < n and b < n:
                adj[a].append(b)
                adj[b].append(a)
                edged.add((a, b) if a < b else (b, a))
        cell = max_gap
        buckets: dict[tuple[int, int], list[int]] = defaultdict(list)
        for i in range(n):
            x, z = self.nodes[i]
            buckets[(int(x // cell), int(z // cell))].append(i)

        def graph_dist(src: int, dst: int, cutoff: float) -> float | None:
            pq = [(0.0, src)]
            seen = {src: 0.0}
            while pq:
                du, u = heapq.heappop(pq)
                if u == dst:
                    return du
                if du > seen.get(u, 1e18):
                    continue
                for v in adj[u]:
                    nd = du + dist(self.nodes[u], self.nodes[v])
                    if nd <= cutoff and nd < seen.get(v, 1e18):
                        seen[v] = nd
                        heapq.heappush(pq, (nd, v))
            return None

        # Focus on endpoints / low-degree samples to avoid dense shortcut meshes.
        seeds = [
            i
            for i in range(n)
            if i in self.endpoints or len(adj[i]) <= 2
        ]
        for i in seeds:
            x, z = self.nodes[i]
            cx, cz = int(x // cell), int(z // cell)
            for dx in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    for j in buckets.get((cx + dx, cz + dz), []):
                        if j <= i:
                            continue
                        key = (i, j)
                        if key in edged:
                            continue
                        d = dist((x, z), self.nodes[j])
                        if d < 3.0 or d > max_gap:
                            continue
                        gd = graph_dist(i, j, cutoff=d * 4.0)
                        if gd is None or gd > d * 2.2:
                            self.add_bridge(i, j)
                            edged.add(key)
                            adj[i].append(j)
                            adj[j].append(i)

    def nearest_index(self, point: tuple[float, float], max_m: float) -> int | None:
        best_i = None
        best_d = max_m
        for i, n in enumerate(self.nodes):
            d = dist(point, n)
            if d <= best_d:
                best_d = d
                best_i = i
        return best_i

    def components(self) -> dict[int, int]:
        parent = list(range(len(self.nodes)))

        def find(x: int) -> int:
            while parent[x] != x:
                parent[x] = parent[parent[x]]
                x = parent[x]
            return x

        def union(a: int, b: int) -> None:
            ra, rb = find(a), find(b)
            if ra != rb:
                parent[rb] = ra

        for a, b in self.edges:
            union(a, b)
        return {i: find(i) for i in range(len(self.nodes))}

    def connect_point_to(
        self, point: tuple[float, float], candidates: list[int], max_m: float
    ) -> int:
        """Attach a building hub and link it to several nearby path nodes (multi-exit)."""
        ni = self.add_or_merge_node(point[0], point[1], merge_r=1.0)
        scored: list[tuple[float, int]] = []
        for j in candidates:
            if j == ni:
                continue
            d = dist(point, self.nodes[j])
            if d <= max_m:
                scored.append((d, j))
        scored.sort()
        linked = 0
        for _d, j in scored:
            if linked >= BUILDING_EXIT_COUNT:
                break
            # Building access spurs may be longer than ordinary path links.
            self.add_bridge(ni, j)
            linked += 1
        return ni

    def largest_component_anchor(self, limit: int) -> tuple[int, set[int]]:
        comps = self.components()
        counts: dict[int, int] = defaultdict(int)
        for i in range(min(limit, len(self.nodes))):
            counts[comps[i]] += 1
        if not counts:
            return (0, set())
        root = max(counts, key=counts.get)
        members = {i for i in range(min(limit, len(self.nodes))) if comps[i] == root}
        anchor = min(members) if members else 0
        return anchor, members

    def export(self) -> dict:
        flat: list[float] = []
        for x, z in self.nodes:
            flat.append(round(x, 2))
            flat.append(round(z, 2))
        edge_list = [
            {"a": a, "b": b, "cm": cm} for (a, b), cm in sorted(self.edges.items())
        ]
        return {"nodes": flat, "edges": edge_list, "building_nodes": []}


UNLABEL_PATH = Path(__file__).resolve().parent / "unlabel_buildings.json"


def load_curated() -> dict[str, dict]:
    with open(CURATED_PATH, encoding="utf-8") as f:
        rows = json.load(f)
    by_osm = {r["match_osm"]: r for r in rows if r.get("match_osm")}
    by_name = {r["match_name"].lower(): r for r in rows if r.get("match_name")}
    return {"osm": by_osm, "name": by_name}


def load_unlabel() -> dict[str, str]:
    if not UNLABEL_PATH.exists():
        return {}
    with open(UNLABEL_PATH, encoding="utf-8") as f:
        rows = json.load(f)
    return {r["match_osm"]: r.get("reason") or "unlabeled" for r in rows}


def point_in_ring(x: float, z: float, ring: list[tuple[float, float]]) -> bool:
    inside = False
    if len(ring) < 3:
        return False
    closed = ring if ring[0] == ring[-1] else ring + [ring[0]]
    for i in range(len(closed) - 1):
        x1, z1 = closed[i]
        x2, z2 = closed[i + 1]
        if (z1 > z) != (z2 > z):
            xinters = (x2 - x1) * (z - z1) / ((z2 - z1) or 1e-15) + x1
            if x < xinters:
                inside = not inside
    return inside


def interior_point(ring: list[tuple[float, float]]) -> tuple[float, float]:
    """Label/camera anchor guaranteed inside the footprint when possible."""
    if not ring:
        return (0.0, 0.0)
    closed = ring if ring[0] == ring[-1] else ring + [ring[0]]
    pts = closed[:-1]
    cx = sum(p[0] for p in pts) / len(pts)
    cz = sum(p[1] for p in pts) / len(pts)
    if point_in_ring(cx, cz, closed):
        return (cx, cz)
    xs = [p[0] for p in pts]
    zs = [p[1] for p in pts]
    min_x, max_x = min(xs), max(xs)
    min_z, max_z = min(zs), max(zs)
    best: tuple[float, float] | None = None
    best_d = -1.0
    for i in range(14):
        for j in range(14):
            x = min_x + (max_x - min_x) * (i + 0.5) / 14.0
            z = min_z + (max_z - min_z) * (j + 0.5) / 14.0
            if not point_in_ring(x, z, closed):
                continue
            d = min(math.hypot(x - px, z - pz) for px, pz in pts)
            if d > best_d:
                best_d = d
                best = (x, z)
    return best if best is not None else (cx, cz)


def apply_curated(building: dict, curated: dict[str, dict]) -> None:
    row = curated["osm"].get(building["osm"])
    if row is None and building["name"]:
        row = curated["name"].get(building["name"].lower())
    if not row:
        return
    # Official / curated display name (may differ from OSM tags).
    if row.get("name"):
        building["name"] = row["name"]
    building["category"] = row.get("category") or building.get("category") or "Other"
    if row.get("desc"):
        building["desc"] = row["desc"]
    if row.get("inside"):
        building["inside"] = row["inside"]
    if row.get("sources"):
        building["sources"] = list(row["sources"])


def prune_building_optional(b: dict) -> dict:
    out = dict(b)
    for key in ("desc", "inside", "sources"):
        if not out.get(key):
            out.pop(key, None)
    return out


def perimeter_samples(ring: list[tuple[float, float]], step: float) -> list[tuple[float, float]]:
    if len(ring) < 3:
        return []
    closed = ring if ring[0] == ring[-1] else ring + [ring[0]]
    pts: list[tuple[float, float]] = []
    for i in range(len(closed) - 1):
        pts.extend(sample_polyline([closed[i], closed[i + 1]], step))
    return pts


def main() -> int:
    src_path = Path(sys.argv[1]) if len(sys.argv) > 1 else SRC_DEFAULT
    with open(src_path, encoding="utf-8") as f:
        src = json.load(f)

    curated = load_curated()
    unlabel = load_unlabel()
    smeta = src["meta"]

    meta = {
        "name": smeta["name"],
        "place": smeta["place"],
        "copyright": smeta["copyright"],
        "license": smeta["license"],
        "disclaimer": smeta["disclaimer"],
        "origin_lat": float(smeta["origin"]["lat"]),
        "origin_lon": float(smeta["origin"]["lon"]),
    }

    buildings_out: list[dict] = []
    building_rings: list[list[tuple[float, float]]] = []
    for b in src["buildings"]:
        ring = raw_pts(b["f"])
        lx, lz = interior_point(ring)
        name = b.get("n") or ""
        kind = b.get("kind") or "yes"
        osm = b["osm"]
        rec = {
            "id": int(b["id"]),
            "osm": osm,
            "name": name,
            "category": category_for(kind, name),
            "height": float(b.get("h") or 10),
            "family": b.get("fam") or "default",
            "cx": round(lx, 2),
            "cz": round(lz, 2),
            "footprint": ring_from_raw(b["f"]),
        }
        apply_curated(rec, curated)
        if osm in unlabel:
            rec["name"] = ""
            rec.pop("desc", None)
            rec.pop("inside", None)
            rec.pop("sources", None)
            rec["category"] = category_for(kind, "")
        buildings_out.append(prune_building_optional(rec))
        building_rings.append(ring)

    # Inject Villanova Stadium as a named, pickable building (bowl is also a special mesh).
    st = src["stadium"]
    stadium_osm = "way/27925494"
    if not any(b.get("osm") == stadium_osm for b in buildings_out):
        outer = raw_pts(st["outer"])
        lx, lz = interior_point(outer)
        stadium_rec = {
            "id": 27925494,
            "osm": stadium_osm,
            "name": st.get("name") or "Villanova Stadium",
            "category": "Athletics",
            "height": float(st.get("h") or 15),
            "family": "arena",
            "cx": round(lx, 2),
            "cz": round(lz, 2),
            "footprint": ring_from_raw(st["outer"]),
        }
        apply_curated(stadium_rec, curated)
        buildings_out.append(prune_building_optional(stadium_rec))
        building_rings.append(outer)

    # St. Mary's Hall is OSM relation/12949035 (outer way/26944740). The campus extract
    # only imported simple building ways, so the hall was missing and Farley Hall carried
    # its search aliases. Footprint is the OSM outer ring in campus metres. Courtyard
    # holes are omitted because Building.footprint is a single ring. The Higgins Field
    # debug pin is not this building.
    st_mary_osm = "relation/12949035"
    if not any(b.get("osm") == st_mary_osm for b in buildings_out):
        st_mary_fp = json.loads((WORKSPACE / "data" / "st_marys_footprint.json").read_text())
        st_mary_ring = [(float(p["x"]), float(p["z"])) for p in st_mary_fp["footprint"]]
        lx, lz = interior_point(st_mary_ring)
        st_mary_rec = {
            "id": 12949035,
            "osm": st_mary_osm,
            "name": st_mary_fp.get("name") or "St. Mary's Hall",
            "category": "Residence",
            "height": float(st_mary_fp.get("height") or 16.83),
            "family": st_mary_fp.get("family") or "stone",
            "cx": round(float(st_mary_fp.get("cx") or lx), 2),
            "cz": round(float(st_mary_fp.get("cz") or lz), 2),
            "footprint": ring_from_raw(st_mary_ring),
        }
        apply_curated(st_mary_rec, curated)
        buildings_out.append(prune_building_optional(st_mary_rec))
        building_rings.append(st_mary_ring)

    greens_out = [
        {
            "id": int(g["id"]),
            "name": g.get("n") or "",
            "kind": g.get("kind") or "grass",
            "footprint": ring_from_raw(g["f"]),
        }
        for g in src["greens"]
    ]

    # Keep trunk/primary (Lancaster Ave) for orientation; skip only limited-access highways.
    SKIP_ROAD_CLS = frozenset({"motorway", "motorway_link"})
    roads_out = []
    for r in src["roads"]:
        if r.get("cls") in SKIP_ROAD_CLS:
            continue
        pts = raw_pts(r["pts"])
        # Densify arterial ribbons so long OSM segments stay continuous without fins.
        if r.get("cls") in {"trunk", "primary", "secondary", "tertiary"}:
            pts = sample_polyline(pts, 28.0)
        roads_out.append(
            {
                "id": int(r["id"]),
                "name": r.get("n") or "",
                "cls": r["cls"],
                "w": float(r.get("w") or 6),
                "pts": [pt(x, z) for x, z in pts],
            }
        )

    paths_out = [
        {
            "id": int(p["id"]),
            "cls": p["cls"],
            "w": float(p.get("w") or 1.8),
            "pts": ring_from_raw(p["pts"]),
        }
        for p in src["paths"]
    ]

    rail_out = []
    for r in src["rail"]:
        pts = sample_polyline(raw_pts(r["pts"]), 35.0)
        rail_out.append(
            {
                "id": int(r["id"]),
                "name": r.get("n") or "",
                "cls": r.get("cls") or "rail",
                "pts": [pt(x, z) for x, z in pts],
            }
        )

    water_out = [
        {
            "id": int(w["id"]),
            "name": w.get("n") or "",
            "footprint": ring_from_raw(w["f"]),
        }
        for w in src["water"]
    ]

    plazas_out = [
        {
            "id": int(p["id"]),
            "name": p.get("n") or "",
            "footprint": ring_from_raw(p["f"]),
        }
        for p in src["plazas"]
    ]

    st = src["stadium"]
    stadium_out = {
        "name": st["name"],
        "h": float(st.get("h") or 15),
        "outer": ring_from_raw(st["outer"]),
        "inner": ring_from_raw(st["inner"]),
    }

    landmarks_out = []
    for lm in src["landmarks"]:
        preset = lm.get("preset")
        landmarks_out.append(
            {
                "id": lm["id"],
                "name": lm["name"],
                "x": round(float(lm["x"]), 2),
                "z": round(float(lm["z"]), 2),
                "h": float(lm.get("h") or 0),
                "preset": preset if isinstance(preset, str) else "",
                "osm": lm.get("osm") or "",
                "family": lm.get("fam") or "",
            }
        )

    # Walk graph: follow real OSM path/road polylines only (no dense shortcut snaps).
    g = WalkGraph()
    for p in src["paths"]:
        g.add_polyline(raw_pts(p["pts"]), SAMPLE_STEP_M)
    for r in src["roads"]:
        if r["cls"] in WALKABLE_ROAD:
            g.add_polyline(raw_pts(r["pts"]), SAMPLE_STEP_M)
    g.link_nearby_endpoints(ENDPOINT_LINK_M)
    g.link_endpoints_to_nearby_nodes(JUNCTION_LINK_M)

    def refresh_walk_network() -> tuple[int, list[int]]:
        g.link_nearby_endpoints(ENDPOINT_LINK_M)
        g.link_endpoints_to_nearby_nodes(JUNCTION_LINK_M)
        limit = len(g.nodes)
        g.stitch_near_miss_components(limit, max_gap=22.0)
        g.stitch_spatial_detours(limit, max_gap=20.0)
        limit = len(g.nodes)
        _, walk_component = g.largest_component_anchor(limit)
        indices = sorted(walk_component) if walk_component else list(range(limit))
        return limit, indices

    walk_node_limit, walk_indices = refresh_walk_network()

    # Plaza edges only as a last-resort connectivity bridge (not greens — those cut fields).
    amenity_rings: list[list[tuple[float, float]]] = []
    for pl in src["plazas"]:
        amenity_rings.append(raw_pts(pl["f"]))

    def attach_amenity_rings() -> None:
        for ring in amenity_rings:
            if len(ring) >= 3:
                g.add_polyline(ring + [ring[0]], SAMPLE_STEP_M)
        g.link_nearby_endpoints(ENDPOINT_LINK_M)
        g.link_endpoints_to_nearby_nodes(JUNCTION_LINK_M)

    connect_radii = [BUILDING_CONNECT_M, 60.0, 90.0, 130.0, 200.0, 300.0]

    def building_access_points(ring: list[tuple[float, float]]) -> list[tuple[float, float]]:
        """Several door-ish points so a building can enter/exit toward different paths."""
        if not ring:
            return [(0.0, 0.0)]
        c = centroid(ring)
        pts = [closest_point_on_ring(c, ring)]
        # Cardinal extremes of the footprint (closest ring points toward N/E/S/W).
        for target in (
            (c[0], min(p[1] for p in ring) - 1.0),
            (c[0], max(p[1] for p in ring) + 1.0),
            (min(p[0] for p in ring) - 1.0, c[1]),
            (max(p[0] for p in ring) + 1.0, c[1]),
        ):
            pts.append(closest_point_on_ring(target, ring))
        # Dedup near-identical access points.
        out: list[tuple[float, float]] = []
        for p in pts:
            if all(dist(p, q) > 2.0 for q in out):
                out.append(p)
        return out or [c]

    def connect_one_building(ring: list[tuple[float, float]]) -> int:
        """Attach several footprint access hubs so Dijkstra can pick entry/exit sides."""
        if not ring:
            return 0
        access_pts = building_access_points(ring)
        for radius in connect_radii:
            hubs: list[int] = []
            any_link = False
            for ap in access_pts:
                hi = g.add_or_merge_node(ap[0], ap[1], merge_r=1.0)
                hubs.append(hi)
                scored = sorted(
                    (
                        (dist(ap, g.nodes[j]), j)
                        for j in walk_indices
                        if j != hi and dist(ap, g.nodes[j]) <= radius
                    ),
                    key=lambda t: t[0],
                )
                for _d, j in scored[: max(2, BUILDING_EXIT_COUNT // max(1, len(access_pts)))]:
                    g.add_bridge(hi, j)
                    any_link = True
            if hubs and any_link:
                # Cheap links between access hubs on the same building.
                for a in range(len(hubs)):
                    for b in range(a + 1, len(hubs)):
                        g.add_bridge(hubs[a], hubs[b])
                return hubs[0]
        # Fallback: single spur to the nearest walk node.
        hub_pt = access_pts[0]
        best_j = min(walk_indices, key=lambda j: dist(hub_pt, g.nodes[j]))
        return g.connect_point_to(hub_pt, [best_j], 1e9)

    building_node_idxs: list[int] = [
        connect_one_building(ring) for ring in building_rings
    ]

    def unreachable_named() -> list[str]:
        if not g.nodes:
            return [b["name"] for b in buildings_out if b["name"]]
        anchor, _main_members = g.largest_component_anchor(walk_node_limit)
        main_root = g.components().get(anchor, anchor)
        comps = g.components()
        bad: list[str] = []
        for i, b in enumerate(buildings_out):
            if not b["name"]:
                continue
            ni = building_node_idxs[i]
            if comps.get(ni) != main_root:
                bad.append(b["name"])
        return bad

    if unreachable_named():
        attach_amenity_rings()
        walk_node_limit, walk_indices = refresh_walk_network()
        building_node_idxs = [
            connect_one_building(ring) for ring in building_rings
        ]

    for _ in range(3):
        if not unreachable_named():
            break
        # Bridge stranded buildings via a short spur to the nearest connected node.
        comps = g.components()
        anchor, main_members = g.largest_component_anchor(walk_node_limit)
        main_root = comps.get(anchor, anchor)
        main_list = sorted(main_members) if main_members else walk_indices
        for i, b in enumerate(buildings_out):
            if not b["name"]:
                continue
            ni = building_node_idxs[i]
            if comps.get(ni) == main_root:
                continue
            ring = building_rings[i]
            building_node_idxs[i] = connect_one_building(ring)
            # If still stranded (isolated path island), bridge that island to main.
            comps = g.components()
            ni = building_node_idxs[i]
            if comps.get(ni) == main_root or not main_list:
                continue
            # Nearest node in this island to any main-component node.
            island = [j for j, r in comps.items() if r == comps[ni]]
            best_pair = None
            best_d = float("inf")
            for a in island:
                ax, az = g.nodes[a]
                for b_idx in main_list:
                    d = dist((ax, az), g.nodes[b_idx])
                    if d < best_d:
                        best_d = d
                        best_pair = (a, b_idx)
            if best_pair is not None and best_d < 900.0:
                g.add_bridge(best_pair[0], best_pair[1])
        walk_node_limit, walk_indices = refresh_walk_network()

    # Final pass: force-bridge any remaining stranded named buildings into the main component.
    comps = g.components()
    anchor, main_members = g.largest_component_anchor(len(g.nodes))
    main_root = comps.get(anchor, anchor)
    main_list = sorted(main_members) if main_members else list(range(len(g.nodes)))
    for i, b in enumerate(buildings_out):
        if not b["name"]:
            continue
        ni = building_node_idxs[i]
        comps = g.components()
        if comps.get(ni) == main_root:
            continue
        access = g.nodes[ni]
        best_j = min(main_list, key=lambda j: dist(access, g.nodes[j]))
        g.add_bridge(ni, best_j)
        # Prefer attaching via the local path island if one is nearby.
        near = [
            j
            for j in range(len(g.nodes))
            if j != ni and dist(access, g.nodes[j]) <= 60.0
        ]
        if near:
            local = min(near, key=lambda j: dist(access, g.nodes[j]))
            g.add_bridge(ni, local)
            comps = g.components()
            if comps.get(local) != main_root:
                best_from_local = min(
                    main_list, key=lambda j: dist(g.nodes[local], g.nodes[j])
                )
                g.add_bridge(local, best_from_local)

    graph = g.export()
    graph["building_nodes"] = [int(x) for x in building_node_idxs]

    campus = {
        "meta": meta,
        "buildings": buildings_out,
        "greens": greens_out,
        "roads": roads_out,
        "paths": paths_out,
        "rail": rail_out,
        "water": water_out,
        "plazas": plazas_out,
        "stadium": stadium_out,
        "landmarks": landmarks_out,
        "graph": graph,
    }

    OUT_MIN.parent.mkdir(parents=True, exist_ok=True)
    # Ship only compact JSON (pretty campus.json was ~3MB / huge line churn).
    with open(OUT_MIN, "w", encoding="utf-8") as f:
        json.dump(campus, f, separators=(",", ":"), ensure_ascii=False)
    if OUT_JSON.exists():
        OUT_JSON.unlink()

    OUT_ATTR.write_text(
        """# Data attribution

Campus geometry and labels are derived from [OpenStreetMap](https://www.openstreetmap.org/) contributors.
Official building names follow the Villanova University Official Campus Map (July 2024)
and current University sources where OSM tags are outdated.

**Map scope:** Villanova main, south, and west campus plus the Commons.
Cabrini campus (Radnor) is out of scope.

- **Copyright:** © OpenStreetMap contributors
- **License:** [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/)

You must respect ODbL share-alike and attribution requirements when redistributing or building upon this data.

Bake input (not shipped to Pages): `data/raw/villanova_osm.json`.
""",
        encoding="utf-8",
    )

    named = [b for b in buildings_out if b["name"]]
    curated_applied = [b["name"] for b in buildings_out if b.get("desc")]
    bad_final = unreachable_named()

    print(f"Source: {src_path}")
    print(f"Wrote: {OUT_MIN}")
    print(f"Wrote: {OUT_ATTR}")
    if OUT_JSON.exists():
        print(f"Removed bulky: {OUT_JSON}")
    print(f"Buildings total: {len(buildings_out)}")
    print(f"Named (clickable): {len(named)}")
    print(f"Graph nodes: {len(g.nodes)}")
    print(f"Graph edges: {len(g.edges)}")
    print(f"Curated descriptions: {len(curated_applied)}")
    for n in curated_applied:
        print(f"  - {n}")
    if bad_final:
        print(f"Unreachable named buildings ({len(bad_final)}):")
        for n in bad_final:
            print(f"  ! {n}")
        return 1
    print("Unreachable named buildings: 0")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())