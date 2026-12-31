/**
 * North Ithan Avenue under the Keystone Corridor (by Lower Bartley Lot).
 *
 * Layout and lidar profiles come from `keystone_underpass` in data/sites.json
 * (scripts/bake_keystone_underpass.py). The rails stay level on a short deck
 * while the road is cut to the posted 10'4" clearance with smooth approaches.
 *
 * Rail frame: t along the tracks toward the SE, o toward Lower Bartley.
 * Road frame: u along North Ithan toward the NE, s across it toward the SE.
 */
import { addTerrainPatch, meshHeight, normalAt } from "./terrain.js?v=bd0ee55-20261231141924";
import { kit, rectRegion, steps, subtract } from "./station_site.js?v=bd0ee55-20261231141924";

const M = {
  concrete: 4, metal: 13, rail: 22, iron: 32, lime: 40, steel: 41, rust: 42,
  pave: 47, bed: 81, lamp: 60, soffit: 62, yellow: 80,
};

const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const table = (P) => (x) => {
  if (x <= P[0][0]) return P[0][1];
  for (let i = 1; i < P.length; i++) if (x <= P[i][0]) return lerp(P[i - 1][1], P[i][1], (x - P[i - 1][0]) / (P[i][0] - P[i - 1][0]));
  return P[P.length - 1][1];
};

const EDGE = 2.4;
const WING = [10, 5.0];

/** Frames and profiles of one underpass record. */
export function layout(K) {
  const [ox, oz, c, sn] = K.frame;
  const F = {
    w: (t, o) => [ox + t * c - o * sn, oz + t * sn + o * c],
    l: (x, z) => [(x - ox) * c + (z - oz) * sn, -(x - ox) * sn + (z - oz) * c],
  };
  const [rt, ro, ut, uo, st, so] = K.road;
  const toRail = (u, s) => [rt + u * ut + s * st, ro + u * uo + s * so];
  const toRoad = (t, o) => [(t - rt) * ut + (o - ro) * uo, (t - rt) * st + (o - ro) * so];
  const R = { w: (u, s) => F.w(...toRail(u, s)), l: (x, z) => toRoad(...F.l(x, z)) };
  const tEnd = K.t0 + K.step * (K.sw.length - 1);
  const line = (A) => (t) => {
    const f = clamp((t - K.t0) / K.step, 0, A.length - 1.001), i = Math.floor(f);
    return lerp(A[i], A[i + 1], f - i);
  };
  const sw = line(K.sw), ne = line(K.ne), railY = table(K.rail_y);
  const tAt = (s, o) => rt + (s - (o - ro) * so) / st;
  const fill = K.fill || 6;
  const ends = [
    tAt(K.span[0] - fill, ne(0) - EDGE), tAt(K.span[0] - fill, sw(0) + EDGE),
    tAt(K.span[1] + fill, ne(0) - EDGE), tAt(K.span[1] + fill, sw(0) + EDGE),
  ];
  const ta = Math.min(...ends) - 1, tb = Math.max(...ends) + 1;
  return { K, F, R, toRail, toRoad, tAt, sw, ne, railY, tEnd, deckY: railY(0), ta, tb, solid: [ta + 1.2, tb - 1.2] };
}

function roadProfile(L, base) {
  const y = table(L.K.road_y), at = (u) => meshHeight(base, ...L.R.w(u, 0));
  const a = at(-45), b = at(55);
  return (u) => {
    if (u < -35) return lerp(y(-35), a, smooth((-35 - u) / 15));
    if (u > 45) { const k = clamp((u - 45) / 20, 0, 1); return lerp(y(45), b, (k + smooth(k)) / 2); }
    return y(u);
  };
}

