#!/usr/bin/env python3
"""Patch St. Mary's Hall and its parking into data/campus.min.json and data/props.json.

Reads the per-wing table in data/st_marys_footprint.json and writes a
multi-wing model (rendered by wings.blood) onto the existing building record.
Idempotent. Building order and the walk graph are left untouched.
Run after bake_geometry.py / bake_sites.py if those are ever rerun.
"""
from __future__ import annotations

import json
import math
import random
from pathlib import Path

from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parents[1]
CAMPUS = ROOT / "data/campus.min.json"
PROPS = ROOT / "data/props.json"
SPEC = ROOT / "data/st_marys_footprint.json"
BID = 12949035
FLOOR = 3.0

# side -> (du, dv, nu, nv), matching face() in geom.blood.
SIDES = {0: (1, 0, 0, -1), 1: (-1, 0, 0, 1), 2: (0, -1, -1, 0), 3: (0, 1, 1, 0)}


def load(p):
    return json.loads(p.read_text())


class Frame:
    def __init__(self, ox, oz, deg):
        a = math.radians(deg)
        self.ox, self.oz, self.c, self.s = ox, oz, math.cos(a), math.sin(a)

    def w(self, u, v):
        return (self.ox + u * self.c + v * self.s, self.oz + u * self.s - v * self.c)

    def l(self, x, z):
        dx, dz = x - self.ox, z - self.oz
        return (dx * self.c + dz * self.s, dx * self.s - dz * self.c)

    def ring(self, pts):
        pts = list(pts)
        if pts[0] != pts[-1]:
            pts.append(pts[0])
        return [{"x": round(x, 2), "z": round(z, 2)} for x, z in (self.w(*p) for p in pts)]


def terrain():
    T = load(ROOT / "data/terrain.json")
    n, H = T["cols"], T["heights"]

    def th(x, z):
        fx, fz = (x - T["minX"]) / T["step"], (z - T["minZ"]) / T["step"]
        i, j = int(fx), int(fz)
        a, b = fx - i, fz - j
        k = j * n + i
        return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + n] * (1 - a) + H[k + n + 1] * a) * b
    return th


class Parts:
    def __init__(self):
        self.out = []

    def add(self, *vals):
        vals = [round(float(v), 2) for v in vals]
        self.out += [int(v) if v == int(v) else v for v in vals] + [0] * (12 - len(vals))


class Face:
    def __init__(self, P, side, u, v, length, y0, lo, y1):
        self.P, self.side, self.u, self.v = P, side, u, v
        self.len, self.y0, self.lo, self.y1 = length, y0, lo, y1
        self.k = (u, v, side)

    def at(self, s, o=0.0):
        du, dv, nu, nv = SIDES[self.side]
        return (self.u + du * s + nu * o, self.v + dv * s + nv * o)

    def wall(self, mat):
        self.P.add(1, *self.k, self.len, self.y0, self.y1, mat)

    def rect(self, s0, s1, y0, y1, mat, o=0.06):
        self.P.add(2, *self.k, s0, s1, y0, y1, o, mat)

    def arch(self, s, y, wid, h, head, mat, o=0.06):
        self.P.add(3, *self.k, s, y, wid, h, head, o, mat)

    def stack(self, s, wid, y0, n, fh, trim, glass, split=0):
        self.P.add(5, *self.k, s, wid, y0, n, fh, trim, glass, split)

    def strip(self, s0, y0, s1, y1, t, mat, o=0.08):
        self.P.add(7, *self.k, s0, y0, s1, y1, t, o, mat)

    def proj(self, s0, s1, y0, y1, o0, o1, mat):
        self.P.add(8, *self.k, s0, s1, y0, y1, o0, o1, mat)

    def tri(self, a, b, c, mat, o=0.06):
        self.P.add(9, *self.k, *a, *b, *c, o, mat)


def side_span(r, side):
    u0, v0, u1, v1 = r
    return {0: (u0, v0, u1 - u0), 1: (u1, v1, u1 - u0), 2: (u0, v1, v1 - v0), 3: (u1, v0, v1 - v0)}[side]


