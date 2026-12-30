"""White Hall (1974): dark curtain wall with pale mullions, stepped fourth
floor, fieldstone end walls and stair tower, and a glazed bridge link."""
import math

STONE = "fieldstone"
MULL = "pale"
TRANSOM = "recess"
SPAN = "panel"
PITCH = 1.22
DEPTH = 0.12
MW = 0.06  # half width of a mullion


def build(M):
    S = M.spec
    P = S["plan"]
    W, E, SS, SN, NU = P["W"], P["E"], P["S"], P["SN"], P["NU"]
    NL, NH, UW, US = P["NL"], P["NH"], P["UW"], P["US"]
    T0, T1, TN = P["T0"], P["T1"], P["TN"]
    LO, HI, LK = M.Y(S["lidar"]["roof_low"]), M.Y(S["lidar"]["roof_high"]), M.Y(S["lidar"]["roof_link"])
    DLO, DHI = LO - 0.25, HI - 0.25
    G0 = 0.7  # bottom of the glazing
    F3 = LO - 0.12
    FH = (F3 - G0) / 3
    LV = [G0 + i * FH for i in range(4)] + [HI - 0.12]
    BOT = -3.0
    cw = M.st("cw")
    door = M.st("door")
    sdoor = M.st("sdoor")
    vent = M.st("vent")

    def face(side, u, v, L):
        return M.face(side, u, v, L)

    def edge(a, b):
        """Face from a to b, left to right seen from outside."""
        du, dv = b[0] - a[0], b[1] - a[1]
        sub = (a[0], a[1], round(-math.degrees(math.atan2(dv, du)), 2))
        M.add(10, *sub)
        M.sub = sub
        return M.face(0, 0, 0, math.hypot(du, dv))

    def coping(f, s0, s1, top, m=MULL, out=0.1, e0=0.0, e1=0.0):
        f.box(s0 - e0, s1 + e1, top - 0.16, top, -0.3, out, m)

    def transom(f, s0, s1, y, h=0.09):
        f.box(s0, s1, y - h / 2, y + h / 2, -DEPTH, -0.04, TRANSOM)

    def mullions(f, s0, s1, y0, y1, n=None, pitch=PITCH, ends=(True, True)):
        n = n or max(1, round((s1 - s0) / pitch))
        for k in range(n + 1):
            if (k == 0 and not ends[0]) or (k == n and not ends[1]):
                continue
            s = s0 + (s1 - s0) * k / n
            a, b = max(s - MW, s0 - 0.04), min(s + MW, s1 + 0.04)
            f.box(a, b, y0, y1, -DEPTH, 0.04, MULL)
        return n

    def band(f, s0, s1, y0, y1, vis=0.4):
        """One storey of curtain wall: recessed glazing split into a short
        vision pane and a taller spandrel pane."""
        f.window(cw, (s0 + s1) / 2, y0, s1 - s0, y1 - y0)
        ym = y0 + (y1 - y0) * vis
        transom(f, s0, s1, ym)
        transom(f, s0, s1, y1 - 0.05)

    def plinth(f, s0, s1, top=G0, e0=0.0, e1=0.0):
        f.box(s0 - e0, s1 + e1, BOT, top - 0.14, -0.3, 0.12, STONE)
        f.box(s0 - e0 * 1.3, s1 + e1 * 1.3, top - 0.14, top, -0.3, 0.18, "concrete")

    def curtain(f, s0, s1, r0, r1, n=None, ends=(True, True)):
        for r in range(r0, r1):
            band(f, s0, s1, LV[r], LV[r + 1])
        mullions(f, s0, s1, LV[r0], LV[r1], n, ends=ends)
        transom(f, s0, s1, LV[r0] + 0.05)

    def stone(f, s0, s1, y0, top, holes=(), e0=0.0, e1=0.0, base=True):
        f.wall_with(s0, s1, y0, top - 0.14, STONE, holes)
        f.box(s0, s1, top - 0.3, top - 0.14, -0.26, -0.04, "granite")
        coping(f, s0, s1, top, "metal", 0.06, e0, e1)
        if base and y0 < 0:
            # Low projecting base course, broken at doors.
            cuts = [s0]
            for s, y, w, h, _ in sorted(holes, key=lambda q: q[0]):
                if y < 0.5:
                    cuts += [s - w / 2, s + w / 2]
            cuts.append(s1)
            for a, b in zip(cuts[::2], cuts[1::2]):
                f.box(a, b, BOT, 0.45, -0.05, 0.06, STONE)
                f.box(a, b, 0.45, 0.55, -0.05, 0.1, "concrete")

    def sdoor_at(f, s, wid=1.1):
        g = f.g(s, 1.5)
        y = round(g + 0.15, 2)
        f.steps(s - wid / 2 - 0.3, s + wid / 2 + 0.3, g - 0.02, y, 1.0, 0.32, "concrete", 1)
        f.box(s - wid / 2 - 0.15, s + wid / 2 + 0.15, y + 2.25, y + 2.5, -0.05, 0.06, "concrete")
        return (s, y, wid, 2.25, sdoor)

    def glazed(f, s0, s1, r1, n=None, e0=0.0, e1=0.0):
        top = LO if r1 == 3 else HI
        plinth(f, s0, s1, e0=e0, e1=e1)
        curtain(f, s0, s1, 0, r1, n)
        f.box(s0, s1, top - 0.3, top - 0.16, -0.26, -DEPTH - 0.02, "granite")
        coping(f, s0, s1, top, MULL, 0.1, e0, e1)

    def upper(f, s0, s1, n=None, e0=0.0, e1=0.0):
        f.rect(s0, s1, DLO - 0.1, LV[3] + 0.1, "panel")
        band(f, s0, s1, LV[3] + 0.1, LV[4], 0.45)
        transom(f, s0, s1, LV[3] + 0.15)
        mullions(f, s0, s1, LV[3] + 0.1, LV[4], n)
        f.box(s0, s1, HI - 0.3, HI - 0.16, -0.26, -DEPTH - 0.02, "granite")
        coping(f, s0, s1, HI, MULL, 0.1, e0, e1)

    def main_walls():
        # East: one continuous mullion grid across both heights.
        f = face(3, E, SS, NH - SS)
        a, m, b = 1.0, US - SS, f.len - 2.3
        stone(f, 0, a, BOT, LO, e0=0.06)
        stone(f, b, f.len, BOT, HI, [sdoor_at(f, (b + f.len) / 2)], e1=0.06)
        glazed(f, a, m, 3, 15)
        glazed(f, m, b, 4, 15)

        # West.
        f = face(2, W, NL, NL - SN)
        glazed(f, 0, f.len, 3, 29, e0=0.12, e1=0.12)

        # Corner posts closing the convex glazed corners.
        M.box(W - 0.08, SN - 0.08, W + 0.2, SN + 0.2, G0, LO - 0.16, MULL)
        M.box(UW - 0.08, US - 0.08, UW + 0.2, US + 0.2, DLO, HI - 0.16, MULL)
        M.box(E - 0.2, US - 0.08, E + 0.08, US + 0.2, LV[3], HI - 0.16, MULL)
        M.box(W - 0.06, NL - 0.2, W + 0.2, NL + 0.04, G0, LO - 0.16, MULL)
        M.box(UW - 0.06, NL - 0.2, UW + 0.2, NL + 0.04, DLO, HI - 0.16, MULL)

        # South: recessed glazing and blank stone block.
        f = face(0, W, SN, NU - W)
        glazed(f, 0, f.len, 3, 6, e0=0.12)
        f = face(0, NU, SS, E - NU)
        stone(f, 0, f.len, BOT, LO, e0=0.06, e1=0.06)

        # Southwest return with the recessed entrance.
        f = face(2, NU, SN, SN - SS)
        L = f.len - 0.35
        y1 = LV[1] - 0.9
        for r in (1, 2):
            band(f, 0, L, LV[r], LV[r + 1])
        f.window(cw, L / 2, y1, L, LV[1] - y1)
        transom(f, 0, L, LV[1] - 0.05)
        transom(f, 0, L, y1 + 0.05)
        mullions(f, 0, L, y1, LV[3], 3)
        f.box(0, L, LO - 0.3, LO - 0.16, -0.26, -DEPTH - 0.02, "granite")
        coping(f, 0, L, LO)
        f.rect(L, f.len, BOT, LO - 0.14, STONE)
        coping(f, L, f.len, LO, "metal", 0.06, 0, 0.06)
        d = 1.1
        g = f.g(L / 2, 1.5)
        yb = round(max(g, -0.2) + 0.12, 2)
        r = f.sub(0, L, -d)
        r.window(dict(door, depth=0.1), L / 2 + 0.2, yb, L - 0.4, y1 - yb)
        r.rect(0, 0.4, yb, y1, "wood")
        r.box(0.4, L, yb + 2.3, yb + 2.42, -0.1, 0.0, "wood")
        for s, sg in ((0.0, -1), (L, 1)):
            M.quad([(*f.at(s, 0), BOT), (*f.at(s, -d), BOT), (*f.at(s, -d), y1), (*f.at(s, 0), y1)],
                   "wood" if s == 0 else STONE, (*f.at(s + sg * 3, -d / 2), 1))
        M.quad([(*f.at(0, 0), y1), (*f.at(L, 0), y1), (*f.at(L, -d), y1), (*f.at(0, -d), y1)], "wood", (*f.at(L / 2, -d / 2), y1 + 3))
        f.box(L / 2 - 0.3, L / 2 + 0.3, y1 - 0.06, y1, -0.7, -0.4, "lamp")
        f.box(0, L, BOT, yb, -d - 0.2, 0.5, "granite")

        # Upper block over the lower roof.
        f = face(0, UW, US, E - UW)
        upper(f, 0, f.len, 9, e0=0.1, e1=0.1)
        f = face(2, UW, NL, NL - US)
        upper(f, 0, f.len, 15, e0=0.1, e1=0.1)

        # North end.
        f = face(1, UW, NL, UW - W)
        stone(f, 0, f.len, BOT, LO, e1=0.06)
        f = face(1, T0, NL, T0 - UW)
        stone(f, 0, f.len, BOT, HI, e1=0.06, base=False)
        f = face(1, E, NH, E - T1)
        stone(f, 0, f.len, BOT, HI, [(1.3, 1.9, 0.5, 0.45, vent)], e0=0.06)

        # Stair tower.
        f = face(2, T0, TN, TN - NL)
        k = 2.5
        stone(f, 0, k, BOT, HI, e0=0.06)
        f.rect(k, f.len, BOT, LK - 0.3, STONE)
        f.rect(k, f.len, LK - 0.3, LK + 0.1, "panel")
        band(f, k, f.len, LK + 0.1, LV[2])
        band(f, k, f.len, LV[2], LV[3])
        band(f, k, f.len, LV[3], LV[4], 0.45)
        mullions(f, k, f.len, LK + 0.1, LV[4], 2)
        f.box(k, f.len, HI - 0.3, HI - 0.16, -0.26, -DEPTH - 0.02, "granite")
        coping(f, k, f.len, HI)
        f = face(1, T1, TN, T1 - T0)
        stone(f, 0, f.len, BOT, HI, e0=0.06, e1=0.06)
        f = face(3, T1, NH, TN - NH)
        stone(f, 0, f.len, BOT, HI, [sdoor_at(f, 1.0, 1.0)], e1=0.06)
        f.box(0.2, 0.4, 2.6, 3.0, 0.0, 0.15, "lamp")

    def link():
        Q = [tuple(p) for p in S["link"]]
        # Q runs clockwise seen from above; outside faces run counter-clockwise.
        soffit = 2.9
        top = LK
        y0, y1 = soffit + 0.2, top - 0.16
        # Roof and soffit as two convex pieces.
        p0, p1, p2, p3, p4, p5, p6 = Q
        for poly in ([p1, p2, p3, p4], [p0, p1, p4, p5, p6]):
            cu = sum(p[0] for p in poly) / len(poly)
            cv = sum(p[1] for p in poly) / len(poly)
            for a, b in zip(poly, poly[1:] + poly[:1]):
                M.quad([(*a, top - 0.25), (*b, top - 0.25), (cu, cv, top - 0.25)], "flat", (cu, cv, top - 5))
                M.quad([(*a, soffit), (*b, soffit), (cu, cv, soffit)], "pale", (cu, cv, soffit + 5))
        for a, b in ((p2, p1), (p1, p0), (p5, p4), (p4, p3)):
            f = edge(a, b)
            L = f.len
            ya, yb = y0 + 0.85, y1 - 0.7
            f.window(cw, L / 2, y0, L, y1 - y0)
            f.rect(0, L, y0, ya, SPAN, -DEPTH + 0.04)
            for y in (ya, yb, ya + 0.45):
                transom(f, 0, L, y, 0.08)
            mullions(f, 0, L, y0, y1, pitch=1.15)
            f.box(-0.05, L + 0.05, soffit - 0.04, y0, -0.3, 0.08, TRANSOM)
            f.box(0, L, top - 0.3, top - 0.16, -0.26, -DEPTH - 0.02, "granite")
            coping(f, 0, L, top, MULL, 0.1, 0.08, 0.08)
        M.frame("main")

        # Lobby under the east end of the link.
        r = M.by_id["lobby"]["rect"]
        f = M.side_face(r, 2)
        g = f.g(f.len / 2, 1.5)
        yb = round(g + 0.08, 2)
        h = soffit - yb
        f.window(dict(door, frame="iron", reveal="iron", mull=1), 1.3, yb, 2.2, h)
        f.window(dict(cw, frame="iron", mull=0, sash=0.08), 3.05, yb, 1.3, h)
        f.rect(0, 0.2, BOT, soffit, "iron")
        f.box(0.2, 2.4, yb + 2.3, yb + 2.42, -0.12, -0.02, "iron")
        f.box(0.2, f.len, yb + 0.95, yb + 1.05, -0.16, -0.04, "wood")
        f.box(-0.2, f.len, BOT, yb, -0.3, 1.2, "concrete")
        f = M.side_face(r, 1)
        f.wall_with(0, f.len, BOT, soffit, STONE, [(2.2, yb + 0.6, 2.4, soffit - yb - 0.9, dict(cw, wall=STONE, mull=2, frame="iron"))])

        # Slender white columns under the bridge.
        def col(p, q, t, inset):
            du, dv = q[0] - p[0], q[1] - p[1]
            L = math.hypot(du, dv)
            u = p[0] + du * t + inset[0]
            v = p[1] + dv * t + inset[1]
            M.box(u - 0.08, v - 0.08, u + 0.08, v + 0.08, M.G(u, v) - 0.5, soffit + 0.05, "white")
        col(p1, p2, 0.04, (0.35, 0.1))
        col(p4, p3, 0.45, (-0.4, -0.3))
        col(p1, p2, 0.62, (0.4, 0.3))
        col(p0, p1, 0.3, (0.3, 0))
        M.box(-8.2, 20.6, -7.4, 20.9, soffit - 0.1, soffit, "lamp")

        # Low stone planter walls flanking the walk.
        for u0, v0, u1, v1 in ((-10.4, 13.2, -10.0, 17.0), (-13.4, 19.6, -13.0, 22.2)):
            g = M.G((u0 + u1) / 2, (v0 + v1) / 2)
            M.box(u0, v0, u1, v1, g - 0.6, g + 0.5, STONE)
            M.box(u0 - 0.05, v0 - 0.05, u1 + 0.05, v1 + 0.05, g + 0.5, g + 0.6, "concrete")

    def roof():
        y = DHI
        # Lab exhaust fans: fan housing, duct and conical stack.
        for (u, v, t), (d0, d1) in zip(S["stacks"], ((10.2, 13.2), (1.4, 5.4))):
            top = M.Y(t) + 0.4
            M.box(-1.0, d0, 0.3, d1, y, y + 0.3, "granite")
            M.box(-0.85, d0 + 0.2, 0.15, d1 - 0.2, y + 0.3, y + 1.1, "hvac")
            M.box(0.15, v - 0.4, u - 0.5, v + 0.4, y + 0.4, y + 1.05, "hvac")
            M.box(u - 0.6, v - 0.6, u + 0.6, v + 0.6, y, y + 0.35, "granite")
            M.prism(u, v, 0.65, 0.65, y + 0.35, y + 1.5, 10, "hvac")
            M.prism(u, v, 0.68, 0.42, y + 1.5, y + 2.3, 10, "pale")
            M.prism(u, v, 0.4, 0.32, y + 2.3, top, 10, "pale", "iron")
        M.box(1.9, 6.6, 3.0, 7.3, y + 0.3, y + 0.9, "hvac")
        M.box(1.3, 5.1, 1.9, 7.3, y + 0.3, y + 0.9, "hvac")
        M.box(4.2, 11.9, 5.3, 13.0, y, y + 0.9, "louver", "hvac")
        M.prism(4.75, 12.45, 0.45, 0.3, y + 0.9, y + 1.4, 10, "hvac", "granite")
        # Pipe guardrail along the west edge.
        ru = UW + 0.6
        for v0, v1 in ((0.8, 7.0), (8.6, 14.2)):
            n = 3
            for i in range(n + 1):
                v = v0 + (v1 - v0) * i / n
                M.box(ru - 0.03, v - 0.03, ru + 0.03, v + 0.03, y, y + 1.3, "metal")
            for h in (0.8, 1.3):
                M.box(ru - 0.03, v0, ru + 0.03, v1, y + h - 0.03, y + h + 0.03, "metal")
        # Duct hood on the south wall of the upper block.
        M.box(5.9, US - 1.1, 7.3, US - 0.1, M.Y(155.1) - 0.9, M.Y(155.1) - 0.3, "louver", "hvac")
        M.deck([5.85, US - 1.15, 7.35, US - 0.1], M.Y(155.1) - 0.3, M.Y(155.1), 0.25, 0.25, "hvac", "hvac")
        # Vents on the lower roof.
        M.box(4.2, -6.3, 5.6, -5.1, DLO, M.Y(153.4) - 0.2, "louver")
        M.box(4.1, -6.4, 5.7, -5.0, M.Y(153.4) - 0.2, M.Y(153.4), "pale")
        M.box(4.6, -10.4, 5.6, -9.7, DLO, DLO + 0.6, "hvac", "pale")
        M.box(-1.0, -13.0, 0.2, -12.2, DLO, DLO + 0.45, "granite", "hvac")
        M.prism(-0.4, -15.2, 0.25, 0.25, DLO, DLO + 0.7, 8, "hvac")

    def site_bits():
        # Bike hoops in front of the south stone wall.
        for i in range(5):
            u = 2.0 + i * 0.9
            v = SS - 2.2
            g = M.G(u, v)
            for dv in (-0.35, 0.35):
                M.box(u - 0.03, v + dv - 0.03, u + 0.03, v + dv + 0.03, g - 0.2, g + 0.85, "iron")
            M.box(u - 0.03, v - 0.38, u + 0.03, v + 0.38, g + 0.82, g + 0.88, "iron")
        # Shrubs along the south wall.
        for u, r in ((0.6, 0.8), (1.8, 0.6), (6.6, 0.8)):
            g = M.G(u, SS - 0.9)
            M.prism(u, SS - 0.9, r, r * 0.8, g - 0.2, g + 0.7, 7, "hedge")
            M.prism(u, SS - 0.9, r * 0.8, r * 0.3, g + 0.7, g + 1.1, 7, "hedge")

    def after(M):
        main_walls()
        roof()
        site_bits()
        link()
        M.frame("main")

    return {"white": lambda M, f: None, "after": after}
