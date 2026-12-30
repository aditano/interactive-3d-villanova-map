"""Falvey Library at Vic Maggitti Hall: twin pinnacled towers, projecting
pavilions and a recessed five-bay Tudor-arched front."""
import math

W = "darkstone"
T = "lime"
DARK = "iron"

# Stroke glyphs on a 0..1 box: (x0, y0, x1, y1).
GLYPH = {
    "V": [(0, 1, .5, 0), (1, 1, .5, 0)],
    "I": [(.5, 0, .5, 1), (.2, 1, .8, 1), (.2, 0, .8, 0)],
    "C": [(1, 1, 0, 1), (0, 1, 0, 0), (0, 0, 1, 0)],
    "M": [(0, 0, 0, 1), (0, 1, .5, .3), (.5, .3, 1, 1), (1, 1, 1, 0)],
    "A": [(0, 0, .5, 1), (1, 0, .5, 1), (.25, .4, .75, .4)],
    "G": [(1, 1, 0, 1), (0, 1, 0, 0), (0, 0, 1, 0), (1, 0, 1, .45), (.5, .45, 1, .45)],
    "T": [(0, 1, 1, 1), (.5, 1, .5, 0)],
    "H": [(0, 0, 0, 1), (1, 0, 1, 1), (0, .5, 1, .5)],
    "L": [(0, 1, 0, 0), (0, 0, 1, 0)],
}


