#!/usr/bin/env python3
"""Map road crossings and rebuild the walk graph so it crosses roads only there.

Inputs (all committed, no network):
  data/raw/osm_crossings.json   OSM crossing nodes/ways and extra footways
  data/crossings_survey.json    crossings and walks read from aerial imagery
  data/campus.min.json, data/sites.json, data/raw/villanova_osm.json

Outputs:
  data/crossings.json           every mapped crossing and grade separation
  data/campus.min.json          "graph" replaced

The graph is rebuilt from walkways on every run, so the script is idempotent.
Every road class in campus.roads is a barrier.
"""
from __future__ import annotations

import heapq
import json
import math
from collections import defaultdict
from pathlib import Path

from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import substring, unary_union
from shapely.strtree import STRtree

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
CAMPUS = DATA / "campus.min.json"
OUT = DATA / "crossings.json"
OSM = DATA / "raw" / "osm_crossings.json"
SURVEY = DATA / "crossings_survey.json"

SCOPE_M = 200.0      # crossings within this distance of a named building are in scope
STEP = 8.0
CLEAR = 1.0          # ordinary walk edges stay this far from any road centreline
SIDE_W = 2.0
LINK = 10.0          # longest automatic link between loose walk ends


def frame(ox, oz, deg):
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    return (lambda u, v: (ox + u * c + v * s, oz + u * s - v * c)), (lambda x, z: ((x - ox) * c + (z - oz) * s, (x - ox) * s - (z - oz) * c))


DW, DL = frame(-204.56, -75.29, 58.34)
KW, KL = frame(0.0, 0.0, 13.56)

# Lancaster & Ithan: geometry fixed by the intersection model (drawn there).
ITHAN = (339.32, 253.04)
ITHAN_X = [
    ("W", (316.9, 250.8), (339.7, 243.9), "node/319008968"),
    ("S", (316.9, 255.9), (328.2, 266.2), "node/14164882871"),
    ("E", (342.5, 265.8), (359.9, 257.9), None),
    ("N", (345.6, 245.2), (359.5, 253.7), None),
]
ITHAN_LINKS = [[(316.9, 250.8), (316.9, 255.9)], [(339.7, 243.9), (345.6, 245.2)], [(359.5, 253.7), (359.9, 257.9)],
               [(328.2, 266.2), (334.0, 270.5), (342.5, 265.8)]]

# Crosswalks already painted by scripts/bake_sites.py.
DROS_X = [((41.3, 29.6), (39.6, 36.4)), ((64.3, 49.6), (68.6, 44.6)), ((56.5, 32), (66, 37.5)),
          ((69.8, 12.2), (76, 14.4)), ((66.5, -40.3), (74.5, -42.3))]
CHURCH_X = ((-37.8, -110.0), (-37.8, -122.6))

# Walk centrelines along the hardscape traced in bake_sites.py.
DROS_WALKS = [
    [(-22, 21.6), (19, 21.6), (41, 20), (41.3, 28.5)],
    [(-22, 21.6), (-20, 34), (-27, 46), (-36, 56)],
    [(41, 20), (41.5, 27), (50, 32), (55.5, 31.5)],
    [(52, 30), (56.5, 25), (59.5, 18), (61.5, 11), (63.5, 4), (65.3, -4), (65.5, -14), (64.8, -22), (62.8, -28), (60.5, -33), (62, -37), (65.5, -40)],
    [(61.5, 10.5), (69, 12)],
    [(77, 14.7), (85, 17)],
    [(69.5, 43.8), (74.5, 36), (78, 30), (81.5, 22), (84.5, 14), (87, 4), (87.8, -8), (87.5, -20), (85.5, -30), (82.5, -39), (80, -44), (75.5, -42.5)],
    [(67, 38), (69.5, 43.8)],
    [(87.5, -23), (92, -12), (96, -5)],
    [(39.3, 37.5), (39.8, 42), (41, 48), (42, 53), (41.5, 57), (39, 60)],
    [(41.5, 55.5), (46, 55.3), (52, 53.8), (58, 52.3), (63, 50.8)],
    [(90, 69), (81, 79)],
]
CHURCH_WALKS = [
    [(-1.6, -30), (-1.6, -70)],
    [(-1.6, -30), (14, -28), (24, -27), (32, -25), (37, -25)],
    [(37, -25), (43, -30), (62, -27)],
    [(37, -25), (46, -20), (52, -11), (58, -3), (64, 2)],
    [(32, -25), (31, -18), (30, -10), (26, -1), (21, 8), (16, 17), (12, 26)],
    [(26, -1), (36, 2), (46, 2.5), (64, 2.5)],
    [(-1.6, -30), (-12, -28), (-18, -20), (-24, -10), (-23, 4), (-25.5, 13)],
    [(-18, -20), (-30, -15.5), (-40, -19.5), (-50, -22.5), (-64, -26)],
    [(-64, -104), (-51, -104), (-43, -107.4), (-20, -107.6), (16, -107.2), (30, -106), (64, -105.6)],
    [(-37.8, -125), (-37.1, -134.8)],
]
BRIDGE_LINE = [[-70, -1.6], [-105, 0.8], [-129, 0.9], [-161.2, 1.6], [-201.7, 2.4], [-204.7, 3.7], [-213, 3.9], [-216.1, 4.0]]
# Side stairs (OSM 864840015, 864840014) and the stair at the south landing (672695724).
BRIDGE_STAIRS = [[(1.6, -161.2), (5.7, -159), (5.7, -146), (5.0, -144.1)], [(1.6, -161.2), (-1.9, -164), (-1.9, -176), (-3.7, -176.4)],
                 [(2.4, -201.7), (-5.3, -209.4)]]


