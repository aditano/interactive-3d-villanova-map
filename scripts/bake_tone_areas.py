#!/usr/bin/env python3
"""Apply the Tone area fixes in scripts/tone_areas/ to the campus data.

    python3 scripts/bake_tone_areas.py              # every area
    python3 scripts/bake_tone_areas.py --only d,i   # a subset, for development
    python3 scripts/bake_tone_areas.py --undo       # restore the input data

Each module defines `build(cx)` and may edit the loaded documents freely.
Everything a run changes is recorded in data/tone_areas_undo.json and rolled
back before the next run, so the bake is idempotent. Run it last.
"""
from __future__ import annotations

import argparse
import copy
import importlib
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from tone_areas.common import Ctx  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
UNDO = DATA / "tone_areas_undo.json"
LEDGER = ROOT / "refs" / "ledger.json"
FILES = ("campus.min", "props", "sites", "trees.min", "crossings")
# Area modules in build order. `d` runs last: it normalises every lot the others leave alone.
ORDER = [("m", "area_m"), ("a", "area_af"), ("b", "area_b"), ("c", "area_c"), ("e", "area_e"),
         ("g", "area_g"), ("h", "area_h"), ("i", "area_i"), ("k", "area_k"), ("l", "area_l"), ("d", "area_d")]


def key(v):
    return json.dumps(v, separators=(",", ":"), sort_keys=True)


def diff(a, b):
    """How to turn b back into a, or None when equal."""
    if a == b and (not isinstance(a, dict) or list(a) == list(b)):
        return None
    if isinstance(a, dict) and isinstance(b, dict):
        d = {"sub": {}, "gone": {k: v for k, v in a.items() if k not in b}, "new": [k for k in b if k not in a]}
        for k in a:
            if k in b and (s := diff(a[k], b[k])) is not None:
                d["sub"][k] = s
        if list(a) != [k for k in b if k in a]:
            d["order"] = list(a)
        return d
    if isinstance(a, list) and isinstance(b, list):
        if len(a) == len(b) and all(isinstance(x, (int, float)) for x in a[:4]) and a:
            ch = [[i, x] for i, (x, y) in enumerate(zip(a, b)) if x != y]
            return {"at": ch}
        if len(a) == len(b) and a and all(isinstance(x, dict) and "id" in x for x in a) \
                and [x["id"] for x in a] == [y.get("id") for y in b]:
            return {"each": [[i, s] for i, (x, y) in enumerate(zip(a, b)) if (s := diff(x, y)) is not None]}
        if len(b) > len(a) and b[:len(a)] == a and (not a or isinstance(a[0], (int, float))):
            return {"cut": len(a)}
        ka, kb = [key(x) for x in a], [key(y) for y in b]
        # Longest in-order match of identical records.
        where = {}
        for j, k in enumerate(kb):
            where.setdefault(k, []).append(j)
        keep, last, gone = set(), -1, []
        for i, k in enumerate(ka):
            js = where.get(k)
            j = next((j for j in js if j > last), None) if js else None
            if j is None:
                gone.append([i, a[i]])
            else:
                keep.add(j)
                last = j
        return {"gone": gone, "new": [j for j in range(len(b)) if j not in keep], "n": len(b)}
    return {"val": a}


def apply(b, d):
    if "val" in d:
        return d["val"]
    if "sub" in d:
        for k in d["new"]:
            b.pop(k, None)
        for k, s in d["sub"].items():
            b[k] = apply(b[k], s)
        b.update(d["gone"])
        return {k: b[k] for k in d["order"]} if "order" in d else b
    if "at" in d:
        for i, v in d["at"]:
            b[i] = v
        return b
    if "each" in d:
        for i, s in d["each"]:
            b[i] = apply(b[i], s)
        return b
    if "cut" in d:
        return b[:d["cut"]]
    if len(b) != d["n"]:
        sys.exit("data changed after bake_tone_areas.py ran; run it with --undo before other bakers")
    new = set(d["new"])
    out = [v for j, v in enumerate(b) if j not in new]
    for i, v in d["gone"]:
        out.insert(i, v)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="")
    ap.add_argument("--undo", action="store_true")
    args = ap.parse_args()
    only = set(filter(None, args.only.split(",")))

    D = {f: json.loads((DATA / f"{f}.json").read_text()) for f in FILES}
    ledger = json.loads(LEDGER.read_text())
    if UNDO.exists():
        U = json.loads(UNDO.read_text())
        for f, d in U["data"].items():
            D[f] = apply(D[f], d)
        for f in U.get("files", []):
            (ROOT / f).unlink(missing_ok=True)
    ledger = [r for r in ledger if not r.get("notes", "").endswith("; tone_areas")]

    if args.undo:
        UNDO.unlink(missing_ok=True)
    else:
        base = copy.deepcopy(D)
        cx = Ctx(D, ledger)
        for area, mod in ORDER:
            if (only and area not in only) or not (Path(__file__).parent / "tone_areas" / f"{mod}.py").exists():
                continue
            cx.nid = 99000000 + 1000 * [a for a, _ in ORDER].index(area)
            importlib.import_module(f"tone_areas.{mod}").build(cx)
            cx.info.setdefault(area, {})
            print(f"area {area}: built")
        cx.finish()
        D = json.loads(json.dumps(D))
        U = {"data": {f: d for f in FILES if (d := diff(base[f], D[f])) is not None}, "files": sorted(cx.files)}
        for f, text in cx.files.items():
            (ROOT / f).parent.mkdir(parents=True, exist_ok=True)
            (ROOT / f).write_text(text)
        UNDO.write_text(json.dumps(U, separators=(",", ":")))
        print(f"{len(cx.layers['stall'])} stall rows, {len(cx.cars) + len(cx.site_cars)} cars, "
              f"{len(cx.trees)} trees, {len(cx.lamps)} lamps, {len(cx.grounds)} sites")
    for f in FILES:
        (DATA / f"{f}.json").write_text(json.dumps(D[f], separators=(",", ":")))
    LEDGER.write_text(json.dumps(ledger, indent=2) + "\n")


if __name__ == "__main__":
    main()
