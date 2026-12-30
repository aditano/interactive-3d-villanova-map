"""Keep parked cars on asphalt.

OSM way 599866496 (mapped 2018) is the lot that stood beside Drosdick Hall
before its 2024 rebuild. bake_geometry.py skipped it, but bake_fix6.py
regenerated lots and cars from every props.parking entry. The Drosdick site
in data/sites.json already traces the current lot and parks its own cars
(props.site_cars), so the stale lot and its generic cars are removed.
"""
import math

from shapely.geometry import Point, Polygon
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely.strtree import STRtree

ASPHALT_KINDS = {"lot", "drive"}
SITE_ASPHALT = {46}
SITE_PAINT = {51, 80, 81}  # markings painted over asphalt
STALE_LOT = [(-206.8, -6.95), (-205.21, -1.67), (-193.07, 9.77), (-179.45, -1.47), (-177.15, -3.36),
             (-155.76, -23.47), (-133.57, -47.34), (-151.78, -58.09), (-167.3, -41.18), (-186.11, -22.87),
             (-202.73, -8.94)]
HALF_L, HALF_W = 2.1, 0.9
MIN_COVER = 0.8


def xy(fp):
    return [(p["x"], p["z"]) for p in fp]


def pairs(f):
    return list(zip(f[::2], f[1::2]))


def poly(ring):
    return Polygon(ring).buffer(0) if len(ring) >= 3 else Polygon()


def to_world(frame, ring):
    ox, oz, c, s = frame
    return [(ox + u * c + v * s, oz + u * s - v * c) for u, v in ring]


def layer(site, L):
    V, I = to_world(site["frame"], pairs(L["v"])), L["i"]
    return unary_union([Polygon([V[I[k]], V[I[k + 1]], V[I[k + 2]]]).buffer(0.02, join_style=2)
                        for k in range(0, len(I), 3)])


def car_box(c):
    x, z, yaw = c[:3]
    dx, dz = math.sin(yaw), math.cos(yaw)
    return Polygon([(x + dx * i * HALF_L - dz * j * HALF_W, z + dz * i * HALF_L + dx * j * HALF_W)
                    for i, j in ((1, 1), (1, -1), (-1, -1), (-1, 1))])


def asphalt(C, S, near=None):
    """Visible asphalt, following paint order: campus surfaces, then site layers."""
    near = prep(near) if near is not None else None
    hit = lambda g: not g.is_empty and (near is None or near.intersects(g))
    G, run = Polygon(), []
    for s in C.get("surfaces", []):
        if s["kind"] == "brickring":
            continue
        g = poly(xy(s["footprint"]))
        if not hit(g):
            continue
        if s["kind"] in ASPHALT_KINDS:
            run.append(g)
        elif run or not G.is_empty:
            G = unary_union([G, *run]).difference(g)
            run = []
    G = unary_union([G, *run])
    for site in S.get("sites", []):
        if not hit(poly(to_world(site["frame"], pairs(site["zone"])))):
            continue
        for L in site["layers"]:
            if L["m"] in SITE_PAINT:
                continue
            g = layer(site, L)
            G = G.union(g) if L["m"] in SITE_ASPHALT else G.difference(g)
    return G


def misplaced(C, S, cars):
    """Cars whose centre is off asphalt or whose body hangs well over the edge."""
    if not cars:
        return []
    boxes = [car_box(c) for c in cars]
    G = asphalt(C, S, unary_union([b.buffer(1) for b in boxes]))
    parts = list(getattr(G, "geoms", [G]))
    tree, whole = STRtree(parts), prep(G)
    bad = []
    for c, b in zip(cars, boxes):
        if whole.contains(b):
            continue
        if not whole.contains(Point(c[0], c[1])) or \
                sum(parts[i].intersection(b).area for i in tree.query(b)) < MIN_COVER * b.area:
            bad.append(c)
    return bad


def is_stale(ring):
    old, g = Polygon(STALE_LOT), poly(ring)
    return g.area > 0 and g.intersection(old).area > 0.8 * max(g.area, old.area)


def bake(D):
    C, PR, S = D["campus.min"], D["props"], D["sites"]
    PR["parking"] = [p for p in PR["parking"] if not is_stale(p["ring"])]
    C["surfaces"] = [s for s in C["surfaces"] if not (s["kind"] == "lot" and is_stale(xy(s["footprint"])))]

    # Inside the traced Drosdick grounds only props.site_cars belong.
    gone = prep(unary_union([Polygon(STALE_LOT)] + [poly(to_world(s["frame"], pairs(s["zone"])))
                                                    for s in S["sites"] if s["name"] == "drosdick"]))
    keep = lambda c: not gone.contains(Point(c[0], c[1]))
    PR["cars"] = [c for c in PR["cars"] if keep(c)]
    # The aerial bake restores the cars it removed when it reruns.
    undo = PR.get("fix8_undo")
    if undo and "removed" in undo:
        undo["removed"] = [r for r in undo["removed"] if keep(r[1])]
    PR["sources"]["fix8_parking"] = (
        "scripts/fix8_sites/parking.py: removed the 2018 OSM lot (way/599866496) beside Drosdick Hall and its "
        "cars. The lot traced from aerial imagery in data/sites.json replaces it.")