def build(M):
    L = M.spec["layout"]
    C0, P, F0, TIP = L["c"], L["pitch"], L["f0"], L["tip"]
    T0, T1 = L["t0"], L["t1"]
    st = M.st
    win, plain, bay, big = st("win"), st("plain"), st("bay"), st("big")
    lancet, cream, glass3, door = st("lancet"), st("cream"), st("glass3"), st("door", lift=0.0)
    BASE = F0 + 0.5  # top of the cream base course

    # ---- helpers -------------------------------------------------------
    def inscribe(f, s, y, h, width, o, text="VIC MAGGITTI HALL"):
        adv = width / len(text)
        gw = adv * 0.62
        t = max(0.025, h * 0.13)
        for i, ch in enumerate(text):
            x0 = s - width / 2 + i * adv + (adv - gw) / 2
            for a, b, c, d in GLYPH.get(ch, []):
                M.add(7, *f.k, x0 + a * gw, y + b * h, x0 + c * gw, y + d * h, t, o, 43)

    def wall(f, holes, y0=None, y1=None, m=W):
        y0 = f.y0 if y0 is None else y0
        y1 = f.y1 if y1 is None else y1
        holes = [q for q in holes if q[1] >= y0 - 0.01 and q[1] + q[3] <= y1 + 0.01
                 and q[0] - q[2] / 2 >= -0.01 and q[0] + q[2] / 2 <= f.len + 0.01]
        # Emit windows grouped by style to save style records.
        f.wall_with(0, f.len, y0, y1, m, [(a, b, c, d, None) for a, b, c, d, _ in holes])
        for a, b, c, d, s_ in sorted((q for q in holes if q[4] is not None), key=lambda q: repr(sorted(q[4].items()))):
            f.window(s_, a, b, c, d)

    def plinth(f, gaps=(), top=BASE):
        if f.covered:
            return
        cuts = [-0.1]
        for a, b in sorted(gaps):
            cuts += [a, b]
        cuts.append(f.len + 0.1)
        for a, b in zip(cuts[::2], cuts[1::2]):
            f.box(a, b, f.y0, top - 0.15, -0.05, 0.12, T)
            f.box(a, b, top - 0.15, top, -0.05, 0.06, T)

    def crown(f, m=W, cap=0.22, band=True):
        w = f.wing
        e, p = w["eave"], w.get("parapet", 0)
        f.box(0, f.len, e - 0.05, e + p, -0.35, -0.01, m)
        f.box(-0.07, f.len + 0.07, e + p - 0.06, e + p + cap - 0.06, -0.42, 0.08, T)
        if band:
            f.box(-0.05, f.len + 0.05, e - 0.1, e + 0.12, -0.05, 0.06, T)

    def spandrel(f, s, wid, y0, y1, d, n=0):
        f.box(s - wid / 2, s + wid / 2, y0, y1, -d, -d + 0.12, "panel")
        for i in range(1, n):
            q = s - wid / 2 + wid * i / n
            f.rect(q - 0.03, q + 0.03, y0 + 0.1, y1 - 0.1, DARK, -d + 0.16)

    def transom(f, s, wid, y, d, t=0.1):
        f.box(s - wid / 2, s + wid / 2, y - t / 2, y + t / 2, -d, -d + 0.08, DARK)

    def arch_ring(f, s, spring, wid, head, t, o0, o1, m=T, n=4):
        """Raised pointed arch moulding following the baker's arch curve."""
        k = wid / 2
        pts = []
        for i in range(n + 1):
            q = i / n
            yy = q * 1.7320508
            hw = max(math.sqrt(max(4 - yy * yy, 0)) - 1, 0)
            pts.append((k * hw, spring + head * q))
        for sg in (-1, 1):
            for (a, b), (c, d) in zip(pts, pts[1:]):
                f.rake(s + sg * a, b, s + sg * c, d, t, o0, o1, m)

    def lantern(f, s, y, o=0.0):
        f.box(s - 0.04, s + 0.04, y + 0.15, y + 0.25, o, o + 0.2, DARK)
        u, v = f.at(s, o + 0.32)
        M.prism(u, v, 0.15, 0.18, y, y + 0.5, 4, "lamp", DARK)
        M.prism(u, v, 0.22, 0.0, y + 0.5, y + 0.75, 4, DARK)

    def panels(f, s0, s1, y0, y1, n, o=0.0, m=T):
        """Cream panel field with raised stiles and rails."""
        f.box(s0, s1, y0, y1, o - 0.05, o + 0.05, m)
        f.box(s0 - 0.04, s1 + 0.04, y1 - 0.14, y1, o, o + 0.11, m)
        for i in range(n):
            q = s0 + (s1 - s0) * (i + 0.5) / n
            hw = (s1 - s0) / n / 2 - 0.08
            f.rect(q - hw, q + hw, y0 + 0.14, y1 - 0.24, "precast", o + 0.09)

    def gablet(f, s, y, wid, rise, o0, o1, m=T):
        """Small pointed cream gable on a buttress face."""
        f.tri((s - wid / 2, y), (s + wid / 2, y), (s, y + rise), W, o1 + 0.0)
        f.rake(s - wid / 2, y, s, y + rise, 0.16, o0, o1 + 0.05, m)
        f.rake(s + wid / 2, y, s, y + rise, 0.16, o0, o1 + 0.05, m)

    def buttress(f, s, wid, stages, y0=None):
        """Stepped buttress. stages: [(top, out), ...] bottom up."""
        y = f.y0 if y0 is None else y0
        if not f.covered and y0 is None:
            f.box(s - wid / 2 - 0.08, s + wid / 2 + 0.08, y, BASE, -0.05, stages[0][1] + 0.1, T)
            y = BASE
        for i, (top, out) in enumerate(stages):
            ww = wid / 2 - 0.06 * i
            f.box(s - ww, s + ww, y, top - 0.25, -0.05, out, W)
            f.box(s - ww - 0.05, s + ww + 0.05, top - 0.25, top, -0.05, out + 0.06, T)
            y = top

    def stack(f, holes, s, rows, wid=1.0, h=2.4, y0=F0 + 0.9, fh=4.3):
        """Vertical cream strip with one window per floor."""
        top = y0 + (rows - 1) * fh + h
        holes.append((s, y0, wid, top - y0, None))
        f.bays(dict(cream, lift=0.0), s - wid / 2, wid, 1, y0, fh, rows - 1, wid, h) if rows > 1 else None
        f.window(cream, s, y0 + (rows - 1) * fh, wid, h)
        for sg in (-1, 1):
            a, b = sorted((s + sg * wid / 2, s + sg * (wid / 2 + 0.2)))
            f.box(a, b, y0 - 0.1, top + 0.2, -0.05, 0.06, T)
        f.box(s - wid / 2, s + wid / 2, top, top + 0.2, -0.05, 0.06, T)

    # ---- front centre block -------------------------------------------
    def front(M, f):
        if f.side != 0:
            return wall(f, [])
        c = f.len / 2
        holes = []
        bw, bh, by = 3.0, 7.0, BASE
        for i in range(-2, 3):
            s = c + i * P
            if i == 0:
                holes.append((s, F0, bw, 5.75 - F0, None))
                holes.append((s, 5.75, bw, by + bh - 5.75, dict(bay, surround=0.22)))
                continue
            holes.append((s, by, bw, bh, bay))
            spandrel(f, s, bw, 4.15, 5.55, 0.4, 6)
            transom(f, s, bw, 3.3, 0.4)
        # Piers with cream caps.
        for i in range(6):
            s = c + (i - 2.5) * P
            f.box(s - 0.36, s + 0.36, BASE, f.y1, -0.05, 0.3, W)
            f.box(s - 0.44, s + 0.44, f.y0, BASE + 0.05, -0.05, 0.42, T)
            f.box(s - 0.42, s + 0.42, f.y1 - 0.1, f.y1 + 0.3, -0.4, 0.36, T)
        # Narrow end bays.
        for sg in (-1, 1):
            s = c + sg * (2.5 * P + 1.4)
            holes.append((s, BASE + 0.2, 1.0, 2.7, win))
            holes.append((s, 5.6, 1.0, 1.9, win))
            panels(f, s - 1.0, s + 1.0, 8.3, f.y1 - 0.05, 3)
        wall(f, holes)
        plinth(f, [(c - bw / 2 - 0.1, c + bw / 2 + 0.1)])
        crown(f, band=False)
        entrance(f, c, bw)

    def entrance(f, c, bw):
        k = bw / 2
        # Cream portal panel with stepped Tudor arch.
        p = f.sub(c - k - 0.1, c + k + 0.1, 0.12)
        ow, oh, hd = 2.8, 3.55, 0.55
        p.bays(dict(door, depth=0.9, head=hd, mull=0, trans=0, surround=0.12, proud=0.06, sash=0.1), 0, p.len, 1, F0, 5.75 - F0, 1, ow, oh)
        f.box(c - k - 0.1, c + k + 0.1, 5.6, 5.8, -0.05, 0.22, T)
        f.box(c - k - 0.1, c + k + 0.1, 5.5, 5.6, -0.05, 0.17, T)
        spring = F0 + oh - hd
        arch_ring(p, p.len / 2, spring, ow + 0.36, hd + 0.12, 0.1, -0.02, 0.1)
        arch_ring(p, p.len / 2, spring - 0.02, ow - 0.12, hd - 0.05, 0.12, -0.35, -0.1)
        arch_ring(p, p.len / 2, spring - 0.04, ow - 0.34, hd - 0.1, 0.12, -0.6, -0.35)
        for sg in (-1, 1):
            for j, (o0, o1) in enumerate(((-0.35, -0.1), (-0.6, -0.35))):
                e = ow / 2 - 0.11 * j
                a, b = sorted((p.len / 2 + sg * e, p.len / 2 + sg * (e - 0.11)))
                p.box(a, b, F0, spring, o0, o1, T)
        inscribe(p, p.len / 2, 4.75, 0.22, 2.5, 0.04)
        # Oak double doors inside the glazed screen.
        g = -0.9
        q = p.len / 2
        p.box(q - ow / 2, q + ow / 2, F0 + 2.75, F0 + 2.9, g, g + 0.1, DARK)
        for sg in (-1, 1):
            a, b = sorted((q + sg * 0.02, q + sg * 0.9))
            p.box(a, b, F0, F0 + 2.75, g, g + 0.1, "copper")
            e = q + sg * 0.96
            p.box(e - 0.06, e + 0.06, F0, spring, g, g + 0.12, DARK)
            for j in range(3):
                x = a + 0.2 + j * 0.24
                p.rect(x - 0.07, x + 0.07, F0 + 1.3, F0 + 2.5, "glass", g + 0.14)
            p.box(q + sg * 0.1 - 0.02, q + sg * 0.1 + 0.02, F0 + 0.9, F0 + 1.6, g + 0.1, g + 0.18, DARK)
            # Buttressed jambs with gablets and lanterns.
            s = c + sg * (P / 2)
            f.box(s - 0.5, s + 0.5, BASE, 5.6, -0.05, 0.6, W)
            f.box(s - 0.58, s + 0.58, f.y0, BASE + 0.1, -0.05, 0.7, T)
            f.box(s - 0.56, s + 0.56, 5.6, 5.85, -0.05, 0.66, T)
            f.box(s - 0.4, s + 0.4, 5.85, 6.05, -0.05, 0.5, T)
            f.box(s - 0.5, s + 0.5, 5.0, 5.6, 0.55, 0.64, T)
            f.tri((s - 0.42, 4.98), (s + 0.42, 4.98), (s, 5.5), W, 0.68)
            f.rake(s - 0.5, 4.95, s, 5.58, 0.12, 0.6, 0.74, T)
            f.rake(s + 0.5, 4.95, s, 5.58, 0.12, 0.6, 0.74, T)
            lantern(f, s, F0 + 2.3, 0.6)
        # Landing, wide steps and rails.
        f.steps(c - 3.2, c + 3.2, 0.0, F0, 3.6, 0.4, "concrete", 3)
        for e in (c - 3.0, c + 3.0):
            M.rail(f, e, F0, 0.0, 3.6, 1.0)
        # Side ramp running along the facade to the left.
        r0, r1 = c - 11.0, c - 3.2
        o0, o1 = 1.6, 3.4
        A = lambda s, o, y: (*f.at(s, o), y)
        ins = A((r0 + r1) / 2, (o0 + o1) / 2, -1)
        M.quad([A(r0, o0, 0.05), A(r1, o0, F0), A(r1, o1, F0), A(r0, o1, 0.05)], "concrete", ins)
        for o in (o0, o1):
            M.quad([A(r0, o, -0.5), A(r1, o, -0.5), A(r1, o, F0), A(r0, o, 0.05)], "concrete", A((r0 + r1) / 2, (o0 + o1) / 2, 0))
            f.rake(r0, 1.0, r1, F0 + 0.95, 0.06, o - 0.03, o + 0.03, DARK)
            for j in range(5):
                s = r0 + 0.1 + (r1 - r0 - 0.2) * j / 4
                y = 0.05 + (F0 - 0.05) * j / 4
                f.box(s - 0.03, s + 0.03, y, y + 0.95, o - 0.03, o + 0.03, DARK)
        # Low stone planters.
        for a, b, oa, ob in ((c - 12.4, c - 3.3, 3.5, 4.9), (c + 3.3, c + 12.4, 0.6, 4.9), (c - 12.4, c - 3.3, 0.5, 1.5)):
            f.box(a, b, -0.5, 0.4, oa, ob, W)
            f.box(a - 0.04, b + 0.04, 0.4, 0.5, oa - 0.04, ob + 0.04, "concrete")
            f.box(a + 0.2, b - 0.2, 0.5, 0.85, oa + 0.2, ob - 0.2, "hedge")
        for sg in (-1, 1):
            for d in (4.0, 9.5):
                s = c + sg * d
                f.box(s - 0.4, s + 0.4, 0, 0.75, 5.1, 5.9, "granite")
                u, v = f.at(s, 5.5)
                M.prism(u, v, 0.4, 0.2, 0.75, 1.5, 4, "hedge")

    # ---- pavilions -----------------------------------------------------
    def pav(M, f):
        w = f.wing
        west = w["id"].endswith("W")
        if w["id"].startswith("fill"):
            holes = []
            if f.covered and f.len > 1.2:
                holes.append((f.len / 2, L_E + 0.3, 1.0, 2.6, glass3))
            wall(f, holes)
            return crown(f, band=False)
        if f.side == 0:
            return pav_front(f, west)
        outer = (f.side == 2) if west else (f.side == 3)
        holes = []
        if f.covered:
            if f.len > 5:
                s = f.len / 2
                holes.append((s, L_E, 3.0, 3.4, dict(glass3, surround=0.4, sill=0)))
                lantern(f, s - 2.4, L_E + 2.6)
                lantern(f, s + 2.4, L_E + 2.6)
            wall(f, holes)
            return crown(f, band=False)
        if outer:
            flank(f, holes, front_part=True)
        else:
            s = f.len / 2 + (0.2 if west else -0.2)
            holes += [(s, BASE + 0.2, 1.1, 2.7, win), (s, 5.6, 1.1, 1.9, win)]
            panels(f, s - 1.1, s + 1.1, 8.3, 9.9, 3)
        wall(f, holes)
        plinth(f)
        crown(f, band=False)

    L_E = M.by_id["front"]["eave"]

    def pav_front(f, west):
        c = f.len / 2
        holes = []
        bw, bh, by, hd = 4.6, 7.4, BASE, 1.0
        holes.append((c, by, bw, bh, big))
        spandrel(f, c, bw, 4.3, 5.7, 0.5, 8)
        transom(f, c, bw, 3.4, 0.5, 0.14)
        for sg in (-1, 1):
            f.box(c + sg * 1.38 - 0.14, c + sg * 1.38 + 0.14, by, by + bh - 0.5, -0.5, -0.36, DARK)
        arch_ring(f, c, by + bh - hd, bw + 0.95, hd + 0.4, 0.14, -0.02, 0.16, n=4)
        f.box(c - 3.0, c + 3.0, 9.35, 9.7, -0.05, 0.14, T)
        for d in (-2.0, 0, 2.0):
            holes.append((c + d, 9.85, 1.05, 1.9, dict(win, surround=0.12, sill=0.0)))
            panels(f, c + d - 0.7, c + d + 0.7, 13.0, f.y1 - 0.05, 3)
            f.box(c + d - 0.78, c + d + 0.78, f.y1 - 0.05, f.y1 + 0.3, -0.45, 0.16, T)
        for sg in (-1, 1):
            buttress(f, c + sg * 3.45, 1.1, [(12.3, 0.55), (14.2, 0.3)])
            buttress(f, c + sg * 4.75, 0.9, [(14.4, 0.3)])
        # Raised cream coping over the inner corner.
        a, b = (f.len - 2.6, f.len) if west else (0, 2.6)
        f.box(a - 0.08, b + 0.08, f.y1 - 0.3, f.y1 + 0.35, -0.46, 0.12, T)
        wall(f, holes)
        plinth(f)
        crown(f, band=False)

    def flank(f, holes, front_part):
        """Side elevation beside a tower, laid out in v."""
        S = lambda v: f.s_of(f.u, v)
        if front_part:
            s = S(1.8)
            for r in range(3):
                holes.append((s, F0 + 0.9 + r * 4.3, 1.0, 2.2, win))
            s = S(5.3)
            holes.append((s, BASE, 3.4, 11.2, dict(big, mull=3, head=0.8, surround=0.3)))
            spandrel(f, s, 3.4, 4.3, 5.5, 0.5)
            spandrel(f, s, 3.4, 8.6, 9.7, 0.5)
            transom(f, s, 3.4, 3.4, 0.5)
            stack(f, holes, S(8.3), 3, 0.9)
        else:
            stack(f, holes, S(T1 + 1.2), 3, 0.9)
            s = S(T1 + 5.4)
            holes.append((s, BASE, 5.0, 11.6, dict(big, mull=5, head=1.1, surround=0.6, proud=0.12)))
            spandrel(f, s, 5.0, 4.4, 5.8, 0.5, 8)
            transom(f, s, 5.0, 8.8, 0.5, 0.16)
            transom(f, s, 5.0, 3.4, 0.5)

    # ---- towers --------------------------------------------------------
    def tower(M, f):
        w = f.wing
        west = w["id"] == "towW"
        full = M.side_face(w["rect"], f.side, f.y0, f.y1, w)
        c = full.len / 2 - f.off
        lo, hi = 0.0, f.len
        inside = lambda s, hw=0.0: lo - 0.01 <= s - hw and s + hw <= hi + 0.01
        eave = w["eave"]
        outer = f.side == (2 if west else 3)
        holes = []
        d = 1.25
        LY, LH = 14.4, 5.2
        for sg in (-1, 1):
            s = c + sg * d
            if inside(s, 0.8) and LY >= f.y0:
                holes.append((s, LY, 1.1, LH, lancet))
        # Cream centre pier rising through the cornice to a small pinnacle.
        y_p = max(f.y0, 9.0 if outer else BASE)
        if inside(c, 0.3):
            f.box(c - 0.28, c + 0.28, y_p, eave + 1.9, -0.05, 0.3, T)
            f.box(c - 0.36, c + 0.36, 13.6, 13.9, -0.05, 0.38, T)
            u, v = f.at(c, 0.05)
            M.prism(u, v, 0.36, 0.0, eave + 1.9, eave + 2.9, 4, T)
        if outer:
            portal(f, holes, c, west)
        else:
            for sg in (-1, 1):
                s = c + sg * d
                if not inside(s, 0.8):
                    continue
                if not f.covered:
                    stack(f, holes, s, 2, 1.0, 3.0, F0 + 1.0, 4.6)
                    panels(f, s - 0.75, s + 0.75, 9.6, 12.0, 2)
                    panels(f, s - 0.75, s + 0.75, 12.6, 14.2, 3)
                elif f.lo < 14.2:
                    panels(f, s - 0.75, s + 0.75, max(12.6, f.lo + 0.9), 14.2, 3) if f.lo < 12.5 else None
        # Corner buttresses with gablets.
        for sg in (-1, 1):
            s = c + sg * 3.15
            if not inside(s, 0.5):
                continue
            if f.covered:
                buttress(f, s, 1.3, [(17.0, 0.35)], y0=f.y0)
            else:
                buttress(f, s, 1.4, [(11.5, 0.6), (17.0, 0.35)])
            gablet(f, s, 17.0, 1.1, 1.6, -0.05, 0.2)
            f.box(s - 0.75, s + 0.75, 17.0, eave, -0.05, 0.12, W)
        wall(f, holes, y1=eave)
        plinth(f, [(c - 2.3, c + 2.3)] if outer else ())
        # Cornice and panelled parapet.
        a, b = (-0.3 if f.off < 0.05 else 0), (f.len + 0.3 if f.off + f.len > f.full - 0.05 else f.len)
        f.box(a * 0.5, f.len + (b - f.len) * 0.5, eave - 0.6, eave - 0.25, -0.05, 0.15, T)
        f.box(a, b, eave - 0.25, eave + 0.05, -0.1, 0.32, T)
        f.box(0, f.len, eave, eave + 1.3, -0.35, -0.02, T)
        f.box(a * 0.3, f.len + (b - f.len) * 0.3, eave + 1.3, eave + 1.45, -0.42, 0.08, T)
        for sg in (-1, 1):
            for j in range(4):
                s = c + sg * (0.4 + j * 0.7)
                if inside(s, 0.1):
                    f.rect(s - 0.22, s + 0.22, eave + 0.3, eave + 1.1, "precast", 0.03)

    def portal(f, holes, c, lettered):
        ow, oh, hd = 3.4, 4.0, 1.0
        holes.append((c, F0, 4.6, 5.3, None))
        p = f.sub(c - 2.3, c + 2.3, 0.0)
        q = 2.3
        depth = 2.4
        p.bays(dict(door, depth=depth, head=hd, mull=3, trans=1, surround=0.2, proud=0.08, bar=0.12), 0, 4.6, 1, F0, 5.3, 1, ow, oh)
        spring = F0 + oh - hd
        for j in range(2):
            sh = 0.16 * (j + 1)
            arch_ring(p, q, spring, ow - 2 * sh + 0.14, hd - sh * 0.6, 0.16, -0.2 * (j + 1) - 0.05, -0.2 * j - 0.02, n=4)
            for sg in (-1, 1):
                e = ow / 2 - sh
                a, b = sorted((q + sg * (ow / 2), q + sg * e))
                p.box(a, b, F0, spring, -0.2 * (j + 1) - 0.05, -0.2 * j - 0.02, T)
        arch_ring(p, q, spring, ow + 0.55, hd + 0.25, 0.12, -0.02, 0.12, n=4)
        # Stepped hood over the inscription.
        f.box(c - 1.9, c + 1.9, F0 + 5.3, F0 + 5.75, -0.05, 0.1, T)
        f.box(c - 2.0, c + 2.0, F0 + 5.7, F0 + 5.9, -0.05, 0.2, T)
        for sg in (-1, 1):
            a, b = sorted((c + sg * 1.9, c + sg * 2.4))
            f.box(a, b, F0 + 5.25, F0 + 5.45, -0.05, 0.16, T)
            lantern(f, c + sg * 2.05, F0 + 2.0, 0.0)
        if lettered:
            inscribe(f, c, F0 + 5.38, 0.22, 3.2, 0.14)
        u, v = f.at(c, -1.4)
        M.prism(u, v, 0.16, 0.16, F0 + 2.9, F0 + 3.4, 6, "lamp", DARK)
        M.box(u - 0.02, v - 0.02, u + 0.02, v + 0.02, F0 + 3.4, F0 + 4.1, DARK)
        f.steps(c - 2.2, c + 2.2, 0.0, F0, 1.4, 0.36, "concrete", 3)
        f.box(c - ow / 2, c + ow / 2, F0 - 0.5, F0, -depth, 0.0, "concrete")
        # Paired windows above in a cream field.
        y0, y1 = F0 + 5.9, 14.2
        holes.append((c, y0, 3.6, y1 - y0, None))
        f.bays(dict(cream, lift=0.5, depth=0.3), c - 1.8, 1.8, 2, y0, (y1 - y0) / 2, 2, 1.0, 2.7)
        f.box(c - 1.95, c + 1.95, y0 + 3.5, y0 + 3.75, -0.05, 0.14, T)

    # ---- third floor over the terrace ----------------------------------
    def core(M, f):
        w = f.wing
        e = w["eave"]
        if f.side != 0:
            wall(f, [])
            return crown(f, band=False)
        holes = []
        c = f.s_of(C0, f.v)
        for i in range(-2, 3):
            holes.append((c + i * P, L_E + 0.15, 3.0, 3.7, dict(glass3, sill=0)))
        for sg in (-1, 1):
            holes.append((c + sg * 11.3, L_E + 1.0, 1.0, 2.4, win))
        for i in range(6):
            s = c + (i - 2.5) * P
            f.box(s - 0.25, s + 0.25, f.y0, e, -0.05, 0.3, W)
            f.box(s - 0.3, s + 0.3, e - 0.2, e + 0.05, -0.05, 0.36, T)
            if 0 < i < 5:
                lantern(f, s, L_E + 2.6, 0.3)
        wall(f, holes, y1=e)
        # Tall cream parapet.
        f.box(0, f.len, e - 0.1, f.y1, -0.35, 0.06, T)
        f.box(0, f.len, f.y1, f.y1 + 0.18, -0.42, 0.14, T)
        f.box(0, f.len, e - 0.15, e + 0.1, -0.05, 0.14, T)
        for i in range(-3, 4):
            s = c + (i - 0.0) * P
            if 0.2 < s < f.len - 0.2:
                f.rect(s - 1.6, s + 1.6, e + 0.4, e + 1.0, "precast", 0.1)

    # ---- body and rear wings -------------------------------------------
    def body(M, f):
        w = f.wing
        e = w["eave"]
        holes = []
        if f.covered:
            wall(f, holes)
            return crown(f, band=False)
        if w["id"] == "body" and f.side in (2, 3):
            flank(f, holes, front_part=False)
            wall(f, holes)
            plinth(f)
            return crown(f)
        fh = 4.3
        if f.side == 0:
            # Front of the rear wings: cream-framed stacks.
            n = max(1, int(f.len / 4.6))
            step = f.len / n
            for k in range(n):
                stack(f, holes, (k + 0.5) * step, 3, 1.1, 2.6)
            for k in range(1, n):
                buttress(f, k * step, 0.9, [(9.0, 0.4), (12.5, 0.22)])
            wall(f, holes)
            plinth(f)
            return crown(f)
        # Plainer rear: groups of three tall narrow windows.
        n = max(1, int((f.len - 2) / 6.5))
        step = (f.len - 2) / n
        grp = dict(plain, lift=0.9)
        mid = n // 2
        service = w["id"] == "body"
        f.rect(0, f.len, f.y0, F0, W)
        f.rect(0, 1.0, F0, F0 + 3 * fh, W)
        f.rect(f.len - 1.0, f.len, F0, F0 + 3 * fh, W)
        for k in range(n):
            a = 1.0 + k * step
            gw = 4.2
            g0 = a + (step - gw) / 2
            f.rect(a, g0, F0, F0 + 3 * fh, W)
            f.rect(g0 + gw, a + step, F0, F0 + 3 * fh, W)
            r0 = 0
            if service and k == mid:
                f.bays(dict(door, wall=W, reveal=W, depth=0.5, lift=0.0, glass="panel"), g0, gw, 1, F0, fh, 1, 3.0, 3.2)
                f.box(g0, g0 + gw, F0 + 3.6, F0 + 3.85, -0.05, 1.8, "zinc")
                f.steps(g0 + 0.3, g0 + gw - 0.3, 0.0, F0, 1.5, 0.32, "concrete", 3)
                r0 = 1
            f.bays(grp, g0, gw / 3, 3, F0 + r0 * fh, fh, 3 - r0, 0.95, 2.6)
            if k:
                f.box(a - 0.4, a + 0.4, BASE, e, -0.05, 0.25, W)
        f.rect(0, f.len, F0 + 3 * fh, f.y1, W)
        plinth(f, [(1.0 + (mid + 0.5) * step - 1.6, 1.0 + (mid + 0.5) * step + 1.6)] if service else ())
        f.box(-0.08, f.len + 0.08, F0 + fh - 0.1, F0 + fh + 0.15, -0.05, 0.1, T)
        crown(f)

    # ---- roofs and pinnacles -------------------------------------------
    def after(M):
        for tid in ("towW", "towE"):
            w = M.by_id[tid]
            u0, v0, u1, v1 = w["rect"]
            e = w["eave"]
            for cu in (u0 + 0.55, u1 - 0.55):
                for cv in (v0 + 0.55, v1 - 0.55):
                    M.box(cu - 0.75, cv - 0.75, cu + 0.75, cv + 0.75, e, e + 1.9, T)
                    M.box(cu - 0.85, cv - 0.85, cu + 0.85, cv + 0.85, e + 1.9, e + 2.1, T)
                    M.prism(cu, cv, 0.62, 0.58, e + 2.1, e + 2.8, 8, T)
                    M.prism(cu, cv, 0.7, 0.7, e + 2.8, e + 2.95, 8, T)
                    M.prism(cu, cv, 0.62, 0.0, e + 2.95, TIP, 8, T)
        # Terrace planters and tables.
        r = M.by_id["front"]["rect"]
        M.box(r[0] + 1.5, r[1] + 0.5, r[2] - 1.5, r[1] + 1.2, L_E, L_E + 0.8, "granite", "hedge")
        for i in range(-2, 3):
            u, v = C0 + i * P, r[1] + 3.2
            M.prism(u, v, 0.45, 0.45, L_E + 0.72, L_E + 0.78, 6, DARK)
            M.prism(u, v, 0.05, 0.05, L_E, L_E + 0.72, 4, DARK)
            for du in (-0.8, 0.8):
                M.box(u + du - 0.22, v - 0.22, u + du + 0.22, v + 0.22, L_E + 0.4, L_E + 0.48, DARK)
                M.box(u + du + (0.18 if du > 0 else -0.24), v - 0.22, u + du + (0.24 if du > 0 else -0.18), v + 0.22, L_E, L_E + 0.9, DARK)
        # Atrium skylight.
        e = M.by_id["body"]["eave"]
        a, b, c_, d = C0 - 6, 16.0, C0 + 6, 30.0
        M.box(a - 0.2, b - 0.2, c_ + 0.2, d + 0.2, e - 0.1, e + 0.6, "zinc")
        M.roof([a, b, c_, d], e + 0.6, 1.8, False, 3.0, 3.0, "glass")
        for j in range(9):
            v = b + 3 + j * (d - b - 6) / 8
            M.beam((a, v, e + 0.65), (C0, v, e + 2.45), 0.12, DARK)
            M.beam((c_, v, e + 0.65), (C0, v, e + 2.45), 0.12, DARK)
        M.box(C0 - 0.1, b + 3, C0 + 0.1, d - 3, e + 2.35, e + 2.5, DARK)
        # Green roofs.
        for g in ((2, 20, C0 - 9, 40), (C0 + 9, 20, 53.3, 31), (-14.5, 28.6, -1.5, 40.4), (57.3, 28.6, 73.5, 40.4),
                  (C0 - 6, 33, C0 + 6, 40)):
            M.box(*g, e - 0.05, e + 0.2, "concrete", "sedum")
        for tid in ("pavW", "pavE"):
            w = M.by_id[tid]
            q = w["rect"]
            M.box(q[0] + 1.5, q[1] + 1.5, q[2] - 1.5, q[3] - 1.5, w["eave"] - 0.05, w["eave"] + 0.15, "concrete", "sedum")
        # Screened mechanical well.
        m0, n0, m1, n1 = C0 + 10, 33, 52.5, 40.5
        for s in ((m0, n0, m1, n0 + 0.2), (m0, n1 - 0.2, m1, n1), (m0, n0, m0 + 0.2, n1), (m1 - 0.2, n0, m1, n1)):
            M.box(*s, e, e + 2.0, "louver", "zinc")
        M.hvac(m0 + 2, n0 + 2, m0 + 7, n0 + 4.5, e, 1.6)
        M.hvac(m0 + 9, n0 + 2.5, m0 + 13, n0 + 5, e, 1.4)

    return {"front": front, "pav": pav, "tower": tower, "core": core, "body": body, "after": after}
