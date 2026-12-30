"""Compact fix8 `wing_parts` and estimate their triangle cost.

Regularly spaced copies of one part become a single record with a repeat
prefix, stacked windows become grids, and most free quads fit one record.
"""
from collections import defaultdict


# Per kind: (along-axis slots, vertical slots) that a repeat may shift.
SHIFT = {2: ((4, 5), (6, 7)), 14: ((1, 3), (5, 6)), 15: ((4, 5), (6, 7)),
         18: ((1,), (5, 6)), 20: ((4, 6), (5, 7)), 23: ((4,), (7,))}
SHIFT_V = {14: (2, 4), 18: (2,)}


def _r(v):
    v = round(float(v), 2)
    return int(v) if v == int(v) else v


def _rec(*vals):
    return [_r(v) for v in vals] + [0] * (12 - len(vals))


def _sub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def _cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def _quad(q, q2):
    a, b, c, d = tuple(q[1:4]), tuple(q[4:7]), tuple(q[7:10]), tuple(q2[1:4])
    inside, m = q2[4:7], q[10]
    n = _cross(_sub(b, a), _sub(c, a))
    if sum(x * x for x in n) < 1e-8:
        return [q, q2]
    flip = sum(x * y for x, y in zip(n, _sub(a, inside))) < 0
    if q[11]:
        return [_rec(25, *(a + (c + b if flip else b + c)), m)]
    if all(abs(a[i] + c[i] - b[i] - d[i]) < 0.025 for i in range(3)):
        return [_rec(26, *(a + (d + c if flip else b + c)), m)]
    if a[2] == b[2] == c[2] == d[2]:
        P = [p for r in (a, b, c, d) for p in r[:2]]
        return [_rec(27, *P, a[2], m, -1 if inside[2] > a[2] else 1)]
    return [q, q2]


def _runs(items, pos, tol=0.015, min_n=3):
    """Split items sorted by pos into evenly spaced runs."""
    items = sorted(items, key=pos)
    out, i = [], 0
    while i < len(items):
        best = 1
        if i + 1 < len(items):
            step = pos(items[i + 1]) - pos(items[i])
            if step > 0.02:
                j = i + 1
                while j + 1 < len(items):
                    k = j + 1 - i
                    st = round((pos(items[j + 1]) - pos(items[i])) / k, 2)
                    if any(abs(pos(items[i]) + st * t - pos(items[i + t])) > tol for t in range(1, k + 1)):
                        break
                    j += 1
                if j - i + 1 >= min_n:
                    best = j - i + 1
        run = items[i:i + best]
        step = _r((pos(run[-1]) - pos(run[0])) / (best - 1)) if best > 1 else 0
        out.append((run, step))
        i += best
    return out


def _merge_rects(recs):
    """Join coplanar wall rectangles that share a whole edge."""
    for lo, hi, o0, o1 in ((4, 5, 6, 7), (6, 7, 4, 5)):
        groups = defaultdict(list)
        for r in recs:
            groups[(r[1], r[2], r[3], r[8], r[9], r[o0], r[o1])].append(r)
        recs = []
        for g in groups.values():
            g.sort(key=lambda r: r[lo])
            cur = list(g[0])
            for r in g[1:]:
                if abs(r[lo] - cur[hi]) < 0.005:
                    cur[hi] = r[hi]
                else:
                    recs.append(cur)
                    cur = list(r)
            recs.append(cur)
    return recs


def _repeat(recs, axes):
    for slots in axes:
        groups = defaultdict(list)
        for r in recs:
            if isinstance(r, tuple) or r[0] not in SHIFT:
                groups[None].append(r)
                continue
            sl = slots(r[0])
            if not sl:
                groups[None].append(r)
                continue
            key = tuple(_r(v - r[sl[0]]) if i in sl else v for i, v in enumerate(r))
            groups[key].append(r)
        recs = groups.pop(None, [])
        for g in groups.values():
            sl = slots(g[0][0])
            for run, step in _runs(g, lambda r: r[sl[0]]):
                if len(run) == 1:
                    recs.append(run[0])
                else:
                    recs.append((_rec(24, len(run), sl[0], sl[-1], step), run[0]))
    return recs


