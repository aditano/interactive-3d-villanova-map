#!/usr/bin/env python3
"""Patch the fix8 detailed building rebuilds into data/campus.min.json.

Each file in data/fix8_buildings/*.json describes one building the same way
data/st_marys_footprint.json does: a local frame, lidar elevations, a wing
table and facade styles. This script turns that into `wings` and
`wing_parts` (rendered by wings.blood and facade.blood) on the existing
building record. Only the listed records change; order and the walk graph
are untouched. Idempotent, so it can be rerun after other bake scripts.

  python3 scripts/bake_fix8_buildings.py [slug ...]
"""
from __future__ import annotations

import importlib
import json
import math
import re
import sys
from pathlib import Path

from shapely.geometry import Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

from bake_st_marys import SIDES, Frame, Parts, side_span
from fix8_compact import compact, triangles

ROOT = Path(__file__).resolve().parents[1]
CAMPUS = ROOT / "data/campus.min.json"
SPECS = ROOT / "data/fix8_buildings"
# The wasm mesh has no phone LOD, so every tier pays for these triangles.
BUDGET = 150_000

# Material ids from geom.blood and web/gl.js.
MAT = {
    "stone": 1, "brick": 2, "stucco": 3, "concrete": 4, "slate": 5, "terracotta": 6,
    "church": 11, "glass": 12, "metal": 13, "trim": 15, "darkstone": 16, "zinc": 17,
    "gold": 18, "wood": 19, "flat": 20, "white": 30, "black": 31, "panel": 32,
    "sedum": 33, "hvac": 34, "stained": 35, "louver": 36, "navy": 37, "pale": 39,
    "lime": 40, "granite": 41, "copper": 42, "recess": 43, "lightflat": 54,
    "fieldstone": 55, "hedge": 56, "grass": 57, "lamp": 60, "precast": 62,
    "buff": 63, "tanstone": 64,
    "plaza": 9, "pavers": 52, "bluestone": 49, "brickpave": 21, "asphalt": 7,
    "yellow": 82, "ochre": 95, "blue": 86, "paint": 87, "iron": 88, "none": -1,
}


def mat(m):
    return MAT[m] if isinstance(m, str) else m


# ---- Rendered terrain (mirrors prepareTerrain in web/terrain.js) ----------

PADS = re.compile("Villanova Church|Drosdick|Maggitti|Villanova Stadium|Falvey|Connelly|Bartley|Mendel|Tolentine|Finneran|Mullen|Scarpa|Commons")
WIDE = re.compile("Maggitti|Finneran|Stadium|Mullen")


def _hash(x, z):
    s = math.sin(x * 127.1 + z * 311.7) * 43758.5453
    return s - math.floor(s)


