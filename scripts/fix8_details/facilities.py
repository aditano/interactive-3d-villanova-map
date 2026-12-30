"""Facilities Management area: shop building, Faris lab and Steam Plant."""
import math

RAIL = {"metal": 13, "zinc": 17, "white": 30, "yellow": 82}

BRICK = "precast"  # stands in for buff brick


def build(M):
    return {"facilities": fac, "faris": faris, "steam": steam}[M.spec["slug"]](M)


# ---- shared helpers --------------------------------------------------------

def layers(f, s0, s1, bands, holes=()):
    """Wall split into horizontal material bands [(top, mat), ...]."""
    y = f.y0
    for top, m in bands:
        top = min(top, f.y1)
        if top <= y + 0.01:
            continue
        hs = []
        for s, hy, w, h, st in holes:
            if hy < top and hy + h > y and s0 < s < s1:
                hs.append((s, hy, w, h, dict(st, wall=m) if st is not None and y - 0.01 <= hy < top else None))
        f.wall_with(s0, s1, y, top, m, hs)
        y = top


def plinth(f, top, holes=(), m="concrete", out=0.06):
    if f.covered:
        return
    cuts = sorted((s - w / 2, s + w / 2) for s, y, w, h, _ in holes if y < top)
    a = -out
    for c0, c1 in cuts + [(f.len + out, f.len + out)]:
        f.box(a, c0, f.y0, top, -0.1, out, m)
        a = c1


def crown(M, f, wall=None):
    M.crown(f, f.wing, {"wall": wall or f.wing["wall"]})


def bollard(M, u, v, y=None, h=1.1):
    y = M.G(u, v) if y is None else y
    M.prism(u, v, 0.1, 0.1, y - 0.3, y + h, 8, "yellow")


def stoop(M, f, s, y, w=1.6, land=1.2, rails=True, m="metal"):
    g = min(f.g(s, land + 1.5), y)
    if y - g < 0.12:
        f.box(s - w / 2, s + w / 2, g - 1.0, y, -0.3, land, "concrete")
        return
    n = max(1, round((y - g) / 0.16))
    f.steps(s - w / 2, s + w / 2, g, y, land, 0.32, "concrete", n)
    if rails and y - g > 0.3:
        for e in (s - w / 2 + 0.08, s + w / 2 - 0.08):
            stair_rail(M, f, e, y, g + (y - g) / n * 0.5, land, (n - 1) * 0.32, m)


def bar(M, a, b, t, m):
    """Axis-aligned rail between two points, as a box or a raking block."""
    du, dv = b[0] - a[0], b[1] - a[1]
    if abs(b[2] - a[2]) < 0.03:
        M.box(min(a[0], b[0]) - t / 2, min(a[1], b[1]) - t / 2, max(a[0], b[0]) + t / 2, max(a[1], b[1]) + t / 2, a[2] - t / 2, a[2] + t / 2, m)
    elif abs(du) >= abs(dv):
        M.add(20, a[0], a[1], 0, 0, a[2], du, b[2], t, -t / 2, t / 2, RAIL[m])
    else:
        M.add(20, a[0], a[1], 3, 0, a[2], dv, b[2], t, -t / 2, t / 2, RAIL[m])


def railing(M, pts, h=1.0, m="metal", step=3.0, rails=(1.0, 0.5)):
    """Posts and rails along [(u, v, y), ...]."""
    for a, b in zip(pts, pts[1:]):
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        n = max(1, round(L / step))
        for i in range(n + (1 if b is pts[-1] else 0)):
            t = i / n
            u, v, y = (a[k] + (b[k] - a[k]) * t for k in range(3))
            M.box(u - 0.03, v - 0.03, u + 0.03, v + 0.03, y - 0.1, y + h, m)
        for k in rails:
            bar(M, (a[0], a[1], a[2] + h * k), (b[0], b[1], b[2] + h * k), 0.06, m)


def stair_rail(M, f, s, y, g, land, run, m="metal"):
    for o, yy in ((land, y), (land + run, g)):
        f.box(s - 0.03, s + 0.03, yy, yy + 0.95, o - 0.03, o + 0.03, m)
    f.box(s - 0.03, s + 0.03, y + 0.9, y + 0.96, 0.3, land, m)
    a, b = f.at(s, land), f.at(s, land + run)
    bar(M, (*a, y + 0.93), (*b, g + 0.93), 0.06, m)


