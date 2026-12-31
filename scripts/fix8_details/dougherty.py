"""Dougherty Hall: gabled slate hall between two flat white-roofed wings, needle fleche."""
import math

W = "darkstone"
A = "precast"  # smooth ashlar of the north pavilion
AT = "concrete"
L = "lime"
SP = "precast"  # spandrel panels
LOW = -2.9  # lower (dining) floor, fitted to the rendered terrain on the south side


def disc(f, s, y, r, m, o, n=12):
    f.poly([(s + r * math.cos(2 * math.pi * i / n), y + r * math.sin(2 * math.pi * i / n)) for i in range(n)], m, o)


def build(M):
    S = M.spec
    hall = M.by_id["hall"]
    eave, rise = hall["eave"], hall["rise"]
    win, grid, sq = M.st("win"), M.st("grid"), M.st("sq")

    def parapet(f, wall=W, cap="precast", top=None):
        w = f.wing
        t = w["eave"] + w["parapet"] if top is None else top
        f.box(0, f.len, w["eave"] - 0.05, t, -0.35, -0.02, wall)
        f.box(-0.06, f.len + 0.06, t, t + 0.14, -0.42, 0.08, cap)
        f.box(-0.03, f.len + 0.03, t - 0.12, t, -0.05, 0.04, cap)

    def plinth(f, top, m=W, cap=L):
        f.box(-0.08, f.len + 0.08, f.y0, top, -0.3, 0.08, m)
        f.box(-0.12, f.len + 0.12, top - 0.04, top + 0.1, -0.3, 0.13, cap)

    def lantern(f, s, y):
        f.box(s - 0.1, s + 0.1, y - 0.6, y - 0.15, 0, 0.06, "iron")
        f.box(s - 0.04, s + 0.04, y - 0.45, y - 0.37, 0, 0.4, "iron")
        u, v = f.at(s, 0.4)
        M.prism(u, v, 0.05, 0.05, y - 0.5, y - 0.1, 6, "iron")
        M.prism(u, v, 0.06, 0.14, y - 0.15, y, 6, "iron")
        M.prism(u, v, 0.13, 0.21, y, y + 0.5, 6, "lamp")
        for i in range(6):
            a = math.radians(30 + 60 * i)
            M.prism(u + 0.18 * math.cos(a), v + 0.18 * math.sin(a), 0.025, 0.025, y, y + 0.5, 4, "iron")
        M.prism(u, v, 0.26, 0.0, y + 0.5, y + 0.85, 6, "iron")

    def downspout(f, s, y0, y1):
        f.box(s - 0.07, s + 0.07, y0, y1, 0.02, 0.18, "metal")
        f.box(s - 0.16, s + 0.16, y1 - 0.1, y1 + 0.3, 0.0, 0.28, "metal")

    def stack(f, s, wid, y0, h0, sp, h1, n=5, door=False):
        """Two-storey glazed bay with a panelled spandrel. Returns the cut."""
        st = dict(grid, mull=n - 1)
        f.window(st, s, y0, wid, h0)
        f.rect(s - wid / 2, s + wid / 2, y0 + h0, y0 + h0 + sp, SP)
        f.window(st, s, y0 + h0 + sp, wid, h1)
        k = wid / 2
        for yy in (y0 + h0 * 0.78, y0 + h0 + sp + h1 * 0.3):
            f.box(s - k, s + k, yy - 0.05, yy + 0.05, -0.22, -0.12, "metal")
        p = wid / n
        for i in range(n):
            a = s - k + i * p
            f.box(a + 0.18, a + p - 0.18, y0 + h0 + 0.25, y0 + h0 + sp - 0.25, 0, 0.05, "concrete")
        if door:
            for d in (-1.05, 0.0, 1.05):
                f.box(s + d - 0.1, s + d + 0.1, y0, y0 + 2.3, -0.22, -0.08, L)
            f.box(s - 1.15, s + 1.15, y0 + 2.25, y0 + 2.45, -0.22, -0.07, L)
            for d in (-0.52, 0.52):
                f.box(s + d - 0.42, s + d + 0.42, y0, y0 + 0.6, -0.2, -0.1, L)
        return (s, y0, wid, h0 + sp + h1, None)

    def group(f, s0, n, pitch, wid, y0, h0, sp, h1, pier=L):
        """Run of bays between limestone piers, framed as one cut."""
        s1 = s0 + n * pitch
        top = y0 + h0 + sp + h1
        st = dict(grid, wall=pier)
        f.bays(st, s0, pitch, n, y0, h0, 1, wid, h0)
        f.bays(dict(st, spandrel=SP, lift=sp), s0, pitch, n, y0 + h0, sp + h1, 1, wid, h1)
        for i in range(n):
            s = s0 + (i + 0.5) * pitch
            k = wid / 2
            for yy in (y0 + h0 * 0.78, y0 + h0 + sp + h1 * 0.3):
                f.box(s - k, s + k, yy - 0.05, yy + 0.05, -0.22, -0.12, "metal")
            p = wid / 5
            for j in range(5):
                a = s - k + j * p
                f.box(a + 0.17, a + p - 0.17, y0 + h0 + 0.22, y0 + h0 + sp - 0.22, 0, 0.05, "concrete")
        f.box(s0 - 0.05, s1 + 0.05, top, top + 0.22, -0.05, 0.1, L)
        f.box(s0 - 0.1, s1 + 0.1, y0 - 0.16, y0, -0.25, 0.16, L)
        return ((s0 + s1) / 2, y0, s1 - s0, top - y0, None)

    # ---- south
    def south(M, f):
        c = f.len / 2
        y0, h0, sp, h1 = LOW + 0.45, 2.75, 1.35, 2.45
        top = y0 + h0 + sp + h1
        holes = [group(f, 1.4, 4, 5.3, 4.4, y0, h0, sp, h1),
                 group(f, f.len - 1.4 - 21.2, 4, 5.3, 4.4, y0, h0, sp, h1)]
        for d in (-2.15, 2.15):
            holes.append(stack(f, c + d, 3.5, LOW + 0.15, h0 + 0.3, sp, h1, n=4, door=True))
        f.wall_with(0, f.len, f.y0, f.y1, W, holes)
        f.box(c - 0.4, c + 0.4, LOW + 0.15, top, 0, 0.06, L)
        for d in (-1, 1):
            a, b = sorted((c + d * 3.9, c + d * 4.2))
            f.box(a, b, LOW + 0.15, top, 0, 0.08, L)
            downspout(f, c + d * 5.1, f.y0, top + 0.6)
            downspout(f, c + d * (c - 0.6), f.y0, top + 0.6)
            lantern(f, c + d * 4.6, LOW + 2.6)
        f.box(c - 4.2, c + 4.2, top, top + 0.25, -0.05, 0.1, L)
        for a, b in ((-0.08, c - 4.0), (c + 4.0, f.len + 0.08)):
            f.box(a, b, f.y0, y0 - 0.16, -0.3, 0.08, W)
        g = min(f.g(c, 2.0), LOW - 0.05)
        f.steps(c - 4.0, c + 4.0, g, LOW + 0.15, 1.4, 0.32, "concrete")
        parapet(f)
        # Raised block with the carved seal.
        f.box(c - 1.2, c + 1.2, top + 0.25, f.y1 + 1.0, -0.5, 0.14, W)
        f.box(c - 1.27, c + 1.27, f.y1 + 1.0, f.y1 + 1.15, -0.56, 0.2, "precast")
        f.box(c - 0.95, c + 0.95, top + 0.4, f.y1 + 0.85, 0.1, 0.2, L)
        cy = (top + 0.4 + f.y1 + 0.85) / 2
        disc(f, c, cy, 0.85, "concrete", 0.25)
        disc(f, c, cy, 0.68, L, 0.3)
        disc(f, c, cy, 0.4, "precast", 0.35, 8)

    # ---- north pavilion
    def pav(M, f):
        if f.side != 1:
            f.rect(0, f.len, f.y0, f.y1, A)
            f.box(-0.06, f.len + 0.06, f.y1, f.y1 + 0.14, -0.4, 0.08, AT)
            return
        c = f.len / 2
        y = 0.0
        arch = M.st("arch")
        holes = [(c, y + 0.8, 18.0, 2.4, M.st("rib"))]
        f.box(c - 9, c + 9, y + 2.55, y + 2.65, -0.25, -0.15, "metal")
        for d in (-1, 1):
            s = c + d * 13.4
            holes.append((s, y, 3.0, 3.4, arch))
            # Outer molding of the arch.
            sh, k, hd, e = y + 2.65, 1.5, 0.75, 0.5
            for d2 in (-1, 1):
                a, b = sorted((s + d2 * (k + 0.45), s + d2 * (k + 0.58)))
                f.box(a, b, y, sh, 0, 0.2, A)
                pts = []
                for i in range(9):
                    t = math.sin(i / 8 * math.pi / 2)
                    pts.append((s + d2 * (k * math.sqrt(max(1 - t * t, 0)) + e * (1 - t * 0.6)), sh + (hd + e) * t))
                pts.append((s, sh + hd + e))
                for (p0, q0), (p1, q1) in zip(pts, pts[1:]):
                    f.rake(p0, q0, p1, q1, 0.14, -0.02, 0.2, A)
            f.box(s - 1.5, s + 1.5, y + 2.25, y + 2.4, -0.55, -0.42, "zinc")
            for i in (-1, 0, 1):
                q = s + i * 1.0
                f.box(q - 0.43, q + 0.43, y, y + 0.5, -0.53, -0.44, "zinc")
                f.box(q - 0.43, q + 0.43, y + 2.12, y + 2.25, -0.53, -0.44, "zinc")
                f.box(q - 0.43, q + 0.43, y + 0.95, y + 1.07, -0.53, -0.44, "zinc")
                f.box(q + 0.25, q + 0.3, y + 1.1, y + 1.45, -0.44, -0.38, "metal")
            f.box(s - 0.2, s + 0.2, y + 3.3, y + 3.45, -0.4, -0.2, "lamp")
            lantern(f, s - d * 2.85, y + 2.5)
            q = s + d * 2.8
            f.box(q - 0.3, q + 0.3, y + 1.65, y + 1.95, 0, 0.08, "wood")
            f.box(s - 1.9, s + 1.9, f.y0, y, -0.6, 1.0, "concrete")
        f.wall_with(0, f.len, f.y0, f.y1, A, holes)
        for a, b in ((-0.06, c - 15.48), (c - 11.32, c + 11.32), (c + 15.48, f.len + 0.06)):
            f.box(a, b, f.y0, y + 0.35, -0.3, 0.07, AT)
        parapet(f, A, AT)
        # Stepped centre of the parapet.
        f.box(c - 7.5, c + 7.5, f.y1 - 0.2, f.y1 + 0.45, -0.4, 0.12, A)
        f.box(c - 7.58, c + 7.58, f.y1 + 0.45, f.y1 + 0.6, -0.47, 0.2, AT)

    def ribbon(f, s, wid, y=1.1, h=2.2, n=4):
        f.box(s - wid / 2, s + wid / 2, y + h * 0.3 - 0.05, y + h * 0.3 + 0.05, -0.25, -0.15, "metal")
        return (s, y, wid, h, dict(win, mull=n - 1, trans=0, surround=0.2, proud=0.06))

    def north(M, f):
        if f.side == 1:
            holes = [ribbon(f, f.len * 0.3, 3.2, n=3), ribbon(f, f.len * 0.7, 3.2, n=3)]
            f.wall_with(0, f.len, f.y0, f.y1, W, holes)
            plinth(f, 0.3, W, "precast")
            parapet(f)
            return
        if f.side == 3:
            g = f.g(f.len / 2, 2.0)
            holes = []
            dock = M.st("dock")
            holes.append((3.6, g, 4.6, 2.9, dock))
            holes.append((7.4, g + 0.9, 1.2, 2.1, dict(dock, glass="precast", depth=0.3)))
            holes.append((10.6, g + 0.9, 3.4, 2.3, dict(dock, depth=0.6)))
            f.box(8.3, 13.0, f.y0, g + 0.9, -0.7, 1.8, "concrete")
            f.box(5.9, 6.8, f.y0, g + 0.9, -0.4, 1.2, "concrete")
            f.steps(6.8, 8.3, g, g + 0.9, 1.2, 0.3, "concrete")
            f.box(0.4, 13.4, g + 3.3, g + 3.5, -0.05, 2.4, "zinc")
            f.box(0.36, 13.44, g + 3.45, g + 3.62, 2.3, 2.46, "metal")
            for s in (0.6, 6.3, 13.2):
                f.box(s - 0.1, s + 0.1, g - 0.5, g + 3.3, 2.1, 2.3, "zinc")
            holes.append(group_row(f, 1.0, 3, 4.0, 3.1, 1.6, 1.9))
            f.wall_with(0, f.len, f.y0, f.y1, W, holes)
            downspout(f, f.len - 0.4, f.y0, f.y1 - 0.6)
            parapet(f)
            return
        end(M, f)

    def group_row(f, s0, n, pitch, wid, y, h):
        s1 = s0 + n * pitch
        f.bays(dict(grid, mull=3, trans=1), s0, pitch, n, y, h, 1, wid, h)
        f.box(s0 - 0.1, s1 + 0.1, y + h, y + h + 0.2, -0.05, 0.08, L)
        f.box(s0 - 0.1, s1 + 0.1, y - 0.16, y, -0.25, 0.14, L)
        return ((s0 + s1) / 2, y, s1 - s0, h, None)

    def end(M, f):
        y0, h0, sp, h1 = LOW + 0.45, 2.75, 1.35, 2.45
        n = 2
        pitch = (f.len - 2.4) / n
        if f.gmax < y0 - 0.1:
            holes = [group(f, 1.2, n, pitch, pitch - 0.9, y0, h0, sp, h1)]
        else:
            holes = [group_row(f, 1.2, n, pitch, pitch - 0.9, y0 + h0 + sp, h1)]
        f.wall_with(0, f.len, f.y0, f.y1, W, holes)
        plinth(f, y0 - 0.25 if f.gmax < y0 - 0.1 else f.gmax + 0.3)
        downspout(f, 0.5, f.y0, f.y1 - 0.6)
        parapet(f)

    # ---- gabled hall
    def hall_face(M, f):
        if f.side in (0, 1):
            lo = f.lo - 0.3
            y, h = lo + 0.75, 1.75
            n, m0 = 10, 1.8
            pitch = (f.len - 2 * m0) / n
            wid = pitch - 0.8
            st = dict(grid, mull=4, trans=0)
            f.rect(0, f.len, f.y0, y, L)
            f.rect(0, m0, y, y + h, W)
            f.rect(f.len - m0, f.len, y, y + h, W)
            f.bays(st, m0, pitch, n, y, h, 1, wid, h)
            f.box(m0, f.len - m0, y + 0.55, y + 0.65, -0.22, -0.12, "metal")
            f.box(m0 - 0.1, f.len - m0 + 0.1, y - 0.14, y, -0.25, 0.12, L)
            f.rect(0, f.len, y + h, eave, L)
            f.rect(0, m0, f.y0, y, W, 0.04)
            f.rect(f.len - m0, f.len, f.y0, y, W, 0.04)
            f.rect(0, m0, y + h, eave, W, 0.04)
            f.rect(f.len - m0, f.len, y + h, eave, W, 0.04)
            for i in (2, 4, 6, 8):
                f.box(m0 + i * pitch - 0.06, m0 + i * pitch + 0.06, lo, eave - 0.2, 0.12, 0.26, "copper")
            # Cornice, fascia and gutter.
            f.box(0.4, f.len - 0.4, eave - 0.45, eave - 0.25, -0.05, 0.1, L)
            f.box(0.4, f.len - 0.4, eave - 0.3, eave - 0.12, -0.05, 0.3, "zinc")
            f.box(0.4, f.len - 0.4, eave - 0.32, eave - 0.1, 0.3, 0.45, "zinc")
            return
        c = f.len / 2
        g = f.g(c, 2.5)
        dy = max(LOW, g + 0.3)
        top = eave + 0.9
        holes = [(c, dy, 2.3, 2.6, M.st("door"))]
        f.box(c - 1.15, c + 1.15, dy + 2.15, dy + 2.3, -0.4, -0.28, "metal")
        sy = dy + 3.5
        sh = eave - 0.2 - sy
        holes.append((c, sy, 2.9, sh, dict(win, mull=2, trans=7, surround=0.3, proud=0.08, sill=0.0)))
        third = 2.9 / 3
        for i, (j, k) in enumerate(((0, 1), (1, 2), (1, 2), (0, 2))):
            yy = sy + sh * (0.25 + 0.125 * i * 2 - (0.125 if i == 3 else 0))
            f.box(c - 1.45 + j * third, c - 1.45 + (j + k) * third, yy, yy + sh / 8, -0.24, -0.19, SP)
        for d in (-3.9, 3.9):
            for yy in (dy + 0.9, dy + 5.0, eave - 2.3):
                holes.append((c + d, yy, 1.8, 1.8, sq))
        f.wall_with(0, f.len, f.y0, top, W, holes)
        # Door hood and steps.
        f.box(c - 1.9, c + 1.9, dy + 2.9, dy + 3.2, -0.05, 0.5, L)
        f.box(c - 1.7, c + 1.7, dy + 3.2, sy, -0.05, 0.25, L)
        for d in (-1.75, 1.75):
            f.box(c + d - 0.2, c + d + 0.2, f.y0, dy + 2.9, -0.05, 0.3, L)
        gg = min(g, dy - 0.16)
        f.steps(c - 2.0, c + 2.0, gg, dy, 1.3, 0.32, "concrete")
        n = max(1, round((dy - gg) / 0.16))
        for e in (c - 1.85, c + 1.85):
            M.rail(f, e, dy, gg, 1.3, max(0.4, (n - 1) * 0.32))
        for a, b in ((-0.08, c - 1.95), (c + 1.95, f.len + 0.08)):
            f.box(a, b, f.y0, dy + 0.2, -0.3, 0.08, W)
        # Raised parapet gable with kneelers.
        k = 1.0
        pk = eave + rise + 0.45
        f.box(0, f.len, eave - 1.5, top, -0.45, -0.02, W)
        f.poly([(k, top), (f.len - k, top), (c, pk)], W)
        M.quad([(*f.at(k, -0.45), top), (*f.at(f.len - k, -0.45), top), (*f.at(c, -0.45), pk)], W, (*f.at(c, 3), top))
        for a, b in ((k, c), (f.len - k, c)):
            M.quad([(*f.at(a, 0), top), (*f.at(b, 0), pk), (*f.at(b, -0.45), pk), (*f.at(a, -0.45), top)], W, (*f.at(c, -0.2), eave))
            f.rake(a, top + 0.05, b, pk + 0.05, 0.25, -0.52, 0.08, "precast")
        f.box(-0.08, k + 0.15, top, top + 0.2, -0.52, 0.08, "precast")
        f.box(f.len - k - 0.15, f.len + 0.08, top, top + 0.2, -0.52, 0.08, "precast")
        oy = eave + 2.0
        disc(f, c, oy, 0.85, L, 0.06)
        disc(f, c, oy, 0.65, "panel", 0.11)
        for i in range(-2, 3):
            hw = math.sqrt(0.62 ** 2 - (i * 0.22) ** 2)
            f.box(c - hw, c + hw, oy + i * 0.22 - 0.04, oy + i * 0.22 + 0.04, 0.1, 0.16, "zinc")

    def after(M):
        u0, v0, u1, v1 = hall["rect"]
        ov = 0.3
        drop = rise / ((v1 - v0) / 2) * ov
        M.roof([u0 + 0.4, v0 - ov, u1 - 0.4, v1 + ov], eave - drop, rise + drop, True, 0, 0, "slate", W)
        vc = (v0 + v1) / 2
        M.box(u0 + 0.45, vc - 0.12, u1 - 0.45, vc + 0.12, eave + rise - 0.1, eave + rise + 0.08, "zinc")
        # Small roof vents.
        for u in (-18, -9, 11, 20):
            for d in (-3.5, 3.5):
                yy = eave + rise * (1 - abs(d) / 6.5)
                M.prism(u, vc + d, 0.1, 0.1, yy - 0.3, yy + 0.6, 6, "zinc")
        # Fleche.
        sp = S["spire"]
        u, v = sp["u"], sp["v"]
        r = eave + rise
        lt, tp = M.Y(sp["lantern_abs"]), M.Y(sp["top_abs"])
        Z = "zinc"
        M.prism(u, v, 2.0, 1.2, r - 1.6, r + 0.7, 8, Z)
        M.prism(u, v, 1.3, 1.3, r + 0.7, r + 0.95, 8, Z)
        M.prism(u, v, 0.85, 0.85, r + 0.95, lt, 8, "panel")
        for i in range(8):
            a = math.radians(22.5 + 45 * i)
            M.prism(u + 1.05 * math.cos(a), v + 1.05 * math.sin(a), 0.13, 0.11, r + 0.95, lt, 6, Z)
        M.prism(u, v, 1.4, 1.4, lt, lt + 0.2, 8, Z)
        M.prism(u, v, 1.2, 0.5, lt + 0.2, lt + 0.8, 8, Z)
        s0, s1 = lt + 0.8, tp - 1.4
        M.prism(u, v, 0.5, 0.1, s0, s1, 8, Z)
        for i in range(5):
            t = 0.12 + i * 0.17
            rr = 0.5 - 0.4 * t
            yy = s0 + (s1 - s0) * t
            M.prism(u, v, rr + 0.22, rr, yy, yy + 0.18, 8, Z)
        M.prism(u, v, 0.12, 0.24, s1, s1 + 0.25, 8, Z)
        M.prism(u, v, 0.24, 0.08, s1 + 0.25, s1 + 0.5, 8, Z)
        M.box(u - 0.06, v - 0.06, u + 0.06, v + 0.06, s1 + 0.4, tp, Z)
        M.box(u - 0.4, v - 0.05, u + 0.4, v + 0.05, tp - 0.45, tp - 0.33, Z)
        # Exhaust stack on the north wing.
        nr = M.by_id["north"]["eave"]
        M.box(20.9, 8.3, 22.1, 9.7, nr - 0.1, nr + 1.2, "hvac")
        # Area L: low pale-stone VILLANOVA monument on the south lawn facing
        # Lancaster Ave (Tone Street View 17 from 835 Lancaster Ave).
        monument_sign(M, S)

    return {"south.0": south, "south": end, "north": north, "pav": pav, "hall": hall_face, "after": after}


