#!/usr/bin/env python3
"""Area M: main-campus roads vs red-brick paths (Tone aerial 19/20).

Zone: Lancaster Ave → rail, Tolentine/Monastery/church east to Vasey/Connelly/
tennis/Lower Bartley. Converts OSM service ways that the DVRPC/Google aerial
shows as reddish brick into footway paths on brick_paths (MAT_BRICKPATH), and
removes them from the car road graph. Real vehicle roads stay asphalt.

Idempotent via meta.core_surfaces + docs/audits/core_roads_vs_brick.json.
"""
from __future__ import annotations

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
CAMPUS = DATA / "campus.min.json"
DOCS = ROOT / "docs" / "data" / "campus.min.json"
AUDIT_JSON = ROOT / "docs" / "audits" / "core_roads_vs_brick.json"
AUDIT_CSV = ROOT / "docs" / "audits" / "core_roads_vs_brick.csv"

# Campus metres. Inclusive classification window for the Tone framing.
ZONE = (-120.0, -120.0, 490.0, 240.0)

# Always asphalt (vehicle).
KEEP_ASPHALT_ROAD = {
    # East Lancaster Avenue trunks through the zone.
    423650576, 828044126, 423650574, 423650575, 16393164, 828086243,
}

# Named / known vehicle service drives & lot approaches (stay asphalt roads).
KEEP_SERVICE_DRIVE = {
    578765779,  # Commons entrance drive off Lancaster
    578765774, 864840009, 864840010, 864840011,  # Commons / Lancaster stubs
    23557440,   # drive toward Lancaster / Ithan from core
    575589680, 599866495,  # Lower Bartley / lot-side approaches
    12157539, 335442826, 12157703,  # Ithan Ave segments if present in zone
}

# Force-brick: Oreo ring + spurs + core service ways that aerial shows red.
# These are currently roads (service) or unbricked paths.
FORCE_BRICK_ROADS = {
    # Main internal spine behind Maggitti/Connelly/Austin (Tone aerial: brick).
    23557323,
    # Church / monastery / Tolentine loops and feeds.
    23557471, 23557344, 28457794, 28807549, 27027909, 1060027517, 864844347,
    40532628,
    # Connelly / SAC / east-quad loops that read brick (not lot aisles).
    575589687, 575589688, 84822486, 28807542, 23557330,
    # Bartley court feeds that are brick walks, not lot asphalt.
    23557305, 23557307, 104035151, 40532657,
}

FORCE_BRICK_PATHS = {
    575595865,  # Oreo / Riley Ellipse ring
    98000007, 98000008, 98000009, 98000010, 98000011, 98000012, 98000013, 98000014,
    575595872, 575595874,
    # Wide Bartley plaza ribbons that were still MAT_PATH gray.
    705834190, 575589690,
}


def in_zone(pts):
    if not pts:
        return False
    xs = [p["x"] for p in pts]
    zs = [p["z"] for p in pts]
    cx, cz = sum(xs) / len(xs), sum(zs) / len(zs)
    return ZONE[0] <= cx <= ZONE[2] and ZONE[1] <= cz <= ZONE[3]


def centroid(pts):
    xs = [p["x"] for p in pts]
    zs = [p["z"] for p in pts]
    return round(sum(xs) / len(xs), 2), round(sum(zs) / len(zs), 2)


def classify_road(r):
    rid = r["id"]
    name = (r.get("name") or "").lower()
    cls = r.get("cls") or ""
    if rid in KEEP_ASPHALT_ROAD or "lancaster" in name or cls == "trunk":
        return "asphalt_road", "Lancaster/trunk vehicle road"
    if rid in KEEP_SERVICE_DRIVE:
        return "service_drive", "Named lot/garage/Commons vehicle access"
    if rid in FORCE_BRICK_ROADS:
        return "brick_path", "Tone Google aerial 20 + DVRPC 2025: reddish brick"
    if cls == "service" and in_zone(r.get("pts") or []):
        # Default: internal unnamed service in the academic core → brick.
        return "brick_path", "Unnamed core service; aerial shows brick network"
    return "asphalt_road", f"Keep as {cls or 'road'}"


def classify_path(p, brick_set):
    pid = p["id"]
    if pid in FORCE_BRICK_PATHS:
        return "brick_path", "Tone aerial / Oreo ring / Bartley brick plaza"
    if pid in brick_set:
        return "brick_path", "Already on brick_paths allow-list"
    if in_zone(p.get("pts") or []):
        # Leave existing gray footways; tone/fix8 brick lists cover confirmed red.
        return "footway", "Pedestrian path (not force-bricked this pass)"
    return "footway", "Outside audit zone"


def road_to_path(r):
    """Convert a road record into a footway path (same id/pts, walk-only)."""
    w = float(r.get("w") or 4.2)
    # Brick ribbons in the core are typically 3.5–5 m; keep widened Connelly feeds.
    if w < 3.0:
        w = 3.6
    return {
        "id": r["id"],
        "cls": "footway",
        "w": round(w, 2),
        "pts": [dict(p) for p in r["pts"]],
        "name": r.get("name") or "Core brick walk",
        "_fix": "core_surfaces",
        "_was_road": True,
    }


def strip_prior(C):
    """Undo a previous core_surfaces pass."""
    prev = C.pop("core_surfaces", None) or {}
    converted = set(prev.get("converted_road_ids") or [])
    if not converted:
        return
    # Remove paths we added from roads.
    C["paths"] = [
        p for p in C.get("paths", [])
        if not (p.get("_fix") == "core_surfaces" and p.get("_was_road"))
    ]
    # Restore roads from audit backup if present.
    backup = prev.get("road_backup") or []
    if backup:
        existing = {r["id"] for r in C.get("roads", [])}
        for r in backup:
            if r["id"] not in existing:
                C["roads"].append(r)
    # Drop brick ids we added.
    added = set(prev.get("brick_added") or [])
    if added:
        C["brick_paths"] = [i for i in C.get("brick_paths", []) if i not in added]