def _grid(wins):
    """Merge bare openings of one style into grids (kind 23)."""
    out = []
    groups = defaultdict(list)
    for w in wins:
        groups[(w[1], w[2], w[3], w[10], w[11], w[4])].append(w)
    cols = defaultdict(list)
    for (u, v, side, wid, h, s), g in groups.items():
        for run, step in _runs(g, lambda r: r[7], min_n=2):
            rec = _rec(23, u, v, side, s, wid, 1, run[0][7], step or h, len(run), wid, h)
            cols[(u, v, side, wid, h, rec[7], rec[8], rec[9])].append(rec)
    for g in cols.values():
        for run, step in _runs(g, lambda r: r[4], min_n=2):
            rec = list(run[0])
            if len(run) > 1:
                rec[5], rec[6] = step, len(run)
            out.append(rec)
    return out


def compact(flat):
    recs = [flat[i:i + 12] for i in range(0, len(flat), 12)]
    out = []
    st, tr = None, None
    cur = [None, None]
    seg = []

    def use(style):
        if style[0] != cur[0]:
            out.extend(style[0])
            cur[0] = style[0]
        if style[1] != cur[1]:
            out.extend(style[1])
            cur[1] = style[1]

    def flush():
        rects, plain, other = [], [], []
        bare, cells = defaultdict(list), defaultdict(list)
        for r, style in seg:
            if r[0] == 2:
                rects.append(r)
            elif r[0] == 13:
                s, t = style
                if s[7] == 0 and abs(r[5] - r[10]) < 0.005 and abs(r[8] - r[11]) < 0.005 and r[6] == 1 and r[9] == 1:
                    bare[(s, t)].append(r)
                else:
                    cells[(s, t)].append(r)
            elif r[0] in SHIFT:
                plain.append(r)
            else:
                other.append(r)
        for r in other:
            out.extend(r)
        plain += _merge_rects(rects)
        for r in _repeat(plain, (lambda k: SHIFT[k][0], lambda k: SHIFT[k][1], lambda k: SHIFT_V.get(k))):
            out.extend(r[0] + r[1] if isinstance(r, tuple) else r)
        for style, g in cells.items():
            use(style)
            for r in g:
                out.extend(r)
        for style, g in bare.items():
            use(style)
            for r in _repeat(_grid(g), (lambda k: SHIFT[k][0], lambda k: SHIFT[k][1])):
                out.extend(r[0] + r[1] if isinstance(r, tuple) else r)
        seg.clear()

    i = 0
    while i < len(recs):
        r = recs[i]
        k = r[0]
        if k == 10:
            flush()
            out.extend(r)
        elif k == 11:
            st = tuple(r)
        elif k == 12:
            tr = tuple(r)
        elif k == 21:
            seg += [(q, None) for q in _quad(r, recs[i + 1])]
            i += 1
        else:
            seg.append((r, (st, tr) if k == 13 else None))
        i += 1
    flush()
    return out


def triangles(flat):
    """Approximate triangle count of a part list, as wings.blood emits it."""
    st, tr, total, rep = [0] * 12, [0] * 12, 0, 1
    for i in range(0, len(flat), 12):
        q = flat[i:i + 12]
        k = q[0]
        if k == 24:
            rep = q[1]
            continue
        if k == 11:
            st = q
        elif k == 12:
            tr = q
        t = {2: 2, 9: 1, 10: 0, 11: 0, 12: 0, 14: 12, 17: 10, 21: 1 if q[11] else 2, 22: 0, 25: 1}.get(k, 2)
        if k in (13, 23):
            head = abs(st[11]) > 0.01
            w = 8 + (40 + (16 if st[10] > 0 else 0) if head else 2)
            w += (6 if tr[6] > 0 else 0) + 4 * (st[8] + st[9])
            w += (8 + (4 if not head and tr[2] <= 0 else 0)) if st[10] > 0 else 0
            w += (4 if tr[2] > 0 and not head else 0) + (4 if tr[1] > 0 else 0)
            t = (w + (8 if k == 13 else 0)) * q[6] * q[9]
        elif k == 15:
            t = 6 if q[9] - max(q[8], 0) < 0.12 and q[7] - q[6] < 0.6 else 10
        elif k == 16:
            t = 6 if q[6] > 0 else 2
        elif k == 18:
            t = q[7] * (1 if q[4] <= 0.001 else 3 if q[10] >= 0 else 2)
        elif k == 19:
            t = 8 * q[10]
        elif k == 20:
            t = 12 if q[9] > 0.05 else 10
        total += t * rep
        rep = 1
    return int(total)