def xy(fp):
    return [(p["x"], p["z"]) for p in fp]


def r2(p):
    return (round(float(p[0]), 2), round(float(p[1]), 2))


def flat(pts):
    return [round(float(t), 2) for p in pts for t in p[:2]]


def parts(g):
    if g.is_empty:
        return []
    return [q for p in g.geoms for q in parts(p)] if hasattr(g, "geoms") else [g]


def hit_points(g):
    out = []
    for p in parts(g):
        out += [p.coords[0]] if p.geom_type == "Point" else [p.coords[0], p.coords[-1]]
    return out


def tangent(line, s, d=2.0):
    a, b = line.interpolate(max(0, s - d)), line.interpolate(min(line.length, s + d))
    L = math.hypot(b.x - a.x, b.y - a.y) or 1
    return ((b.x - a.x) / L, (b.y - a.y) / L)


def half(r):
    return max(2.0, min(7.0, r["w"] * 0.5))


class Roads:
    def __init__(self, roads):
        self.rows = [r for r in roads if len(r["pts"]) >= 2]
        self.L = [LineString(xy(r["pts"])) for r in self.rows]
        self.T = STRtree(self.L)
        self.by_id = {r["id"]: i for i, r in enumerate(self.rows)}

    def nearest(self, p):
        i = int(self.T.nearest(Point(p)))
        return i, self.L[i].distance(Point(p))

    def hits(self, seg):
        return [(int(i), p) for i in sorted(self.T.query(seg, predicate="intersects")) for p in hit_points(seg.intersection(self.L[i]))]

    def clear(self, seg, d=CLEAR):
        return len(self.T.query(seg, predicate="dwithin", distance=d)) == 0


def span(roads, i, c, d, extra=1.5):
    """Endpoints of a crossing through c along unit vector d."""
    t = tangent(roads.L[i], roads.L[i].project(Point(c)))
    sin = abs(d[0] * t[1] - d[1] * t[0])
    h = half(roads.rows[i]) / max(sin, 0.5) + extra
    return (c[0] - d[0] * h, c[1] - d[1] * h), (c[0] + d[0] * h, c[1] + d[1] * h)


def perp(roads, i, c):
    t = tangent(roads.L[i], roads.L[i].project(Point(c)))
    return (-t[1], t[0])


def snap(roads, i, p):
    q = roads.L[i].interpolate(roads.L[i].project(Point(p)))
    return (q.x, q.y)


