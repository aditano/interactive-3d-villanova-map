"""Stanford Hall: Y-plan brick residence hall around a raised glazed core.

Every arm is built in its own frame with +v pointing outward. The wing-level
roof is one triangulated sheet and the belt, cornice and parapet are mitred
sweeps around the whole outline, so the joints between frames stay closed.
"""
import math

import shapely
from shapely.geometry import Polygon

W = "brick"
TRIM = "trim"
ROOF = "pale"
LOW = -3.0


def unit(a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    n = math.hypot(dx, dy)
    return dx / n, dy / n


def offset(path, o, closed=False):
    """Mitred offset of a counter-clockwise path; +o is outward (to the right)."""
    n = len(path)
    out = []
    for i in range(n):
        p = path[i]
        a = path[i - 1] if (i > 0 or closed) else None
        b = path[(i + 1) % n] if (i < n - 1 or closed) else None
        d0 = unit(a, p) if a else unit(p, b)
        d1 = unit(p, b) if b else d0
        n0, n1 = (d0[1], -d0[0]), (d1[1], -d1[0])
        k = 1 + n0[0] * n1[0] + n0[1] * n1[1]
        out.append((p[0] + (n0[0] + n1[0]) * o / k, p[1] + (n0[1] + n1[1]) * o / k))
    return out


def build(M):
    S = M.spec["plan"]
    HW, NW, TW, TP = S["hw"], S["nw"], S["tw"], S["tp"]
    CW, FW, FV, CH, JV = S["cw"], S["fw"], S["fv"], S["ch"], S["jv"]
    FH = S["fh"]
    wing = M.by_id["north"]
    F0, E = wing["floor"], wing["eave"]
    TOP = E + wing["parapet"]
    core_w = M.by_id["core"]
    CE = core_w["eave"]
    CT = CE + core_w["parapet"]
    win, win2 = M.st("win"), M.st("win2")
    BELT0, BELT1 = F0 - 0.3, F0 + 0.5
    ROWS_TOP = F0 + 5 * FH
    subs = {k: tuple(v) for k, v in M.spec["subframes"].items()}
    subs["main"] = (0, 0, 0)

    def tm(fr, u, v):
        return M.to_main(u, v, subs[fr])

    def wall(a, b, y0, y1, m, inside):
        M.quad([(*a, y0), (*b, y0), (*b, y1), (*a, y1)], m, (*inside, (y0 + y1) / 2))

    def flat(pts, y, m, down=False):
        cu = sum(p[0] for p in pts) / len(pts)
        cv = sum(p[1] for p in pts) / len(pts)
        M.quad([(*p, y) for p in pts], m, (cu, cv, y + (5 if down else -5)))

    def sheet(poly, y, m):
        for t in shapely.constrained_delaunay_triangles(Polygon(poly)).geoms:
            flat(list(t.exterior.coords)[:3], y, m)

    def sweep(path, y0, y1, o0, o1, m, closed=False, inner=False, under=True):
        A, B = offset(path, o0, closed), offset(path, o1, closed)
        n = len(path)
        for i in range(n if closed else n - 1):
            j = (i + 1) % n
            mid = ((A[i][0] + A[j][0] + B[i][0] + B[j][0]) / 4, (A[i][1] + A[j][1] + B[i][1] + B[j][1]) / 4)
            wall(B[i], B[j], y0, y1, m, mid)
            if inner:
                wall(A[i], A[j], y0, y1, m, mid)
            q = [A[i], A[j], B[j], B[i]]
            flat(q, y1, m)
            if under:
                flat(q, y0, m, True)

    def skip(M, f):
        return True

    # ---- wing facades
    def lines(f, a, b):
        # Faint floor lines.
        for r in range(1, 5):
            y = F0 + r * FH + 0.2
            f.box(a, b, y, y + 0.1, -0.02, 0.04, W)

    def pairs(f, n, margin, front=False, neck=False, rear_door=0):
        pitch = (f.len - 2 * margin) / n
        ww, gap, h = 0.74, 0.3, 1.6
        cell = ww + gap
        st = win if front else win2
        s = 0.0
        for k in range(n):
            c = margin + (k + 0.5) * pitch
            f.rect(s, c - cell, BELT1, ROWS_TOP, W)
            f.bays(st, c - cell, cell, 2, F0, FH, 5, ww, h)
            s = c + cell
        f.rect(s, f.len, BELT1, ROWS_TOP, W)
        f.rect(0, f.len, ROWS_TOP, TOP - 0.2, W)
        lines(f, 0, f.len)
        # Basement: ribbon glazing between piers under the belt.
        rib = M.st("ribbon")
        top = BELT0 - 0.05
        f.rect(0, f.len, top, BELT1, W)
        if front and neck:
            g = max(f.g(f.len * t, 1.5) for t in (0.2, 0.8))
            y = round(max(g + 0.1, F0 - 2.3), 2)
            f.rect(0, margin, LOW, top, W)
            f.rect(f.len - margin, f.len, LOW, top, W)
            f.rect(margin, f.len - margin, LOW, y, W)
            f.bays(dict(rib, mull=2, wall="precast", sash=0.06), margin, pitch, n, y, top - y, 1, pitch - 0.7, top - y)
        else:
            y = top - 0.9
            f.rect(0, margin, y, top, W)
            f.rect(f.len - margin, f.len, y, top, W)
            k0, k1 = 0, n
            if rear_door:
                k = rear_door - 1
                a = margin + k * pitch
                c = a + pitch / 2
                g = min(f.g(c, 1.5), y - 0.6)
                f.wall_with(a, a + pitch, LOW, top, W, [(c, g, 2.0, top - g, M.st("door", depth=0.3, sash=0))])
                f.rect(0, a, LOW, y, W)
                f.rect(a + pitch, f.len, LOW, y, W)
                f.box(c - 1.8, c + 1.8, BELT0 - 0.25, BELT0 - 0.03, 0.0, 1.6, "zinc")
                k0, k1 = (1, n) if k == 0 else (0, n - 1)
            else:
                f.rect(0, f.len, LOW, y, W)
            f.bays(rib, margin + k0 * pitch, pitch, k1 - k0, y, top - y, 1, pitch - 0.9, top - y)
        # Brackets in the cornice slot.
        step = pitch / 2 if front else pitch
        for k in range(int(round(n * pitch / step))):
            c = margin + (k + 0.5) * step
            f.box(c - 0.14, c + 0.14, TOP - 0.62, TOP - 0.24, -0.02, 0.2, TRIM)

    def blank(f):
        f.rect(0, f.len, LOW, TOP - 0.2, W)
        lines(f, 0, f.len)

    def end_wall(f, slot_at_end, door=False):
        sw = 0.8
        a, b = (f.len - sw, f.len) if slot_at_end else (0.0, sw)
        c, d = (0.0, a) if slot_at_end else (b, f.len)
        f.rect(a, b, LOW, BELT1, W)
        f.window(M.st("slot"), (a + b) / 2, BELT1, sw, ROWS_TOP - BELT1)
        f.rect(a, b, ROWS_TOP, TOP - 0.2, W)
        lines(f, c, d)
        if door:
            m = (c + d) / 2
            g = f.g(m, 1.5)
            if BELT0 - g > 1.3:
                f.wall_with(c, d, LOW, TOP - 0.2, W, [(m, g, 2.4, BELT0 - g - 0.05, M.st("door", depth=0.4))])
                return
        f.rect(c, d, LOW, TOP - 0.2, W)

    def tower(arm):
        s1 = arm["s1"]
        r = [-TW, s1, TW, s1 + TP]
        top = TOP - 0.1
        for side in (2, 3):
            f = M.side_face(r, side)
            f.rect(0, f.len, LOW, top, W)
        f = M.side_face(r, 1)
        c = f.len / 2
        g = f.g(c, 2.5)
        dy = max(g + 0.5, min(F0 - 0.9, g + 1.3))
        sw = 1.1
        y0, y1 = dy + 3.0, top - 0.35
        f.wall_with(0, f.len, LOW, y0, W, [(c, dy, 1.2, 2.3, M.st("door", mull=0, depth=0.3))])
        f.rect(0, c - sw / 2, y0, top, W)
        f.rect(c + sw / 2, f.len, y0, top, W)
        f.window(M.st("strip"), c, y0, sw, y1 - y0)
        for i in (1, 2, 3):
            y = y0 + (y1 - y0) * i / 4
            f.rect(c - sw / 2, c + sw / 2, y - 0.25, y + 0.25, "granite", -0.14)
        f.rect(c - sw / 2, c + sw / 2, y1, top, W)
        f.box(c - 1.3, c + 1.3, dy + 2.5, dy + 2.85, -0.05, 1.3, "zinc")
        f.steps(c - 1.1, c + 1.1, g - 0.05, dy, 1.5, 0.34, "concrete")
        M.roof(r, top - 0.25, 0, True, 0, 0, ROOF, W)
        path = [tm(arm["frame"], *p) for p in ((TW, s1), (TW, s1 + TP), (-TW, s1 + TP), (-TW, s1))]
        return path

    def arm(a):
        M.frame(a["frame"])
        s0, s1 = a["s0"], a["s1"]
        # Right side (+u): s runs outward.
        jr, jl = a["j_right"], a["j_left"]
        ext_r = 0.06
        ext_l = 0.06
        fr = M.face(3, NW, jr - ext_r, s0 - jr + ext_r)
        fl = M.face(2, -NW, s0, s0 - jl + ext_l)
        for f, kind, inner_first in ((fr, a["right"], True), (fl, a["left"], False)):
            n = 2 if f.len < 10 else 4
            door = 0
            if n == 4:
                door = 1 if inner_first else 4
            pairs(f, n, 0.35, kind == "front", True, door)
        blank(M.face(0, NW, s0, HW - NW))
        blank(M.face(0, -HW, s0, HW - NW))
        pairs(M.face(3, HW, s0, s1 - s0), 7, 0.5, a["right"] == "front")
        pairs(M.face(2, -HW, s1, s1 - s0), 7, 0.5, a["left"] == "front")
        end_wall(M.face(1, HW, s1, HW - TW), True, door=a["id"] != "west")
        end_wall(M.face(1, -TW, s1, HW - TW), False, door=a["id"] == "west")
        path = tower(a)
        # Rooftop plant.
        if a["id"] == "south":
            top = M.Y(145.0)
            r = [-0.2, 23.6, 4.2, 34.8]
            M.box(*r, E - 0.1, top - 0.2, W, ROOF)
            for side in range(4):
                f = M.side_face(r, side)
                f.box(-0.06 if side < 2 else 0.0, f.len + (0.06 if side < 2 else 0.0), top - 0.2, top, -0.3, 0.06, TRIM)
            M.hvac(-4.6, 20.0, -1.8, 22.4, E, 1.6)
            M.box(-2.0, 21.0, -0.2, 21.8, E, E + 1.0, "hvac")
        else:
            M.hvac(-1.2, s0 + 2.4, 1.2, s0 + 4.4, E, 1.1)
        return path

    # ---- core
    def core():
        M.frame("main")
        poly = [tuple(p) for p in S["core"]]
        inside = (0.0, -5.0)
        # Full-height exposed sides and chamfers.
        for sg in (1, -1):
            a, b, c = (sg * FW, FV), (sg * CW, FV + CH), (sg * CW, JV + 0.08)
            wall(a, b, LOW, CT - 0.15, W, inside)
            wall(b, c, LOW, CT - 0.15, W, inside)
        n = len(poly)
        for i in range(1, n - 2):
            a, b = poly[i], poly[i + 1]
            if i == 1:
                a = (CW, JV + 0.08)
            if i == n - 3:
                b = (-CW, JV + 0.08)
            wall(a, b, E - 0.1, CT - 0.15, W, inside)
        sheet(poly, CE, ROOF)
        sweep(poly, CE - 0.05, CT - 0.15, -0.3, -0.05, W, closed=True, inner=True, under=False)
        sweep(poly, CT - 0.15, CT, -0.36, 0.06, TRIM, closed=True, inner=True)

        # Penthouse.
        r = S["pent"]
        pt = M.Y(S["pent_abs"])
        for side in range(4):
            f = M.side_face(r, side)
            st = M.st("door", glass="louver", mull=0, depth=0.15, frame="zinc", sash=0)
            f.wall_with(0, f.len, CE - 0.1, pt + 0.1, W, [(f.len / 2, CE + 0.7, 2.6, 1.0, st)])
        M.roof(r, pt, 0, True, 0, 0, ROOF, W)
        pp = [(r[0], r[1]), (r[2], r[1]), (r[2], r[3]), (r[0], r[3])]
        sweep(pp, pt - 0.05, pt + 0.1, -0.25, -0.05, W, closed=True, inner=True, under=False)
        sweep(pp, pt + 0.1, pt + 0.25, -0.3, 0.06, TRIM, closed=True, inner=True)
        entrance()

    def entrance():
        f = M.face(0, -FW, FV, 2 * FW)
        c = FW
        gw = 2 * FW - 1.3
        g0, g1 = c - gw / 2, c + gw / 2
        can0, can1 = F0 + 2.75, F0 + 3.45
        y0, y1 = can1 + 0.45, CE - 3.5
        # Brick jambs.
        f.rect(0, g0, LOW, CT - 0.15, W)
        f.rect(g1, f.len, LOW, CT - 0.15, W)
        # Curtain wall: wide and narrow lights, dark spandrel row in the middle.
        pat = [1.3, 0.8, 1.3, 1.3, 0.8, 1.3, 1.3, 0.8, 1.3]
        k = gw / sum(pat)
        xs = [g0]
        for p in pat:
            xs.append(xs[-1] + p * k)
        rh = (y1 - y0) / 5
        cur = M.st("curtain")
        f.window(dict(cur, sash=0.0), c, y0, gw, y1 - y0)
        f.rect(g0, g1, y0 + 2 * rh, y0 + 3 * rh, "panel", -0.26)
        f.rect(g0, g1, y0 + 3 * rh, y0 + 3.35 * rh, "granite", -0.26)
        for x in xs:
            f.box(x - 0.05, x + 0.05, y0, y1, -0.3, -0.18, "iron")
        for i in range(6):
            y = y0 + i * rh
            f.box(g0, g1, y - 0.05, y + 0.05, -0.3, -0.2, "iron")
        # Pale concrete cap with panel joints.
        f.rect(g0, g1, y1, CT - 0.15, "lime")
        for x in xs[1:-1]:
            f.rect(x - 0.02, x + 0.02, y1 + 0.1, CT - 0.3, "concrete", 0.04)
        f.rect(g0, g1, y1 + 2.7, y1 + 2.74, "concrete", 0.05)
        f.rect(g0, g1, can1, y0, "white")
        f.rect(g0, g1, can0, can1, W)
        # Cantilevered canopy.
        f.box(-0.35, f.len + 0.35, can0, can1, -0.05, 2.3, "granite")
        # Entry glazing and doors.
        door = M.st("door", depth=0.6, mull=1, trans=0)
        f.bays(door, g0, gw / 5, 5, F0, can0 - F0, 1, gw / 5, can0 - F0)
        f.box(g0, g1, F0 + 2.25, F0 + 2.37, -0.6, -0.48, "iron")
        # Basement door under the landing.
        f.wall_with(g0, g1, LOW, F0, W, [(c - 3.3, -0.1, 1.8, 2.0, M.st("door", depth=0.3))])
        # Landing slab.
        lw, ld = 5.6, 3.0
        f.box(c - lw, c + lw, F0 - 0.5, F0, -0.05, ld, "white")
        f.box(c - lw + 0.02, c + lw - 0.02, F0, F0 + 0.04, 0.0, ld - 0.02, "concrete")
        for sg in (-1, 1):
            x = c + sg * (lw - 0.4)
            f.box(x - 0.3, x + 0.3, LOW, F0 - 0.5, ld - 0.7, ld - 0.1, W)
        # Stair in two flights.
        sw = 2.3
        g = min(f.g(c, 9.5), F0 - 1.5)
        mid = (F0 + g) / 2
        n1 = max(2, round((F0 - mid) / 0.16))
        run = 0.32
        o1 = ld + n1 * run
        o2 = o1 + 1.5
        o3 = o2 + (n1 - 1) * run
        # Upper flight over a solid cheek, lower flight to grade.
        for i in range(n1):
            t = F0 - (i + 1) * (F0 - mid) / n1
            if i < n1 - 1:
                f.box(c - sw, c + sw, LOW, t, ld + i * run, ld + (i + 1) * run, "concrete")
        f.box(c - sw, c + sw, LOW, mid, o1 - run, o2, "concrete")
        for i in range(n1 - 1):
            t = mid - (i + 1) * (mid - g) / n1
            f.box(c - sw, c + sw, LOW, t, o2 + i * run, o2 + (i + 1) * run, "concrete")
        for sg in (-1, 1):
            x = c + sg * (sw + 0.15)
            f.box(x - 0.15, x + 0.15, LOW, mid - 0.05, ld - 0.2, o2, W)
        # Railings.
        H = 1.0
        def post(s, o, y):
            f.box(s - 0.03, s + 0.03, y, y + H, o - 0.03, o + 0.03, "iron")
        def bar(s0, o0, ya, s1, o1_, yb):
            M.beam((*f.at(s0, o0), ya + H), (*f.at(s1, o1_), yb + H), 0.06, "iron")
        for sg in (-1, 0, 1):
            s = c + sg * (sw - 0.1)
            pts = [(ld - 0.1, F0), (o1 - run, mid), (o2, mid), (o3, g)]
            for (oa, ya), (ob, yb) in zip(pts, pts[1:]):
                bar(s, oa, ya, s, ob, yb)
            for o, y in pts:
                post(s, o, y)
        for sg in (-1, 1):
            a, b = sorted((c + sg * (sw - 0.1), c + sg * (lw - 0.1)))
            f.box(a, b, F0 + H - 0.03, F0 + H + 0.03, ld - 0.13, ld - 0.07, "iron")
            f.box(a, b, F0 + 0.12, F0 + 0.16, ld - 0.12, ld - 0.08, "iron")
            m = int((b - a) / 0.5)
            for i in range(m + 1):
                post(a + (b - a) * i / m, ld - 0.1, F0)
            e = c + sg * (lw - 0.1)
            f.box(e - 0.03, e + 0.03, F0 + H - 0.03, F0 + H + 0.03, 0.0, ld - 0.1, "iron")
            for i in range(1, 6):
                post(e, i * 0.5, F0)
        # Planted terraces flanking the approach, inside the mapped paths.
        for sg in (-1, 1):
            P = [(3.6, -18.6), (3.6, -23.6), (5.0, -23.8), (9.8, -21.6), (9.2, -18.2), (7.2, -17.4)]
            P = [(sg * u, v) for u, v in P]
            if sg < 0:
                P = P[::-1]
            gt = max(M.G(*p) for p in P) + 0.35
            sheet(P, gt - 0.1, "grass")
            sweep(P, LOW, gt, -0.3, 0.0, W, closed=True, inner=True, under=False)
            sweep(P, gt, gt + 0.1, -0.35, 0.05, "concrete", closed=True, inner=True, under=False)
            for u, v in ((5.4, -21.6), (7.8, -20.4)):
                M.prism(sg * u, v, 1.2, 0.7, gt - 0.2, gt + 0.8, 7, "hedge")

    def after(M):
        towers = [arm(a) for a in S["arms"]]
        M.frame("main")
        # Outline of the wing-level mass, counter-clockwise from the right of the core.
        path = []
        for a in S["arms"]:
            s0, s1 = a["s0"], a["s1"]
            pts = [(NW, a["j_right"]), (NW, s0), (HW, s0), (HW, s1), (-HW, s1), (-HW, s0), (-NW, s0)]
            if a["left"] == "front":
                pts.append((-NW, a["j_left"]))
            path += [tm(a["frame"], *p) for p in pts]
        sheet(path + [(-CW, JV - 1.0), (CW, JV - 1.0)], E, ROOF)
        # Run the sweeps a little into the core so the ends are buried.
        d0 = unit(path[1], path[0])
        d1 = unit(path[-2], path[-1])
        ext = [(path[0][0] + d0[0] * 0.8, path[0][1] + d0[1] * 0.8)] + path + [(path[-1][0] + d1[0] * 0.8, path[-1][1] + d1[1] * 0.8)]
        sweep(ext, BELT0, BELT1, -0.1, 0.12, TRIM)
        sweep(ext, TOP - 0.9, TOP - 0.62, -0.1, 0.16, TRIM)
        sweep(ext, TOP - 0.62, TOP - 0.24, -0.1, 0.04, "recess", under=False)
        sweep(ext, E - 0.05, TOP - 0.24, -0.3, -0.05, W, inner=True, under=False)
        sweep(ext, TOP - 0.24, TOP, -0.36, 0.28, TRIM, inner=True)
        for t in towers:
            sweep(t, TOP - 0.35, TOP - 0.1, -0.25, -0.05, W, inner=True, under=False)
            sweep(t, TOP - 0.1, TOP + 0.06, -0.3, 0.06, TRIM, inner=True)
        core()

    return {"stanford": skip, "after": after}
