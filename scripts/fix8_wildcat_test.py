#!/usr/bin/env python3
"""Wildcat Path exists, is paved and lit, and routes from South Campus use it."""
import json
import sys
from pathlib import Path

from shapely.geometry import LineString, Point

sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_crossings import pairs, route  # noqa: E402
from test_planting_beds import layer_poly, to_world  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
load = lambda n: json.loads((ROOT / "data" / f"{n}.json").read_text())


def main():
    C, S, PR, A = load("campus.min"), load("sites"), load("props"), load("areas")
    errors = []

    def check(ok, msg):
        print(("ok   " if ok else "FAIL ") + msg)
        if not ok:
            errors.append(msg)

    place = next((p for p in A.get("places", []) if p.get("id") == "wildcat-path"), None)
    site = next((s for s in S["sites"] if s.get("name") == "wildcat_path"), None)
    check(place is not None, "place entry exists")
    check(site is not None, "site entry exists")
    if errors:
        return 1
    for k in ("name", "frame", "zone", "layers", "curbs", "walls", "shrubs", "boxes", "road"):
        check(k in site, f"site has {k}")
    line = LineString(place["line"])
    check(170 < line.length < 200, f"length {line.length:.0f} m")
    check(line.distance(Point(place["label"])) < 2, "label sits on the path")
    names = {b["name"]: i for i, b in enumerate(C["buildings"])}
    check(place.get("route_to") in names, f"route_to {place.get('route_to')} is a building")

    brick = [to_world(layer_poly(l), site["frame"]) for l in site["layers"] if l["m"] == 48]
    area = sum(g.area for g in brick)
    check(300 < area < 420, f"brick paving {area:.0f} m2")
    check(all(any(g.distance(line.interpolate(t, normalized=True)) < 0.1 for g in brick)
              for t in (0.05, 0.25, 0.5, 0.75, 0.95)), "paving follows the centreline")

    way = next((p for p in C["paths"] if p["id"] == 23113541), None)
    check(way is not None and LineString([(p["x"], p["z"]) for p in way["pts"]]).hausdorff_distance(line) < 3,
          "campus path follows the centreline")
    lamps = [l for l in PR["lamps"] if line.distance(Point(l[:2])) < 5]
    check(len(lamps) >= 5, f"{len(lamps)} lamps beside the path")

    G = C["graph"]
    nodes, adj = pairs(G["nodes"]), {}
    for e in G["edges"]:
        adj.setdefault(e["a"], []).append((e["b"], e["cm"]))
        adj.setdefault(e["b"], []).append((e["a"], e["cm"]))
    for a in ("Good Counsel Hall", "Donahue Hall"):
        b = "St. Thomas of Villanova Church"
        r = route(nodes, adj, G["building_nodes"][names[a]], G["building_nodes"][names[b]])
        used = LineString(r).intersection(line.buffer(0.5)).length if r else 0
        check(used > 0.9 * line.length, f"{a} -> {b} uses {used:.0f} m of the path")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