def _vnoise(x, z):
    ix, iz = math.floor(x), math.floor(z)
    fx, fz = x - ix, z - iz
    fx, fz = fx * fx * (3 - 2 * fx), fz * fz * (3 - 2 * fz)
    a, b, c, d = _hash(ix, iz), _hash(ix + 1, iz), _hash(ix, iz + 1), _hash(ix + 1, iz + 1)
    return (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz - 0.5


def _fbm(x, z):
    return _vnoise(x / 90, z / 90) + _vnoise(x / 41, z / 41) * 0.5 + _vnoise(x / 19, z / 19) * 0.25


class Terrain:
    def __init__(self, buildings):
        self.T = json.loads((ROOT / "data/terrain.json").read_text())
        self.cache = {}
        self.pads = []
        self.levels = [(Frame(*b["wing_frame"]), b["level"], b["ground"][0]) for b in buildings if b.get("level") and b.get("wing_frame")]
        for b in buildings:
            if b.get("ground") and PADS.search(b.get("name", "")):
                g = Polygon([(p["x"], p["z"]) for p in b["footprint"]])
                r = 52 if WIDE.search(b["name"]) else 36
                x0, z0, x1, z1 = g.bounds
                self.pads.append((g, b["ground"][0], (x0 - r, z0 - r, x1 + r, z1 + r)))

    def node(self, c, r):
        if (c, r) in self.cache:
            return self.cache[(c, r)]
        T = self.T
        x, z = T["minX"] + c * T["step"], T["minZ"] + r * T["step"]
        h = T["heights"][r * T["cols"] + c] + _fbm(x, z) * 0.55 + _fbm(x * 0.35 + 40, z * 0.35 - 17) * 0.28
        for g, y, (x0, z0, x1, z1) in self.pads:
            if x0 <= x <= x1 and z0 <= z <= z1:
                t = max(0.0, min(1.0, (g.distance(Point(x, z)) - 14) / 30))
                h = y + (h - y) * t * t * (3 - 2 * t)
        self.cache[(c, r)] = h
        return h

    def __call__(self, x, z):
        h = self.raw(x, z)
        for F, (u0, v0, u1, v1, flat, fade), y in self.levels:
            u, v = F.l(x, z)
            t = max(0.0, min(1.0, (math.hypot(max(u0 - u, u - u1, 0), max(v0 - v, v - v1, 0)) - flat) / fade))
            h += (y - h) * (1 - t * t * (3 - 2 * t))
        return h

    def raw(self, x, z):
        T = self.T
        fx, fz = (x - T["minX"]) / T["step"], (z - T["minZ"]) / T["step"]
        i, j = int(fx), int(fz)
        a, b = fx - i, fz - j
        return ((self.node(i, j) * (1 - a) + self.node(i + 1, j) * a) * (1 - b)
                + (self.node(i, j + 1) * (1 - a) + self.node(i + 1, j + 1) * a) * b)


# ---- Facade emission ------------------------------------------------------

STYLE = dict(wall="stone", glass="glass", frame="panel", trim="lime", reveal=None, depth=0.25,
             lift=0.9, mull=1, trans=1, surround=0.0, head=0.0, sill=0.1, lintel=0.0,
             spandrel="none", bar=0.08, proud=0.06, sash=0.07)


class Face:
    """One exposed wall run. s runs left to right seen from outside."""

    def __init__(self, M, side, u, v, length, y0, y1, lo, wing=None, off=0.0, full=0.0, covered=False):
        self.M, self.side, self.u, self.v = M, side, u, v
        self.len, self.y0, self.y1, self.lo = length, y0, y1, lo
        self.wing, self.off, self.full, self.covered = wing, off, full or length, covered
        self.k = (u, v, side)

    def at(self, s, o=0.0):
        du, dv, nu, nv = SIDES[self.side]
        return (self.u + du * s + nu * o, self.v + dv * s + nv * o)

    def s_of(self, u, v):
        du, dv, _, _ = SIDES[self.side]
        return (u - self.u) * du + (v - self.v) * dv

    def g(self, s, o=1.5):
        return self.M.G(*self.at(s, o))

    def sub(self, s0, s1, o=0.0):
        u, v = self.at(s0, o)
        return Face(self.M, self.side, u, v, s1 - s0, self.y0, self.y1, self.lo, self.wing, self.off + s0, self.full, self.covered)

    def rect(self, s0, s1, y0, y1, m, o=0.0):
        if s1 - s0 > 0.01 and y1 - y0 > 0.01:
            self.M.add(2, *self.k, s0, s1, y0, y1, o, mat(m))

    def box(self, s0, s1, y0, y1, o0, o1, m):
        if s1 - s0 > 0.01 and y1 - y0 > 0.01:
            self.M.add(15, *self.k, s0, s1, y0, y1, o0, o1, mat(m))

    def rake(self, s0, y0, s1, y1, t, o0, o1, m):
        self.M.add(20, *self.k, s0, y0, s1, y1, t, o0, o1, mat(m))

    def steps(self, s0, s1, y0, y1, o0=1.2, run=0.32, m="concrete", n=None):
        n = n or max(1, round((y1 - y0) / 0.16))
        self.M.add(19, *self.k, s0, s1, y0, y1, o0, run, n, mat(m))

    def tri(self, a, b, c, m, o=0.0):
        self.M.add(9, *self.k, *a, *b, *c, o, mat(m))

    def quad(self, pts, m):
        """Free quad from (s, y, o) points, facing outward."""
        P = [(*self.at(s, o), y) for s, y, o in pts]
        cs = sum(p[0] for p in pts) / 4
        cy = sum(p[1] for p in pts) / 4
        co = sum(p[2] for p in pts) / 4
        self.M.quad(P, m, (*self.at(cs, co - 5), cy - 2))

    def bays(self, st, s0, pitch, cols, y0, fh, rows, wid, h):
        if cols < 1 or rows < 1:
            return
        self.M.style(st)
        self.M.add(13, *self.k, s0, pitch, cols, y0, fh, rows, wid, h)

    def window(self, st, s, y, wid, h, pad=0.0, top=0.0):
        """Single recessed opening whose cell spans [s-wid/2-pad, ...] x [y, y+h+top]."""
        self.bays(dict(st, lift=0.0), s - wid / 2 - pad, wid + 2 * pad, 1, y, h + top, 1, wid, h)

    def poly(self, pts, m, o=0.0):
        """Convex polygon on the facade from (s, y) points."""
        P = [(*self.at(s, o), y) for s, y in pts]
        cs = sum(p[0] for p in pts) / len(pts)
        cy = sum(p[1] for p in pts) / len(pts)
        inside = (*self.at(cs, o - 5), cy)
        i = 1
        while i < len(P) - 1:
            self.M.quad([P[0], *P[i:i + 3]], m, inside)
            i += 2

    def wall_with(self, s0, s1, y0, y1, m, holes=()):
        """Wall rectangle with openings. holes: (s, y, wid, h, style)."""
        holes = sorted(holes, key=lambda q: q[0])
        # Split into vertical slabs; each slab stacks its holes.
        cuts = sorted({s0, s1, *[min(max(q[0] + d * q[2] / 2, s0), s1) for q in holes for d in (-1, 1)]})
        run = None
        for a, b in zip(cuts, cuts[1:]):
            if b - a < 0.005:
                continue
            mid = (a + b) / 2
            col = sorted((q for q in holes if q[0] - q[2] / 2 < mid < q[0] + q[2] / 2), key=lambda q: q[1])
            if not col:
                run = (run[0], b) if run else (a, b)
                continue
            if run:
                self.rect(*run, y0, y1, m)
                run = None
            y = y0
            for q in col:
                self.rect(a, b, y, q[1], m)
                y = q[1] + q[3]
            self.rect(a, b, y, y1, m)
        if run:
            self.rect(*run, y0, y1, m)
        for s, y, wid, h, st in holes:
            if st is not None:  # None only cuts the opening
                self.window(st, s, y, wid, h)


class Model:
    def __init__(self, spec, terrain):
        self.spec = spec
        fr = spec["frame"]
        self.F = Frame(fr["ox"], fr["oz"], fr["deg"])
        self.deg = fr["deg"]
        self.terrain = terrain
        self.base = spec["base"]
        self.off = spec.get("lidar", {}).get("abs_minus_model", 0.0)
        self.P = Parts()
        self.sub = (0.0, 0.0, 0.0)
        self.cur = None
        self.styles = {k: self.resolve(v) for k, v in spec.get("styles", {}).items()}
        self.wings = []
        for w in spec["wings"]:
            w = dict(spec.get("defaults", {}), **w)
            w["eave"] = self.Y(w["eave_abs"]) if "eave_abs" in w else w["eave"]
            if "ridge_abs" in w:
                w["rise"] = round(w["ridge_abs"] - w["eave_abs"], 2)
            w.setdefault("rise", 0.0)
            w.setdefault("frame", "main")
            self.wings.append(w)
        self.by_id = {w["id"]: w for w in self.wings}
        self.faces = []

    # -- coordinates
    def Y(self, a):
        return round(a - self.off - self.base, 2)

    def resolve(self, st):
        out = dict(STYLE)
        if "like" in st:
            out.update(self.resolve(self.spec["styles"][st["like"]]))
        out.update({k: v for k, v in st.items() if k != "like"})
        return out

    def st(self, s, **kw):
        d = dict(self.styles[s]) if isinstance(s, str) else dict(STYLE, **s)
        d.update(kw)
        return d

    def frame(self, name="main"):
        f = tuple(self.spec.get("subframes", {}).get(name, (0.0, 0.0, 0.0)))
        if f != self.sub:
            self.add(10, *f)
            self.sub = f

    def to_main(self, u, v, sub=None):
        ou, ov, d = sub or self.sub
        a = math.radians(d)
        c, s = math.cos(a), math.sin(a)
        # A positive turn in world degrees is clockwise in (u, v).
        return (ou + u * c + v * s, ov - u * s + v * c)

    def G(self, u, v):
        return self.terrain(*self.F.w(*self.to_main(u, v))) - self.base

    def add(self, *vals):
        self.P.add(*vals)

    def style(self, st):
        st = self.st(st)
        rev = st["reveal"] if st["reveal"] is not None else st["wall"]
        key = (mat(st["wall"]), mat(st["glass"]), mat(st["frame"]), mat(st["trim"]), mat(rev), st["depth"], st["lift"],
               st["mull"], st["trans"], st["surround"], st["head"],
               st["sill"], st["lintel"], mat(st["spandrel"]), st["bar"], st["proud"], st["sash"])
        if key != self.cur:
            self.add(11, *key[:11])
            self.add(12, *key[11:])
            self.cur = key

    # -- primitives
    def box(self, u0, v0, u1, v1, y0, y1, wall, roof=None):
        self.add(14, u0, v0, u1, v1, y0, y1, mat(wall), mat(wall if roof is None else roof))

    def band(self, r, y0, y1, out, m):
        self.box(r[0] - out, r[1] - out, r[2] + out, r[3] + out, y0, y1, m)

    def roof(self, r, eave, rise, along_u, hip0, hip1, roof, wall="stone"):
        self.add(16, *r, eave, rise, 1 if along_u else 0, hip0, hip1, mat(roof), mat(wall))

    def deck(self, r, y0, y1, iu, iv, roof, deck):
        self.add(17, *r, y0, y1, iu, iv, mat(roof), mat(deck))

    def prism(self, u, v, r0, r1, y0, y1, n, m, cap=None, rot=None):
        if rot is None:
            if n > 8:
                r = max(r0, r1)
                n = min(n, 6 if r < 0.25 else 8 if r < 0.8 else 12 if r < 2.5 else 16)
            rot = 180 / n
        self.add(18, u, v, r0, r1, y0, y1, n, rot, mat(m), mat(m if cap is None else cap))

    def quad(self, P, m, inside):
        a, b, c = P[0], P[1], P[2]
        d = P[3] if len(P) > 3 else c
        self.add(21, *a, *b, *c, mat(m), 0 if len(P) > 3 else 1)
        self.add(22, *d, *inside)

    def extrude(self, poly, y0, y1, wall, roof=None):
        """Vertical prism over a convex polygon (counter-clockwise or not)."""
        cu = sum(p[0] for p in poly) / len(poly)
        cv = sum(p[1] for p in poly) / len(poly)
        mid = (cu, cv, (y0 + y1) / 2)
        for a, b in zip(poly, poly[1:] + poly[:1]):
            self.quad([(*a, y0), (*b, y0), (*b, y1), (*a, y1)], wall, mid)
            self.quad([(*a, y1), (*b, y1), (cu, cv, y1)], wall if roof is None else roof, (cu, cv, y0 - 1))

    def face(self, side, u, v, length, y0=0.0, y1=10.0):
        f = Face(self, side, u, v, length, y0, y1, y0)
        f.lo = f.gmin = f.gmax = f.g(length / 2)
        return f

    def side_face(self, r, side, y0=0.0, y1=10.0, wing=None):
        u, v, L = side_span(r, side)
        f = Face(self, side, u, v, L, y0, y1, y0, wing)
        f.lo = f.gmin = f.gmax = f.g(L / 2)
        return f

    # -- wings
    def exposed(self, w, side):
        u, v, L = side_span(w["rect"], side)
        du, dv, nu, nv = SIDES[side]
        others = [o for o in self.wings if o is not w and o["frame"] == w["frame"] and not o.get("open")]
        cuts = {0.0, round(L, 3)}
        for o in others:
            for q in ((o["rect"][0], o["rect"][1]), (o["rect"][2], o["rect"][3])):
                s = (q[0] - u) * du + (q[1] - v) * dv
                if 0.05 < s < L - 0.05:
                    cuts.add(round(s, 3))
        cuts = sorted(cuts)
        top = w["eave"] + w.get("parapet", 0.0)
        runs = []
        for a, b in zip(cuts, cuts[1:]):
            m = (a + b) / 2
            pu, pv = u + du * m + nu * 0.1, v + dv * m + nv * 0.1
            cover = None
            for o in others:
                r = o["rect"]
                if r[0] < pu < r[2] and r[1] < pv < r[3]:
                    t = o["eave"] + o.get("parapet", 0.0)
                    if "cover" in o:
                        t = o["eave"] + o["cover"]
                    cover = t if cover is None else max(cover, t)
            if cover is not None and cover > top - 0.2:
                continue
            if runs and runs[-1][2] == cover and abs(runs[-1][1] - a) < 1e-6:
                runs[-1][1] = b
            else:
                runs.append([a, b, cover])
        return runs

    def build_wing(self, w, hooks):
        self.frame(w["frame"])
        r, eave = w["rect"], w["eave"]
        top = eave + w.get("parapet", 0.0)
        self.build_roof(w)
        if w.get("open"):
            return
        for side in range(4):
            u, v, L = side_span(r, side)
            du, dv, _, _ = SIDES[side]
            for a, b, cover in self.exposed(w, side):
                fu, fv = u + du * a, v + dv * a
                f = Face(self, side, fu, fv, b - a, 0, top, 0, w, a, L, cover is not None)
                gs = [f.g(f.len * t) for t in (0.05, 0.5, 0.95)]
                f.gmin, f.gmax = min(gs), max(gs)
                if cover is None:
                    f.y0 = min(f.gmin, w.get("floor", f.gmin)) - 2.5
                    f.lo = f.gmax
                else:
                    f.y0, f.lo = cover - 0.3, cover
                self.faces.append(f)
                hook = hooks.get(f"{w['id']}.{side}") or hooks.get(w["id"]) or hooks.get(w.get("style"))
                if hook and hook(self, f) is not False:
                    continue
                self.facade(f, w)

    def facade_spec(self, f, w):
        fs = dict(self.spec.get("facades", {}).get(w.get("style", ""), {}))
        fs.update(w.get("facade", {}))
        fs.update(w.get("sides", {}).get(str(f.side), {}))
        return fs

    def facade(self, f, w, fs=None, holes=()):
        """Base, floor rows with recessed bays, and crown for one wall run."""
        fs = fs if fs is not None else self.facade_spec(f, w)
        wall = fs.get("wall", w.get("wall", "stone"))
        top = f.y1
        tiers = fs.get("tiers", [])
        y = f.y0
        # Plinth.
        pl = fs.get("plinth")
        if pl and not f.covered:
            py = pl["top"] if "top" in pl else w.get("floor", 0.0) + pl.get("above", 0.6)
            if py > f.gmin:
                f.box(-pl.get("out", 0.08), f.len + pl.get("out", 0.08), f.y0, py, -0.4, pl.get("out", 0.08), pl.get("mat", "granite"))
                if pl.get("cap"):
                    f.box(-0.14, f.len + 0.14, py - 0.05, py + 0.15, -0.4, 0.14, pl["cap"])
        for t in tiers:
            st = self.st(t.get("style", fs.get("style")), **t.get("mod", {}))
            if "wall" not in t.get("mod", {}) and "wall" in t:
                st["wall"] = t["wall"]
            tw = st["wall"]
            y0, fh, rows = t.get("y", 0.0), t["fh"], t.get("rows", 1)
            if t.get("from_floor"):
                y0 += w.get("floor", 0.0)
            if rows == "auto":
                rows = int((w["eave"] - t.get("crown", 0.4) - y0) / fh + 0.05)
            # Drop rows buried in the ground or behind a neighbour.
            lim = f.lo - (t.get("bury", 0.3) if not f.covered else 0.1)
            while rows > 0 and y0 + st["lift"] < lim:
                y0 += fh
                rows -= 1
            if rows <= 0 or y0 < y - 0.01:
                continue
            margin = t.get("margin", fs.get("margin", 1.2))
            s_a, s_b = t.get("span", (margin, f.len - margin))
            s_a, s_b = max(s_a, 0.0), min(s_b, f.len)
            pitch = t.get("pitch", fs.get("pitch", 3.5))
            pair = t.get("pair", fs.get("pair"))
            if pair or "cols" in t:
                y1 = y0 + rows * fh
                if "cols" in t:
                    cols = [(c[0], c[1]) if isinstance(c, list) else (c, t["w"]) for c in t["cols"]]
                    cols = [(c - f.off, wd) for c, wd in cols]
                    cols = [(c, wd) for c, wd in cols if wd / 2 + 0.1 <= c <= f.len - wd / 2 - 0.1]
                else:
                    n = t.get("n") or int((s_b - s_a) / pitch + 0.35)
                    cols = [(s_a + (k + 0.5) * (s_b - s_a) / n, t["w"]) for k in range(n) if k not in t.get("skip", [])]
                if not cols:
                    continue
                f.rect(0, f.len, y, y0, fs.get("under", wall))
                holes = []
                for c, wd in cols:
                    for r in range(rows):
                        yy = y0 + r * fh + st["lift"]
                        if pair and wd > pair * 2.5:
                            ww = (wd - pair) / 2
                            holes += [(c - (ww + pair) / 2, yy, ww, t["h"], st), (c + (ww + pair) / 2, yy, ww, t["h"], st)]
                            if t.get("lintel", fs.get("lintel")):
                                lh, lm = t.get("lintel", fs.get("lintel"))
                                f.box(c - wd / 2 - 0.2, c + wd / 2 + 0.2, yy + t["h"], yy + t["h"] + lh, -0.05, 0.08, lm)
                        else:
                            holes.append((c, yy, wd, t["h"], st))
                            if t.get("lintel", fs.get("lintel")):
                                lh, lm = t.get("lintel", fs.get("lintel"))
                                f.box(c - wd / 2 - 0.2, c + wd / 2 + 0.2, yy + t["h"], yy + t["h"] + lh, -0.05, 0.08, lm)
                f.wall_with(0, f.len, y0, y1, tw, holes)
                y = y1
                continue
            n = t.get("n") or int((s_b - s_a) / pitch + 0.35)
            if n < 1 or s_b - s_a < t["w"] + 0.3:
                continue
            step = (s_b - s_a) / n
            if t.get("fixed"):
                step = pitch
                s_a = (s_a + s_b) / 2 - n * pitch / 2
                s_b = s_a + n * pitch
            wid = min(t["w"], step - 0.2) if t["w"] > 0 else step + t["w"]
            y1 = y0 + rows * fh
            f.rect(0, f.len, y, y0, fs.get("under", wall))
            f.rect(0, s_a, y0, y1, tw)
            f.rect(s_b, f.len, y0, y1, tw)
            skip = set(t.get("skip", []))
            k = 0
            while k < n:
                if k in skip:
                    f.rect(s_a + k * step, s_a + (k + 1) * step, y0, y1, tw)
                    k += 1
                    continue
                j = k
                while j < n and j not in skip:
                    j += 1
                f.bays(st, s_a + k * step, step, j - k, y0, fh, rows, wid, t["h"])
                k = j
            pier = t.get("piers")
            if pier:
                pw, po = pier.get("w", 0.5), pier.get("out", 0.2)
                every = pier.get("every", 1)
                for k in range(0, n + 1, every):
                    s = s_a + k * step
                    f.box(s - pw / 2, s + pw / 2, pier.get("y0", y0), pier.get("y1", y1), -0.05, po, pier.get("mat", tw))
            y = y1
        f.rect(0, f.len, y, top, wall)
        self.dress(f, w, fs)

    def dress(self, f, w, fs):
        for bd in fs.get("bands", []):
            y0, y1, out, m = bd[:4]
            if len(bd) > 4 and bd[4] == "rel":
                y0, y1 = w["eave"] + y0, w["eave"] + y1
            if y1 > f.lo + 0.2 and y0 >= f.y0 - 0.01:
                f.box(-out, f.len + out, y0, y1, -0.1, out, m)
        q = fs.get("quoins")
        if q:
            m, qw, qh, ya, yb = q
            for end, sg in ((0.0, 1), (f.len, -1)):
                if (end == 0 and f.off > 0.05) or (end > 0 and f.off + f.len < f.full - 0.05):
                    continue
                yy, i = max(ya, f.lo), 0
                while yy + qh <= yb:
                    L = qw if i % 2 == 0 else qw * 0.6
                    a, b = sorted((end - sg * 0.04, end + sg * L))
                    f.box(a, b, yy, yy + qh - 0.06, -0.05, 0.04, m)
                    yy += qh
                    i += 1
        self.crown(f, w, fs)

    def features(self, w):
        """Data-driven entrances and wall gables."""
        self.frame(w["frame"])
        r = w["rect"]
        for e in w.get("entries", []):
            f = self.side_face(r, e["side"], 0, w["eave"], w)
            s = e.get("s", f.len / 2)
            y = e.get("y", round(f.g(s, 3.0) + e.get("up", 0.5), 2))
            kw = {k: v for k, v in e.items() if k not in ("side", "s", "y", "up")}
            self.entry(f, s, y, **kw)
        for gb in w.get("gables", []):
            f = self.side_face(r, gb["side"], 0, w["eave"], w)
            self.gable(f, gb["s"], w["eave"], gb["w"], gb.get("rise", w["rise"]), gb.get("back", 5.0),
                       gb.get("wall", w.get("wall", "stone")), gb.get("roof", w.get("roof_mat", "slate")),
                       gb.get("coping"), gb.get("h", 0.0))

    def gable(self, f, s, y, wid, rise, back, wall="stone", roof="slate", coping=None, h=0.0, out=0.0):
        """Cross gable rising from a wall plane, running `back` into the main roof."""
        d = f.sub(s - wid / 2, s + wid / 2, out)
        a, b = d.at(0, 0), d.at(wid, -back)
        r = [min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])]
        if h > 0:
            d.rect(0, wid, y - 0.6, y + h, wall)
            for e in (0, wid):
                self.quad([(*d.at(e, 0), y - 0.6), (*d.at(e, -back), y - 0.6), (*d.at(e, -back), y + h), (*d.at(e, 0), y + h)], wall, (*d.at(wid / 2, -back / 2), y))
        self.roof(r, y + h, rise, f.side in (2, 3), 0, 0, roof, wall)
        if coping:
            d.rake(-0.15, y + h - 0.1, wid / 2, y + h + rise + 0.05, 0.38, -0.3, 0.12, coping)
            d.rake(wid + 0.15, y + h - 0.1, wid / 2, y + h + rise + 0.05, 0.38, -0.3, 0.12, coping)
        return d

    def gable_end(self, w, side):
        if w.get("roof", "flat") != "pitch" or w["rise"] <= 0:
            return False
        along_u = w.get("axis", "u") == "u"
        if (along_u and side in (2, 3)) or (not along_u and side in (0, 1)):
            return w.get("hip", [0, 0])[0 if side in (0, 2) else 1] <= 0
        return False

    def crown(self, f, w, fs):
        eave = w["eave"]
        kind = w.get("roof", "flat")
        c = fs.get("cornice")
        if c and not self.gable_end(w, f.side):
            h, out, m = c[:3]
            f.box(-out, f.len + out, eave - h * 0.45, eave, -0.1, out, m)
            f.box(-out * 0.5, f.len + out * 0.5, eave - h, eave - h * 0.45, -0.1, out * 0.5, m)
        if kind == "flat":
            p = w.get("parapet", 0.0)
            if p > 0:
                t = 0.3
                wall = fs.get("wall", w.get("wall", "stone"))
                f.box(0, f.len, eave - 0.05, eave + p, -t, -0.01, wall)
                cp = w.get("coping", "trim")
                f.box(-0.06, f.len + 0.06, eave + p, eave + p + 0.12, -t - 0.06, 0.07, cp)
        elif kind in ("pitch", "mansard"):
            ov = w.get("overhang", 0.3)
            gut = w.get("gutter", "panel")
            if self.gable_end(w, f.side):
                if abs(f.len - f.full) < 0.1 and w.get("coping"):
                    c0, rk = f.len / 2, w["rise"]
                    f.rake(-0.1, eave, c0, eave + rk + 0.05, 0.4, -0.35, 0.12, w["coping"])
                    f.rake(f.len + 0.1, eave, c0, eave + rk + 0.05, 0.4, -0.35, 0.12, w["coping"])
            elif ov > 0:
                drop = w.get("_drop", 0.0)
                # Fascia and gutter along the drainage edge, soffit back to the wall.
                f.box(-ov, f.len + ov, eave - drop - 0.22, eave - drop + 0.02, -0.05, ov + 0.04, w.get("fascia", "trim"))
                if gut:
                    f.box(-ov - 0.1, f.len + ov + 0.1, eave - drop - 0.16, eave - drop, ov + 0.04, ov + 0.16, gut)

    def build_roof(self, w):
        r, eave, rise = w["rect"], w["eave"], w["rise"]
        kind = w.get("roof", "flat")
        rm = w.get("roof_mat", "flat" if kind == "flat" else "slate")
        wall = w.get("wall", "stone")
        ov = w.get("overhang", 0.3)
        if kind == "flat":
            self.roof(r, eave, 0, True, 0, 0, rm, wall)
        elif kind == "pitch":
            along_u = w.get("axis", "u") == "u"
            h0, h1 = w.get("hip", [0, 0])
            half = ((r[3] - r[1]) if along_u else (r[2] - r[0])) / 2
            drop = rise / half * ov
            w["_drop"] = drop
            e0 = ov if h0 > 0 else w.get("rake", 0.0)
            e1 = ov if h1 > 0 else w.get("rake", 0.0)
            k = (half + ov) / half
            if along_u:
                R = [r[0] - e0, r[1] - ov, r[2] + e1, r[3] + ov]
            else:
                R = [r[0] - ov, r[1] - e0, r[2] + ov, r[3] + e1]
            self.roof(R, eave - drop, rise + drop, along_u, h0 * k, h1 * k, rm, wall)
        elif kind == "mansard":
            ins = w.get("inset", 2.0)
            drop = rise / ins * ov
            w["_drop"] = drop
            R = [r[0] - ov, r[1] - ov, r[2] + ov, r[3] + ov]
            self.deck(R, eave - drop, eave + rise, ins + ov, ins + ov, rm, w.get("deck_mat", "flat"))

    # -- common details
    def entry(self, f, s, y, wid=2.4, h=2.8, st=None, surround="lime", sw=0.4, out=0.25, canopy=None,
              steps=True, landing=1.5, wall="stone", depth=0.5, step_w=None, rails=True):
        """Projecting entrance surround with recessed glazed doors and steps."""
        st = self.st(st or "door") if (st or "door" in self.styles) else self.st(dict(wall=wall, mull=1, trans=0, frame="panel", bar=0.12, sash=0.1))
        # The opening must stay in front of the wall plane behind the portal.
        depth = min(depth, out - 0.04) if out > 0.1 else depth
        st = dict(st, depth=depth, lift=0.0, sill=0.0)
        k = wid / 2
        head = abs(st["head"])
        g = min(f.g(s, landing + 1.0), y)
        # Portal block standing proud of the wall, opening cut through it.
        p = f.sub(s - k - sw, s + k + sw, out)
        p.bays(dict(st, wall=surround, reveal=surround, surround=0.0, lintel=0.0), 0, wid + 2 * sw, 1, y, h + sw, 1, wid, h)
        for e in (0.0, p.len):
            f.M.quad([(*p.at(e, -out - 0.05), y), (*p.at(e, 0), y), (*p.at(e, 0), y + h + sw), (*p.at(e, -out - 0.05), y + h + sw)], surround, (*p.at(p.len / 2, -out / 2), y + 1))
        f.M.quad([(*p.at(0, -out - 0.05), y + h + sw), (*p.at(p.len, -out - 0.05), y + h + sw), (*p.at(p.len, 0), y + h + sw), (*p.at(0, 0), y + h + sw)], surround, (*p.at(p.len / 2, -out / 2), y))
        # Transom over the doors.
        if h > 2.6 and head == 0:
            p.box(sw, sw + wid, y + 2.25, y + 2.37, -depth, -depth + 0.1, st["frame"])
        hw = (step_w or wid + 2 * sw + 0.6) / 2
        if steps and y - g > 0.12:
            f.steps(s - hw, s + hw, g, y, landing, 0.32, "concrete")
            if rails and y - g > 0.4:
                n = max(1, round((y - g) / 0.16))
                run = (n - 1) * 0.32
                for e in (s - hw + 0.15, s + hw - 0.15):
                    self.rail(f, e, y, g, landing, run)
        else:
            f.box(s - hw, s + hw, g - 1.0, y, -0.3, landing, "concrete")
        if canopy:
            cw, cd, ch, cm = canopy
            f.box(s - cw / 2, s + cw / 2, y + h + sw + 0.1, y + h + sw + 0.1 + ch, -0.05, cd, cm)
        return p

    def rail(self, f, s, y, g, landing, run, m="iron"):
        f.box(s - 0.03, s + 0.03, y, y + 0.95, landing - 0.03, landing + 0.03, m)
        f.box(s - 0.03, s + 0.03, g, g + 0.95, landing + run - 0.03, landing + run + 0.03, m)
        f.box(s - 0.03, s + 0.03, y + 0.9, y + 0.96, 0.3, landing, m)
        a, b = f.at(s, landing), f.at(s, landing + run)
        self.beam((*a, y + 0.93), (*b, g + 0.93), 0.06, m)

    def beam(self, a, b, t, m):
        """Thin square beam between two 3D points."""
        du, dv = b[0] - a[0], b[1] - a[1]
        L = math.hypot(du, dv) or 1.0
        pu, pv = -dv / L * t / 2, du / L * t / 2
        mid = tuple((a[i] + b[i]) / 2 for i in range(3))
        C = [(pu, pv, t / 2), (-pu, -pv, t / 2), (-pu, -pv, -t / 2), (pu, pv, -t / 2)]
        for i in range(4):
            c0, c1 = C[i], C[(i + 1) % 4]
            q = [tuple(p[j] + c[j] for j in range(3)) for p, c in ((a, c0), (b, c0), (b, c1), (a, c1))]
            self.quad(q, m, mid)

    def dormer(self, f, s, y, wid, h, rise, back, st, wall="stone", roof="slate", inset=0.0, coping=None):
        """Gabled dormer or wall gable on face f; front sits `inset` behind the wall."""
        d = f.sub(s - wid / 2, s + wid / 2, -inset)
        ww, wh = st.get("w", wid * 0.55), st.get("h", h * 0.7)
        wy = y + st.get("y", (h - wh) * 0.5)
        d.wall_with(0, wid, y - 1.0, y + h, wall, [(wid / 2, wy, ww, wh, dict(st, wall=wall))])
        a, b = d.at(0, 0), d.at(wid, -back)
        r = [min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])]
        along_u = f.side in (2, 3)
        for e in (0, wid):
            self.quad([(*d.at(e, 0), y - 1.0), (*d.at(e, -back), y - 1.0), (*d.at(e, -back), y + h), (*d.at(e, 0), y + h)], wall, (*d.at(wid / 2, -back / 2), y))
        if rise > 0:
            ov = 0.0 if coping else 0.12
            self.roof([r[0] - ov, r[1] - ov, r[2] + ov, r[3] + ov], y + h, rise, along_u, 0, 0, roof, wall)
            if coping:
                d.rake(-0.1, y + h, wid / 2, y + h + rise + 0.05, 0.35, -0.3, 0.1, coping)
                d.rake(wid + 0.1, y + h, wid / 2, y + h + rise + 0.05, 0.35, -0.3, 0.1, coping)
        return d

    def hvac(self, u0, v0, u1, v1, y, h=1.6, m="hvac"):
        self.box(u0 + 0.15, v0 + 0.15, u1 - 0.15, v1 - 0.15, y - 0.2, y + 0.3, "granite")
        self.box(u0, v0, u1, v1, y + 0.3, y + h, "louver", m)
        self.box(u0 - 0.05, v0 - 0.05, u1 + 0.05, v1 + 0.05, y + h, y + h + 0.1, m)
        L, W = u1 - u0, v1 - v0
        n = max(1, int(max(L, W) / max(min(L, W), 0.5)))
        rr = min(L, W) * 0.32
        for i in range(min(n, 4)):
            t = (i + 0.5) / min(n, 4)
            cu, cv = (u0 + L * t, (v0 + v1) / 2) if L >= W else ((u0 + u1) / 2, v0 + W * t)
            self.prism(cu, cv, rr, rr, y + h + 0.1, y + h + 0.25, 10, "granite", "panel")

    def chimney(self, u, v, hu, hv, y0, y1, m="brick", cap="lime"):
        self.box(u - hu, v - hv, u + hu, v + hv, y0, y1, m)
        self.box(u - hu - 0.12, v - hv - 0.12, u + hu + 0.12, v + hv + 0.12, y1, y1 + 0.25, cap)
        self.box(u - hu + 0.15, v - hv + 0.15, u + hu - 0.15, v + hv - 0.15, y1 + 0.25, y1 + 0.3, "panel")

    def human(self, u, v):
        """1.8 m scale figure, emitted only for review renders."""
        g = self.G(u, v)
        self.box(u - 0.16, v - 0.1, u - 0.02, v + 0.1, g, g + 0.85, "navy")
        self.box(u + 0.02, v - 0.1, u + 0.16, v + 0.1, g, g + 0.85, "navy")
        self.box(u - 0.24, v - 0.13, u + 0.24, v + 0.13, g + 0.85, g + 1.52, "yellow")
        self.prism(u, v, 0.11, 0.1, g + 1.55, g + 1.8, 8, "copper")

    # -- output
    def outline(self):
        polys = []
        for w in self.wings:
            if w.get("nofoot"):
                continue
            sub = tuple(self.spec.get("subframes", {}).get(w["frame"], (0, 0, 0)))
            polys.append(Polygon([self.to_main(*p, sub) for p in box(*w["rect"]).exterior.coords]))
        for poly in self.spec.get("extra_foot", []):
            polys.append(Polygon(poly))
        g = unary_union([p.buffer(0.02, join_style=2) for p in polys]).buffer(-0.02, join_style=2).simplify(0.05)
        if g.geom_type != "Polygon":
            g = max(g.geoms, key=lambda q: q.area)
        return orient(g, 1.0)