def wedge(M, r, y_lo, y_a, y_b, axis="u", m="concrete", top=None):
    """Solid with a top sloping from y_a (low end of axis) to y_b (high end)."""
    u0, v0, u1, v1 = r
    C = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    hs = [y_a, y_b, y_b, y_a] if axis == "u" else [y_a, y_a, y_b, y_b]
    mid = ((u0 + u1) / 2, (v0 + v1) / 2, (y_lo + min(y_a, y_b)) / 2)
    for i in range(4):
        j = (i + 1) % 4
        M.quad([(*C[i], y_lo), (*C[j], y_lo), (*C[j], hs[j]), (*C[i], hs[i])], m, mid)
    M.quad([(*c, h) for c, h in zip(C, hs)], top or m, mid)


def shed(M, r, y0, ya, yb, axis, wall="lime", roof="metal"):
    """Lean-to shed with a sloped metal roof."""
    wedge(M, r, y0, ya, yb, axis, wall)
    o = 0.15
    wedge(M, [r[0] - o, r[1] - o, r[2] + o, r[3] + o], min(ya, yb) - 0.02, ya + 0.1, yb + 0.1, axis, roof)


def fence(M, pts, h=2.0, step=5.0):
    railing(M, [(u, v, M.G(u, v)) for u, v in pts], h, "zinc", step, (1.0, 0.65, 0.3))


def stack(M, u, v, r, y0, y1, band=0.0):
    M.prism(u, v, r, r, y0, y1, 14 if r > 0.5 else 8, "metal", "panel")
    if band:
        y = y0 + band
        while y < y1 - 0.4:
            M.prism(u, v, r + 0.05, r + 0.05, y, y + 0.14, 14, "zinc")
            y += band
    M.prism(u, v, r + 0.05, r + 0.05, y1 - 0.12, y1 + 0.04, 14 if r > 0.5 else 8, "zinc", "panel")


# ---- Facilities Management Building ---------------------------------------

