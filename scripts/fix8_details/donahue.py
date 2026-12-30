"""Donahue Hall: low glass-and-brick dining pavilion with a screened rooftop plant."""
import math

CURB, MID, HEAD = 0.6, 2.5, 3.45  # brick curb, transom line, underside of fascia


def build(M):
    S = M.spec
    w = M.by_id["main"]
    roof = w["eave"]
    cw, tr, door, svc = (M.st(k) for k in ("cw", "tr", "door", "svc"))

    def grid(s0, s1, p=3.6):
        n = max(1, round((s1 - s0) / p))
        return n, (s1 - s0) / n

    def transom(f, s0, s1, truss=False):
        n, p = grid(s0, s1)
        f.bays(tr, s0, p, n, MID, HEAD - MID, 1, p - 0.12, HEAD - MID - 0.1)
        if truss:
            y0, y1 = MID + 0.25, HEAD - 0.12
            f.rect(s0, s1, y0 - 0.04, y0 + 0.04, "recess", -0.11)
            for i in range(n):
                a = s0 + i * p
                for j in range(4):
                    q0, q1 = a + p * j / 4, a + p * (j + 1) / 4
                    ya, yb = (y0, y1) if j % 2 == 0 else (y1, y0)
                    M.add(7, *f.k, q0, ya, q1, yb, 0.05, -0.11, 43)

    def glazed(f, s0, s1):
        n, p = grid(s0, s1)
        f.box(s0, s1, f.y0, CURB, -0.3, 0.06, "brick")
        f.bays(cw, s0, p, n, CURB, MID - CURB, 1, p - 0.12, MID - CURB)
        transom(f, s0, s1, True)
        for i in range(0, n, 2):
            s = s0 + i * p + 0.5
            f.rect(s, s + 0.25, CURB, HEAD, "concrete", -0.1)

    def brick(f, s0, s1, holes=()):
        f.wall_with(s0, s1, f.y0, MID, "brick", holes)
        f.box(s0, s1, MID - 0.08, MID + 0.04, -0.2, 0.05, "brick")
        transom(f, s0, s1)

    def entry(f, s0, s1, fl, d=1.8):
        b = f.sub(s0, s1, -d)
        L = s1 - s0
        b.bays(door, 0, L / 3, 3, fl, MID - fl, 1, L / 3 - 0.12, MID - fl)
        b.rect(0, L, MID, HEAD, "panel")
        b.rect(0, L, f.y0, fl, "concrete")
        for s in (s0, s1):
            M.quad([(*f.at(s, 0), f.y0), (*f.at(s, -d), f.y0), (*f.at(s, -d), MID), (*f.at(s, 0), MID)], "brick",
                   (*f.at(s + (1 if s == s1 else -1), -d / 2), 1))
        f.box(s0, s1, f.y0, fl, -d - 0.1, 0.3, "concrete")
        transom(f, s0, s1)
        c = (s0 + s1) / 2
        f.box(c - 0.08, c + 0.08, fl, HEAD, -0.1, 0.06, "panel")

    def wall(f, s, o0, o1, top):
        f.box(s - 0.2, s + 0.2, f.y0, top, o0, o1, "brick")

    def sign(f, s, o):
        g = f.g(s, o)
        for d in (-0.65, 0.65):
            f.box(s + d - 0.05, s + d + 0.05, g - 0.3, g + 1.7, o - 0.05, o + 0.05, "iron")
        f.box(s - 0.6, s + 0.6, g + 0.8, g + 1.5, o - 0.03, o + 0.03, "navy")
        for y in (1.0, 1.2):
            f.rect(s - 0.4, s + 0.4, g + y, g + y + 0.08, "white", o + 0.07)

    def face(M, f):
        L = f.len
        # Fascia with a slight overhang.
        f.box(-0.4, L + 0.4, HEAD, roof + 0.1, -0.1, 0.4, "panel")
        f.box(-0.45, L + 0.45, roof + 0.02, roof + 0.14, -0.15, 0.45, "granite")
        if f.side == 3:
            glazed(f, 0, L)
            return
        if f.side == 2:
            holes = [(f.s_of(f.u, v), y, wd, h, svc) for v, y, wd, h in
                     ((19.5, 0.3, 2.0, 2.1), (14.0, 0.3, 1.2, 2.1), (0.0, -0.2, 1.8, 2.2), (-12.0, -0.3, 1.2, 2.2))]
            brick(f, 0, L, holes)
            return
        a, b = sorted(f.s_of(u, f.v) for u in S["entries_u"])
        fl = round(max(f.g((a + b) / 2, 2.0), -0.3) + 0.05, 2)
        entry(f, a, b, fl)
        if f.side == 0:
            brick(f, 0, a)
            glazed(f, b, L)
            wall(f, a - 0.2, 0, 1.5, 1.5)
            wall(f, b + 0.2, 0, 1.5, 1.5)
            sign(f, b + 5, 3.5)
        else:
            glazed(f, 0, a)
            brick(f, b, L)
            wall(f, a - 0.2, 0, 1.6, MID)
            wall(f, b + 0.2, 0, 1.2, MID)
            # Stepped brick wall running out along the plaza.
            u = S["entries_u"][1] + 0.4
            v = f.v + 1.4
            for ln, top in ((2.5, 2.4), (3.0, 1.6), (3.0, 0.9)):
                M.box(u, v - 0.2, u + ln, v + 0.2, -2, top, "brick")
                u += ln
            sign(f, a - 12, 3.0)

    def after(M):
        u0, v0, u1, v1 = w["rect"]
        M.box(u0, v0, u1, v1, HEAD + 0.02, roof, "panel", "flat")
        # Mechanical screen.
        P = S["screen"]
        top = M.Y(S["screen_abs"])
        for (a, b), (c, d) in zip(P, P[1:] + P[:1]):
            M.box(min(a, c) - 0.08, min(b, d) - 0.08, max(a, c) + 0.08, max(b, d) + 0.08, roof + 0.15, top, "louver", "precast")
            n = max(1, round(math.hypot(c - a, d - b) / 6))
            for i in range(n):
                x, y = a + (c - a) * i / n, b + (d - b) * i / n
                M.box(x - 0.13, y - 0.13, x + 0.13, y + 0.13, roof - 0.05, top + 0.05, "precast")
        # Darker membrane inside the plant enclosure.
        M.roof([-21.7, -17.4, -6.5, 18.4], roof + 0.04, 0, True, 0, 0, "granite")
        M.roof([-6.5, -8.4, -0.1, 9.7], roof + 0.04, 0, True, 0, 0, "granite")
        for a, b, c, d in S["ducts"]:
            M.box(a, b, c, d, roof + 0.3, roof + 1.1, "metal")
        # Loading dock under a canopy on the service side.
        dv0, dv1, du = 10.0, 26.5, -26.5
        M.box(du, dv0, u0, v1, 3.3, 3.6, "panel", "flat")
        M.box(du, v1, u0, dv1, 3.3, 3.6, "panel", "flat")
        M.box(du + 0.3, dv0, u0, 21.0, -2, 0.3, "concrete")
        for v in (10.3, 15.5, 20.8, 26.2):
            M.box(du + 0.1, v - 0.1, du + 0.3, v + 0.1, -1.5, 3.3, "panel")
        g = M.G(-25, 27)
        M.quad([(-26.0, 21.0, 0.3), (-24.2, 21.0, 0.3), (-24.2, 28.5, g), (-26.0, 28.5, g)], "concrete", (-25, 24, -5))
        for x, o in ((-26.0, -1), (-24.2, 1)):
            M.quad([(x, 21.0, -2), (x, 28.5, -2), (x, 28.5, g), (x, 21.0, 0.3)], "concrete", (x - o, 24, -1))
        M.beam((-26.0, 21.0, 1.25), (-26.0, 28.5, g + 0.95), 0.06, "iron")
        # Fenced service yard.
        M.box(-28.5, 9.4, u0, 9.55, -1.5, 1.8, "recess")
        M.box(-28.5, 2.0, -28.35, 9.4, -1.5, 1.8, "recess")
        M.box(-26.5, 4.0, -24.5, 7.5, -1.0, 1.4, "hvac")

    return {"main": face, "after": after}
