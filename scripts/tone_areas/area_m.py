"""Area M (supersedes J): which main-campus ways are roads and which are brick walks.

core_evidence.json holds, for every way between Lancaster Avenue and the rail
line, its OSM tags and the median CIE Lab colour sampled along it on the
DVRPC 2025 orthophoto. Brick reads a* >= 3 with b* <= 1; asphalt and concrete
read a* around 2.
"""
from __future__ import annotations

import csv
import io

from tone_areas.common import *  # noqa: F403

EVIDENCE = json.loads((Path(__file__).parent / "core_evidence.json").read_text())
AUDIT = "docs/audits/core_roads_vs_brick"

SPINE, SPINE_SPLIT, SPINE_WEST = 23557323, (168.08, -94.81), 99000900
OREO = 575595865
OREO_SPURS = tuple(range(98000007, 98000015))
QUAD = 705834186

# Mapped service roads that are brick in the aerial: id -> (width, name).
CONVERT = {
    1060027517: (5.5, "Brick drive east of the church"),
    23557471: (5.4, "Alumni and Corr brick walk"),
    28457794: (5.0, "Austin south brick walk"),
    28807549: (6.0, "Austin to Riley Ellipse brick walk"),
    40532628: (5.0, "Corr north brick link"),
    864844347: (6.0, "Falvey brick walk west"),
}
# Footways that are brick in the aerial, and real widths of wide brick walks.
BRICK_WALKS = {
    705834190: (8.0, "Sullivan courtyard axis, brick in the aerial"),
    705834191: (6.0, "Sullivan courtyard west walk, brick in the aerial"),
    705834197: (5.0, "Link on the Sullivan courtyard walk"),
    705861949: (3.6, "Walk west of Sheehan Hall, brick in the aerial"),
    705834188: (2.4, "Courtyard spur in building shadow, continuous with the brick ring"),
}
WIDEN = {705834187: 6.0, 575595869: 5.0, 575595868: 4.0, 68729677: 4.0, 705834199: 6.0, 575595877: 3.5}

KEEP = {
    23557323: "East of (168, -95) the way is gray and serves the Connelly and Maggitti service side",
    23557344: "Pale drive with parking behind the Monastery to the Tolentine lot",
    23557435: "Pale drive with parked cars from Drosdick to the church circle",
    23557440: "Rail-side drive with parked cars",
    27027909: "Dark asphalt entrance drive from Lancaster Avenue",
    40532673: "Connelly back access with parking stalls",
    575589687: "Connelly back access link",
    575589688: "Connelly drop-off loop, gray paving",
    40532657: "Gray service drive behind Bartley Hall",
    84822486: "Gray service drive east of Vasey Hall",
    599866495: "Sheehan parking loop",
    23557305: "Lower Bartley Lot approach",
    23557307: "Lower Bartley Lot approach",
    104035151: "Lower Bartley Lot drive",
    28807542: "Service stub under construction in the 2025 imagery; left as mapped",
    23557330: "Service stub under construction in the 2025 imagery; left as mapped",
}


def ev(i, note=""):
    e = EVIDENCE["ways"].get(str(i))
    if not e:
        return note
    L, a, b = e["lab"]
    return "; ".join(filter(None, [note, f"OSM {e['tags']}", f"DVRPC 2025 L*={L} a*={a} b*={b}"]))


def eased(seq):
    """Round the kinks of a mapped line without moving its ends."""
    seq = list(seq)
    return list(smooth(seq, 3.0).simplify(0.08).coords) if len(seq) > 2 else seq


def oreo(cx):
    """Brick ring around the Riley Ellipse with the concrete crescent on its south inner edge."""
    ring = cx.path(OREO)
    lawn = poly(xy(ring["pts"])).buffer(-2.6, quad_segs=8).buffer(-1).buffer(1, quad_segs=8)
    cx.brick(OREO)
    for i in OREO_SPURS:
        cx.brick(i)
        cx.path(i)["w"] = 3.2
    cx.drop(cx.surfaces("Riley Ellipse walk") + cx.surfaces("Riley Ellipse brick surround"))
    # The crescent widens to about 7 m at the sculpture and fades out at mid-height.
    south = box(160, -14, 240, 45)
    crescent = lawn.union(affinity.translate(lawn, 0.3, 7.5)).buffer(1.6).intersection(south)
    crescent = crescent.buffer(-0.5).buffer(0.5, quad_segs=8).difference(lawn)
    brick = unary_union([lawn.buffer(5.0, quad_segs=8),
                         crescent.buffer(6.0, quad_segs=8).intersection(box(160, -8, 240, 45))])
    brick = soft(brick, 4).difference(cx.bld.buffer(0.5)).difference(lawn)
    cx.surface("brickpad", brick, "Riley Ellipse brick surround", clear=False)
    cx.surface("over_pave", crescent, "Riley Ellipse concrete crescent", "top", clear=False, min_area=2)
    G = cx.ground("riley_ellipse", lawn.buffer(14).envelope)
    G.curb(lawn)
    edge = Polygon(max(parts(brick), key=lambda p: p.area).exterior).exterior
    feeds = unary_union([way(p).buffer(p["w"] / 2 + 0.6) for p in cx.C["paths"] if p["id"] != OREO and way(p).distance(lawn) < 20]
                        + [surf_geom(s).buffer(0.3) for s in cx.C["surfaces"] if s["kind"] == "brickpad"])
    G.paint(CONCRETE, edge.buffer(0.25, quad_segs=2).difference(feeds).difference(cx.bld.buffer(1)))