def exposed(wings, i, side):
    """Runs (s0, s1, cover) along one side where wing i stands above its neighbours."""
    w = wings[i]
    u, v, L = side_span(w["rect"], side)
    du, dv, nu, nv = SIDES[side]
    cuts = {0.0, L}
    for o in wings:
        for q in ((o["rect"][0], o["rect"][1]), (o["rect"][2], o["rect"][3])):
            s = (q[0] - u) * du + (q[1] - v) * dv
            if 0.05 < s < L - 0.05:
                cuts.add(round(s, 3))
    cuts = sorted(cuts)
    runs = []
    for a, b in zip(cuts, cuts[1:]):
        m = (a + b) / 2
        pu, pv = u + du * m + nu * 0.1, v + dv * m + nv * 0.1
        cover = None
        for j, o in enumerate(wings):
            r = o["rect"]
            if j != i and o["style"] != "porch" and r[0] < pu < r[2] and r[1] < pv < r[3]:
                top = math.inf if o["eave"] == w["eave"] else o["eave"]
                cover = top if cover is None else max(cover, top)
        if cover is not None and cover > w["eave"] - 0.25:
            continue
        if runs and runs[-1][2] == cover and abs(runs[-1][1] - a) < 1e-6:
            runs[-1][1] = b
        else:
            runs.append([a, b, cover])
    return runs