def build_crossings(C, roads, osm, survey):
    named = [(b["cx"], b["cz"]) for b in C["buildings"] if b.get("name")]
    in_scope = lambda p: min(math.dist(p, q) for q in named) <= SCOPE_M
    ways = {w["id"]: w for w in osm["ways"] + osm["walks"]}
    seen = survey.get("osm", {})
    out, skipped = [], []

    def add(cid, source, kind, pattern, pts, ri, **kw):
        r = roads.rows[ri]
        L = LineString(pts)
        hits = [p for j, p in roads.hits(L) if j == ri] or [p for _, p in roads.hits(L)]
        c = hits[0] if hits else L.interpolate(0.5, normalized=True).coords[0]
        t = tangent(roads.L[ri], roads.L[ri].project(Point(c)))
        row = {"id": cid, "source": source, "type": kind, "pattern": pattern, "c": list(r2(c)), "pts": flat(pts),
               "road": r["id"], "road_cls": r["cls"], "road_name": r["name"], "dir": [round(t[0], 4), round(t[1], 4)],
               "half": half(r)}
        row.update(kw)
        out.append(row)
        return row

    # Grade separations.
    deck = [KW(u, v) for v, u in BRIDGE_LINE]
    ri = roads.hits(LineString(deck))[0][0]
    add("bridge-lancaster", "osm", "bridge", "none", deck, ri, osm=["way/691286372", "way/724633806"], drawn_by="site.js",
        note="Lancaster Avenue pedestrian bridge (bridge=yes, layer=1).")
    for w in osm["ways"]:
        t = w["tags"]
        if w["id"] == 691286372 or not ("bridge" in t or t.get("tunnel") == "yes"):
            continue
        L = LineString(w["pts"])
        for j, p in roads.hits(L):
            if in_scope(p):
                kind = "bridge" if "bridge" in t else "underpass"
                s = L.project(Point(p))
                seg = list(substring(L, max(0, s - 10), min(L.length, s + 10)).coords)
                add(f"osm-w{w['id']}-{roads.rows[j]['id']}", "osm", kind, "none", seg, j, osm=[f"way/{w['id']}"],
                    note=f"Grade-separated footway ({', '.join(f'{k}={v}' for k, v in t.items() if k in ('bridge', 'tunnel', 'layer'))}).")
    for rid, t in sorted(osm["road_tags"].items()):
        j = roads.by_id.get(int(rid))
        if j is None or not (t.get("bridge") == "yes" or t.get("tunnel") == "yes"):
            continue
        for p in C["paths"]:
            L = LineString(xy(p["pts"]))
            for q in hit_points(L.intersection(roads.L[j])):
                if not in_scope(q) or any(math.dist(q, o["c"]) < 4 for o in out):
                    continue
                if any(math.dist(q, (s_["x"], s_["z"])) < 5 for s_ in survey.get("crossings", [])):
                    continue  # painted crossing at grade
                s = L.project(Point(q))
                seg = substring(L, max(0, s - 8), min(L.length, s + 8))
                kind = "underpass" if t.get("bridge") else "bridge"
                add(f"osm-r{rid}-{p['id']}", "osm", kind, "none", list(seg.coords), j, osm=[f"way/{rid}", f"way/{p['id']}"],
                    note=f"Footway passes {'under a road bridge' if t.get('bridge') else 'over a road tunnel'} (road way/{rid}).")

    for side, a, b, ref in ITHAN_X:
        L = LineString([a, b])
        hs = roads.hits(L)
        j = next((j for j, _ in hs if roads.rows[j]["cls"] != "service"), hs[0][0] if hs else roads.nearest(L.centroid.coords[0])[0])
        add(f"ithan-{side}", "osm" if ref else "aerial", "traffic_signals", "zebra", [a, b], j, drawn_by="lancaster_ithan",
            osm=[ref] if ref else [], seen_in="both" if not ref else seen.get(ref, {}).get("seen_in", ""),
            note=f"Lancaster & Ithan {side} leg; endpoints fixed by the intersection model.")

    # OSM crossings.
    used_ways = set()
    cands = []
    for n in osm["nodes"]:
        p = tuple(n["p"])
        on = [roads.by_id[w] for w in n["ways"] if w in roads.by_id]
        j, d = (on[0], roads.L[on[0]].distance(Point(p))) if on else roads.nearest(p)
        if d > 3:
            j, d = roads.nearest(p)
        if not in_scope(p):
            skipped.append({"osm": f"node/{n['id']}", "why": "outside campus scope"})
            continue
        if d > 3:
            skipped.append({"osm": f"node/{n['id']}", "why": f"no road in campus.roads within 3 m ({d:.1f} m)"})
            continue
        fw = [ways[w] for w in n["ways"] if w in ways]
        fw.sort(key=lambda w: w["tags"].get("footway") != "crossing")
        tags = {}
        for w in reversed(fw):
            if w["tags"].get("footway") == "crossing":
                tags.update(w["tags"])
                used_ways.add(w["id"])
        tags.update(n["tags"])
        cands.append((f"osm-n{n['id']}", [f"node/{n['id']}"] + [f"way/{w['id']}" for w in fw if w["tags"].get("footway") == "crossing"], p, j, tags, fw))
    for w in osm["ways"]:
        if w["id"] in used_ways or w["tags"].get("footway") != "crossing":
            continue
        for j, p in roads.hits(LineString(w["pts"])):
            if in_scope(p):
                cands.append((f"osm-w{w['id']}", [f"way/{w['id']}"], p, j, w["tags"], [w]))

    for cid, refs, p, j, tags, fw in cands:
        if math.dist(p, ITHAN) < 25:
            continue
        c = snap(roads, j, p)
        d = perp(roads, j, c)
        if fw:
            L = LineString(fw[0]["pts"])
            f = tangent(L, L.project(Point(p)), 3)
            t = tangent(roads.L[j], roads.L[j].project(Point(c)))
            if abs(f[0] * t[1] - f[1] * t[0]) > 0.6:
                d = f
        a, b = span(roads, j, c, d)
        # Extend over a second carriageway when the mapped crossing way spans it.
        if fw and fw[0]["tags"].get("footway") == "crossing":
            L = LineString(fw[0]["pts"])
            others = [(k, q) for k, q in roads.hits(L) if k != j and math.dist(q, c) < 16]
            others = [(k, q) for k, q in others if not any(math.dist(q, o[2]) < 3 for o in cands)]
            if others:
                k, q = others[0]
                v = (q[0] - c[0], q[1] - c[1])
                n_ = math.hypot(*v)
                d = (v[0] / n_, v[1] / n_)
                h1, h2 = half(roads.rows[j]) + 1.5, half(roads.rows[k]) + 1.5
                a, b = (c[0] - d[0] * h1, c[1] - d[1] * h1), (q[0] + d[0] * h2, q[1] + d[1] * h2)
        cr, mk = tags.get("crossing", ""), tags.get("crossing:markings", "")
        obs = seen.get(refs[0], {})
        kind = "traffic_signals" if cr == "traffic_signals" or tags.get("crossing:signals") == "yes" else cr or "unspecified"
        seen_pat = obs.get("pattern", "")
        note = ", ".join(f"{k}={v}" for k, v in tags.items() if k.startswith("crossing") or k == "button_operated") or "highway=crossing with no crossing=* tag"
        basis = "osm"
        if cr == "unmarked" or mk == "no":
            kind, pattern = "unmarked", "none"
        elif mk in ("zebra", "ladder", "lines"):
            pattern = mk
        elif seen_pat in ("zebra", "ladder", "lines"):
            pattern, basis = seen_pat, "aerial"
        elif kind in ("marked", "uncontrolled", "traffic_signals") or mk == "yes":
            pattern, basis = "zebra", "default"
        else:
            pattern, basis = "none", "aerial" if seen_pat == "none" else "default"
        row = add(cid, "osm", kind, pattern, [a, b], j, osm=refs, pattern_basis=basis, note=note + (f". Aerial: {obs['note']}" if obs.get("note") else ""))
        if obs.get("seen_in"):
            row["seen_in"] = obs["seen_in"]
        if math.dist(c, KW(-37.8, -116)) < 6:
            row["drawn_by"] = "church"
            row["pts"] = flat([KW(-37.8, -108.5), KW(-37.8, -125)])

    # Drosdick crosswalks traced earlier.
    for k, (a, b) in enumerate(DROS_X):
        a, b = DW(*a), DW(*b)
        L = math.dist(a, b)
        d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        a2, b2 = (a[0] - d[0] * 1.5, a[1] - d[1] * 1.5), (b[0] + d[0] * 1.5, b[1] + d[1] * 1.5)
        hs = roads.hits(LineString([a2, b2]))
        j = hs[0][0] if hs else roads.nearest(a)[0]
        obs = seen.get(f"drosdick-{k + 1}", {})
        add(f"drosdick-{k + 1}", "site", "marked", "zebra", [a2, b2], j, drawn_by="drosdick", osm=[], seen_in=obs.get("seen_in", ""),
            note="Crosswalk traced for the Drosdick front in scripts/bake_sites.py." + (f" Aerial: {obs['note']}" if obs.get("note") else ""))

    for s in survey.get("crossings", []):
        p = (s["x"], s["z"])
        j = roads.by_id.get(s.get("road"))
        if j is None:
            j = roads.nearest(p)[0]
        c = snap(roads, j, p)
        d = perp(roads, j, c)
        if "dir" in s:
            n_ = math.hypot(*s["dir"])
            d = (s["dir"][0] / n_, s["dir"][1] / n_)
        a, b = (tuple(s["a"]), tuple(s["b"])) if "a" in s else span(roads, j, c, d)
        add(s["id"], "aerial", s.get("type", "marked"), s["pattern"], [a, b], j, osm=[], seen_in=s["seen_in"], note=s["note"])
    return out, skipped