def build(spec, terrain, review=False):
    M = Model(spec, terrain)
    name = spec.get("details", spec["slug"])
    hooks = {}
    if (ROOT / "scripts/fix8_details" / f"{name}.py").exists():
        hooks = importlib.import_module(f"fix8_details.{name}").build(M) or {}
    for w in M.wings:
        M.build_wing(w, hooks)
        M.features(w)
    M.frame("main")
    for c in spec.get("chimneys", []):
        M.chimney(*c)
    for bx in spec.get("boxes", []):
        M.box(*bx)
    for pr in spec.get("prisms", []):
        M.prism(*pr)
    for u0, v0, u1, v1, top in spec.get("rooftop_units", []):
        cu, cv = (u0 + u1) / 2, (v0 + v1) / 2
        host = [w for w in M.wings if w["frame"] == "main" and w["rect"][0] < cu < w["rect"][2] and w["rect"][1] < cv < w["rect"][3]]
        if host:
            M.frame("main")
            y = max(w["eave"] for w in host)
            M.hvac(u0, v0, u1, v1, y, max(0.8, M.Y(top) - y) if top > 60 else top)
    if "after" in hooks:
        M.frame("main")
        hooks["after"](M)
    if review:
        M.frame("main")
        for u, v in spec.get("scale_figures", []):
            M.human(u, v)
    return M


