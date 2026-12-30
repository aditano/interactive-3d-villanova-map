"""fix8: Wildcat Path, from S Ithan Ave to SEPTA Villanova station.

Centreline and width traced on the DVRPC 2025 ortho; details from dated photos
(see ledger/wildcat.md). Builds a "wildcat_path" entry in sites.json, realigns
OSM way 23113541 and its walk-graph nodes, and publishes the place for the UI.
"""
import copy
import math

from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import substring, unary_union

from bake_sites import BRICK, CONCRETE, PAVERS, Frame, Site, along, band, curve, flat, obox, soft, xy

NAME = "wildcat_path"
WAY = 23113541
CROSSING = "aer-s-ithan-south"
WIDTH, BORDER = 2.6, 0.3
# North (station lot) to south (S Ithan Ave curb).
LINE = [(-23.46, 248.25), (-9.53, 275.94), (10.53, 316.23), (28.32, 352.05), (43.49, 383.61), (58.52, 414.11)]
NOOK = [(40.32, 374.0), (42.71, 373.91), (45.52, 375.84), (47.59, 381.52), (48.46, 387.81), (47.74, 389.3)]
OLD_SOUTH, OLD_NORTH = (61.98, 419.28), (-24.3, 249.82)  # OSM way 23113541

GRAVEL, TACTILE = 81, 80
METAL, YELLOW, AMBER, BLUE, WHITE, BLACK, CABINET, CONC = 13, 82, 85, 86, 87, 88, 43, 4

# Local frame: origin at the south end, +v uphill (NNW), +u to the east.
_d = (LINE[0][0] - LINE[-1][0], LINE[0][1] - LINE[-1][1])
F = Frame(LINE[-1][0], LINE[-1][1], math.degrees(math.atan2(_d[0], -_d[1])))
F.c, F.s = round(F.c, 6), round(F.s, 6)
CL = LineString([F.l(*p) for p in reversed(LINE)])
LEN = CL.length

PLACE = {'id': 'wildcat-path',
 'name': 'Wildcat Path',
 'kind': 'Path',
 'aliases': ['The Wildcat Path', 'Aldwyn Path', 'Memorial Pathway'],
 'summary': 'Wildcat Path is the tree-lined pedestrian walk that links the South Campus residence halls to '
            'the rest of Villanova. It runs about 185 m (600 ft) uphill from South Ithan Avenue, across from '
            'Stanford Hall, through the wooded Aldwyn Triangle to the SEPTA Villanova station, where the '
            'pedestrian bridge carries on over Lancaster Avenue to St. Thomas of Villanova Church. Known in '
            '2005 as the Aldwyn Path, when a renovation was under way, it was later called the Memorial '
            'Pathway; the name Wildcat Path was in use by 2013. Its asphalt was replaced with brick pavers '
            'in 2023.',
 'details': [['Length', 'About 185 m (600 ft)'],
             ['Width', 'About 2.6 m (8.5 ft)'],
             ['Connects', 'South Campus at S Ithan Ave to SEPTA Villanova station'],
             ['Surface', 'Brick pavers with gray borders'],
             ['Repaved', '2023'],
             ['Formerly', 'Aldwyn Path (2005), Memorial Pathway (2009)']],
 'sources': [{'label': 'Villanova University: transportation and parking',
              'url': 'https://www.villanova.edu/university/offcampus/information-for-undergraduates/transportation-parking.html'},
             {'label': 'Villanova campus map (2024)',
              'url': 'https://www.villanova.edu/content/dam/villanova/conferenceservices/documents/Campus%20Map%20and%20Directions%202024.pdf'},
             {'label': 'The Villanovan (2022)',
              'url': 'https://villanovan.com/21076/opinion/wildcat-path-convenient-or-chancy/'},
             {'label': 'The Villanovan (2023)',
              'url': 'https://villanovan.com/23317/opinion/pros-cons-of-grubhub-in-dining-halls/'},
             {'label': 'The Villanovan (2005)',
              'url': 'https://villanovan.com/15896/uncategorized/outgoing-executive-staff-remembered/'},
             {'label': 'The Villanovan (2009)',
              'url': 'https://villanovan.com/10886/uncategorized/villanova-mythbusters/'},
             {'label': 'OpenStreetMap way 23113541', 'url': 'https://www.openstreetmap.org/way/23113541'}],
 'line': [[-23.46, 248.25],
          [-9.53, 275.94],
          [10.53, 316.23],
          [28.32, 352.05],
          [43.49, 383.61],
          [58.52, 414.11]],
 'label': [17.5, 330.3],
 'route_to': 'Good Counsel Hall'}