def build(cx):
    C = cx.C
    rows, seen = [], set()

    def add(i, old, new, w, why):
        if i not in seen:
            seen.add(i)
            rows.append({"segment_id": i, "old_class": old, "new_class": new, "width_m": round(w, 1), "evidence": why})

    spine = cx.road(SPINE)
    P = xy(spine["pts"])
    k = min(range(len(P)), key=lambda i: math.dist(P[i], SPINE_SPLIT))
    spine["pts"] = pts(P[:k + 1], close=False)
    cx.add_path(eased(P[k:]), "Falvey brick walk", 5.4, brick=True, id=SPINE_WEST)
    add(SPINE_WEST, "service road", "brick path", 5.4,
        f"West end of OSM way {SPINE}, split at (168, -95) where gray paving turns to red-purple brick; OSM access=permissive highway=service")

    for i, (w, name) in CONVERT.items():
        r = cx.road(i)
        cx.drop([r], "roads")
        cx.add_path(eased(xy(r["pts"])), name, w, brick=True, id=i)
        add(i, f"{r['cls']} road", "brick path", w, ev(i, f"{name}: red-purple brick in the aerial"))
    cx.X["crossings"] = [x for x in cx.X["crossings"] if x.get("road") not in CONVERT]
    for s in cx.surfaces("Austin drive"):
        s["kind"] = "brickpad"

    for r in C["roads"]:
        if str(r["id"]) in EVIDENCE["ways"]:
            new = "service drive" if r["cls"] == "service" else "asphalt road"
            add(r["id"], f"{r['cls']} road", new, r["w"], ev(r["id"], KEEP.get(r["id"]) or r["name"] or "Gray vehicle paving in the aerial"))

    oreo(cx)
    add(OREO, "concrete path", "brick path", 4.6, ev(OREO, "Riley Ellipse ring: brick around the lawn in Tone's photo 14; the samples fall on its concrete inner crescent"))
    for i in OREO_SPURS:
        add(i, "concrete path", "brick path", 3.2, ev(i, "Link onto the Riley Ellipse ring"))

    # Sullivan courtyard: a brick ring around two planted halves.
    plaza = next(p for p in C["plazas"] if p["id"] == QUAD)
    C["plazas"].remove(plaza)
    cx.surface("brickpad", poly(xy(plaza["footprint"])), "Sullivan courtyard brick ring", clear=False)
    add(QUAD, "concrete plaza", "brick plaza", 0, "Sullivan courtyard ring is red-purple brick in DVRPC 2025 and Tone's aerial 20")

    for i, (w, why) in BRICK_WALKS.items():
        p = cx.path(i)
        p["w"] = w
        cx.brick(i)
        add(i, "concrete path", "brick path", w, ev(i, why))
    for i, w in WIDEN.items():
        cx.path(i)["w"] = w
    for p in C["paths"]:
        if str(p["id"]) in EVIDENCE["ways"]:
            cls = "brick path" if p["id"] in C["brick_paths"] else "concrete path"
            add(p["id"], cls, cls, p["w"], ev(p["id"], "Widened to the aerial" if p["id"] in WIDEN else "Unchanged"))

    buf = io.StringIO()
    out = csv.DictWriter(buf, fieldnames=list(rows[0]), lineterminator="\n")
    out.writeheader()
    out.writerows(rows)
    cx.files[AUDIT + ".csv"] = buf.getvalue()
    cx.files[AUDIT + ".json"] = json.dumps({
        "about": "Main-campus surface audit between Lancaster Avenue and the rail line. Roads stay on the car graph; brick paths are walk-only.",
        "zone": EVIDENCE["zone"],
        "sources": ["DVRPC 2025 orthophoto (PASDA dataset 3224)", "OpenStreetMap tags via Overpass, 2026-12-31",
                    "Tone refs 14, 19 and 20 on branch tone-refs-2026-12-30"],
        "segments": rows}, indent=1) + "\n"
    cx.info["m"] = {"converted": [*CONVERT, SPINE_WEST], "segments": len(rows)}