# Stroke font on a 4×6 grid (same layout as web/site.js lettering).
_FONT = {
    "A": "002640 1133", "C": "4536160501103041", "D": "00062644422000", "E": "46060040 0333",
    "F": "460600 0333", "G": "45361605011030414323", "H": "0006 4046 0343", "I": "1030 2026 1636",
    "L": "060040", "N": "00064046", "O": "100105163645413010", "R": "00063645443303 2340",
    "S": "453616050413334241301001", "T": "0646 2620", "U": "060110304146", "V": "062046",
    "Y": "062346 2320",
}


def monument_sign(M, S):
    """Pale cream monument wall with raised navy VILLANOVA facing Lancaster."""
    a, b, c_, d = S["bed"]  # planting bed footprint in building (u, v)
    cu = (a + c_) / 2
    # South edge of the bed faces Lancaster (Frame.w: −v → +z / south).
    face_v = b - 0.05
    wall_u0, wall_u1 = -5.2, 5.2
    wall_v0, wall_v1 = face_v, face_v + 0.72  # ~0.7 m thick
    g0 = M.G(cu, face_v)
    y0 = g0 - 0.15
    y1 = g0 + 1.15  # ~1.15 m tall monument
    STONE, LETTERS, MULCH, PLANT = "lime", "navy", "wood", "hedge"

    # Planting bed pad (mulch) — keep the Tone/Street View bed around the wall.
    M.box(a - 0.2, b - 0.55, c_ + 0.2, d + 0.2, y0 - 0.35, g0 + 0.08, MULCH)
    # Low shrubs along the long edges of the bed (not covering the letter face).
    for u0, u1, v0, v1 in (
        (a, wall_u0 - 0.3, b - 0.35, d),
        (wall_u1 + 0.3, c_, b - 0.35, d),
        (wall_u0, wall_u1, wall_v1 + 0.15, d),
    ):
        if u1 - u0 > 0.4 and v1 - v0 > 0.3:
            M.box(u0, v0, u1, v1, g0 - 0.05, g0 + 0.45, PLANT)

    # Pale stone monument block + slight top cap.
    M.box(wall_u0, wall_v0, wall_u1, wall_v1, y0, y1, STONE)
    M.box(wall_u0 - 0.06, wall_v0 - 0.06, wall_u1 + 0.06, wall_v1 + 0.06, y1 - 0.04, y1 + 0.08, "precast")

    # Raised capital letters on the south face (extruded toward Lancaster / −v).
    # Stroke quads in the face plane so diagonals stay crisp; not mirrored when
    # viewed from Lancaster (u increases to the viewer's right looking north).
    text = "VILLANOVA"
    letter_h, letter_w, depth, weight = 0.42, 0.34, 0.08, 0.15
    adv = letter_w * 1.38
    x0 = cu - ((len(text) - 1) * adv + letter_w) / 2
    mid_y = g0 + 0.58
    v_face = wall_v0
    v_out = wall_v0 - depth
    inside = (cu, wall_v1, mid_y)  # behind the face, inside the stone
    for i, ch in enumerate(text):
        for stroke in (_FONT.get(ch) or "").split(" "):
            for k in range(2, len(stroke), 2):
                ax = x0 + i * adv + (int(stroke[k - 2]) / 4) * letter_w
                ay = mid_y + (int(stroke[k - 1]) / 6 - 0.5) * letter_h
                bx = x0 + i * adv + (int(stroke[k]) / 4) * letter_w
                by = mid_y + (int(stroke[k + 1]) / 6 - 0.5) * letter_h
                ln = math.hypot(bx - ax, by - ay) or 1.0
                t = (letter_h * weight) / 2
                dx = ((bx - ax) / ln) * t
                dy = ((by - ay) / ln) * t
                # Front face (toward Lancaster), back face, and side skirts.
                front = [
                    (ax - dx - dy, v_out, ay - dy + dx),
                    (bx + dx - dy, v_out, by + dy + dx),
                    (bx + dx + dy, v_out, by + dy - dx),
                    (ax - dx + dy, v_out, ay - dy - dx),
                ]
                back = [(p[0], v_face, p[2]) for p in front]
                M.quad(front, LETTERS, inside)
                M.quad(list(reversed(back)), LETTERS, (cu, v_out - 1, mid_y))
                for j in range(4):
                    a, bpt = front[j], front[(j + 1) % 4]
                    cpt, dpt = back[(j + 1) % 4], back[j]
                    M.quad([a, bpt, cpt, dpt], LETTERS, inside)

    # Subtle ground uplights in front of the letter face (night legibility).
    for uu in (-3.2, -1.05, 1.05, 3.2):
        M.box(cu + uu - 0.12, v_out - 0.45, cu + uu + 0.12, v_out - 0.18, g0 - 0.02, g0 + 0.08, "lamp")