def fac(M):
    S = M.spec
    win, door, gdoor, lv = (M.st(k) for k in ("win", "door", "gdoor", "louver"))
    one = dict(win, mull=0)
    dbl = dict(door, mull=1)
    main, rear = M.by_id["main"], M.by_id["rear"]
    r = main["rect"]
    E, R, OV = main["eave"], main["rise"], main["overhang"]
    half = (r[3] - r[1]) / 2
    drop = R / half * OV

    def grade(f, s):
        return round(f.g(s, 1.0) + 0.08, 2)

    def front(M, f):
        X = lambda u: f.s_of(u, f.v)
        H = []
        for u in (-16.5, -10.5, -4.0, 9.5):
            H.append((X(u), 2.4, 2.0, 1.2, win))
        for u, w, st in ((-7.6, 1.8, dbl), (-1.6, 1.6, dbl), (6.2, 1.0, door)):
            y = grade(f, X(u))
            H.append((X(u), y, w, 2.15, st))
            stoop(M, f, X(u), y, w + 0.5, 0.8)
        y = grade(f, X(2.6))
        H.append((X(2.6), y, 3.6, 3.6, dict(door, trans=6, frame="navy", depth=0.25, bar=0.06)))
        for d in (-2.2, 2.2):
            bollard(M, *f.at(X(2.6) + d, 0.5))
        # Office entrance with sign and louver.
        s = X(15.5)
        y = grade(f, s)
        H.append((s, y, 1.1, 2.25, gdoor))
        stoop(M, f, s, y, 2.2, 1.2)
        f.box(s + 0.75, s + 1.75, y + 1.25, y + 2.6, -0.02, 0.05, "navy")
        f.rake(s + 1.07, y + 2.4, s + 1.25, y + 2.0, 0.06, 0.03, 0.09, "white")
        f.rake(s + 1.43, y + 2.4, s + 1.25, y + 2.0, 0.06, 0.03, 0.09, "white")
        f.rect(s + 0.9, s + 1.6, y + 1.7, y + 1.82, "white", 0.09)
        H.append((X(16.5), 3.0, 1.0, 0.7, dict(lv, glass="zinc", trans=4, bar=0.04)))
        H.append((X(19.8), 1.0, 1.8, 1.5, win))
        H.append((X(23.6), 1.0, 2.8, 1.5, dict(win, mull=2)))
        f.wall_with(0, f.len, f.y0, f.y1, BRICK, H)
        plinth(f, 0.3, H)
        for u in (-12.5, -2.9, 11.8, 25.6):
            f.box(X(u) - 0.06, X(u) + 0.06, 0.0, E - 0.3, 0.04, 0.16, "white")
        eave(f)

    def eave(f):
        y = E - drop
        f.box(-0.4, f.len + 0.4, y - 0.38, y + 0.03, -0.05, OV + 0.05, "white")
        f.box(-0.45, f.len + 0.45, y - 0.2, y + 0.0, OV + 0.05, OV + 0.18, "paint")

    def gable(M, f):
        H = []
        if f.side == 3:
            for s in (2.4, 6.6, 11.3):
                H.append((s, 1.3, 1.0, 1.3, one))
            y = round(f.g(4.9, 1.5) + 0.2, 2)
            H.append((4.9, y, 1.0, 2.15, door))
            stoop(M, f, 4.9, y, 1.5, 1.0, False)
        else:
            for s in (9.3, 12.3):
                H.append((s, 2.4, 1.1, 1.2, one))
        f.wall_with(0, f.len, f.y0, f.y1, BRICK, H)
        plinth(f, 0.3, H)
        c = f.len / 2
        f.rake(-OV - 0.05, E - drop - 0.17, c, E + R - 0.17, 0.42, -0.05, 0.45, "white")
        f.rake(f.len + OV + 0.05, E - drop - 0.17, c, E + R - 0.17, 0.42, -0.05, 0.45, "white")

    def back(M, f):
        f.rect(0, f.len, f.y0, f.y1, BRICK)
        eave(f)

    def strip(M, f):
        H = []
        if f.side == 3:
            y = round(f.g(1.3, 1.5) + 0.45, 2)
            H.append((1.3, y, 1.0, 2.1, door))
            H.append((1.3, y + 2.15, 1.0, 0.35, dict(one, trans=0, sill=0)))
            u, v = f.u, f.v
            M.box(u - 0.1, v + 0.5, u + 1.6, v + 2.3, y - 2, y, "concrete")
            g = M.G(u + 0.8, v + 6.2)
            wedge(M, [u, v + 2.3, u + 1.6, v + 6.2], g - 1.5, y, g + 0.05, "v")
            railing(M, [(u, v + 0.55, y), (u + 1.55, v + 0.55, y), (u + 1.55, v + 2.3, y), (u + 1.55, v + 6.2, g + 0.05)], m="white")
        elif f.side == 1:
            # s runs from the SE end toward the NW.
            tall = dict(one, trans=1)
            for s in (1.6, 4.0, 7.0, 9.4, 17.0, 19.4, 25.4, 27.8, 33.8, 36.2, 42.2):
                H.append((s, 1.1, 1.1, 1.7, tall))
                H.append((s, 0.55, 1.1, 0.55, dict(door, sill=0, sash=0.06)))
            y = round(f.g(12.0, 2.0) + 0.5, 2)
            H.append((12.0, y, 1.1, 2.15, dict(gdoor, frame="white")))
            u1, v = f.at(11.0)[0], f.v
            u0 = u1 - 2.0
            M.box(u0, v - 0.1, u1, v + 1.6, y - 2, y, "concrete")
            g = M.G(u1 + 7, v + 0.8)
            wedge(M, [u1, v, u1 + 7, v + 1.6], g - 1.5, y, g + 0.05, "u")
            railing(M, [(u0 + 0.05, v, y), (u0 + 0.05, v + 1.55, y), (u1, v + 1.55, y), (u1 + 7, v + 1.55, g + 0.05)], m="white")
        f.wall_with(0, f.len, f.y0, f.y1, BRICK, H)
        plinth(f, 0.3, H)
        crown(M, f)

    def after(M):
        u0, v0, u1, v1 = r
        M.roof([u0, v0 - OV, u1, v1 + OV], E - drop, R + drop, True, 0, 0, "lightflat", BRICK)
        vc = (v0 + v1) / 2
        M.box(u0, vc - 0.2, u1, vc + 0.2, E + R - 0.05, E + R + 0.06, "metal")
        for u, v in ((-9, 21.5), (-3, 22), (2, 25), (6, 25.2), (12, 24.5), (8.5, 18.5)):
            y = E + R * (1 - abs(v - vc) / half)
            M.prism(u, v, 0.25, 0.25, y - 0.2, y + 0.6, 8, "metal")
            M.prism(u, v, 0.4, 0.1, y + 0.6, y + 0.85, 8, "metal")
        # Sheds against the NW end.
        g = M.G(u0 - 2, 20)
        shed(M, [u0 - 2.2, 19.0, u0 - 0.02, 22.5], g - 1, g + 3.0, g + 3.6, "u")
        shed(M, [u0 - 3.0, 16.3, u0 - 0.02, 19.0], g - 1, g + 2.2, g + 2.7, "v")
        shed(M, [u0 - 1.8, 22.5, u0 - 0.02, 25.0], g - 1, g + 1.9, g + 2.3, "u")
        M.box(u0 - 2.26, 19.6, u0 - 2.1, 21.6, g - 0.2, g + 2.2, "navy")
        # Picnic shelter on the lawn.
        cu, cv = S["shelter"]
        g = M.G(cu, cv)
        M.box(cu - 2, cv - 2, cu + 2, cv + 2, g - 1, g + 0.1, "concrete")
        for a in (-1.7, 1.7):
            for b in (-1.7, 1.7):
                M.box(cu + a - 0.1, cv + b - 0.1, cu + a + 0.1, cv + b + 0.1, g, g + 2.6, "navy")
        M.box(cu - 2.2, cv - 2.2, cu + 2.2, cv + 2.2, g + 2.6, g + 2.85, "white")
        M.roof([cu - 2.3, cv - 2.3, cu + 2.3, cv + 2.3], g + 2.85, 1.0, True, 2.2, 2.2, "lightflat")
        M.box(cu - 1, cv - 0.4, cu + 1, cv + 0.4, g + 0.75, g + 0.82, "wood")
        M.box(cu - 0.8, cv - 0.1, cu + 0.8, cv + 0.1, g, g + 0.75, "wood")
        M.box(43.45, 44.95, 48.55, 45.4, g + 0.7, g + 0.85, "precast")

    return {"main.0": front, "main.1": back, "main": gable, "rear": strip, "after": after}