function bedProfile(L, base) {
  const { K, F, sw, ne, railY, tEnd } = L;
  const at = (t) => meshHeight(base, ...F.w(t, (sw(t) + ne(t)) / 2));
  const a = at(K.t0 + 8), b = at(tEnd - 8);
  return (t) => {
    if (t < -30) return lerp(railY(-30), a, smooth((-30 - t) / (-40 - K.t0)));
    if (t > 35) return lerp(railY(35), b, smooth((t - 35) / (tEnd - 40)));
    return railY(t);
  };
}

function grade(L, x, z, h) {
  const { K, F, sw, ne, bed, road } = L;
  const [t, o] = F.l(x, z);
  const [u, s] = L.toRoad(t, o);
  const out = o > sw(t) ? o - sw(t) : o < ne(t) ? ne(t) - o : 0;
  let g = h;

  // Embankment under the tracks — rails stay high; sink the fill under the solid bed.
  const reach = smooth((t - K.t0) / 10) * (1 - smooth((t - L.tEnd + 10) / 10));
  const sink = 0.35 * smooth(Math.min(t - L.ta, L.tb - t) / 2) * (1 - smooth((out - EDGE) / 1));
  if (reach > 0 && out < 14) g = lerp(g, bed(t) - sink, (1 - smooth((out - 2.2) / 6)) * reach);

  // Road cut through the embankment with wing-wall holds on the lot side.
  const behind = s < K.span[0] ? K.span[0] - s : s > K.span[1] ? s - K.span[1] : 0;
  const ends = smooth((u + 42) / 10) * (1 - smooth((u - 50) / 12));
  if (ends <= 0) return g;
  const open = smooth((out - EDGE - 1) / 7);
  let w = 1 - smooth((behind - 2.2) / lerp(2.2, 12, open));
  // Hold the embankment up behind wing walls at both abutment faces.
  const run = clamp(out - EDGE, 0, WING[0]);
  const face = 0.4 + (WING[1] - 0.4) * (run / WING[0]);
  let hold = 0;
  for (const faceS of K.span) {
    const along = 1 - smooth((Math.abs(s - faceS) - face) / 1.2);
    hold = Math.max(hold, (1 - smooth((out - EDGE - WING[0]) / 5)) * along * smooth((out - EDGE + 1) / 1));
  }
  if (hold > 0) {
    const nearest = Math.abs(s - K.span[0]) < Math.abs(s - K.span[1]) ? K.span[0] : K.span[1];
    const back = smooth((Math.abs(s - nearest) - face - 0.2) / 1.0);
    const y = lerp(road(u), Math.max(lerp(bed(t), h, run / WING[0]), road(u)), back);
    return lerp(lerp(g, road(u), w * ends), y, hold * ends);
  }
  // Soften the lot-entrance apron on the southwest approach (−s = campus side).
  const half = (K.half || 4.2) + 0.5;
  if (u < -8 && s < -half) {
    const apron = (1 - smooth((-8 - u) / 20)) * smooth((-s - (K.half || 4)) / 2) * (1 - smooth((-s - 14) / 8));
    w = Math.max(w, apron * 0.85);
  }
  return lerp(g, road(u), w * ends);
}

const bounds = (P) => [Math.min(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1]))];

export function gradeKeystone(grid, K) {
  if (!K || !grid?.heights || grid.keystone || grid.step < 8 || grid.step > 32) return grid;
  const L = layout(K), base = { ...grid, patches: null };
  L.road = roadProfile(L, base);
  L.bed = bedProfile(L, base);
  const f = (x, z, h) => grade(L, x, z, h);
  const ring = (a, b, d) => steps(a, b, 16).flatMap((t) => [L.F.w(t, L.ne(t) - d), L.F.w(t, L.sw(t) + d)]);
  const outer = bounds([...ring(K.t0 - 10, L.tEnd + 10, 28), L.R.w(-50, -30), L.R.w(-50, 30), L.R.w(60, -30), L.R.w(60, 30)]);
  if (!addTerrainPatch(grid, ...outer, Math.round(grid.step / 4), f, 16)) return grid;
  const core = bounds([...ring(-25, 30, 18), L.R.w(-30, -16), L.R.w(35, 16)]);
  L.core = addTerrainPatch(grid, ...core, 4, (x, z) => f(x, z, meshHeight(base, x, z)), 8);
  grid.keystone = L;
  return grid;
}