# (v, side) of lamp posts; the first is the lantern seen in Sep 2024 Street View.
LAMPS = [(18, -1), (50, 1), (82, -1), (114, 1), (146, -1), (178, 1)]
BANNERS = {50, 114, 178}
# (v, offset from centreline) of benches; negative is west.
BENCHES = [(35.0, 2.6), (46.0, -2.2), (144.0, -2.2), (169.0, -2.3)]
TREES = [(-4.6, 10.5, 3.0, 6.5), (-13.5, 15.5, 2.4, 7.5), (-7.5, 38, 4.5, 12), (-7.0, 58, 4.8, 13),
         (7.5, 12, 4.2, 11), (9.0, 30, 4.0, 10.5), (-6.5, 104, 4.8, 13), (-6.0, 118, 4.5, 12),
         (-21, 22, 3.2, 8), (-21, 33, 3.2, 8), (-21, 44, 3.2, 8), (-21, 55, 3.2, 8)]

GLYPHS = {
    "W": "10001 10001 10101 10101 01010", "I": "111 010 010 010 111", "L": "100 100 100 100 111",
    "D": "110 101 101 101 110", "C": "111 100 100 100 111", "A": "010 101 111 101 101",
    "T": "111 010 010 010 010", "P": "110 101 110 100 100", "H": "101 101 111 101 101", " ": "0 0 0 0 0",
}


def at(v, off=0.0):
    """Point `off` metres east of the centreline at distance v from the south end."""
    (u, w), (du, dv) = along(CL, max(0.0, min(LEN, v)))
    ext = v - max(0.0, min(LEN, v))
    return (u + du * ext + dv * off, w + dv * ext - du * off)


def strip(v0, v1, a, b):
    n = max(1, int(math.ceil((v1 - v0) / 4)))
    vs = [v0 + (v1 - v0) * i / n for i in range(n + 1)]
    return Polygon([at(v, a) for v in vs] + [at(v, b) for v in reversed(vs)]).buffer(0)


def oval(v, off, rv, ru):
    u, w = at(v, off)
    return affinity.scale(Point(u, w).buffer(1, quad_segs=5), ru, rv)


def lettering(S, text, u, v, y, px):
    cols = [GLYPHS[ch].split() for ch in text]
    total = sum(len(g[0]) + 1 for g in cols) - 1
    x0 = u - total * px / 2
    for g in cols:
        for r, row in enumerate(g):
            k = 0
            while k < len(row):
                if row[k] == "1":
                    j = k
                    while j < len(row) and row[j] == "1":
                        j += 1
                    top = y + (2.5 - r) * px
                    S.box(x0 + (k + j) / 2 * px, v, (j - k) / 2 * px, 0.03, top - px, top, BLUE)
                    k = j
                else:
                    k += 1
        x0 += (len(g[0]) + 1) * px


def road_geom(C):
    out = []
    for r in C["roads"]:
        if len(r["pts"]) < 2:
            continue
        ln = LineString([F.l(*p) for p in xy(r["pts"])])
        if ln.distance(CL) < 30:
            out.append(ln.buffer(max(2.0, min(7.0, r["w"] / 2))))
    return unary_union(out)


def lot_geom(C):
    out = []
    for s in C.get("surfaces") or []:
        if s.get("kind") == "lot":
            g = Polygon([F.l(*p) for p in xy(s["footprint"])]).buffer(0)
            if g.distance(CL) < 10:
                out.append(g)
    return unary_union(out) if out else Polygon()


def edge_v(road, u, start=6.0):
    """v of the near road edge below (u, start)."""
    hit = LineString([(u, start), (u, -20)]).intersection(road)
    return hit.bounds[3] if not hit.is_empty else -2.4


