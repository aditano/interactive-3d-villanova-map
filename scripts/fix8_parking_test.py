#!/usr/bin/env python3
"""Every parked car sits on visible asphalt or a lot surface."""
import copy
import json
import sys
from pathlib import Path

from shapely.geometry import Point

sys.path.insert(0, str(Path(__file__).resolve().parent))
from fix8_sites import parking  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
load = lambda n: json.loads((ROOT / "data" / f"{n}.json").read_text())


def main():
    C, S, PR = load("campus.min"), load("sites"), load("props")
    errors = []

    def check(ok, msg):
        print(("ok   " if ok else "FAIL ") + msg)
        if not ok:
            errors.append(msg)

    for key in ("cars", "site_cars"):
        cars = PR.get(key, [])
        check(len(cars) > 0, f"{key}: {len(cars)} parked cars")
        bad = parking.misplaced(C, S, cars)
        check(not bad, f"{key}: every car is on asphalt" + (f" (off: {bad[:10]})" if bad else ""))

    check(not any(parking.is_stale(p["ring"]) for p in PR["parking"]), "stale Drosdick lot is gone from props.parking")
    check(not any(s["kind"] == "lot" and parking.is_stale(parking.xy(s["footprint"])) for s in C["surfaces"]),
          "stale Drosdick lot surface is gone")
    site = next(s for s in S["sites"] if s["name"] == "drosdick")
    zone = parking.poly(parking.to_world(site["frame"], parking.pairs(site["zone"])))
    check(not any(zone.contains(Point(c[0], c[1])) for c in PR["cars"]), "no generated cars on the Drosdick grounds")

    # The check itself must catch a car on the lawn beside Drosdick Hall.
    lawn = [-175.9, -22.9, 3.89, 3]
    check(parking.misplaced(C, S, [lawn]) == [lawn], "a car on the Drosdick lawn is rejected")
    old = [{"x": x, "z": z} for x, z in parking.STALE_LOT]
    D = {"campus.min": {**C, "surfaces": [*C["surfaces"], {"kind": "lot", "footprint": old}]},
         "props": {**copy.deepcopy(PR), "cars": [*PR["cars"], lawn],
                   "parking": [*PR["parking"], {"name": "", "ring": [list(p) for p in parking.STALE_LOT]}]},
         "sites": S}
    check(parking.misplaced(D["campus.min"], S, [lawn]) == [lawn], "lawn painted over a lot still counts as lawn")
    parking.bake(D)
    check(D["props"]["cars"] == PR["cars"] and D["props"]["parking"] == PR["parking"]
          and D["campus.min"]["surfaces"] == C["surfaces"], "rebaking removes the stale lot and its cars")

    print(f"{len(errors)} failed" if errors else "parking tests passed")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
