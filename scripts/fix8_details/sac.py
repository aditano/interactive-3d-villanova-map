"""St. Augustine Center: gabled front, diamond window, octagonal dome."""
import math

W = "precast"
E = "zinc"  # darker block on the entrance bay
TRIM = "trim"
FH = 3.35
F0 = 0.2  # first floor


def build(M):
    S = M.spec
    win = M.st("win")
    court = M.st("court")
    eave = M.by_id["front"]["eave"]
    rise = M.by_id["front"]["rise"]

    def opening(f, holes, s, y, wid, h=1.9, pair=True, st=win, lintel=True):
        if y < f.g(s, 1.0) - 0.9:
            return
        if pair:
            ww = (wid - 0.6) / 2
            holes += [(s - (ww + 0.6) / 2, y, ww, h, st), (s + (ww + 0.6) / 2, y, ww, h, st)]
        else:
            holes.append((s, y, wid, h, st))
        if lintel:
            f.box(s - wid / 2 - 0.25, s + wid / 2 + 0.25, y + h, y + h + 0.3, -0.05, 0.07, TRIM)

    def dots(f, s, y, k=0.32, m="recess"):
        for ds, dy in ((0, k), (0, -k), (k, 0), (-k, 0)):
            f.rect(s + ds - 0.13, s + ds + 0.13, y + dy - 0.13, y + dy + 0.13, m, 0.04)

    def quad4(f, s, y):
        for ds in (-0.32, 0.32):
            for dy in (-0.32, 0.32):
                f.rect(s + ds - 0.22, s + ds + 0.22, y + dy - 0.22, y + dy + 0.22, "recess", 0.04)

    def eave_line(f, gaps=()):
        cuts = [0.0]
        for a, b in sorted(gaps):
            cuts += [max(a, 0), min(b, f.len)]
        cuts.append(f.len)
        for a, b in zip(cuts[::2], cuts[1::2]):
            f.box(a, b, eave - 0.4, eave - 0.15, -0.05, 0.1, TRIM)
            f.box(a, b, eave - 0.15, eave + 0.08, -0.1, 0.36, "zinc")

    def base(f, holes, top):
        """Coursed stone base below `top`, with the same openings."""
        lo = [(a, b, c, d, dict(st, wall="concrete")) for a, b, c, d, st in holes if b < top]
        hi = [q for q in holes if q[1] >= top]
        f.wall_with(0, f.len, f.y0, top, "concrete", lo)
        return hi + [(a, b, c, d, None) for a, b, c, d, _ in lo if b + d > top]

    def front(M, f):
        if f.side == 1:
            return generic(M, f)
        if f.side != 0:
            return generic(M, f)
        holes, gaps = [], []
        gs = [f.s_of(u, f.v) for u in S["front_gables"]]
        gs = [s for s in gs if 0 < s < f.len]
        left = f.u < 0
        for i, s in enumerate(gs):
            outer = (i == 0) if left else (i == len(gs) - 1)
            for r in range(4):
                y = F0 + r * FH + 0.9
                if r == 0 and outer:
                    holes.append((s, F0 - 0.2, 4.2, 3.2, M.st("portal")))
                    f.box(s - 2.9, s + 2.9, F0 + 3.5, F0 + 3.85, -0.05, 0.16, TRIM)
                    g = min(f.g(s, 2.0), F0 - 0.2)
                    f.steps(s - 2.6, s + 2.6, g, F0 - 0.2, 1.2, 0.32, "concrete")
                    for k in range(9):
                        if 3 <= k <= 5:
                            continue
                        q = s - 1.9 + k * 0.475
                        f.box(q - 0.03, q + 0.03, F0 - 0.2, F0 + 1.3, -0.5, -0.44, "iron")
                    continue
                opening(f, holes, s, y, 3.2)
            M.gable(f, s, eave, 5.8, rise - 0.2, 5.4, W, "slate", TRIM)
            gaps.append((s - 2.8, s + 2.8))
            dots(f, s, eave + 0.9)
            if i:
                quad4(f, (s + gs[i - 1]) / 2, eave - 1.3)
        s1 = 3.6 if left else f.len - 3.6
        for r in range(4):
            opening(f, holes, s1, F0 + r * FH + 0.9, 1.3, pair=False)
        top = F0 + 1.6
        hi = base(f, holes, top)
        f.wall_with(0, f.len, top, eave, W, hi)
        eave_line(f, gaps)

    def entry(M, f):
        if f.side != 0:
            f.rect(0, f.len, f.y0, f.y1, E)
            f.box(0, f.len, f.y1 - 0.3, f.y1, -0.05, 0.12, TRIM)
            return
        c = f.len / 2
        holes = []
        dy, R = 13.2, 3.5
        cut = dy - R
        # Entrance: arched oak doors between two recessed side doors.
        holes.append((c, F0 + 0.3, 2.8, 3.6, M.st("door", depth=0.7, surround=0.45, proud=0.15, trim=TRIM)))
        for d in (-3.4, 3.4):
            holes.append((c + d, F0 + 0.3, 1.8, 2.8, M.st("side")))
            f.box(c + d - 1.1, c + d + 1.1, F0 + 3.1, F0 + 3.5, -0.05, 0.1, TRIM)
        for d in (-2.1, -0.7, 0.7, 2.1):
            holes.append((c + d, F0 + 6.2, 1.25, 1.9, dict(win, wall=E, mull=0)))
        for d in (-4.6, 4.6):
            holes.append((c + d, F0 + 6.2, 1.6, 2.4, dict(win, wall=E, mull=1)))
        f.box(c - 3.0, c + 3.0, F0 + 8.1, F0 + 8.4, -0.05, 0.1, TRIM)
        f.wall_with(0, f.len, f.y0, cut, E, [(a, b, w_, h_, dict(st, wall=E)) for a, b, w_, h_, st in holes])
        for yy in (F0 + 5.6, F0 + 9.2):
            f.box(0, f.len, yy, yy + 0.12, -0.05, 0.04, "lime")
        # Wall around the diamond, up into the gable.
        top_y = f.y1
        rk = 5.0
        P = lambda pts: f.poly(pts, E)
        P([(0, cut), (c, cut), (c - R, dy), (0, dy)])
        P([(c, cut), (f.len, cut), (f.len, dy), (c + R, dy)])
        P([(0, dy), (c - R, dy), (c - R + (top_y - dy), top_y), (0, top_y)])
        P([(c + R, dy), (f.len, dy), (f.len, top_y), (c + R - (top_y - dy), top_y)])
        k = R - (top_y - dy)
        P([(0, top_y), (c - k, top_y), (c, dy + R), (c, top_y + rk)])
        P([(c + k, top_y), (f.len, top_y), (c, top_y + rk), (c, dy + R)])
        for yy in (cut + 0.8, cut + 1.8, dy - 0.6, dy + 0.6):
            k2 = R - abs(yy - dy) + 0.3
            f.box(0, c - k2, yy, yy + 0.12, -0.05, 0.04, "trim")
            f.box(c + k2, f.len, yy, yy + 0.12, -0.05, 0.04, "trim")
        D = [(c, dy - R), (c + R, dy), (c, dy + R), (c - R, dy)]
        f.poly(D, "glass", -0.4)
        inside = (*f.at(c, -0.2), dy)
        for a, b in zip(D, D[1:] + D[:1]):
            M.quad([(*f.at(a[0], 0), a[1]), (*f.at(b[0], 0), b[1]), (*f.at(b[0], -0.4), b[1]), (*f.at(a[0], -0.4), a[1])], "lime",
                   (2 * f.at((a[0] + b[0]) / 2, -0.2)[0] - inside[0], 2 * f.at((a[0] + b[0]) / 2, -0.2)[1] - inside[1], a[1] + b[1] - dy))
            f.rake(a[0], a[1], b[0], b[1], 0.35, -0.05, 0.12, "lime")
            f.rake(a[0], a[1], b[0], b[1], 0.22, -0.4, -0.25, "navy")
        for d in (-1.65, 0, 1.65):
            e = R - abs(d)
            t = 0.12 if d == 0 else 0.07
            f.box(c + d - t, c + d + t, dy - e, dy + e, -0.4, -0.3, "navy")
            f.box(c - e, c + e, dy + d - t, dy + d + t, -0.4, -0.31, "navy")
        # Roof of the projecting gable.
        r = f.wing["rect"]
        M.roof([r[0], r[1] + 0.05, r[2], -13.5], top_y, rk, False, 0, 0, "slate", E)
        f.rake(-0.2, top_y - 0.15, c, top_y + rk + 0.08, 0.45, -0.35, 0.14, TRIM)
        f.rake(f.len + 0.2, top_y - 0.15, c, top_y + rk + 0.08, 0.45, -0.35, 0.14, TRIM)
        for e in (0.25, f.len - 0.25):
            f.box(e - 0.3, e + 0.3, top_y - 0.8, top_y, -0.05, 0.16, TRIM)
        # Canopy over the doors and steps with rails.
        f.box(c - 5.0, c + 5.0, F0 + 4.5, F0 + 5.0, -0.05, 2.2, "precast")
        f.box(c - 5.05, c + 5.05, F0 + 4.95, F0 + 5.15, -0.05, 2.25, TRIM)
        g = min(f.g(c, 4.0), F0 + 0.3 - 0.32)
        f.steps(c - 4.5, c + 4.5, g, F0 + 0.3, 2.0, 0.34, "concrete")
        n = max(1, round((F0 + 0.3 - g) / 0.16))
        for e in (c - 1.6, c + 1.6):
            M.rail(f, e, F0 + 0.3, g, 2.0, max(0.4, (n - 1) * 0.34))

    def generic(M, f):
        wid = f.wing["id"]
        cu, cv = f.at(f.len / 2, 2)
        inner = -24 < cu < 24.5 and -9 < cv < 8
        holes = []
        n = max(1, int((f.len - 1.0) / (4.2 if inner else 4.6) + 0.3))
        if f.len < 3:
            n = 0
        pitch = (f.len - 1.0) / max(n, 1)
        rear = wid == "rear" and f.side == 1
        gaps = []
        for k in range(n):
            s = 0.5 + (k + 0.5) * pitch
            if rear and abs(f.at(s)[0] - 0.4) < 5.5:
                continue
            for r in range(-1, 4):
                y = F0 + r * FH + 0.9
                if inner:
                    if r >= 0:
                        holes.append((s, y, min(2.6, pitch - 1.0), 1.9, court))
                else:
                    opening(f, holes, s, y, min(2.9, pitch - 1.2), lintel=False, st=dict(win, lintel=0.2))
        if rear:
            c = f.s_of(0.4, f.v)
            holes.append((c, F0 - FH, 3.0, 3.0, M.st("side", glass="glass", depth=0.6)))
            f.box(c - 2.4, c + 2.4, F0 - FH + 3.2, F0 - FH + 3.5, -0.05, 1.8, "zinc")
            f.box(c - 2.2, c + 2.2, f.y0, F0 - FH, -0.3, 2.0, "concrete")
            for r in range(4):
                opening(f, holes, c, F0 + r * FH + 0.9, 3.4, pair=False, st=dict(win, mull=2))
            M.gable(f, c, eave, 9.0, rise + 0.3, 5.6, W, "slate", TRIM)
            dots(f, c, eave + 1.1, 0.4)
            gaps.append((c - 4.5, c + 4.5))
        if inner:
            f.wall_with(0, f.len, f.y0, eave, W, holes)
            f.box(0, f.len, eave - 0.2, eave + 0.05, -0.1, 0.3, "zinc")
            return
        top = F0 + 0.4
        hi = base(f, holes, top)
        f.wall_with(0, f.len, top, eave, W, hi)
        f.box(0, f.len, top - 0.1, top + 0.1, -0.05, 0.1, "precast")
        eave_line(f, gaps)
        for s in (0.4, f.len - 0.4):
            if f.len > 8:
                f.box(s - 0.07, s + 0.07, f.y0, eave - 0.1, 0.0, 0.16, "zinc")

    def after(M):
        for r in S["roofs"]:
            M.roof(r["rect"], eave - 0.1, rise + 0.1, r["axis"] == "u", *r["hip"], "slate", W)
        # Fill between the end wings and the courtyards, and over the core.
        M.box(-24.2, -8.8, -23.6, 7.6, eave - 0.3, eave, "flat")
        M.box(24.2, -8.8, 25.1, 7.6, eave - 0.3, eave, "flat")
        M.deck([-10.8, -14.0, 11.2, 12.5], eave - 0.1, eave + 1.6, 6.0, 0.01, "slate", "flat")
        M.roof([-10.6, -14.0, 11.0, -5.0], eave, 3.0, False, 0, 0, "slate", W)
        # Mechanical well behind the dome.
        M.box(-4.6, 4.0, 5.4, 11.8, eave, eave + 1.75, "lightflat", "flat")
        for a, b, c, d in ((-4.8, 4.0, -4.5, 12.0), (5.3, 4.0, 5.6, 12.0), (-4.8, 11.8, 5.6, 12.1)):
            M.box(a, b, c, d, eave, eave + 3.3, "louver", "zinc")
        M.hvac(-3.2, 6.0, 0.2, 8.0, eave + 1.75, 1.5)
        M.hvac(1.2, 8.6, 4.0, 10.6, eave + 1.75, 1.3)
        # Octagonal dome with clerestory drum and gilded cross.
        d = S["dome"]
        u, v, r = d["u"], d["v"], d["r"]
        y0, y1 = M.Y(d["drum_abs"]), M.Y(d["top_abs"])
        M.prism(u, v, r, r, eave, y0 - 1.3, 8, W)
        M.prism(u, v, r - 0.15, r - 0.15, y0 - 1.3, y0 - 0.2, 8, "glass")
        for i in range(8):
            a = math.radians(22.5 + 45 * i)
            M.prism(u + (r - 0.1) * math.cos(a), v + (r - 0.1) * math.sin(a), 0.3, 0.3, y0 - 1.3, y0 - 0.2, 6, "lime")
            a2 = math.radians(45 * i)
            M.prism(u + (r - 0.5) * math.cos(a2), v + (r - 0.5) * math.sin(a2), 0.08, 0.08, y0 - 1.3, y0 - 0.2, 4, "zinc")
        M.prism(u, v, r + 0.3, r + 0.3, y0 - 0.25, y0 + 0.05, 8, "zinc")
        M.prism(u, v, r + 0.25, 0.4, y0 + 0.05, y1, 8, "zinc")
        M.prism(u, v, 0.45, 0.3, y1 - 0.1, y1 + 0.4, 8, "zinc")
        M.box(u - 0.1, v - 0.1, u + 0.1, v + 0.1, y1 + 0.4, y1 + 3.0, "gold")
        M.box(u - 0.8, v - 0.09, u + 0.8, v + 0.09, y1 + 2.0, y1 + 2.2, "gold")
        # Courtyard paving.
        for a, b in ((-23.6, -10.6), (11.0, 24.2)):
            M.box(a, -8.8, b, 7.6, -3, -0.1, "concrete", "pavers")
            M.box(a + 3, -5.5, b - 3, 4.3, -0.1, 0.25, "concrete", "grass")

    return {"front": front, "entry": entry, "sac": generic, "after": after}