def build(C):
    road, lot = road_geom(C), lot_geom(C)
    zone = box(-14, -8, 14, LEN + 6)
    S = Site(NAME, F, zone)
    half = WIDTH / 2
    curb_v = edge_v(road, 0.0)
    apron_top = 5.0

    run = substring(CL, apron_top, LEN)
    run = LineString(list(run.coords) + [at(LEN + 3)])
    outer = band(run, WIDTH).difference(lot)
    inner = band(run, WIDTH - 2 * BORDER).difference(lot)
    # Tie the north end into the lot corner and the path toward the bridge.
    link = unary_union([Point(at(LEN - 1)).buffer(half), Point(F.l(*OLD_NORTH)).buffer(1.1),
                        Point(at(LEN + 1.5)).buffer(half)]).convex_hull.difference(lot)
    outer = unary_union([outer, link])

    nook_pts = [F.l(*p) for p in NOOK]
    arc = curve(nook_pts, 1.0)
    nook = Polygon([(0.5, nook_pts[0][1])] + list(arc.coords) + [(0.5, nook_pts[-1][1])]).buffer(0)
    pads = unary_union([obox(at(v, o), (0, 1), 1.2, 0.9) for v, o in BENCHES[1:]])

    # Concrete apron flaring to the curb, with a tactile warning pad.
    apron = Polygon([(-half, apron_top), (half, apron_top), (half, 0.5), (half + 0.7, curb_v - 1),
                     (-half - 0.7, curb_v - 1), (-half, 0.5)]).difference(road)
    pad = strip(curb_v - 1, curb_v + 0.9, -1.0, 1.0).intersection(road.buffer(0.75)).difference(road.buffer(0.15))

    def verge(u0, u1, d0, d1):
        us = [u0 + (u1 - u0) * i / 8 for i in range(9)]
        return Polygon([(u, edge_v(road, u) + d0) for u in us] + [(u, edge_v(road, u) + d1) for u in reversed(us)])

    gravel = unary_union([verge(-6.5, -1.5, 0.5, 1.5), verge(5.5, 13.5, 0.5, 2.0)]).difference(apron)
    hard = unary_union([outer, nook, pads, apron, gravel])

    beds = [
        (soft(unary_union([verge(-7, -0.5, 1.2, 4.5), oval(2.5, -4.0, 3.5, 3.6), oval(6.5, -3.6, 5.0, 2.8)]), 1.0)
         .difference(verge(-12, 0, -2, 1.5)), 0.8, (0, 1, 3, 0)),
        (soft(unary_union([verge(0.5, 5.5, 0.3, 4.5), oval(2.5, 3.4, 3.5, 2.8), oval(6.5, 3.2, 4.0, 2.2)]), 1.0)
         .difference(verge(0, 12, -2, 0.6)), 0.5, (0, 1, 3)),
        (nook.buffer(1.6).intersection(oval(36, 1.0, 11.5, 7.5)), 0.7, (0, 1, 2, 3)),
        (oval(46, -3.0, 5.5, 1.8), 0.8, (0, 1, 3)),
        (oval(144, -3.0, 6.0, 1.8), 0.8, (0, 1, 2)),
        (oval(172, -3.2, 7.0, 2.0), 0.7, (0, 1, 3)),
        (oval(174, 3.0, 5.0, 1.7), 0.7, (0, 1)),
    ]
    for g, dens, kinds in beds:
        S.bed(g.difference(hard).difference(lot.buffer(0.3)).buffer(0), dens, kinds, (0.3, 0.55))

    S.paint(GRAVEL, gravel)
    S.paint(CONCRETE, unary_union([outer, pads, apron]))
    S.paint(PAVERS, nook.difference(outer))
    S.paint(BRICK, inner)
    S.paint(TACTILE, pad)

    # Roadside curb either side of the ramp; the path itself has flush borders.
    for u0, u1 in ((-12, -2.2), (2.2, 12)):
        S.curbs.append(flat([(u, edge_v(road, u) + 0.1) for u in [u0 + (u1 - u0) * i / 4 for i in range(5)]]))

    # Lamps on raised concrete bases.
    banners = []
    for v, side in LAMPS:
        u, w = at(v, side * 2.5)
        S.lamps.append(S.pt((u, w)))
        S.box(u, w, 0.2, 0.2, 0, 0.45, CONC)
        if v in BANNERS:
            banners.append([round(u, 2), round(w, 2)])

    # Name blade on the west side of the entrance.
    u, w = (round(t, 2) for t in at(4.0, -2.4))
    S.box(u, w, 0.04, 0.04, 0, 2.4, METAL)
    S.box(u, w, 1.04, 0.02, 2.39, 2.69, WHITE)
    lettering(S, "WILDCAT PATH", u, w, 2.54, 0.04)

    # Pedestrian crossing sign with amber beacon and arrow plaque.
    u = -2.6
    w = edge_v(road, u) + 0.8
    S.box(u, w, 0.25, 0.25, 0, 0.15, CONC)
    S.box(u, w, 0.06, 0.06, 0, 3.5, BLACK)
    for i in range(18):
        hw = 0.025 + 0.05 * (8.5 - abs(i - 8.5))
        S.box(u, w, hw, 0.08, 2.85 + i * 0.05, 2.90 + i * 0.05, YELLOW)
    S.box(u, w, 0.05, 0.09, 3.5, 3.6, BLACK)
    S.box(u, w, 0.06, 0.09, 3.25, 3.48, BLACK)
    S.box(u - 0.07, w, 0.03, 0.09, 3.05, 3.25, BLACK)
    S.box(u + 0.07, w, 0.03, 0.09, 3.05, 3.25, BLACK)
    S.box(u, w, 0.3, 0.1, 2.66, 2.8, BLACK)
    for k in (-0.2, 0.2):
        S.box(u + k, w, 0.07, 0.11, 2.69, 2.77, AMBER)
    S.box(u, w, 0.25, 0.08, 2.2, 2.55, YELLOW)
    S.box(u, w, 0.15, 0.09, 2.35, 2.4, BLACK)
    S.box(u + 0.1, w, 0.03, 0.09, 2.28, 2.47, BLACK)
    S.box(u, w, 0.2, 0.12, 0.9, 1.6, BLACK)

    # Blue sign board east of the entrance.
    u, w = at(6.5, 4.2)
    for k in (-0.55, 0.55):
        S.box(u + k, w, 0.07, 0.07, 0, 2.0, BLUE)
    S.box(u, w, 0.5, 0.05, 0.8, 1.95, BLUE)
    S.box(u, w, 0.68, 0.1, 2.0, 2.08, BLUE)

    # Utility cabinet on the west lawn.
    u, w = at(17, -9)
    S.box(u, w, 0.6, 0.45, 0, 1.2, CABINET)

    # Blue-light emergency phone.
    u, w = at(60, -2.3)
    S.box(u, w, 0.14, 0.14, 0, 2.5, BLACK)
    S.box(u, w, 0.15, 0.15, 1.1, 1.7, BLUE)
    S.box(u, w, 0.12, 0.12, 2.5, 2.8, BLUE)

    # Short black posts linked by chain along the lawn edge.
    def chain(pts):
        for p in pts:
            S.box(p[0], p[1], 0.07, 0.07, 0, 0.85, BLACK)
        for a, b in zip(pts, pts[1:]):
            n = 12
            for i in range(n):
                t0, t1 = i / n, (i + 1) / n
                sag = 0.72 - 0.22 * math.sin(math.pi * (t0 + t1) / 2)
                m = (a[0] + (b[0] - a[0]) * (t0 + t1) / 2, a[1] + (b[1] - a[1]) * (t0 + t1) / 2)
                S.box(m[0], m[1], abs(b[0] - a[0]) / n / 2 + 0.015, abs(b[1] - a[1]) / n / 2 + 0.015,
                      sag - 0.02, sag + 0.02, BLACK)
    chain([(u, edge_v(road, u) + 1.7) for u in (-3.8, -6.6, -9.4, -12.2)])
    chain([(u, edge_v(road, u) + 2.3) for u in (3.4, 6.4, 9.4, 12.4)])

    for v, o in ((8.5, -1.9), (38.5, 2.6)):
        S.bins.append(S.pt(at(v, o)))
    for t in TREES:
        S.tree(*t)

    S.extra = {"signals": [], "banners": banners,
               "path": {"name": "Wildcat Path", "osm": f"way/{WAY}", "width": WIDTH,
                        "line": flat(CL.coords), "crossing": CROSSING}}
    return S