def apply(C, spec, M):
    b = next(b for b in C["buildings"] if b["id"] == spec["id"])
    b.pop("roofs", None)
    b.pop("units", None)
    if spec.get("keep_footprint"):
        b["footprint"] = spec["footprint"]
    else:
        b["footprint"] = M.F.ring(M.outline().exterior.coords)
    b["height"] = spec["height"]
    b["family"] = spec.get("family", b["family"])
    b["ground"] = [spec["base"], spec.get("skirt", 2.5)]
    fr = spec["frame"]
    b["wing_frame"] = [fr["ox"], fr["oz"], fr["deg"]]
    if "level" in spec:
        b["level"] = spec["level"]
    wings = []
    for w in M.wings:
        if w["frame"] != "main":
            continue
        r = w["rect"]
        wings.append({"u0": r[0], "v0": r[1], "u1": r[2], "v1": r[3], "eave": w["eave"], "rise": w["rise"],
                      "along_u": w.get("axis", "u") == "u", "hip0": 0, "hip1": 0, "roof": -1, "wall": mat(w.get("wall", "stone"))})
    b["wings"] = wings
    if not wings:
        wings.append({"u0": 0, "v0": 0, "u1": 1, "v1": 1, "eave": spec["height"], "rise": 0, "along_u": True, "hip0": 0, "hip1": 0, "roof": -1, "wall": 1})
        b["wings"] = wings
    b["wing_parts"] = compact(M.P.out)
    for s in spec.get("record_sources", []):
        if s not in b.setdefault("sources", []):
            b["sources"].append(s)
    # Entrance paving that belongs with the building.
    for sf in spec.get("surfaces", []):
        rec = {"kind": sf["kind"], "footprint": M.F.ring(orient(Polygon(sf["poly"]), 1.0).exterior.coords), "name": sf["name"], "_fix": "fix8b"}
        C["surfaces"] = [q for q in C["surfaces"] if not (q.get("_fix") == "fix8b" and q.get("name") == sf["name"])] + [rec]
    return b