def build(spec):
    fr = spec["frame"]
    F = Frame(fr["ox"], fr["oz"], fr["deg"])
    M = spec["materials"]
    th = terrain()
    base = spec["base"]
    off = spec["lidar"]["abs_minus_model"]
    Y = lambda a: round(a - off - base, 2)
    G = lambda u, v: th(*F.w(u, v)) - base
    stone, trim, glass = M["wall"], M["trim"], M["glass"]

    wings = [dict(w, eave=Y(w["eave_abs"]), rise=round(w["ridge_abs"] - w["eave_abs"], 2)) for w in spec["wings"]]
    P = Parts()
    out = []

    def roof(r, eave, rise, along_u, hip0, hip1, mat):
        out.append({"u0": r[0], "v0": r[1], "u1": r[2], "v1": r[3], "eave": eave, "rise": rise,
                    "along_u": along_u, "hip0": hip0, "hip1": hip1, "roof": mat, "wall": stone})

    def floors(top, lo):
        return max(0, min(5, int((top - lo + 0.9) / FLOOR)))

    def res_bays(f, margin=1.4, pitch=3.1):
        top = f.y1 - 0.3
        n = int((f.len - 2 * margin) / pitch)
        if n < 1:
            return
        step = (f.len - 2 * margin) / n
        for k in range(n):
            s = margin + (k + 0.5) * step
            lo = max(f.lo, G(*f.at(s, 2.0)))
            nf = floors(top, lo)
            if nf:
                f.stack(s, 1.15, top - nf * FLOOR, nf, FLOOR, trim, glass)

    def low_bays(f):
        n = int((f.len - 2.0) / 4.2)
        if n < 1:
            return
        step = (f.len - 2.0) / n
        for k in range(n):
            s = 1.0 + (k + 0.5) * step
            lo = max(f.lo, G(*f.at(s, 2.0)))
            h = f.y1 - 0.4 - lo
            if h < 2.6:
                continue
            nf = max(1, int(h / 3.6))
            fh = min(h / nf, 4.0)
            f.stack(s, 2.0, f.y1 - 0.4 - nf * fh, nf, fh, trim, glass, 1)

    def gable_coping(f, s, half, y, rise):
        f.strip(s - half, y, s, y + rise, 0.35, trim)
        f.strip(s + half, y, s, y + rise, 0.35, trim)

    cg = spec["chapel_gables"]
    for i, w in enumerate(wings):
        r, eave, rise, style = w["rect"], w["eave"], w["rise"], w["style"]
        along_u = w["axis"] == "u"
        roof(r, eave, rise, along_u, w["hip"][0], w["hip"][1], M[w["roof_mat"]])
        for side in range(4):
            u, v, L = side_span(r, side)
            du, dv, _, _ = SIDES[side]
            gable_end = rise > 1.5 and ((along_u and side in (2, 3)) or (not along_u and side in (0, 1)))
            if gable_end and w["hip"][0 if side in (0, 2) else 1] > 0:
                gable_end = False
            for a, b, cover in exposed(wings, i, side):
                fu, fv = u + du * a, v + dv * a
                mid = (fu + du * (b - a) / 2, fv + dv * (b - a) / 2)
                g = G(*mid)
                y0 = cover if cover is not None else -2.0
                f = Face(P, side, fu, fv, b - a, y0, g if cover is None else cover, eave)
                if style != "porch":
                    f.wall(stone)
                full = abs(b - a - L) < 0.1
                if style in ("res", "pav"):
                    if not gable_end:
                        f.proj(0, f.len, eave - 0.35, eave, 0, 0.25, trim)
                    if gable_end and full:
                        c = L / 2
                        gable_coping(f, c, c, eave, rise)
                        lo = max(f.lo, g)
                        nf = max(1, floors(eave - 0.6, lo))
                        y_s = eave - 0.6 - nf * FLOOR
                        f.rect(c - 1.5, c + 1.5, y_s - 0.3, eave + 1.0, trim, 0.04)
                        f.arch(c, eave + 0.5, 3.0, 2.4, 1.9, trim, 0.04)
                        f.stack(c, 2.0, y_s, nf, FLOOR, trim, glass, 1)
                        if w["id"] == "W12" and side == 0:
                            f.rect(c - 3.0, c + 3.0, g - 0.5, g + 3.0, glass, 0.2)
                        for d in (-0.55, 0.55):
                            f.arch(c + d, eave - 0.2, 0.8, 2.0, 0.7, glass, 0.12)
                    else:
                        res_bays(f)
                elif style == "low":
                    f.rect(0, f.len, eave - 0.3, eave, trim)
                    low_bays(f)
                elif style == "plain":
                    f.rect(0, f.len, eave - 0.3, eave, trim)
                elif style == "porch":
                    # Open entrance canopy on piers.
                    if side == 0:
                        P.add(4, r[0], r[1], r[2], r[3], eave - 0.5, eave - 0.02, trim, M[w["roof_mat"]])
                        for k in range(4):
                            s = 0.4 + k * (f.len - 0.8) / 3
                            f.proj(s - 0.3, s + 0.3, g - 1.5, eave - 0.5, -0.9, -0.3, trim)
                elif style == "tower":
                    f.proj(-0.2, f.len + 0.2, eave - 0.7, eave, 0, 0.2, trim)
                    for k in range(7):
                        s = f.len / 2 + (k - 3) * 0.95
                        f.rect(s - 0.22, s + 0.22, eave - 5.6, eave - 1.3, glass, 0.1)
                    f.rect(f.len / 2 - 3.6, f.len / 2 + 3.6, eave - 6.0, eave - 0.7, trim, 0.04)
                    for s in (f.len / 2 - 3.6, f.len / 2 + 3.6):
                        f.rect(s - 0.25, s + 0.25, eave - 6.3, eave - 0.7, trim)
                elif style == "stack":
                    f.proj(-0.1, f.len + 0.1, eave - 0.3, eave, 0, 0.1, trim)
                elif style == "chapel":
                    if not gable_end:
                        f.proj(0, f.len, eave - 0.3, eave, 0, 0.2, trim)
                    if gable_end and full:
                        c = L / 2
                        slope = rise / c
                        f.strip(0.15, eave - 0.1, c, eave + rise - 0.2, 0.5, trim)
                        f.strip(L - 0.15, eave - 0.1, c, eave + rise - 0.2, 0.5, trim)
                        f.rect(c - 0.3, c + 0.3, eave - 3.0, eave + 3.4, trim, 0.1)
                        f.rect(c - 1.7, c + 1.7, eave + 1.5, eave + 2.05, trim, 0.1)
                        for sg in (-1, 1):
                            for k in range(3):
                                s = c + sg * (3.9 + k * 1.55)
                                top = eave + rise - (abs(s - c) + 0.775) * slope - 0.8
                                f.rect(s - 0.775, s + 0.775, g + 1.0, top, trim)
                                f.tri((s - 0.775, top), (s + 0.775, top), (s - sg * 0.775, top + 1.55 * slope), trim)
                                # Pierced limestone screen in three tiers.
                                cuts = [g + 1.3, g + 3.0, g + 6.3, top - 0.25]
                                for t, (y_a, y_b) in enumerate(zip(cuts, cuts[1:])):
                                    y_b -= 0.35 if t < 2 else 0.0
                                    f.rect(s - 0.55, s + 0.55, y_a, y_b, M["louver"], 0.1)
                                    if t == 2:
                                        f.tri((s - 0.55, y_b), (s + 0.55, y_b), (s - sg * 0.55, y_b + 1.1 * slope), M["louver"], 0.1)
                    elif side in (0, 1):
                        ge, gr = Y(cg["eave_abs"]), Y(cg["ridge_abs"])
                        hw = cg["width"] / 2
                        for cu in cg["centers"]:
                            s = (cu - fu) * du
                            f.rect(s - hw, s + hw, eave - 0.3, ge, stone, 0.03)
                            f.strip(s - hw, ge, s, gr, 0.45, trim)
                            f.strip(s + hw, ge, s, gr, 0.45, trim)
                            lo = max(f.lo, g + 1.2)
                            f.arch(s, lo, 3.6, gr - 0.8 - lo, 1.9, trim, 0.08)
                            for k in (-1, 0, 1):
                                y_w = max(lo + 0.3, g + 3.4)
                                top = gr - 1.3 - abs(k) * 0.9
                                if top - y_w > 1.0:
                                    f.arch(s + k * 1.1, y_w, 0.7, top - y_w, 0.7, glass, 0.14)
                        if side == 0:
                            s = (206.5 - fu) * du
                            f.rect(s - 1.5, s + 1.5, g, eave - 0.4, trim)
                            for d in (-0.65, 0.65):
                                f.arch(s + d, g + 3.6, 0.85, eave - 1.0 - (g + 3.6), 0.8, glass, 0.12)
                            f.rect(s - 1.0, s + 1.0, g, g + 2.7, glass, 0.12)
        if style == "chapel":
            ge, gr = Y(cg["eave_abs"]), Y(cg["ridge_abs"])
            hw = cg["width"] / 2
            for cu in cg["centers"]:
                roof([cu - hw, r[1] - 0.03, cu + hw, r[3] + 0.03], ge, round(gr - ge, 2), False, 0, 0, M["slate"])
        if "spire_abs" in w:
            cu, cv = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2
            top = Y(w["spire_abs"])
            P.add(6, cu, cv, 0.9, 0.35, eave + rise - 0.8, top - 2.2, M["spire"])
            P.add(6, cu, cv, 0.35, 0.0, top - 2.2, top - 1.0, M["spire"])
            P.add(4, cu - 0.08, cv - 0.08, cu + 0.08, cv + 0.08, top - 1.4, top + 0.4, M["spire"], M["spire"])
            P.add(4, cu - 0.55, cv - 0.08, cu + 0.55, cv + 0.08, top - 0.3, top - 0.14, M["spire"], M["spire"])

    for u0, v0, u1, v1, top in spec["rooftop_units"]:
        cu, cv = (u0 + u1) / 2, (v0 + v1) / 2
        host = next(w for w in wings if w["rect"][0] < cu < w["rect"][2] and w["rect"][1] < cv < w["rect"][3])
        P.add(4, u0, v0, u1, v1, host["eave"] - 0.2, Y(top), M["hvac"], M["hvac"])

    outline = unary_union([box(*w["rect"]) for w in wings]).simplify(0.01)
    assert outline.geom_type == "Polygon" and len(outline.interiors) == 2
    return F, out, P.out, orient(outline, 1.0)


