#!/usr/bin/env python3
"""Incremental, idempotent bake for the fix8 sites and areas work.

Each group lives in scripts/fix8_sites/<group>.py and exposes bake(D), where
D maps a data file stem to its parsed JSON. Running this twice changes nothing.
Also assembles docs/refs/fix8_sites_ledger.md and stages data/ into docs/data/.
"""
from __future__ import annotations

import importlib
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HERE = ROOT / "scripts" / "fix8_sites"
sys.path.insert(0, str(ROOT / "scripts"))

GROUPS = ["station", "benches", "commons", "wildcat", "areas", "parking"]
FILES = ["campus.min", "props", "sites", "crossings", "building_info", "trees.min", "areas"]


def dump(obj, like):
    """Serialise in the same style as the file it came from."""
    if like.startswith("{\n") or like.startswith("[\n"):
        indent = len(like.split("\n")[1]) - len(like.split("\n")[1].lstrip())
        out = json.dumps(obj, indent=indent, ensure_ascii=like.isascii())
    elif '": ' in like[:200]:
        out = json.dumps(obj, ensure_ascii=like.isascii())
    else:
        out = json.dumps(obj, separators=(",", ":"), ensure_ascii=like.isascii())
    return out + ("\n" if like.endswith("\n") else "")


def main():
    D, raw, before = {}, {}, {}
    for f in FILES:
        p = ROOT / "data" / f"{f}.json"
        if p.exists():
            raw[f] = p.read_text()
            D[f] = json.loads(raw[f])
            before[f] = json.dumps(D[f])
    for g in GROUPS:
        if (HERE / f"{g}.py").exists():
            importlib.import_module(f"fix8_sites.{g}").bake(D)
            print("baked", g)
    for f, obj in D.items():
        p = ROOT / "data" / f"{f}.json"
        if before.get(f) != json.dumps(obj):
            p.write_text(dump(obj, raw.get(f, "{")))
            print("wrote", p.relative_to(ROOT))
        shutil.copyfile(p, ROOT / "docs" / "data" / p.name)
    parts = ["# fix8 sites and areas: reference ledger\n"]
    for g in GROUPS:
        p = HERE / "ledger" / f"{g}.md"
        if p.exists():
            parts.append(p.read_text().strip() + "\n")
    (ROOT / "docs" / "refs" / "fix8_sites_ledger.md").write_text("\n".join(parts))


if __name__ == "__main__":
    main()