export function near(grid, x, z) {
  const P = grid?.keystone?.core;
  return !!P && x > P.minX - 50 && x < P.maxX + 50 && z > P.minZ - 50 && z < P.maxZ + 50;
}

/** Cut draped rails out under the deck and re-drape the rest over the fine terrain. */
export function clipGround(ground, grid, detail) {
  const L = grid?.keystone;
  if (!L?.core) return ground;
  const P = L.core, [a, b] = L.solid;
  const cut = rectRegion(L.F, [a, b, -10, 10]);
  const paved = rectRegion(L.R, [L.K.paved[0] + 0.3, L.K.paved[1], -(L.K.half || 4.5) - 0.4, (L.K.half || 4.5) + 0.4]);
  const maxEdge = detail ? 3 : 6;
  const mix = (p, q) => p.map((v, k) => (v + q[k]) / 2);
  const d = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]);
  const out = [], chunks = [];
  const emit = (A, B, C, depth = 0) => {
    const ab = d(A, B), bc = d(B, C), ca = d(C, A), m = Math.max(ab, bc, ca);
    if (m > maxEdge && depth < 14) {
      if (m === ab) { const q = mix(A, B); emit(A, q, C, depth + 1); emit(q, B, C, depth + 1); }
      else if (m === bc) { const q = mix(B, C); emit(A, B, q, depth + 1); emit(A, q, C, depth + 1); }
      else { const q = mix(C, A); emit(A, B, q, depth + 1); emit(q, B, C, depth + 1); }
      return;
    }
    for (const p of [A, B, C]) {
      const n = normalAt(grid, p[0], p[2]);
      out.push(p[0], meshHeight(grid, p[0], p[2]), p[2], n[0], n[1], n[2], p[6], p[7], p[8], p[9], p[10], p[11]);
    }
  };
  let run = 0;
  const flush = (end) => {
    if (end > run) chunks.push(ground.subarray(run, end));
    if (out.length) { chunks.push(Float32Array.from(out)); out.length = 0; }
  };
  for (let i = 0; i < ground.length; i += 36) {
    const x0 = Math.min(ground[i], ground[i + 12], ground[i + 24]), x1 = Math.max(ground[i], ground[i + 12], ground[i + 24]);
    const z0 = Math.min(ground[i + 2], ground[i + 14], ground[i + 26]), z1 = Math.max(ground[i + 2], ground[i + 14], ground[i + 26]);
    if (x1 < P.minX || x0 > P.maxX || z1 < P.minZ || z0 > P.maxZ) continue;
    const m = Math.round(ground[i + 8]);
    const R = m === M.rail || m === M.bed ? cut : (m === 28 || m === 29) && x1 > paved.box[0] && x0 < paved.box[2] && z1 > paved.box[1] && z0 < paved.box[3] ? paved : null;
    if (!R && Math.max(x1 - x0, z1 - z0) <= maxEdge) continue;
    if (i > run) flush(i);
    run = i + 36;
    const tri = [0, 12, 24].map((k) => Array.from(ground.subarray(i + k, i + k + 12)));
    for (const p of R ? subtract(tri, R) : [tri]) for (let k = 2; k < p.length; k++) emit(p[0], p[k - 1], p[k]);
  }
  flush(ground.length);
  const res = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
  let o = 0;
  for (const c of chunks) { res.set(c, o); o += c.length; }
  return res;
}