def lot_rect(F, poly, axis):
    """UV frame for MAT_LOT: stripes run across `axis` and fill the row depth."""
    u0, v0, u1, v1 = Polygon(poly).bounds
    cu, cv = (u0 + u1) / 2, (v0 + v1) / 2
    if axis == "v":
        ux, uz, L = F.s, -F.c, v1 - v0
    else:
        ux, uz, L = F.c, F.s, u1 - u0
    x, z = F.w(cu, cv)
    # Shader stripes cover mod(uv.y - 0.4, 18.1) < 11.2; centre the row in that band.
    return [round(x, 3), round(z, 3), round(ux, 4), round(uz, 4), round(L / 2, 3), 6.0]


def main():
    spec = load(SPEC)
    C, PR = load(CAMPUS), load(PROPS)
    F, wings, parts, outline = build(spec)

    b = next(b for b in C["buildings"] if b["id"] == BID)
    b.pop("roofs", None)
    b.pop("units", None)
    b["footprint"] = F.ring(outline.exterior.coords)
    b["height"] = spec["height"]
    b["family"] = spec["family"]
    b["ground"] = [spec["base"], 2.0]
    b["wing_frame"] = [spec["frame"]["ox"], spec["frame"]["oz"], spec["frame"]["deg"]]
    b["wings"] = wings
    b["wing_parts"] = parts

    zone = Polygon([F.w(*p) for p in box(60, -60, 215, 85).exterior.coords])
    inside = lambda ring: zone.contains(Polygon(ring).buffer(0).centroid)
    C["surfaces"] = [s for s in C["surfaces"] if not inside([(p["x"], p["z"]) for p in s["footprint"]])]
    PR["parking"] = [p for p in PR["parking"] if not inside(p["ring"])]
    PR["cars"] = [c for c in PR["cars"] if not zone.contains(Point(c[0], c[1]))]

    rng = random.Random(53)
    for lot in sorted(spec["parking"], key=lambda l: l["kind"] != "drive"):
        ring = F.ring(lot["poly"])
        if lot["kind"] == "drive":
            C["surfaces"].append({"kind": "drive", "footprint": ring})
            continue
        axis = lot.get("axis", "u")
        C["surfaces"].append({"kind": "lot", "footprint": ring, "rect": lot_rect(F, lot["poly"], axis)})
        PR["parking"].append({"name": lot["name"], "ring": [[p["x"], p["z"]] for p in ring]})
        u0, v0, u1, v1 = Polygon(lot["poly"]).bounds
        if axis == "v":
            u0, v0, u1, v1 = v0, u0, v1, u1
        rows = [(v0 + v1) / 2] if v1 - v0 < 10 else [v0 + 3.0, v1 - 3.0]
        for rv in rows:
            t = u0 + 2.0
            while t < u1 - 1.5:
                if rng.random() < 0.45:
                    x, z = F.w(*((rv, t) if axis == "v" else (t, rv)))
                    dx, dz = (F.c, F.s) if axis == "v" else (F.s, -F.c)
                    yaw = math.atan2(dx, dz) + (math.pi if rng.random() < 0.5 else 0)
                    PR["cars"].append([round(x, 1), round(z, 1), round(yaw, 3), rng.randrange(8)])
                t += 2.7
    for walk in spec.get("courtyard_walks", []):
        g = LineString(walk).buffer(0.9, cap_style=2)
        C["surfaces"].append({"kind": "concrete", "footprint": F.ring(g.exterior.coords)})
    PR["sources"]["st_marys_parking"] = ("St. Mary's Hall lots traced from DVRPC 2025 aerial over OSM ways 40532832 and 40584501 "
                                         "(scripts/bake_st_marys.py). Parked cars are illustrative.")

    CAMPUS.write_text(json.dumps(C, separators=(",", ":")))
    PROPS.write_text(json.dumps(PR, separators=(",", ":")))
    print(f"St. Mary's Hall: {len(spec['wings'])} wings, {len(parts) // 12} parts, outline {outline.area:.0f} m2")


if __name__ == "__main__":
    main()