def pairs(f):
    return [(f[i], f[i + 1]) for i in range(0, len(f), 2)]


class Graph:
    def __init__(self):
        self.N, self.E, self.cell = [], {}, defaultdict(list)

    def node(self, p, r=0.6):
        p = r2(p)
        cx, cz = int(p[0] // 2), int(p[1] // 2)
        for i in (-1, 0, 1):
            for k in (-1, 0, 1):
                for n in self.cell.get((cx + i, cz + k), ()):
                    if math.dist(self.N[n], p) <= r:
                        return n
        self.N.append(p)
        self.cell[(cx, cz)].append(len(self.N) - 1)
        return len(self.N) - 1

    def edge(self, a, b, kind="walk", w=1.0):
        if a != b:
            k = (min(a, b), max(a, b))
            if k not in self.E or kind == "cross":
                self.E[k] = (kind, w)

    def adj(self):
        A = defaultdict(list)
        for (a, b), (kind, w) in self.E.items():
            d = math.dist(self.N[a], self.N[b]) * w
            A[a].append((b, d))
            A[b].append((a, d))
        return A

    def comps(self):
        A, comp, k = self.adj(), {}, 0
        for s in range(len(self.N)):
            if s in comp or s not in A:
                continue
            comp[s] = k
            st = [s]
            while st:
                for v, _ in A[st.pop()]:
                    if v not in comp:
                        comp[v] = k
                        st.append(v)
            k += 1
        return comp


def dijkstra(A, src, goal=None, limit=1e18):
    D, prev, pq = {src: 0.0}, {}, [(0.0, src)]
    while pq:
        d, u = heapq.heappop(pq)
        if u == goal:
            break
        if d > D[u]:
            continue
        for v, w in A.get(u, ()):
            nd = d + w
            if nd < D.get(v, 1e18) and nd <= limit:
                D[v] = nd
                prev[v] = u
                heapq.heappush(pq, (nd, v))
    return D, prev


def site_polys(sites):
    out = {}
    for s in sites["sites"]:
        ox, oz, c, sn = s["frame"]
        W = lambda u, v: (ox + u * c + v * sn, oz + u * sn - v * c)
        out[s["name"]] = Polygon([W(*p) for p in pairs(s["zone"])]).buffer(0)
    return out


def build_graph(C, roads, osm, survey, crossings, sites):
    G = Graph()
    zones = site_polys(sites)
    clean = unary_union([zones[k] for k in ("drosdick", "church") if k in zones])
    B = [Polygon(xy(b["footprint"])).buffer(0) if len(b.get("footprint") or []) >= 3 else Polygon() for b in C["buildings"]]
    inner = [g.buffer(-0.75) for g in B]
    core = [g.buffer(-2.0) for g in inner]
    BT = STRtree(inner)

    def through(seg, strict=True):
        for i in BT.query(seg, predicate="intersects"):
            if strict:
                if seg.intersection(inner[i]).length > 0.8:
                    return True
            elif not core[i].is_empty and seg.intersection(core[i]).length > 1.5:
                return True
        return False

    # 1. Walkways.
    walks = []
    have = set()
    for p in C["paths"]:
        if len(p["pts"]) >= 2:
            walks.append(LineString(xy(p["pts"])))
            have.add(p["id"])
    raw = json.loads((DATA / "raw" / "villanova_osm.json").read_text())
    skip = {691286372, 724633806, 864840014, 864840015, 24007129, 27925527, 23113542, 769761457}
    for p in raw["paths"]:
        if p["id"] in skip or len(p["pts"]) < 2:
            continue
        L = LineString([tuple(q[:2]) for q in p["pts"]])
        if "church" in zones and L.intersects(zones["church"]):
            walks += [g for g in parts(L.intersection(zones["church"])) if g.geom_type == "LineString"]
        have.add(p["id"])
    old = defaultdict(list)
    for p in C["paths"]:
        if len(p["pts"]) >= 2:
            old[p["id"]].append(LineString(xy(p["pts"])))
    # Extra walks stay near drawn paths and roads.
    known = unary_union([L.buffer(12, quad_segs=2) for L in roads.L] + [w.buffer(12, quad_segs=2) for w in walks])
    for w in osm["walks"]:
        if w["id"] in skip or w["tags"].get("footway") == "crossing":
            continue
        L = LineString(w["pts"]).intersection(box(-724, -1195, 858, 943)).difference(clean)
        if w["id"] not in old:
            L = L.intersection(known)
        if w["id"] in old:  # keep only the stretch the older extract lacks
            L = L.difference(unary_union(old[w["id"]]).buffer(1.0))
        walks += [g for g in parts(L) if g.geom_type == "LineString"]
    for pl in C.get("plazas") or []:
        if pl["id"] != 29007678 and len(pl["footprint"]) >= 3:
            walks.append(LineString(xy(pl["footprint"])))
    walks += [LineString([DW(*q) for q in w]) for w in DROS_WALKS]
    walks += [LineString([KW(*q) for q in w]) for w in CHURCH_WALKS]
    walks += [LineString(w["pts"]) for w in survey.get("walks", [])]
    walks += [LineString(w) for w in ITHAN_LINKS]

    barrier = unary_union([L.buffer(CLEAR + 0.3, quad_segs=3) for L in roads.L])
    cores = unary_union([g for g in core if not g.is_empty])
    cut = unary_union([barrier, cores])
    net = unary_union([w for w in walks if w.length > 0.2]).difference(cut)

    def lay(pts, kind="walk", w=1.0, check=True):
        L = LineString(pts)
        if L.length < 0.3:
            return []
        co = list((L.simplify(0.3) if check else L).segmentize(STEP).coords)
        ids = [G.node(q) for q in co]
        for a, b in zip(ids, ids[1:]):
            if a != b and (not check or roads.clear(LineString([G.N[a], G.N[b]])) and not through(LineString([G.N[a], G.N[b]]), False)):
                G.edge(a, b, kind, w)
        return ids

    for g in sorted((g for g in parts(net) if g.geom_type == "LineString"), key=lambda g: (round(g.coords[0][0], 2), round(g.coords[0][1], 2))):
        lay(g.coords)

    # 2. Crossings.
    ends = []
    for x in crossings:
        pts = pairs(x["pts"])
        ids = lay(pts, "cross", 1.0, check=False)
        if ids:
            ends += [ids[0], ids[-1]]
        x["_ids"] = ids
    G.deck = set()
    for st in BRIDGE_STAIRS:
        ids = lay([KW(*q) for q in st], "cross", 1.0, check=False)
        ends.append(ids[-1])
        G.deck.update(ids[:-1])
    # Raised decks and underpasses join the ground network only at their ends.
    for x in crossings:
        if x["type"] in ("bridge", "underpass"):
            G.deck.update(x["_ids"][1:-1])

    def ok(a, b, strict=True):
        seg = LineString([G.N[a], G.N[b]])
        return roads.clear(seg) and not through(seg, strict)

    def tree():
        return STRtree([Point(p) for p in G.N])

    def link_ends(radius, only=None, per=3, strict=True):
        T, A = tree(), G.adj()
        todo = only if only is not None else [n for n in range(len(G.N)) if len(A.get(n, ())) <= 1]
        for n in todo:
            D, _ = dijkstra(A, n, limit=radius * 4 + 20)
            near = sorted((math.dist(G.N[n], G.N[m]), int(m)) for m in T.query(Point(G.N[n]), predicate="dwithin", distance=radius))
            k = 0
            for d, m in near:
                if m == n or m in D or not A.get(m) or m in G.deck:
                    continue
                if ok(n, m, strict):
                    G.edge(n, m)
                    A[n].append((m, d))
                    A[m].append((n, d))
                    D[m] = d
                    for v, dd in dijkstra(A, m, limit=radius * 2)[0].items():
                        D.setdefault(v, dd)
                    k += 1
                    if k >= per:
                        break

    link_ends(LINK, ends, 3)
    link_ends(LINK)
    return G, B, inner, core, through, ok, link_ends, ends, lay


def roadside(C, roads, osm, G, B, lay, ok, link_ends, ends):
    """Edges beside campus drives, used only where no mapped walkway reaches."""
    named = unary_union([B[i].buffer(90) for i, b in enumerate(C["buildings"]) if b.get("name")])
    tags = osm["road_tags"]
    surf = unary_union([L.buffer(half(r) + 0.9, quad_segs=3) for r, L in zip(roads.rows, roads.L)])
    rings = []
    for g in parts(surf):
        rings += [LineString(g.exterior.coords)] + [LineString(h.coords) for h in g.interiors]
    allow = []
    for r, L in zip(roads.rows, roads.L):
        t = tags.get(str(r["id"]), {})
        if r["cls"] in ("service", "unclassified") and t.get("service") != "parking_aisle" and "tunnel" not in t and "bridge" not in t:
            allow.append(L.buffer(half(r) + 2.0))
        elif t.get("foot") == "yes" or t.get("sidewalk") == "yes":
            allow.append(L.buffer(half(r) + 2.0))
    zone = unary_union(allow).intersection(named).difference(unary_union([g.buffer(0.3) for g in B if not g.is_empty]))
    first = len(G.N)
    for ring in rings:
        for g in parts(ring.intersection(zone)):
            if g.geom_type == "LineString" and g.length > 4:
                lay(g.coords, "side", SIDE_W)
    T = STRtree([Point(p) for p in G.N])
    A = G.adj()
    side = set(range(first, len(G.N)))
    # Tie walkway nodes to the nearest roadside node on the same side.
    for n in range(first):
        if not A.get(n) or n in G.deck:
            continue
        near = sorted((math.dist(G.N[n], G.N[m]), int(m)) for m in T.query(Point(G.N[n]), predicate="dwithin", distance=12 if n in ends else 7) if int(m) in side and A.get(int(m)))
        for d, m in near[:4]:
            if ok(n, m):
                G.edge(n, m, "side", SIDE_W)
                break
    link_ends(6, [n for n in sorted(side) if len(A.get(n, ())) == 1], 1)
    return side


DOORS = {"St. Thomas of Villanova Church": KW(-1.0, -30.7), "Drosdick Hall": DW(41, 20)}
ROOT_BUILDING = "Tolentine Hall"


def attach(G, B, through, roads, allowed, i, reach, prefer=None):
    """Nearest allowed node reachable from building i without crossing a road."""
    g = B[i]
    if g.is_empty:
        return None
    shell = max(parts(g), key=lambda q: q.area).exterior
    near = []
    for m in G._T.query(g, predicate="dwithin", distance=reach):
        m = int(m)
        if m not in allowed:
            continue
        d = g.distance(Point(G.N[m]))
        cost = d + (prefer(m) if prefer else 0.0)
        near.append((cost, d, m))
    near.sort()
    for _, d, m in near[:80]:
        if d < 0.5:
            return m
        q = shell.interpolate(shell.project(Point(G.N[m])))
        seg = LineString([(q.x, q.y), G.N[m]])
        if roads.clear(seg, 0.2) and not through(seg):
            return m
    return None


def build(C, osm, survey, sites):
    roads = Roads(C["roads"])
    crossings, skipped = build_crossings(C, roads, osm, survey)
    G, B, inner, core, through, ok, link_ends, ends, lay = build_graph(C, roads, osm, survey, crossings, sites)
    ends = set(ends)
    side = roadside(C, roads, osm, G, B, lay, ok, link_ends, ends)
    G._T = STRtree([Point(p) for p in G.N])
    comp = G.comps()
    A = G.adj()
    names = [b.get("name") or "" for b in C["buildings"]]
    named = [i for i, n in enumerate(names) if n]
    root = names.index(ROOT_BUILDING)
    score = defaultdict(int)
    for m in G._T.query(B[root], predicate="dwithin", distance=30):
        if int(m) in comp:
            score[comp[int(m)]] += 1
    main = max(sorted(score), key=lambda k: score[k])
    live = {n for n, k in comp.items() if k == main}
    deck = {n for x in crossings if x["type"] in ("bridge", "underpass") for n in x["_ids"][1:-1]} | G.deck
    mid = {n for x in crossings for n in x["_ids"][1:-1]} | deck
    usable = live - mid
    prefer = lambda m: 12.0 if m in side else 0.0

    hubs, lost = {}, []
    for i in named:
        if names[i] in DOORS:
            hubs[i] = min(sorted(usable), key=lambda m: math.dist(G.N[m], DOORS[names[i]]))
            continue
        m = attach(G, B, through, roads, usable, i, 45, prefer)
        if m is None:
            lost.append(i)
        else:
            hubs[i] = m

    # Keep only the roadside stretches that routes between buildings use.
    keep = {k for k, (kind, _) in G.E.items() if kind != "side"}
    targets = sorted(set(hubs.values()))
    for s in targets:
        D, prev = dijkstra(A, s)
        for t in targets:
            if t <= s:
                continue
            n = t
            while n != s:
                p = prev[n]
                keep.add((min(n, p), max(n, p)))
                n = p
    # Keep every reachable crossing joined to the network.
    D, prev = dijkstra(A, hubs[root])
    for x in crossings:
        for n in x["_ids"][:1]:
            while n in prev:
                p = prev[n]
                keep.add((min(n, p), max(n, p)))
                n = p
    # Pruning can strand walkway islands that hung off an unused roadside link.
    E = {k: v for k, v in G.E.items() if k in keep and k[0] in live}
    G.E = E
    comp2 = G.comps()
    k2 = comp2[hubs[root]]
    G.E = {k: v for k, v in G.E.items() if comp2[k[0]] == k2}
    used = sorted({n for k in G.E for n in k})
    usable2 = set(used) - mid

    for i in range(len(names)):
        if i in hubs:
            continue
        if i not in lost:
            m = attach(G, B, through, roads, usable2, i, 45, prefer)
            if m is not None:
                hubs[i] = m
                continue
        # No legal way in: anchor on the nearest reachable node (listed in "unreached").
        b = C["buildings"][i]
        hubs[i] = min(sorted(usable2), key=lambda m: math.dist(G.N[m], (b["cx"], b["cz"])))

    idx = {n: j for j, n in enumerate(used)}
    edges = []
    side_m = 0.0
    for (a, b), (kind, w) in sorted(G.E.items()):
        d = math.dist(G.N[a], G.N[b])
        if kind == "side":
            side_m += d
        edges.append({"a": idx[a], "b": idx[b], "cm": max(1, round(d * 100 * w))})
    graph = {"nodes": [t for n in used for t in G.N[n]], "edges": edges, "building_nodes": [idx[hubs[i]] for i in range(len(names))]}
    for x in crossings:
        ids = x.pop("_ids")
        x["in_graph"] = bool(ids) and ids[0] in idx
    unreached = [{"building": names[i], "hub_gap_m": round(B[i].distance(Point(G.N[hubs[i]])), 1),
                  "why": survey.get("unreached", {}).get(names[i], "No mapped crossing connects this building's side of the road to the main walk network.")} for i in lost]
    return graph, crossings, skipped, unreached, side_m


def main():
    C = json.loads(CAMPUS.read_text())
    osm = json.loads(OSM.read_text())
    survey = json.loads(SURVEY.read_text())
    sites = json.loads((DATA / "sites.json").read_text())
    graph, crossings, skipped, unreached, side_m = build(C, osm, survey, sites)
    C["graph"] = graph
    CAMPUS.write_text(json.dumps(C, separators=(",", ":")))
    OUT.write_text(json.dumps({
        "about": "Mapped road crossings. The walk graph in campus.min.json crosses road centrelines only along these lines.",
        "scope_m": SCOPE_M, "crossings": crossings, "skipped": skipped, "unreached": unreached,
        "roadside_m": round(side_m)}, indent=None, separators=(",", ":")))
    print(f"crossings={len(crossings)} nodes={len(graph['nodes']) // 2} edges={len(graph['edges'])} roadside={side_m:.0f}m unreached={len(unreached)}")
    for u in unreached:
        print("  unreached", u["building"], u["hub_gap_m"])


if __name__ == "__main__":
    main()