def main():
    C = json.loads(CAMPUS.read_text())
    strip_prior(C)

    brick = set(C.get("brick_paths") or [])
    audit = []
    converted = []
    road_backup = []
    brick_added = []

    # ---- Roads
    keep_roads = []
    for r in C.get("roads", []):
        pts = r.get("pts") or []
        if not in_zone(pts) and r["id"] not in FORCE_BRICK_ROADS and r["id"] not in KEEP_ASPHALT_ROAD:
            keep_roads.append(r)
            continue
        new_cls, evidence = classify_road(r)
        cx, cz = centroid(pts) if pts else (None, None)
        row = {
            "segment_id": r["id"],
            "kind": "road",
            "old_class": r.get("cls") or "road",
            "new_class": new_cls,
            "evidence": evidence,
            "name": r.get("name") or "",
            "width_m": r.get("w"),
            "cx": cx,
            "cz": cz,
        }
        if new_cls == "brick_path":
            road_backup.append(json.loads(json.dumps(r)))
            path = road_to_path(r)
            # Replace existing path with same id if any, else append.
            C["paths"] = [p for p in C["paths"] if p["id"] != path["id"]]
            C["paths"].append(path)
            if path["id"] not in brick:
                brick.add(path["id"])
                brick_added.append(path["id"])
            converted.append(path["id"])
            row["notes"] = "Moved from roads→paths; removed from car graph"
        else:
            keep_roads.append(r)
            row["notes"] = "Remains vehicle road"
        audit.append(row)
    C["roads"] = keep_roads

    # ---- Paths (force brick + record)
    path_ids = {p["id"] for p in C["paths"]}
    for p in C["paths"]:
        if not in_zone(p.get("pts") or []) and p["id"] not in FORCE_BRICK_PATHS:
            continue
        new_cls, evidence = classify_path(p, brick)
        cx, cz = centroid(p["pts"]) if p.get("pts") else (None, None)
        row = {
            "segment_id": p["id"],
            "kind": "path",
            "old_class": "brick" if p["id"] in brick and p["id"] not in brick_added else (p.get("cls") or "footway"),
            "new_class": new_cls,
            "evidence": evidence,
            "name": p.get("name") or "",
            "width_m": p.get("w"),
            "cx": cx,
            "cz": cz,
            "notes": "",
        }
        if new_cls == "brick_path" and p["id"] not in brick:
            brick.add(p["id"])
            brick_added.append(p["id"])
            row["notes"] = "Added to brick_paths"
            # Widen Oreo ring to match aerial (~4.6 m already).
            if p["id"] == 575595865 and float(p.get("w") or 0) < 4.0:
                p["w"] = 4.6
        audit.append(row)

    # Drop fix8_unbrick entries that would undo Oreo brick.
    if C.get("fix8_unbrick"):
        C["fix8_unbrick"] = [pair for pair in C["fix8_unbrick"] if not (isinstance(pair, list) and pair[-1] in FORCE_BRICK_PATHS)]

    C["brick_paths"] = sorted(brick)
    C["core_surfaces"] = {
        "zone": list(ZONE),
        "converted_road_ids": sorted(converted),
        "brick_added": sorted(brick_added),
        "road_backup": road_backup,
        "source": "Tone refs 19/20 + DVRPC 2025; scripts/bake_core_surfaces.py",
    }
    C.setdefault("meta", {})["core_surfaces"] = "roads_vs_brick_v1"

    AUDIT_JSON.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "about": "Main-campus surface audit: vehicle asphalt vs brick pedestrian paths.",
        "zone_m": {"min_x": ZONE[0], "min_z": ZONE[1], "max_x": ZONE[2], "max_z": ZONE[3]},
        "sources": [
            "refs/tone/20_core_roads_vs_brick_google_aerial.jpg",
            "refs/tone/19_model_core_roads_vs_brick_night.jpg",
            "DVRPC 2025 ortho",
        ],
        "segments": audit,
    }
    AUDIT_JSON.write_text(json.dumps(payload, indent=2) + "\n")
    with AUDIT_CSV.open("w", newline="") as f:
        w = csv.DictWriter(
            f,
            fieldnames=["segment_id", "kind", "old_class", "new_class", "evidence", "name", "width_m", "cx", "cz", "notes"],
        )
        w.writeheader()
        for row in audit:
            w.writerow(row)

    text = json.dumps(C, separators=(",", ":"))
    CAMPUS.write_text(text)
    if DOCS.parent.exists():
        DOCS.write_text(text)

    # Converted service ways leave the car graph and join footways — rebuild the
    # walk graph so routes use the new brick paths and no longer treat them as
    # road barriers (scripts/bake_crossings.py).
    try:
        from bake_crossings import main as rebuild_crossings
        rebuild_crossings()
    except Exception as exc:  # pragma: no cover — keep bake useful if crossings fail
        print(f"warn: bake_crossings after core_surfaces failed: {exc}")

    n_brick = sum(1 for a in audit if a["new_class"] == "brick_path")
    n_asp = sum(1 for a in audit if a["new_class"] == "asphalt_road")
    n_svc = sum(1 for a in audit if a["new_class"] == "service_drive")
    print(f"core_surfaces: converted_roads={len(converted)} brick_added={len(brick_added)}")
    print(f"audit rows={len(audit)} brick={n_brick} asphalt={n_asp} service={n_svc}")
    print(f"wrote {AUDIT_JSON.relative_to(ROOT)} and {AUDIT_CSV.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