# ---- Faris lab -------------------------------------------------------------

def faris(M):
    S = M.spec
    win, cler, rib, door, ohd = (M.st(k) for k in ("win", "cler", "rib", "door", "ohd"))
    hi = M.by_id["high"]
    E = hi["eave"]
    C0, C1 = E - 1.55, E - 0.35
    FL = 1.5
    WB, WT = FL + 0.85, FL + 2.65

    def clerestory(f, a, b):
        n = max(1, round((b - a) / 4.0))
        p = (b - a) / n
        return [(a + (i + 0.5) * p, C0, p - 0.12, C1 - C0, cler) for i in range(n)]

    def high(M, f):
        H = []
        if f.side == 1:
            # s runs from the SE end (pier) to the NW.
            H += clerestory(f, 5.0, f.len - 0.3)
            for s in (10.0, 18.0, 26.0):
                H.append((s, FL + 1.6, 1.7, 1.7, win))
            layers(f, 0, f.len, [(C0 - 0.1, BRICK), (f.y1, "pale")], H)
            for s in (14.0, 22.0):
                f.rect(s - 0.05, s + 0.05, 0.5, C0 - 0.1, "stone", 0.04)
            f.rect(5.0, f.len, C0 - 1.3, C0 - 1.18, "stone", 0.04)
            for s in (0.4, f.len - 0.4):
                f.box(s - 0.4, s + 0.4, f.y0, 2.0, -0.05, 0.05, "concrete")
        elif f.side == 2:
            k = 10.6
            H.append((5.3, FL + 1.2, 1.7, 1.7, win))
            y = round(f.g(13.0, 1.0) + 0.05, 2)
            H.append((13.05, y, 4.0, 4.0, ohd))
            layers(f, 0, k, [(C0 - 0.1, BRICK), (f.y1, "pale")], H)
            layers(f, k, f.len, [(f.y1, "pale")], H)
            f.rect(0, k, C0 - 1.3, C0 - 1.18, "stone", 0.04)
            f.rect(8.9, 9.0, 1.0, C0 - 0.1, "stone", 0.04)
            f.box(k, f.len, C0 - 0.15, C0 - 0.05, -0.02, 0.05, "metal")
            for d in (-2.4, 2.4):
                bollard(M, *f.at(13.05 + d, 0.6))
        else:
            H += clerestory(f, 0.3, f.len - 0.3)
            layers(f, 0, f.len, [(f.y1, "pale")], H)
            seams(f, 0.3, f.len - 0.3, f.lo, C0 - 0.2)
        crown(M, f, "pale")

    def seams(f, a, b, y0, y1, step=2.4):
        n = int((b - a) / step)
        for i in range(1, n + 1):
            s = a + i * (b - a) / (n + 1)
            f.rect(s - 0.03, s + 0.03, y0, y1, "metal", 0.04)

    def canopy(f, a, b):
        f.box(a, b, WT + 0.1, WT + 0.32, -0.05, 1.0, "metal")
        f.box(a, b, WT + 0.32, WT + 0.42, -0.05, 0.85, "zinc")

    def low(M, f):
        H = []
        if f.wing["id"] == "lowse" and f.side == 1:
            # s runs from the E corner toward the pier.
            H += [(1.3, WB, 2.2, WT - WB, rib), (2.85, WB, 0.7, WT - WB, dict(rib, mull=0)), (4.1, WB, 1.6, WT - WB, rib)]
            s = 6.1
            H.append((s, FL, 1.9, 2.15, door))
            H.append((s, FL + 2.2, 1.9, WT - FL - 2.2, dict(rib, mull=0, trans=0, sill=0)))
            layers(f, 0, 5.05, [(WB, "lime"), (f.y1, "pale")], H)
            layers(f, 5.05, f.len, [(f.y1, "pale")], H)
            for i, w in enumerate((2.4, 1.6, 2.2)):
                f.rect(8.7 - w / 2, 8.7 + w / 2, FL + 1.9 - i * 0.22, FL + 1.97 - i * 0.22, "metal", 0.04)
            canopy(f, -1.0, f.len + 2.2)
            g = min(f.g(s, 4.0), FL - 0.5)
            n = max(2, round((FL - g) / 0.16))
            f.steps(s - 1.3, s + 1.3, g, FL, 1.2, 0.32, "concrete", n)
            run = (n - 1) * 0.32
            for e in (s - 1.2, s + 1.2):
                stair_rail(M, f, e, FL, g, 1.2, run)
                a, b = f.at(e, 1.2), f.at(e, 1.2 + run)
                bar(M, (*a, FL + 0.5), (*b, g + 0.5), 0.04, "metal")
            f.box(s - 1.4, s + 1.4, g - 1, g + 0.06, 1.2 + run, 1.2 + run + 1.5, "concrete")
        elif f.wing["id"] == "lowse" and f.side == 3:
            k = 5.8
            p = (f.len - k - 0.2) / 5
            H += [(k + 0.1 + (i + 0.5) * p, WB, p - 0.45, WT - WB, rib) for i in range(5)]
            layers(f, 0, k, [(f.y1, "pale")], H)
            layers(f, k, f.len, [(WB, "lime"), (f.y1, "pale")], H)
            canopy(f, k, f.len)
            f.box(k, f.len + 0.05, WB - 1.6, WB - 1.5, -0.02, 0.05, "concrete")
            for s in (k - 0.1, k + 0.1 + 3 * p):
                f.box(s - 0.08, s + 0.08, f.lo - 0.5, f.y1 - 0.3, 0.02, 0.18, "metal")
        elif f.wing["id"] == "lowsw" and f.side == 2:
            y = round(f.g(3.0, 1.0) + 0.08, 2)
            H.append((3.0, y, 1.0, 2.15, dict(door, glass="white", mull=0, frame="metal", sash=0.06)))
            stoop(M, f, 3.0, y, 1.6, 1.0)
            layers(f, 0, f.len, [(f.y1, "lime")], H)
        else:
            layers(f, 0, f.len, [(WB, "lime"), (f.y1, "pale")])
        crown(M, f, "lime" if (f.wing["id"] == "lowsw" and f.side == 2) else "pale")

    def after(M):
        u0, v0, u1, v1 = S["pier"]["rect"]
        t = M.Y(S["pier"]["top_abs"])
        M.box(u0, v0, u1, v1, -3, t, "lime")
        M.box(u0 - 0.05, v0 - 0.05, u1 + 0.05, v1 + 0.05, t, t + 0.12, "metal")
        # Incised cross near the top of the pier.
        cu, cy = u1 - 1.5, t - 2.2
        M.box(cu - 0.1, v1 - 0.05, cu + 0.1, v1 + 0.04, cy - 1.2, cy + 0.8, "concrete")
        M.box(cu - 0.6, v1 - 0.05, cu + 0.6, v1 + 0.04, cy + 0.1, cy + 0.3, "concrete")
        # Duct from the rooftop unit.
        M.box(50.0, 4.0, 57.0, 4.8, E - 0.1, E + 0.7, "hvac")
        M.box(50.0, 0.0, 50.8, 4.0, E - 0.1, E + 0.7, "hvac")
        # Utility cabinet at the W corner.
        g = M.G(40.5, -12.5)
        M.box(39.0, -14.0, 42.0, -11.0, g - 1, g + 0.15, "concrete")
        M.box(39.3, -13.7, 41.7, -11.3, g + 0.15, g + 2.1, "hvac")
        bollard(M, 38.6, -10.8)

    return {"high": high, "faris": low, "after": after}