def snap_graph(C, X):
    """Move walk-graph nodes of the old OSM line onto the traced centreline."""
    G = C["graph"]
    N = G["nodes"]
    line, old = LineString(LINE), LineString([OLD_SOUTH, OLD_NORTH])
    fixed = [tuple(x["pts"][:2]) for x in X] + [tuple(x["pts"][-2:]) for x in X] + [OLD_NORTH]
    hubs = set(G.get("building_nodes") or [])
    moved = {}
    for i in range(len(N) // 2):
        p = (N[2 * i], N[2 * i + 1])
        if i in hubs or not (-30 < p[0] < 65 and 245 < p[1] < 420):
            continue
        P = Point(p)
        s = line.project(P)
        if s < 4 or s > line.length - 1 or min(old.distance(P), line.distance(P)) > 0.6:
            continue
        if any(math.dist(p, q) < 0.05 for q in fixed):
            continue
        q = line.interpolate(s)
        q = (round(q.x, 2), round(q.y, 2))
        if math.dist(p, q) > 0.03:
            moved[i] = p
            N[2 * i], N[2 * i + 1] = q
    pos = lambda i: (N[2 * i], N[2 * i + 1])
    for e in G["edges"]:
        a, b = e["a"], e["b"]
        if a in moved or b in moved:
            before = math.dist(moved.get(a, pos(a)), moved.get(b, pos(b)))
            k = e["cm"] / (before * 100) if before > 0.1 else 1.0
            e["cm"] = max(1, round(math.dist(pos(a), pos(b)) * 100 * k))


def replace_rows(rows, new, inside):
    """Swap this group's rows in place, so rows other groups append later keep their order."""
    out, done = [], False
    for r in rows:
        if not inside(r):
            out.append(r)
        elif not done:
            out += new
            done = True
    return out if done else out + new


def bake(D):
    C, PR, ST = D["campus.min"], D["props"], D["sites"]
    X = (D.get("crossings") or {}).get("crossings", [])
    S = build(C)
    site = S.out()
    sites = ST["sites"]
    idx = next((i for i, s in enumerate(sites) if s.get("name") == NAME), None)
    if idx is None:
        sites.append(site)
    else:
        sites[idx] = site

    def corridor(r, half=13.9):
        u, v = F.l(r[0], r[1])
        return abs(u) < half and 0 < v < LEN

    mine = [tuple(t[:2]) for t in S.trees]
    ST["trees"] = replace_rows(ST.get("trees", []), S.trees, lambda r: tuple(r[:2]) in mine)
    # Keep generated trunks off the paving.
    T = D.get("trees.min")
    if T and "trees" in T:
        T["trees"] = [t for t in T["trees"] if not (corridor(t, 4) and CL.distance(Point(F.l(t[0], t[1]))) < 2.6)]

    # Campus path under the traced paving. geom.blood draws w/2 + 0.2, so 2.0 stays hidden inside it.
    road = road_geom(C)
    pts = [at(edge_v(road, 0.0) + 1.3)] + [F.l(*p) for p in reversed(LINE[:-1])]
    for p in C["paths"]:
        if p.get("id") == WAY:
            p["pts"] = [{"x": a, "z": b} for a, b in (S.pt(q) for q in pts)]
            p["w"] = 2.0
            p["name"] = "Wildcat Path"
    if WAY not in C.setdefault("brick_paths", []):
        C["brick_paths"].append(WAY)

    snap_graph(C, [x for x in X if len(x.get("pts") or []) >= 4])

    benches = []
    for v, o in BENCHES:
        (u, w), (du, dv) = along(CL, v)
        k = -1 if o > 0 else 1
        fx, fz = (dv * F.c - du * F.s) * k, (dv * F.s + du * F.c) * k
        benches.append([*S.pt(at(v, o)), round(math.atan2(fz, -fx), 3)])
    PR["lamps"] = replace_rows(PR.get("lamps", []), S.lamps, lambda r: corridor(r, 6))
    PR["site_bins"] = replace_rows(PR.get("site_bins", []), S.bins, lambda r: corridor(r, 6))
    PR["benches"] = replace_rows(PR.get("benches", []), benches, lambda r: corridor(r, 6))
    # Suppress generated lamps along the corridor.
    keep = flat(F.geom_w(box(-5, -4, 5, LEN + 2)).exterior.coords)
    PR["site_zones"] = replace_rows(PR.get("site_zones", []), [keep], lambda z: z == keep)
    PR.setdefault("sources", {})["wildcat_path"] = (
        "Wildcat Path traced from DVRPC 2025 over OSM way/23113541 (scripts/fix8_sites/wildcat.py); "
        "lamp spacing is illustrative. See docs/refs/fix8_sites_ledger.md.")

    areas = D.setdefault("areas", {})
    areas["places"] = replace_rows(areas.get("places", []), [copy.deepcopy(PLACE)], lambda q: q.get("id") == PLACE["id"])