export function buildKeystone(B, ground, grid, detail = true) {
  const L = grid?.keystone;
  if (!L) return;
  const { K, F, R, sw, ne, railY, tAt, deckY } = L;
  const k = kit(B, F), r = kit(B, R);
  const G = (t, o) => meshHeight(grid, ...F.w(t, o));
  const lo = L.road(0) - 1.5, under = deckY - K.depth;
  const seg = detail ? 3 : 8;
  const [s0, s1] = K.span;
  const oN = ne(0) - EDGE, oS = sw(0) + EDGE;
  const { ta, tb } = L;

  const paint = (P, m, uvs) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [t, o] = P[i], [x, z] = F.w(t, o), n = normalAt(grid, x, z), uv = uvs ? uvs[i] : P[i];
      ground.push(x, meshHeight(grid, x, z), z, n[0], n[1], n[2], uv[0], uv[1], m, 0, 0, 0);
    }
  };
  const handrail = (q, a, b, ya, yb, h = 1.05, m = M.metal) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.2) return;
    const at = (f, z) => [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(ya, yb, f) + z];
    for (const z of detail ? [h, h * 0.66, h * 0.33] : [h, h * 0.5]) q.bar(at(0, z), at(1, z), 0.035, m);
    for (const f of steps(0, 1, (detail ? 2 : 5) / l)) q.bar(at(f, 0), at(f, h), 0.045, m);
  };
  const picket = (q, a, b, ya, yb, h, m = M.iron) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.2) return;
    const at = (f, z) => [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(ya, yb, f) + z];
    q.bar(at(0, h), at(1, h), 0.04, m);
    q.bar(at(0, 0.12), at(1, 0.12), 0.03, m);
    const du = ((b[0] - a[0]) / l) * 0.025, dv = ((b[1] - a[1]) / l) * 0.025;
    for (const f of steps(0, 1, (detail ? 0.25 : 1.5) / l)) {
      const [u, v, y] = at(f, 0.1);
      q.quad([u - du, v - dv, y], [u + du, v + dv, y], [u + du, v + dv, y + h - 0.1], [u - du, v - dv, y + h - 0.1], m);
    }
  };

  const span = (a, b, c, d) => [[tAt(a, c), c], [tAt(b, c), c], [tAt(b, d), d], [tAt(a, d), d]];
  const bedQuad = (a, b, f0, f1) => [[a, f0(a)], [b, f0(b)], [b, f1(b)], [a, f1(a)]];
  const top = (P, m, uvs) => k.flat(P, P.map((p) => railY(p[0])), m, uvs);
  const off = (f, d) => (t) => f(t) + d;
  const S = steps(ta, tb, seg);

  // Solid track bed over the span and both fills.
  for (let i = 1; i < S.length; i++) {
    const a = S[i - 1], b = S[i];
    for (const f of [ne, sw]) {
      const P = bedQuad(a, b, off(f, -1.6), off(f, 1.6));
      top(P, M.rail, P.map(([t, o]) => [o - f(t), t]));
    }
    top(bedQuad(a, b, off(ne, -EDGE), off(ne, -1.6)), M.bed);
    top(bedQuad(a, b, off(ne, 1.6), off(sw, -1.6)), M.bed);
    top(bedQuad(a, b, off(sw, 1.6), off(sw, EDGE)), M.bed);
  }

  // Deck: slab, girders, fascia, parapets, clearance boards, under-deck lamps.
  const SLAB = 0.32;
  const member = (a, b, c, d, y0, y1, m, o) => {
    const P = span(a, b, c, d);
    k.slab(P, P.map((p) => railY(p[0]) + y0), P.map((p) => railY(p[0]) + y1), m, o);
  };
  {
    const P = span(s0 - 0.5, s1 + 0.5, oN, oS);
    k.quad(...P.map((p) => [p[0], p[1], railY(p[0]) - SLAB]), M.soffit, [0, 0, deckY]);
  }
  for (const o of K.tracks || [0]) {
    member(s0 - 0.3, s1 + 0.3, o - 0.08, o + 0.08, -K.depth + 0.08, -SLAB, M.steel);
    member(s0 - 0.3, s1 + 0.3, o - 0.26, o + 0.26, -K.depth, -K.depth + 0.08, M.steel, { bottom: true });
  }
  if (detail) for (let s = s0 + 2; s < s1 - 1; s += 2.4) member(s, s + 0.1, oN + 0.3, oS - 0.3, -K.depth + 0.22, -SLAB - 0.04, M.steel, { bottom: true });
  for (const [o, sg] of [[oN, 1], [oS, -1]]) {
    const a = Math.min(o, o + sg * 0.28), b = Math.max(o, o + sg * 0.28);
    member(s0 - 0.8, s1 + 0.8, a, b, -K.depth, 0.42, M.steel, { bottom: true });
    const c = Math.min(o - sg * 0.1, o + sg * 0.4), d = Math.max(o - sg * 0.1, o + sg * 0.4);
    member(s0 - 0.8, s1 + 0.8, c, d, 0.42, 0.52, M.steel, { bottom: true });
    member(s0 - 0.8, s1 + 0.8, c, d, -K.depth, -K.depth + 0.1, M.steel, { bottom: true });
    if (detail) for (let s = s0; s <= s1; s += 1.4) member(s, s + 0.08, Math.min(o, o - sg * 0.1), Math.max(o, o - sg * 0.1), -K.depth + 0.1, 0.42, M.steel);
    const e = o + sg * 0.14, A = [tAt(s0 - 0.8, e), e], Bq = [tAt(s1 + 0.8, e), e];
    handrail(k, A, Bq, railY(A[0]) + 0.52, railY(Bq[0]) + 0.52, 1.0, M.iron);
    const m = tAt((s0 + s1) / 2, o), f = o - sg * 0.12;
    k.box(m - 1.0, Math.min(f, f - sg * 0.04), m + 1.0, Math.max(f, f - sg * 0.04), deckY - 0.7, deckY - 0.12, 82);
  }
  // Lighting inside the underpass (soffit lamps + sidewalk side).
  for (const s of [-3, 0, 3]) {
    for (const o of [-1.5, 1.5]) k.box(tAt(s, o) - 0.45, o - 0.12, tAt(s, o) + 0.45, o + 0.12, under + 0.02, under + 0.11, M.lamp, { bottom: true });
  }
  if (detail) for (const u of [-6, 0, 6]) {
    const [x, z] = R.w(u, K.walk);
    const [t, o] = F.l(x, z);
    k.box(t - 0.08, o - 0.08, t + 0.08, o + 0.08, L.road(u) + 0.05, L.road(u) + 3.2, M.iron);
    k.box(t - 0.25, o - 0.18, t + 0.25, o + 0.18, L.road(u) + 3.05, L.road(u) + 3.25, M.lamp, { bottom: true });
  }

  // Abutments and fill.
  const block = (P, y1, m = M.concrete) => {
    const H = P.map((p) => [p[0], p[1], y1(p[0])]), D = P.map((p) => [p[0], p[1], lo]);
    const mid = [P.reduce((q, p) => q + p[0], 0) / 4, P.reduce((q, p) => q + p[1], 0) / 4, lo + 1];
    for (let i = 0; i < 4; i++) k.quad(D[i], D[(i + 1) % 4], H[(i + 1) % 4], H[i], m, mid);
  };
  for (const [s, sg, end] of [[s0, -1, ta], [s1, 1, tb]]) {
    const seat = span(s, s + sg * 1.0, oN - 0.3, oS + 0.3);
    k.slab(seat, lo, under, M.concrete);
    const back = s + sg * 0.75;
    const nE = (t) => ne(t) - EDGE, sE = (t) => sw(t) + EDGE;
    const t0 = tAt(back, 0), T = steps(t0, end, seg);
    for (let i = 1; i < T.length; i++) {
      const a = T[i - 1], b = T[i];
      const P = i === 1 ? [[tAt(back, nE(a)), nE(a)], [b, nE(b)], [b, sE(b)], [tAt(back, sE(a)), sE(a)]] : bedQuad(a, b, nE, sE);
      block(P, railY);
      for (const [f, d] of [[nE, 0.1], [sE, -0.1]]) {
        const A = [i === 1 ? tAt(back, f(a)) : a, f(a) + d], Bq = [b, f(b) + d];
        k.beam(A, Bq, 0.14, railY(A[0]) - 0.1, railY(A[0]) + 0.35, railY(b) - 0.1, railY(b) + 0.35, M.concrete);
        handrail(k, A, Bq, railY(A[0]) + 0.35, railY(b) + 0.35, 0.9, M.iron);
      }
    }
  }

  // Wing walls splay out from each abutment along the road approaches.
  for (const [faceS, side] of [[s0, -1], [s1, 1]]) {
    for (const [o, outward] of [[oN - 0.15, 1], [oS + 0.15, -1]]) {
      const u0 = L.toRoad(tAt(faceS, o), o)[0];
      const A = [u0, faceS - side * 0.25];
      const D = [u0 + side * WING[0], faceS - side * 0.25 + outward * (WING[1] - 0.25)];
      const gD = Math.max(meshHeight(grid, ...R.w(...D)), L.road(D[0]));
      r.beam(A, D, 0.45, lo, deckY + 0.25, Math.min(lo, gD - 1), gD + 0.35, M.concrete);
      r.beam(A, D, 0.55, deckY + 0.25, deckY + 0.4, gD + 0.35, gD + 0.5, M.lime);
    }
  }

  // Retaining walls along the cut flanks (outside the sidewalk / curb).
  for (const s of [-(K.half || 4.2) - 0.6, (K.half || 4.2) + 0.6]) {
    const U = steps(s0 - 1, s1 + 1, 2);
    for (let i = 1; i < U.length; i++) {
      const a = U[i - 1], b = U[i];
      const ya = L.road(a), yb = L.road(b);
      r.beam([a, s], [b, s], 0.35, ya - 0.2, under - 0.05, yb - 0.2, under - 0.05, M.concrete);
    }
  }

  // Draped ballast and rails beyond the solid bed.
  const draped = (a, b) => {
    const T = steps(a, b, detail ? 3 : 8);
    for (let i = 1; i < T.length; i++) {
      const p = T[i - 1], q = T[i];
      paint(bedQuad(p, q, off(ne, -2.4), off(sw, 2.4)), M.bed);
      for (const f of [ne, sw]) {
        const P = bedQuad(p, q, off(f, -1.8), off(f, 1.8));
        paint(P, M.rail, P.map(([t, o]) => [o - f(t), t]));
      }
    }
  };
  draped(Math.max(K.t0 + 5, ta - 20), L.solid[0]);
  draped(L.solid[1], Math.min(L.tEnd - 5, tb + 25));
  if (detail) {
    const T = steps(ta - 15, tb + 20, 4);
    const y = (t, o) => (t >= ta && t <= tb ? railY(t) : G(t, o));
    for (const f of [ne, sw]) for (const d of [-0.7, 0.7]) for (let i = 1; i < T.length; i++) {
      const a = T[i - 1], b = T[i], ya = y(a, f(a) + d), yb = y(b, f(b) + d);
      k.beam([a, f(a) + d], [b, f(b) + d], 0.04, ya - 0.05, ya + 0.14, yb - 0.05, yb + 0.14, M.rust, { top: M.metal });
    }
  }

  // Embankment fencing beyond the wing walls.
  for (const [a, b, f, d] of [[tb + 2, tb + 28, sw, 3.8], [tb + 2, tb + 28, ne, -3.8], [ta - 28, ta - 2, sw, 3.8], [ta - 28, ta - 2, ne, -3.8]]) {
    const T = steps(a, b, 7);
    for (let i = 1; i < T.length; i++) {
      const A = [T[i - 1], f(T[i - 1]) + d], Bq = [T[i], f(T[i]) + d];
      picket(k, A, Bq, G(...A) - 0.05, G(...Bq) - 0.05, 1.45);
    }
  }
}