def main(argv):
    review = "--review" in argv
    out = CAMPUS
    only = []
    for a in argv:
        if a.startswith("--out="):
            out = Path(a[6:])
        elif not a.startswith("--"):
            only.append(a)
    C = json.loads(CAMPUS.read_text())
    specs = [json.loads(p.read_text()) for p in sorted(SPECS.glob("*.json"))]
    specs = [s for s in specs if not only or s["slug"] in only]
    # Settle footprints and bases first so terrain pads match the final records.
    T0 = Terrain(C["buildings"])
    for s in specs:
        M = Model(s, T0)
        b = next(b for b in C["buildings"] if b["id"] == s["id"])
        b["footprint"] = s["footprint"] if s.get("keep_footprint") else M.F.ring(M.outline().exterior.coords)
        b["ground"] = [s["base"], s.get("skirt", 2.5)]
        if "level" in s:
            b["level"], b["wing_frame"] = s["level"], [s["frame"][k] for k in ("ox", "oz", "deg")]
    T = Terrain(C["buildings"])
    for s in specs:
        M = build(s, T, review)
        parts = apply(C, s, M)["wing_parts"]
        size = len(json.dumps(parts, separators=(",", ":"))) // 1000
        print(f"{s['name']}: {len(M.wings)} wings, {len(parts) // 12} parts, ~{triangles(parts)} triangles, {size} kB")
    total = sum(triangles(b["wing_parts"]) for b in C["buildings"] if b.get("wings") and b["wings"][0]["roof"] < 0)
    print(f"fix8 rebuilds: ~{total} of {BUDGET} triangles")
    if total > BUDGET:
        sys.exit("fix8 rebuilds exceed the triangle budget")
    out.write_text(json.dumps(C, separators=(",", ":")))


if __name__ == "__main__":
    main(sys.argv[1:])