# ---- Steam Plant -----------------------------------------------------------

def steam(M):
    S = M.spec
    win, small, door, lv, ohd, strip = (M.st(k) for k in ("win", "small", "door", "louver", "ohd", "strip"))
    B = M.by_id["boiler"]
    E = B["eave"]
    TOP = E - 2.4
    BASE = 2.0

    def bay(f, H, s, y0, y1, w=3.4, tiers=3, cols=3):
        """Tall industrial bay: stacked multi-pane tiers in a pale surround."""
        gap = 0.25
        th = (y1 - y0 - gap * (tiers - 1)) / tiers
        st = dict(win, mull=cols * 2 - 1, trans=max(2, round(th / 0.65)))
        for i in range(tiers):
            y = y0 + i * (th + gap)
            H.append((s, y, w, th, st))
            if i:
                f.box(s - w / 2, s + w / 2, y - gap, y, -0.3, -0.12, "white")
        for c in range(1, cols):
            q = s - w / 2 + c * w / cols
            f.box(q - 0.08, q + 0.08, y0, y1, -0.3, -0.14, "white")
        e = 0.3
        f.box(s - w / 2 - e, s - w / 2, y0, y1, -0.05, 0.08, "white")
        f.box(s + w / 2, s + w / 2 + e, y0, y1, -0.05, 0.08, "white")
        f.box(s - w / 2 - e, s + w / 2 + e, y1, y1 + e, -0.05, 0.08, "white")
        f.box(s - w / 2 - e - 0.08, s + w / 2 + e + 0.08, y0 - 0.2, y0, -0.05, 0.14, "white")

    def brick(f, H):
        f.wall_with(0, f.len, f.y0, f.y1, BRICK, H)
        plinth(f, BASE, H, "concrete", 0.08)
        if not f.covered:
            cuts = sorted((s - w / 2 - 0.1, s + w / 2 + 0.1) for s, y, w, h, _ in H if y < BASE + 0.15)
            a = -0.14
            for c0, c1 in cuts + [(f.len + 0.14, 0)]:
                f.box(a, c0, BASE, BASE + 0.15, -0.1, 0.14, "trim")
                a = max(a, c1)
        f.box(-0.06, f.len + 0.06, f.y1 - 0.45, f.y1 - 0.25, -0.05, 0.06, "concrete")
        crown(M, f)

    def boiler(M, f):
        H = []
        L = f.len
        if f.side in (0, 1):
            ss = [L * 0.24, L * 0.53, L * 0.82]
            for i, s in enumerate(ss):
                bay(f, H, s, 5.0, TOP)
                if f.side == 1 and i == 0:
                    H.append((s, 1.3, 2.8, 3.3, lv))
                else:
                    bay(f, H, s, 2.4, 4.5, 3.0, 1)
            if f.side == 1:
                f.rect(ss[1] + 2.4, ss[2] - 2.4, 7.0, 10.0, "lime", 0.04)
                for k in range(3):
                    f.box(1.4 + k * 0.25, 1.5 + k * 0.25, 0.3, 5.0, 0.1, 0.2, "metal")
        elif f.side == 3:
            if f.covered:
                bay(f, H, 3.6, f.lo + 0.8, TOP, 3.0, 1)
            else:
                bay(f, H, L / 2, 5.0, TOP, 3.6)
        brick(f, H)

    def nw(M, f):
        H = []
        L = f.len
        if f.side == 2:
            for s in (4.6, 11.2):
                bay(f, H, s, 5.0, f.wing["eave"] - 1.6, 2.4, 3, 2)
            H.append((4.6, 1.5, 2.2, 1.4, small))
            H.append((8.4, 1.6, 1.2, 1.4, dict(lv, trans=6)))
            H.append((11.4, 1.6, 2.4, 1.3, dict(small, glass="recess", frame="zinc", surround=0)))
            y = round(f.g(13.8, 2) + 0.5, 2)
            H.append((13.8, y, 1.0, 2.15, door))
            stoop(M, f, 13.8, y, 2.0, 1.3, m="white")
            # Gas piping.
            f.box(3.0, 15.2, 4.3, 4.42, 0.2, 0.32, "yellow")
            f.box(3.0, 3.12, 2.6, 4.3, 0.2, 0.32, "yellow")
            f.box(15.1, 15.22, 0.5, 4.3, 0.2, 0.32, "yellow")
            f.box(0.5, 3.0, 2.6, 2.72, 0.2, 0.32, "yellow")
        elif f.side == 1:
            y = round(f.g(1.8, 2) + 0.5, 2)
            H.append((1.8, y, 1.1, 2.2, door))
            stoop(M, f, 1.8, y, 2.0, 1.4)
            for s in (3.7, 5.0):
                H.append((s, 1.6, 0.8, 1.2, dict(small, mull=0, surround=0.12)))
            f.box(5.75, 5.87, 0.5, 8.0, 0.2, 0.32, "yellow")
            railing(M, [(*f.at(3.2, 3.0), f.g(3.2, 3)), (*f.at(7.5, 3.0), f.g(7.5, 3))], 1.1, "yellow")
        brick(f, H)

    def annex(M, f):
        H = []
        L = f.len
        if f.side == 1:
            y = round(f.g(4.0, 2) + 0.8, 2)
            H.append((4.0, y, 3.6, 3.8, ohd))
            H.append((6.6, y, 1.0, 2.15, dict(door, wall="lime", surround=0)))
            H.append((6.6, y + 2.4, 1.0, 1.4, dict(strip, mull=0)))
            H.append((10.0, y + 2.3, 3.6, 1.3, strip))
            # Loading dock and ramp.
            u0 = f.at(7.4)[0]
            u1 = f.at(1.8)[0]
            v = f.v
            M.box(u0, v - 0.1, u1, v + 2.2, y - 3, y, "concrete")
            g = M.G(u1 - 1.2, v + 9)
            wedge(M, [u1 - 2.6, v + 2.2, u1, v + 9.0], g - 1.5, y, g + 0.05, "v")
            railing(M, [(u0 + 0.05, v + 2.15, y), (u1 - 2.55, v + 2.15, y), (u1 - 2.55, v + 9, g + 0.05)], m="white")
            railing(M, [(u1 - 0.05, v + 0.2, y), (u1 - 0.05, v + 2.2, y), (u1 - 0.05, v + 9, g + 0.05)], m="white")
            bollard(M, u1 + 0.3, v + 9.3)
            bollard(M, u1 - 2.9, v + 9.3)
            # Storage container.
            g = M.G(u0 - 2.5, v + 3.5)
            M.box(u0 - 5.4, v + 2.6, u0 - 0.2, v + 5.0, g - 0.5, g + 2.6, "lime")
            for k in range(1, 10):
                q = u0 - 5.4 + k * 0.52
                M.box(q - 0.05, v + 4.95, q + 0.05, v + 5.05, g, g + 2.5, "precast")
        elif f.side == 3:
            H.append((1.8, 3.6, 2.0, 1.3, dict(strip, mull=1)))
            H.append((3.2, 2.2, 5.6, 1.0, dict(strip, mull=4)))
        elif f.side == 0:
            H.append((L / 2, 4.5, 4.0, 1.3, strip))
        f.wall_with(0, L, f.y0, f.y1, "lime", H)
        plinth(f, 1.0, H)
        # Vertical siding ribs, broken around openings.
        n = int(L / 1.0)
        for i in range(1, n):
            s = i * L / n
            segs = [(1.0, f.y1 - 0.1)]
            for hs, hy, w, h, _ in H:
                if abs(s - hs) < w / 2 + 0.1:
                    segs = [q for a, b in segs for q in ((a, min(b, hy - 0.15)), (max(a, hy + h + 0.05), b)) if q[1] - q[0] > 0.2]
            for a, b in segs:
                f.rect(s - 0.04, s + 0.04, a, b, "precast", 0.04)
        crown(M, f)

    def after(M):
        st = S["stack"]
        A = M.by_id["annex"]
        stack(M, st["u"], st["v"], st["r"], A["eave"] - 0.2, M.Y(st["top_abs"]), 1.2)
        for y in (E - 4, E - 1):
            M.box(st["u"] - 1.0, st["v"] - 0.1, st["u"], st["v"] + 0.1, y, y + 0.15, "iron")
        for u, v, t in S["roof_stacks"]:
            stack(M, u, v, 0.35, E - 0.2, M.Y(t))
            M.box(u - 0.6, v - 0.6, u + 0.6, v + 0.6, E - 0.1, E + 0.5, "hvac")
        r = A["rect"]
        railing(M, [(r[0] + 0.6, r[1] + 3, A["eave"]), (r[0] + 0.6, r[3] - 0.5, A["eave"]), (r[0] + 6, r[3] - 0.5, A["eave"])], 1.4, "yellow", 3.0, (1.0,))
        # Antenna mast at the W corner.
        n = M.by_id["nw"]
        M.prism(n["rect"][0] + 0.6, n["rect"][1] + 0.8, 0.08, 0.04, n["eave"], n["eave"] + 7.5, 6, "iron")
        # Generator enclosures along the rail side.
        for u0, v0, u1, v1, h in S["generators"]:
            g = M.G((u0 + u1) / 2, (v0 + v1) / 2)
            M.box(u0 - 0.4, v0 - 0.4, u1 + 0.4, v1 + 0.4, g - 1.5, g + 0.3, "concrete")
            M.box(u0, v0, u1, v1, g + 0.3, g + h, "pale", "hvac")
            for k in range(int((u1 - u0) / 3)):
                q = u0 + 1.5 + k * 3
                M.box(q - 0.8, v1 - 0.05, q + 0.8, v1 + 0.05, g + 1.2, g + 2.8, "louver")
            M.hvac(u1 - 7.5, v0 + 0.3, u1 - 0.5, v1 - 0.3, g + h, 1.0)
            M.box(u0 + 0.2, v0 + 0.2, u0 + 4.5, v1 - 0.2, g + h - 0.1, g + h + 2.6, "louver", "hvac")
            stack(M, u0 + 6.0, (v0 + v1) / 2, 0.3, g + h - 0.1, g + h + 5.5)
        g = M.G(-60.5, -10)
        M.box(-62.5, -11.2, -58.8, -8.8, g - 1, g + 2.6, "hvac")
        for k in range(2):
            M.box(-64.7 + k, -8.3, -64.3 + k, -4.7, g + 3.0, g + 3.4, "metal")
        # Concrete barriers along the drive.
        for k in range(3):
            u = -99 + k * 3.2
            g = M.G(u, -9)
            M.box(u, -9.3, u + 3.0, -8.7, g - 0.5, g + 0.85, "concrete")
        # Fenced storage sheds NW of the plant.
        for r in S["sheds"]:
            g = M.G((r[0] + r[2]) / 2, (r[1] + r[3]) / 2)
            along = r[2] - r[0] > r[3] - r[1]
            M.box(*r, g - 1.5, g + 3.0, "pale")
            M.roof([r[0] - 0.2, r[1] - 0.2, r[2] + 0.2, r[3] + 0.2], g + 3.0, 0.7, along, 0, 0, "metal", "pale")
            f = M.side_face(r, 0 if along else 3)
            for k in range(int(f.len / 4)):
                f.box(1 + k * 4, 3.6 + k * 4, g, g + 2.5, -0.05, 0.05, "hvac")
        fence(M, [(-101, 18), (-101, 29.5), (-124, 29.5), (-124, 9.5), (-101, 9.5), (-101, 12)])

    return {"boiler": boiler, "nw": nw, "annex": annex, "after": after}
