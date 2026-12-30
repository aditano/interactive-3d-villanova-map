"""Connelly Center: four gabled bays with exposed timber trusses."""

W = "concrete"
TIMBER = "wood"


def build(M):
    S = M.spec
    shop = M.st("shop")
    bays = [w for w in M.wings if w["style"] == "bay"]
    E, RISE = bays[0]["eave"], bays[0]["rise"]

    def roof_y(w, u):
        a, b = w["span"]
        return E + RISE * (1 - abs(u - (a + b) / 2) / ((b - a) / 2))

    def glazing(f, s0, s1, y0, y1, n):
        p = (s1 - s0) / n
        return [(s0 + (k + 0.5) * p, y0, p - 0.9, y1 - y0, dict(shop, mull=max(1, int((p - 0.9) / 1.6)))) for k in range(n)]

    def gable(f, w):
        a, b = w["span"]
        sa, sb, sc = f.s_of(a, f.v), f.s_of(b, f.v), f.s_of((a + b) / 2, f.v)
        half = (b - a) / 2
        ry = lambda s: E + RISE * (1 - abs(s - sc) / half)
        top = E + RISE
        # Glazed gable between the tie beam and the roof.
        pts = [(0, E), (f.len, E)] + [(s, ry(s)) for s in (f.len, sc, 0) if ry(s) - E > 0.05]
        f.poly(pts, "glass", -0.25)
        f.box(0, f.len, E - 0.25, E + 0.05, -0.3, 0.05, TIMBER)
        for d in (-4.4, -2.2, 0, 2.2, 4.4):
            f.box(sc + d - 0.05, sc + d + 0.05, E, ry(sc + d), -0.25, -0.18, "panel")
        # Exposed W truss standing in the porch.
        depth = (f.v - w["roof_v"][0]) if f.side == 0 else (w["roof_v"][1] - f.v)
        o0, o1 = depth - 1.0, depth - 0.7
        lo, hi = min(sa, sb), max(sa, sb)
        f.box(lo + 0.3, hi - 0.3, E - 0.15, E + 0.3, o0, o1, TIMBER)
        f.rake(lo + 0.2, ry(lo + 0.2) - 0.3, sc, top - 0.3, 0.35, o0 + 0.02, o1 - 0.02, TIMBER)
        f.rake(hi - 0.2, ry(hi - 0.2) - 0.3, sc, top - 0.3, 0.35, o0 + 0.02, o1 - 0.02, TIMBER)
        q = half / 3
        for k in (-1, 1):
            f.rake(sc + k * q, E + 0.2, sc, top - 0.4, 0.28, o0 + 0.04, o1 - 0.04, TIMBER)
            f.rake(sc + k * q, E + 0.2, sc + k * 1.6 * q, ry(sc + k * 1.6 * q) - 0.4, 0.28, o0 + 0.04, o1 - 0.04, TIMBER)
            f.rake(sc + k * 2.1 * q, E + 0.2, sc + k * 1.6 * q, ry(sc + k * 1.6 * q) - 0.4, 0.28, o0 + 0.04, o1 - 0.04, TIMBER)
        f.box(sc - 1.5 * q, sc + 1.5 * q, ry(sc + 1.5 * q) - 0.5, ry(sc + 1.5 * q) - 0.25, o0 + 0.06, o1 - 0.06, TIMBER)

    def bay(M, f):
        w = f.wing
        i = w["id"]
        if f.covered:
            f.rect(0, f.len, f.y0, E, W)
            return
        head = E - 0.9
        if f.side in (0, 1):
            gable(f, w)
            c = f.len / 2
            if f.side == 0 and i == "bay2":
                holes = [(c, 0.0, 6.0, 3.0, M.st("door")), (c, 3.1, 6.0, head - 3.1, dict(shop, mull=3, trans=0, sill=0))]
                for d in (-5.0, 5.0):
                    holes.append((c + d, 0.6, 3.2, head - 0.6, shop))
                # Projecting vestibule.
                v = f.sub(c - 3.0, c + 3.0, 1.6)
                v.wall_with(0, 6.0, 0.0, 3.0, "panel", [(3.0, 0.0, 5.4, 2.8, M.st("door"))])
                for e in (0.0, 6.0):
                    M.quad([(*v.at(e, 0), 0), (*v.at(e, -1.6), 0), (*v.at(e, -1.6), 3.0), (*v.at(e, 0), 3.0)], "glass", (*v.at(3, -0.8), 1.5))
                f.box(c - 3.3, c + 3.3, 3.0, 3.3, -0.1, 2.0, "panel")
            elif f.side == 0 and i == "bay3":
                holes = [(2.6, 0.3, 3.4, head - 0.3, shop), (f.len - 4.2, 0.3, 6.4, head - 0.3, dict(shop, mull=3))]
                f.box(4.6, f.len - 7.7, head - 0.1, head + 0.15, -0.05, 0.08, "lime")
            else:
                holes = glazing(f, 0.4, f.len - 0.4, 0.5 if f.side == 0 else 0.3, head, 3)
            f.wall_with(0, f.len, f.y0, head, W, holes)
            f.wall_with(0, f.len, head, E, "panel", [(c, head + 0.15, f.len - 1.6, 0.45, dict(shop, wall="panel", mull=6, trans=0, sill=0, depth=0.15, sash=0))])
            for e in (0.5, f.len - 0.5):
                f.box(e - 0.55, e + 0.55, f.y0, head, -0.1, 0.5, W)
                f.box(e - 0.6, e + 0.6, head, head + 0.2, -0.1, 0.55, "lime")
            return
        n = max(1, round(f.len / 5.2))
        holes = glazing(f, 0.3, f.len - 0.3, 0.6, head, n) if f.len > 3 else []
        f.wall_with(0, f.len, f.y0, head, W, holes)
        f.rect(0, f.len, head, E, "panel")
        f.box(0, f.len, head, head + 0.25, -0.05, 0.12, "lime")
        p = (f.len - 0.6) / n
        for k in range(n + 1):
            s = 0.3 + k * p
            f.box(max(0, s - 0.4), min(f.len, s + 0.4), f.y0, head, -0.05, 0.35, W)

    def link(M, f):
        w = f.wing
        e = w["eave"]
        holes = []
        if f.len > 4:
            holes = [(f.len / 2, 0.1, min(4.5, f.len - 2), 2.9, dict(shop, mull=3, sill=0))]
        f.wall_with(0, f.len, f.y0, f.y1, W, holes)
        f.box(0, f.len, e - 0.4, e - 0.15, -0.05, 0.1, "lime")
        M.crown(f, w, {})

    def east(M, f):
        w = f.wing
        e = w["eave"]
        holes = []
        if f.side == 3:
            for t in (0.36, 0.64):
                holes.append((f.len * t, 0.8, 6.0, 4.6, M.st("tall")))
        if f.side == 2 and not f.covered and f.len > 8:
            holes.append((f.len / 2, 0.1, 3.0, 2.8, dict(shop, mull=1, sill=0)))
        if f.side == 1:
            holes.append((f.len * 0.3, 0.1, 3.0, 2.8, dict(shop, mull=1, sill=0)))
        f.wall_with(0, f.len, f.y0, f.y1, W, holes)
        if not f.covered:
            f.box(-0.08, f.len + 0.08, f.y0, 0.6 if f.side in (0, 3) else 0.1, -0.3, 0.08, "granite")
        f.box(-0.1, f.len + 0.1, e - 0.5, e - 0.2, -0.05, 0.1, "lime")
        M.crown(f, w, {})

    def after(M):
        for k, w in enumerate(bays):
            a, b = w["span"]
            v0, v1 = w["roof_v"]
            c = (a + b) / 2
            a2 = a - (0.4 if k == 0 else 0)
            b2 = b + (0.4 if k == 3 else 0)
            top = E + RISE
            inside = (c, (v0 + v1) / 2, 0)
            above = (c, (v0 + v1) / 2, 40)
            for e in (a2, b2):
                ye = roof_y(w, e)
                M.quad([(e, v0, ye), (e, v1, ye), (c, v1, top), (c, v0, top)], "slate", inside)
                # Timber soffit under the whole roof.
                M.quad([(e, v0, ye - 0.25), (e, v1, ye - 0.25), (c, v1, top - 0.25), (c, v0, top - 0.25)], TIMBER, above)
                for side, v in ((0, v0), (1, v1)):
                    f = M.face(side, c, v, 1)
                    f.rake(f.s_of(e, v), ye - 0.15, 0, top - 0.15, 0.6, -0.15, 0.12, "lime")
            M.box(c - 0.2, v0, c + 0.2, v1, top - 0.12, top + 0.06, "zinc")
            # Fascia and gutter on exposed eaves, valley flashing between bays.
            for e, nb in ((a2, bays[k - 1] if k else None), (b2, bays[k + 1] if k < 3 else None)):
                end = nb["roof_v"][0] if nb else v1
                if end > v0 + 0.1:
                    ye = roof_y(w, e)
                    M.box(e - 0.1, v0, e + 0.1, end, ye - 0.5, ye + 0.02, "lime")
                    g = e - 0.2 if e < c else e + 0.2
                    M.box(g - 0.1, v0, g + 0.1, end, ye - 0.25, ye - 0.05, "zinc")
                if nb and e > c:
                    M.box(e - 0.2, max(v0, nb["roof_v"][0]), e + 0.2, v1, E - 0.1, E + 0.08, "zinc")
        for u, v in S["stacks"]:
            M.chimney(u, v, 1.9, 0.9, E, E + RISE + 2.2, W, "lime")
        u0, v0, u1, v1 = S["skylight"]
        w = bays[2]
        c = sum(w["span"]) / 2
        for e in (u0, u1):
            y0, y1 = roof_y(w, e) + 0.15, E + RISE + 0.2
            M.quad([(e, v0, y0), (e, v1, y0), (c, v1, y1), (c, v0, y1)], "glass", (c, 0, 0))
            M.box(e - 0.12, v0, e + 0.12, v1, y0 - 0.3, y0 + 0.08, "panel")
            for j in range(7):
                v = v0 + (v1 - v0) * j / 6
                M.beam((e, v, y0 + 0.05), (c, v, y1 + 0.05), 0.12, "panel")
            for t in (0.33, 0.66):
                u, y = e + (c - e) * t, y0 + (y1 - y0) * t
                M.box(u - 0.06, v0, u + 0.06, v1, y - 0.05, y + 0.1, "panel")
        # Screened mechanical enclosure on the east block.
        e = M.by_id["east"]["eave"]
        for r in ((26.5, -6.5, 26.8, 4.5), (37.2, -6.5, 37.5, 4.5), (26.5, -6.5, 37.5, -6.2), (26.5, 4.2, 37.5, 4.5)):
            M.box(*r, e, e + 2.6, "precast", "zinc")
        M.hvac(28.2, -1.5, 31.0, 3.0, e, 3.4)
        M.hvac(33.0, -1.5, 35.8, 3.0, e, 3.4)
        M.hvac(12.5, 5.0, 16.5, 8.0, 3.8, 1.4)
        M.hvac(13.0, -3.0, 14.6, -1.4, 3.8, 1.0)
        # Stone bands across the brick plaza.
        for u in (-33.5, -18.8, -4.1):
            M.box(u - 0.3, -34, u + 0.3, -12 if u != -4.1 else -26, -0.5, 0.06, "precast")
        M.box(-48, -28.6, 12, -28.0, -0.5, 0.07, "precast")
        # Raised planter in front of the first bay.
        M.box(-45.5, -24.5, -40.5, -21.0, -1, 0.6, W, "hedge")
        M.box(-45.6, -24.6, -40.4, -20.9, 0.45, 0.55, "lime")

    return {"bay": bay, "link": link, "east": east, "after": after}
