"""John Barry Hall: tan coursed stone under a slate-gray gabled roof, two
storeys of four-light ribbon windows between limestone piers, and twin
gabled entrance bays facing Mendel Field."""
import math

W = "tanstone"
ROWS = (1.5, 5.5)
WH = 1.85


def build(M):
    S = M.spec
    E, R, C = M.Y(S["lidar"]["eave"]), M.Y(S["lidar"]["ridge"]), M.Y(S["lidar"]["core"])
    win = M.st("win")
    rect = {w["id"]: w["rect"] for w in M.wings}
    U0, V0, U1, V1 = rect["front"]
    VM = (V0 + V1) / 2

    def base(f, top=0.75):
        f.box(-0.06, f.len + 0.06, f.y0, top, -0.3, 0.08, W)
        f.box(-0.1, f.len + 0.1, top, top + 0.14, -0.3, 0.13, "lime")

    def eave(f, y=E):
        f.box(-0.1, f.len + 0.1, y - 0.3, y - 0.12, -0.1, 0.1, "lime")
        f.box(-0.3, f.len + 0.3, y - 0.3, y - 0.05, 0.0, 0.36, "panel")

    def ribbon(f, n, margin=1.3, rows=ROWS, gap=0.55):
        """n four-light groups per storey, split by limestone piers under one lintel."""
        span = f.len - 2 * margin
        wid = (span - gap * (n - 1)) / n
        st = dict(win, mull=max(1, round(wid / 1.0) - 1))
        holes = []
        for y in rows:
            for k in range(n):
                a = margin + k * (wid + gap)
                holes.append((a + wid / 2, y, wid, WH, st))
                f.box(a, a + wid, y + WH * 0.62, y + WH * 0.62 + 0.08, -0.22, -0.13, "white")
                if k:
                    f.box(a - gap, a, y - 0.14, y + WH, -0.05, 0.07, "lime")
            for a in (margin - 0.3, f.len - margin):
                f.box(a, a + 0.3, y - 0.14, y + WH, -0.05, 0.07, "lime")
            f.box(margin - 0.4, f.len - margin + 0.4, y + WH, y + WH + 0.42, -0.05, 0.1, "lime")
        return holes

    def oculus(f, s, y, r=0.55):
        ring = lambda rr: [(s + rr * math.cos(k * math.pi / 6), y + rr * math.sin(k * math.pi / 6)) for k in range(12)]
        f.poly(ring(r + 0.22), "lime", 0.06)
        f.poly(ring(r), "recess", 0.09)

    def coping(f, y, rise):
        c = f.len / 2
        for e, sg in ((0.0, 1), (f.len, -1)):
            f.rake(e - sg * 0.15, y - 0.1, c, y + rise + 0.08, 0.4, -0.35, 0.14, "lime")
            a, b = sorted((e - sg * 0.12, e + sg * 0.6))
            f.box(a, b, y - 0.45, y + 0.05, -0.35, 0.16, "lime")

    def quoins(f, y0, y1):
        for end, sg in ((0.0, 1), (f.len, -1)):
            y, i = y0, 0
            while y + 0.4 < y1:
                a, b = sorted((end - sg * 0.04, end + sg * (0.6 if i % 2 == 0 else 0.38)))
                f.box(a, b, y, y + 0.36, -0.05, 0.05, "lime")
                y, i = y + 0.45, i + 1

    def front(M, f):
        if f.side in (2, 3):
            holes = ribbon(f, 1, margin=3.1)
            f.wall_with(0, f.len, f.y0, E, W, holes)
            base(f)
            coping(f, E, R - E)
            oculus(f, f.len / 2, E + 1.1)
            quoins(f, 1.0, E - 0.5)
            return
        if f.covered:
            f.rect(0, f.len, f.y0, E, W)
            return
        n = 3 if f.side == 0 else 1
        f.wall_with(0, f.len, f.y0, E, W, ribbon(f, n, margin=1.4 if n == 3 else 1.3))
        base(f)
        eave(f)

    def rear(M, f):
        if f.covered:
            f.rect(0, f.len, f.y0, E, W)
        elif f.side == 1:
            holes = ribbon(f, 1, margin=2.6, rows=ROWS[1:])
            holes.append((f.len / 2, 0.3, 1.9, 2.5, M.st("sdoor")))
            holes += [(c, ROWS[0], 1.0, WH, dict(win, mull=0, trans=1)) for c in (1.9, f.len - 1.9)]
            f.wall_with(0, f.len, f.y0, E, W, holes)
            f.steps(f.len / 2 - 1.4, f.len / 2 + 1.4, min(0.0, f.g(f.len / 2, 2.5)), 0.3, 1.2, 0.32, "concrete")
            coping(f, E, R - E)
            oculus(f, f.len / 2, E + 1.1, 0.45)
        else:
            f.wall_with(0, f.len, f.y0, E, W, ribbon(f, 3, margin=1.2))
            base(f)
            eave(f)

    def core(M, f):
        top = C + 0.5
        f.wall_with(0, f.len, f.y0, top, W, ribbon(f, 4, margin=1.6, gap=1.4))
        base(f)
        f.box(0, f.len, C - 0.05, top, -0.3, -0.01, W)
        f.box(-0.05, f.len + 0.05, top, top + 0.14, -0.36, 0.08, "lime")

    def entry(M, f):
        w = f.wing
        top, rise = w["eave"], w["rise"]
        if f.side != 0:
            f.rect(0, f.len, f.y0, top, W)
            base(f)
            return
        c = f.len / 2
        # Tall pointed limestone panel holding the door and the twin lancets.
        k, y0, sh, hd = 1.6, 0.45, 7.2, 2.4
        half = lambda t: k * (math.sqrt(4 - (1 + t) ** 2) / 1.7320508)
        right = [(c + half(i / 6), sh + hd * i / 6) for i in range(7)]
        f.poly([(c - k, sh), *right, *[(2 * c - s, y) for s, y in reversed(right[:-1])]], "lime", 0.03)
        for (s0, a0), (s1, a1) in zip([(c + k, y0)] + right, right):
            for sg in (1, -1):
                f.rake(c + sg * (s0 - c), a0, c + sg * (s1 - c), a1, 0.3, -0.02, 0.14, "trim")
        # White double door under a low Tudor head, twin lancets above.
        holes = [(c, y0, 1.8, 2.8, M.st("door"))]
        holes += [(c + sg * 0.62, 4.2, 0.72, 3.0, M.st("lancet")) for sg in (-1, 1)]
        f.rect(0, c - k, f.y0, top, W)
        f.rect(c + k, f.len, f.y0, top, W)
        f.rect(c - k, c + k, f.y0, y0, W)
        f.rect(c - k, c + k, sh, top, W)
        f.wall_with(c - k, c + k, y0, sh, "lime", holes)
        f.box(c - 1.2, c + 1.2, y0 + 2.8, y0 + 3.1, -0.05, 0.12, "trim")
        f.box(c - 1.2, c + 1.2, 4.02, 4.2, -0.05, 0.14, "trim")
        for sg in (-1, 1):
            f.rect(c + sg * 0.45 - 0.1, c + sg * 0.45 + 0.1, y0 + 1.3, y0 + 2.2, "glass", -0.27)
            f.box(c + sg * 2.1 - 0.1, c + sg * 2.1 + 0.1, 2.5, 2.85, 0.0, 0.22, "lamp")
        # Carved cross in the tympanum.
        f.box(c - 0.07, c + 0.07, 7.5, 8.6, 0.0, 0.14, "trim")
        f.box(c - 0.34, c + 0.34, 8.12, 8.26, 0.0, 0.14, "trim")
        for a, b in ((-0.06, c - k - 0.15), (c + k + 0.15, f.len + 0.06)):
            f.box(a, b, f.y0, 0.75, -0.3, 0.08, W)
            f.box(a, b, 0.75, 0.89, -0.3, 0.13, "lime")
        coping(f, top, rise)
        f.steps(c - 1.7, c + 1.7, 0.0, y0, 1.3, 0.32, "concrete", 3)
        for sg in (-1, 1):
            M.rail(f, c + sg * 1.55, y0, 0.0, 1.3, 0.64)

    def roofs():
        ov, half = 0.3, (V1 - V0) / 2
        drop = (R - E) / half * ov
        M.roof([U0, V0 - ov, U1, V1 + ov], E - drop, R - E + drop, True, 0, 0, "slate", W)
        M.box(U0, VM - 0.12, U1, VM + 0.12, R - 0.1, R + 0.08, "zinc")
        for k in ("west", "east"):
            a, _, b, d = rect[k]
            dr = (R - E) / ((b - a) / 2) * ov
            M.roof([a - ov, VM, b + ov, d], E - dr, R - E + dr - 0.04, False, 0, 0, "slate", W)
            m = (a + b) / 2
            M.box(m - 0.12, VM, m + 0.12, d, R - 0.12, R + 0.05, "zinc")
        for k in ("entry_w", "entry_e"):
            w = M.by_id[k]
            a, v, b, _ = w["rect"]
            M.roof([a, v, b, VM - 1.2], w["eave"], w["rise"], False, 0, 0, "slate", W)
        a, b0, b, d = rect["core"]
        M.roof([a, b0 - 0.3, b, d], C, 0, True, 0, 0, "flat", W)
        # Glazed skylight, exhaust stack and plant on the flat core.
        M.box(-8, 3.2, 7, 6.8, C - 0.1, C + 0.5, "zinc")
        M.roof([-8, 3.2, 7, 6.8], C + 0.5, 1.0, True, 1.8, 1.8, "glass")
        for i in range(1, 10):
            u = -8 + 1.5 * i
            M.beam((u, 3.2, C + 0.52), (u, 5.0, C + 1.53), 0.08, "metal")
            M.beam((u, 6.8, C + 0.52), (u, 5.0, C + 1.53), 0.08, "metal")
        M.chimney(4.0, 8.8, 0.6, 0.6, C - 0.1, M.Y(S["lidar"]["stack_top"]), W)
        M.hvac(-1.5, 8.0, 2.0, 9.8, C, 1.7)
        M.hvac(6.5, 8.4, 9.0, 10.0, C, 1.3)

    def flags():
        for u, m in ((-4.0, 38), (2.6, "navy")):
            v = -19.3
            M.box(u - 0.6, v - 0.6, u + 0.6, v + 0.6, -0.5, 0.7, "lightflat")
            M.prism(u, v, 0.4, 0.25, 0.7, 1.2, 10, "copper")
            M.prism(u, v, 0.11, 0.07, 1.2, 14.0, 8, "white")
            M.prism(u, v, 0.14, 0.05, 14.0, 14.3, 8, "gold")
            M.face(0, u + 0.08, v, 3.0).rect(0, 3.0, 11.9, 13.8, m)

    def after(M):
        roofs()
        flags()

    return {"front": front, "west": rear, "east": rear, "core": core, "entry_w": entry, "entry_e": entry, "after": after}
