"""fix8: church approach benches and campus-wide bench/chair orientation.

Rows in props["benches"] and props["chairs"] are [x, z] or [x, z, yaw].
Yaw follows the actor shader in web/gl.js:
  bench mesh (backrest at +x): sitter faces (-cos(yaw), sin(yaw))
  chair mesh (backrest at -z): sitter faces (sin(yaw), cos(yaw))
Rows are matched by coordinates, so rerunning changes nothing.
"""
import math

# OSM nodes mapped 2011-03-22 on the church approach; gone since the 2018 rebuild.
REMOVE = [
    (-15.46, 51.5), (-10.64, 52.88), (-19.12, 65.91),
    (-14.09, 67.05), (-22.77, 82.14), (-18.2, 83.27),
]

FOUNTAIN = (61.8, -90.6)
GARDEN = (-34.47, -58.65)  # centre of the monastery garden circle


def toward(p, q):
    return (q[0] - p[0], q[1] - p[1])


def outward(p, c, r):
    dx, dz = p[0] - c[0], p[1] - c[1]
    n = math.hypot(dx, dz)
    return (round(c[0] + dx / n * r, 2), round(c[1] + dz / n * r, 2))


# (original position, new position or None, facing vector)
FIXES = [
    # OSM node dragged onto the monastery wall in 2021; back to its 2018 spot by the Oreo.
    ((-34.19, -48.7), (203.4, 36.44), (0.0, -1.0)),
    # Lawn west of Alumni Hall, square to the curb.
    ((21.5, -52.26), None, (-0.8, 0.6)),
    # Farley Hall terrace: face into the terrace, square to its edges.
    ((-21.04, -437.8), None, (0.875, -0.485)),
    ((-17.38, -431.2), None, (0.36, -1.34)),
    ((-13.71, -433.39), None, (-0.512, -0.859)),
    # Beside the Tolentine drive: nearest footway is 14 m off; clear the road edge and face the drive.
    ((-144.72, -143.32), (-144.83, -142.53), (0.132, -0.991)),
    # East edge of the plaza east of Mendel: face into the plaza.
    ((154.4, -190.59), None, (-0.989, -0.148)),
]
# Oreo rows: each row shares one facing, square to the row.
for row, f in (
    ([(178.22, 19.53), (179.81, 21.71), (181.01, 23.6)], (4.07, -2.79)),
    ([(187.87, 31.26), (190.06, 32.56), (192.35, 33.85)], (2.59, -4.48)),
    ([(200.8, 36.33), (205.88, 36.33)], (0.0, -1.0)),
):
    FIXES += [(p, None, f) for p in row]
for p in [(61.84, -97.1), (65.24, -96.45), (55.58, -92.02), (68.67, -89.06), (62.84, -83.53), (58.66, -84.47)]:
    FIXES.append((p, None, toward(p, FOUNTAIN)))
# Garden circle: sit just off the 1.8 m ring path and face its centre.
for p in [(-38.75, -58.7), (-36.36, -62.51), (-30.27, -59.3)]:
    q = outward(p, GARDEN, 4.8)
    FIXES.append((p, q, toward(q, GARDEN)))

# Illustrative Adirondack chairs, gathered into loose groups on the same lawns.
# (group centre, facing of the group, [(original position, angle offset in degrees)])
CHAIR_GROUPS = [
    # Mendel Field, centre about (-7, -148)
    ((-20, -139), (0.8, -0.6), [((-25, -140), -50), ((-20, -138), 0), ((-15, -142), 50)]),
    ((-2, -154), (-0.6, 0.8), [((-5, -155), -45), ((0, -152), 5), ((5, -158), 50)]),
    ((10, -147), (-1.0, -0.1), [((8, -148), -30), ((15, -145), 30)]),
    ((-28, -159), (0.9, 0.45), [((-30, -160), 0)]),
    ((-12, -164), (0.3, 0.95), [((-12, -165), 0)]),
    ((-8, -136), (0.05, -1.0), [((-8, -135), 0)]),
    # Riley Ellipse, centre about (200, -17)
    ((194, -9), (0.6, -0.8), [((190, -10), -50), ((195, -8), 0), ((200, -12), 50)]),
    ((207, -7), (-0.6, -0.8), [((205, -6), -30), ((210, -5), 30)]),
    ((203, -22), (-0.4, 0.9), [((198, -20), -30), ((208, -18), 30)]),
    ((187, -24), (0.9, 0.45), [((185, -25), 0)]),
    ((198, 4), (0.1, -1.0), [((192, 5), -30), ((204, 8), 30)]),
]


def bench_yaw(f):
    return round(math.atan2(f[1], -f[0]), 3)


def chair_yaw(f):
    return round(math.atan2(f[0], f[1]), 3)


def same(row, p):
    return abs(row[0] - p[0]) < 0.02 and abs(row[1] - p[1]) < 0.02


def chair_fixes():
    out = []
    for (cx, cz), (fx, fz), members in CHAIR_GROUPS:
        base = math.atan2(fx, fz)
        for i, (orig, off) in enumerate(members):
            # A little deterministic scatter so the groups look hand-placed.
            wob = math.sin(orig[0] * 12.9898 + orig[1] * 78.233)
            a = base + math.radians(off + 6 * wob)
            dx, dz = math.sin(a), math.cos(a)
            r = 0.0 if len(members) == 1 else 2.0 + 0.25 * wob
            pos = (round(cx - dx * r, 2), round(cz - dz * r, 2))
            a += 0.12 * math.cos(orig[0] * 3.1 + i)
            out.append((orig, pos, chair_yaw((math.sin(a), math.cos(a)))))
    return out


def apply(rows, fixes):
    out = []
    for row in rows:
        for orig, new, yaw in fixes:
            if same(row, orig) or same(row, new):
                row = [new[0], new[1], yaw] + list(row[3:])
                break
        out.append(row)
    return out


def bake(D):
    P = D["props"]
    kept = [r for r in P.get("benches", []) if not any(same(r, p) for p in REMOVE)]
    P["benches"] = apply(kept, [(o, n or o, bench_yaw(f)) for o, n, f in FIXES])
    P["chairs"] = apply(P.get("chairs", []), chair_fixes())
    src = P.setdefault("sources", {})
    src["fix8_benches"] = ("scripts/fix8_sites/benches.py: six 2011 OSM benches removed from the church approach; "
                           "optional third value in bench and chair rows is an explicit yaw (docs/refs/fix8_sites_ledger.md).")
