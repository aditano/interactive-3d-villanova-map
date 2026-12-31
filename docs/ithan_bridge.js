/**
 * South Ithan Avenue bridge over the SEPTA Norristown High Speed Line
 * beside Ithan Garage (OSM South Ithan way/12157539).
 * Pattern: web/station_site.js (deck grading, parapets) without the pedestrian tunnel.
 */
import { addTerrainPatch, meshHeight, normalAt } from "./terrain.js?v=a527906-20261231033348";

const M = {
  grass: 45, concrete: 4, asphalt: 7, metal: 13, deck: 20, rail: 22, curb: 29,
  taupe: 43, pave: 47, white: 51, lime: 40, iron: 32, snow: 87, soffit: 62,
  yellow: 80,
};

const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const steps = (a, b, d) => { const n = Math.max(1, Math.ceil(Math.abs(b - a) / d)); return Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n)); };

// ---- frames (South Ithan u toward SE; NHSL t toward SE) --------------------
const A = [339.32, 253.04], E = [166.59, 357.32];
const LEN = Math.hypot(E[0] - A[0], E[1] - A[1]);
const C = (E[0] - A[0]) / LEN, S = (E[1] - A[1]) / LEN;
export const BRIDGE_F = {
  w: (u, v) => [A[0] + u * C + v * S, A[1] + u * S - v * C],
  l: (x, z) => [(x - A[0]) * C + (z - A[1]) * S, (x - A[0]) * S - (z - A[1]) * C],
};
const RO = [155.35, 303.52], RP = [259.12, 431.87];
const RL = Math.hypot(RP[0] - RO[0], RP[1] - RO[1]);
const RC = (RP[0] - RO[0]) / RL, RS = (RP[1] - RO[1]) / RL;
export const RAIL_F = {
  w: (t, o) => [RO[0] + t * RC - o * RS, RO[1] + t * RS + o * RC],
  l: (x, z) => [(x - RO[0]) * RC + (z - RO[1]) * RS, -(x - RO[0]) * RS + (z - RO[1]) * RC],
};
const b2r = (u, v) => RAIL_F.l(...BRIDGE_F.w(u, v));
const O0 = b2r(0, 0)[1], OU = b2r(1, 0)[1] - O0, OV = b2r(0, 1)[1] - O0;
const uAt = (o, v) => (o - O0 - OV * v) / OU;

export const ITHAN_LAYOUT = {
  tracks: [-5.6, -10.3],
  abut: [3.6, -18.4],
  half: 4.9,
  vNW: 5.4,
  vSE: -6.2,
  u0: 98,
  u1: 192,
  j0: 156,
  j1: 182,
  rail: [38, 88],
  depth: 1.25,
  plat: [52, 78],
};
const K = ITHAN_LAYOUT;
const LIFT = 0.12;
const SLAB = 0.32;

/** NHSL rail bed elevation (m), falling slightly to the SE in the bridge cut. */
export const railY = (t) => -15.7 + 0.003 * (t - 55);
const floorY = (t) => railY(t) + 0.2;
const ROAD_F = BRIDGE_F;

// ---- grading ---------------------------------------------------------------
function endY(grid) {
  const yN = meshHeight(grid, ...ROAD_F.w(K.u0, 0));
  const yS = meshHeight(grid, ...ROAD_F.w(K.u1, 0));
  const DECK = Math.max(yN + 1.05, -8.5);
  return (u) => {
    if (u < 115) return lerp(yN, DECK, smooth((u - K.u0) / (115 - K.u0)));
    if (u > 175) return lerp(DECK, yS + 0.2, smooth((u - 175) / (K.u1 - 175)));
    return DECK;
  };
}

function grade(x, z, h, Y) {
  const [t, o] = RAIL_F.l(x, z);
  const [u, v] = BRIDGE_F.l(x, z);
  let g = h;
  const reach = smooth((t - (K.rail[0] - 25)) / 22) * (1 - smooth((t - (K.rail[1] + 30)) / 24));
  if (reach > 0) {
    const target = railY(t);
    const core = smooth((t - (K.rail[0] - 5)) / 18) * (1 - smooth((t - (K.rail[1] + 8)) / 16));
    const ne = lerp(8, 14, core);
    const sw = lerp(10, 18, core);
    const d = o < 0 ? -o - ne : o - sw;
    const plat = smooth((t - K.plat[0]) / 6) * (1 - smooth((t - K.plat[1]) / 8));
    const floor = lerp(target, floorY(t), plat * smooth((Math.abs(o + 8) - 4) / 3));
    g = lerp(g, floor, (1 - smooth(d / (o < 0 ? 14 : 11))) * reach);
  }
  if (u < K.u0 - 14 || u > K.u1 + 14 || v < -40 || v > 35) return g;
  const behind = o > K.abut[0] ? o - K.abut[0] : o < K.abut[1] ? K.abut[1] - o : -1;
  if (behind > 2.2) {
    const ends = smooth((u - (K.u0 - 10)) / 10) * (1 - smooth((u - K.u1) / 10));
    let w = (1 - smooth((v > 0 ? v - 6 : -v - 8) / 10)) * ends * smooth((behind - 2.2) / 2);
    const sink = 0.28 * smooth(Math.min(u - K.u0, K.u1 - u) / 7) * (1 - smooth((v > 0 ? v - 5 : -v - 6.5) / 1.2));
    g = lerp(g, Y(u) - sink, w);
  }
  return g;
}

/** Grade the NHSL cut, bridge embankments and platforms. */
export function gradeIthan(grid) {
  if (!grid?.heights || grid.ithan || grid.step < 8 || grid.step > 32) return grid;
  const Y = endY(grid);
  const box = (P) => [Math.min(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1]))];
  const outer = box([
    RAIL_F.w(K.rail[0] - 40, 28), RAIL_F.w(K.rail[0] - 40, -28),
    RAIL_F.w(K.rail[1] + 50, 28), RAIL_F.w(K.rail[1] + 50, -28),
    BRIDGE_F.w(K.u0 - 20, 0), BRIDGE_F.w(K.u1 + 20, 0),
  ]);
  const base = { ...grid, patches: null };
  addTerrainPatch(grid, ...outer, Math.round(grid.step / 4), (x, z, h) => grade(x, z, h, Y), 18);
  const core = box([
    RAIL_F.w(K.rail[0] - 5, 22), RAIL_F.w(K.rail[0] - 5, -22),
    RAIL_F.w(K.rail[1] + 18, 22), RAIL_F.w(K.rail[1] + 18, -22),
    BRIDGE_F.w(K.u0 - 10, 0), BRIDGE_F.w(K.u1 + 10, 0),
  ]);
  addTerrainPatch(grid, ...core, 2, (x, z) => grade(x, z, meshHeight(base, x, z), Y), 8);
  grid.ithan = { Y };
  return grid;
}

const levelsOf = (grid) => grid.ithan || { Y: endY(grid) };

// ---- heights for routing ---------------------------------------------------
export function deckAt(grid, x, z) {
  if (!grid?.heights) return null;
  const [u, v] = ROAD_F.l(x, z);
  if (u < K.j0 - 5 || u > K.j1 + 5 || v > K.vNW || v < K.vSE) return null;
  return levelsOf(grid).Y(u) + (v < -4.8 ? LIFT : 0);
}

function approachAt(grid, x, z) {
  if (!grid.ithan) return null;
  const [u, v] = ROAD_F.l(x, z);
  if (u < K.u0 + 5 || u > K.u1 - 5 || v > K.vNW || v < K.vSE) return null;
  return grid.ithan.Y(u);
}

function lowAt(grid, x, z) {
  return meshHeight(grid, x, z);
}

export function walkAt(grid, x, z) {
  return deckAt(grid, x, z) ?? approachAt(grid, x, z) ?? lowAt(grid, x, z);
}

export function walkProfile(grid, pts, out) {
  if (!grid?.heights) return out;
  const L = pts.map((p) => BRIDGE_F.l(p.x, p.z));
  const near = (i) => L[i][0] > K.u0 - 25 && L[i][0] < K.u1 + 25 && L[i][1] > -25 && L[i][1] < 30;
  for (let i = 0; i < pts.length; i++) {
    if (!near(i)) continue;
    out[i] = lowAt(grid, pts[i].x, pts[i].z);
  }
  const D = pts.map((p, i) => (near(i) ? deckAt(grid, p.x, p.z) ?? approachAt(grid, p.x, p.z) : null));
  for (let i = 0; i < pts.length; i++) {
    if (D[i] == null) continue;
    let j = i;
    while (j + 1 < pts.length && D[j + 1] != null) j++;
    const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, j + 1)];
    const o = b2r((L[i][0] + L[j][0]) / 2, 0)[1];
    const onFill = o > K.abut[0] + 2 || o < K.abut[1] - 2;
    if (Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) || onFill) {
      for (let k = i; k <= j; k++) out[k] = Math.max(out[k], D[k]);
    }
    i = j;
  }
  return out;
}

export function settleActors(grid, actors) {
  if (!grid?.heights) return actors;
  for (let i = 0; i < actors.length; i += 12) {
    if (actors[i + 7] > 1) continue;
    const x = actors[i], z = actors[i + 2];
    if (Math.abs(x - A[0]) > 200 || Math.abs(z - A[1]) > 200) continue;
    const [u] = BRIDGE_F.l(x, z);
    if (u < K.u0 - 20 || u > K.u1 + 20) continue;
    const deck = deckAt(grid, x, z), road = deck ?? approachAt(grid, x, z);
    if (road == null) continue;
    const dir = Math.abs(Math.sin(actors[i + 3]) * C + Math.cos(actors[i + 3]) * S);
    if (dir < 0.68) { if (deck != null) actors[i + 1] = meshHeight(grid, x, z); }
    else actors[i + 1] = Math.max(actors[i + 1], road);
  }
  return actors;
}

export function ithanClears(x, z) {
  const [u, v] = BRIDGE_F.l(x, z), [t, o] = RAIL_F.l(x, z);
  if (u > K.u0 && u < K.u1 && v > K.vSE && v < K.vNW) return true;
  if (t > K.rail[0] - 8 && t < K.rail[1] + 20 && o > -16 && o < 10) return true;
  return false;
}

// ---- ground clipping (shared helpers) -------------------------------------
function region(F, fs, corners) {
  const W = corners.map((p) => F.w(...p));
  return { F, fs, box: [Math.min(...W.map((p) => p[0])), Math.min(...W.map((p) => p[1])), Math.max(...W.map((p) => p[0])), Math.max(...W.map((p) => p[1]))] };
}
const rectRegion = (F, [a0, a1, b0, b1]) => region(F, [(p) => p[0] - a0, (p) => a1 - p[0], (p) => p[1] - b0, (p) => b1 - p[1]], [[a0, b0], [a1, b0], [a1, b1], [a0, b1]]);
const mixV = (a, b, t) => a.map((x, k) => x + (b[k] - x) * t);
function split(poly, f) {
  const ins = [], out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b);
    (fa >= 0 ? ins : out).push(a);
    if ((fa >= 0) !== (fb >= 0)) { const m = mixV(a, b, fa / (fa - fb)); ins.push(m); out.push(m); }
  }
  return [ins, out];
}
function subtract(poly, R) {
  const kept = [];
  let rest = poly;
  for (const f of R.fs) {
    const [ins, out] = split(rest, (p) => f(R.F.l(p[0], p[2])));
    if (ins.length < 3) return [poly];
    if (out.length >= 3) kept.push(out);
    rest = ins;
  }
  return kept;
}

export function clipGround(ground, grid, detail) {
  const road = region(ROAD_F, [(p) => p[0] - K.u0, (p) => K.u1 - p[0], (p) => 5.5 - p[1], (p) => p[1] + 5.5],
    [[K.u0, -5.5], [K.u1, -5.5], [K.u1, 5.5], [K.u0, 5.5]]);
  const curbs = [rectRegion(BRIDGE_F, [K.u0, K.u1, K.vSE, K.vNW])];
  const rail = rectRegion(RAIL_F, [K.rail[0], K.rail[1] + 35, -14, 8]);
  const plat = rectRegion(RAIL_F, [K.plat[0], K.plat[1], -14, -2]);
  const out = [];
  const maxEdge = detail ? 5 : 9;
  const emit = (a, b, c, drape, depth = 0) => {
    if (drape) {
      const d = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]);
      const ab = d(a, b), bc = d(b, c), ca = d(c, a), m = Math.max(ab, bc, ca);
      if (m > maxEdge && depth < 16) {
        if (m === ab) { const q = mixV(a, b, 0.5); emit(a, q, c, 1, depth + 1); emit(q, b, c, 1, depth + 1); }
        else if (m === bc) { const q = mixV(b, c, 0.5); emit(a, b, q, 1, depth + 1); emit(a, q, c, 1, depth + 1); }
        else { const q = mixV(c, a, 0.5); emit(a, b, q, 1, depth + 1); emit(q, b, c, 1, depth + 1); }
        return;
      }
      for (const p of [a, b, c]) {
        const n = normalAt(grid, p[0], p[2]);
        out.push(p[0], meshHeight(grid, p[0], p[2]), p[2], n[0], n[1], n[2], p[6], p[7], p[8], p[9], p[10], p[11]);
      }
      return;
    }
    for (const p of [a, b, c]) for (let k = 0; k < 12; k++) out.push(p[k]);
  };
  const hits = (R, x0, z0, x1, z1) => x1 > R.box[0] && x0 < R.box[2] && z1 > R.box[1] && z0 < R.box[3];
  const chunks = [];
  let run = 0;
  const flush = (end) => {
    if (end > run) chunks.push(ground.subarray(run, end));
    if (out.length) { chunks.push(Float32Array.from(out)); out.length = 0; }
  };
  for (let i = 0; i < ground.length; i += 36) {
    const x0 = Math.min(ground[i], ground[i + 12], ground[i + 24]), x1 = Math.max(ground[i], ground[i + 12], ground[i + 24]);
    const z0 = Math.min(ground[i + 2], ground[i + 14], ground[i + 26]), z1 = Math.max(ground[i + 2], ground[i + 14], ground[i + 26]);
    const m = Math.round(ground[i + 8]);
    const regs = [];
    if (m === 28) regs.push(road);
    else if (m === 29) regs.push(...curbs);
    else if (m === 22) regs.push(rail);
    else if (m === 9) regs.push(plat);
    const act = regs.filter((R) => hits(R, x0, z0, x1, z1));
    const drape = !!grid?.ithan && act.length === 0 && m === 28 && Math.max(x1 - x0, z1 - z0) > maxEdge;
    if (!act.length && !drape) continue;
    if (i > run) flush(i);
    run = i + 36;
    let polys = [[0, 12, 24].map((k) => Array.from(ground.subarray(i + k, i + k + 12)))];
    for (const R of act) polys = polys.flatMap((p) => subtract(p, R));
    for (const p of polys) for (let k = 2; k < p.length; k++) emit(p[0], p[k - 1], p[k], drape);
  }
  flush(ground.length);
  const res = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
  let o = 0;
  for (const c of chunks) { res.set(c, o); o += c.length; }
  return res;
}

// ---- mesh geometry --------------------------------------------------------
function kit(B, F) {
  const use = (fn) => (...a) => { B.F = F; return B[fn](...a); };
  const k = { F, quad: use("quad"), hexa: use("hexa"), box: use("box"), post: use("post"), beam: use("beam"), cyl: use("cyl") };
  k.slab = (P, lo, hi, m, o) => k.hexa(P.map((p, i) => [p[0], p[1], lo[i] ?? lo]), P.map((p, i) => [p[0], p[1], hi[i] ?? hi]), m, o);
  k.flat = (P, ys, m, uvs) => k.quad(...P.map((p, i) => [p[0], p[1], ys[i] ?? ys]), m, null, uvs);
  k.bar = (a, b, r, m) => {
    const du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv);
    const [nu, nv] = l > 1e-3 ? [(-dv / l) * r, (du / l) * r] : [r, 0];
    k.quad([a[0] - nu, a[1] - nv, a[2]], [b[0] - nu, b[1] - nv, b[2]], [b[0] + nu, b[1] + nv, b[2]], [a[0] + nu, a[1] + nv, a[2]], m);
  };
  return k;
}

const lanes = (surface, edge) => {
  const w = 0.07, y = 0.065, c = 0.16;
  const cuts = [[-edge, w, M.white], [-c, y, M.yellow], [c, y, M.yellow], [edge, w, M.white]];
  const out = [];
  let v = -K.half;
  for (const [m, h, mat] of cuts) { out.push([v, m - h, surface], [m - h, m + h, mat]); v = m + h; }
  out.push([v, K.half, surface]);
  return out;
};

export function buildIthanBridge(B, ground, grid, detail = true) {
  if (!grid?.heights) return;
  const { Y } = levelsOf(grid);
  const graded = !!grid.ithan;
  const seg = detail ? 4 : 8;
  const G = (F, u, v) => meshHeight(grid, ...F.w(u, v));
  const F0 = (t, o) => (graded ? floorY(t) : G(RAIL_F, t, o));
  const R0 = (t, o) => (graded ? railY(t) : G(RAIL_F, t, o));
  const paint = (F, P, m, h = null) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [u, v] = P[i], [x, z] = F.w(u, v);
      const n = h ? [0, 1, 0] : normalAt(grid, x, z);
      ground.push(x, h ? h(u, v) : meshHeight(grid, x, z), z, n[0], n[1], n[2], u, v, m, 0, 0, 0);
    }
  };
  const paintRect = (F, a0, a1, b0, b1, m, h, d = seg) => {
    const A = steps(a0, a1, d), C_ = steps(b0, b1, d);
    for (let i = 1; i < A.length; i++) for (let j = 1; j < C_.length; j++) {
      paint(F, [[A[i - 1], C_[j - 1]], [A[i], C_[j - 1]], [A[i], C_[j]], [A[i - 1], C_[j]]], m, h);
    }
  };

  const road = kit(B, ROAD_F);
  const rl = kit(B, RAIL_F);
  const EDGE = 3.6;
  const groundY = (u, v) => {
    const e = smooth(Math.min(u - K.u0, K.u1 - u) / 10);
    return e >= 1 ? Y(u) : lerp(G(ROAD_F, u, v), Y(u), e);
  };
  const TOP = (u) => Y(u) + LIFT;
  const sq = (u) => () => u;
  const sk = (o) => (v) => uAt(o, v);
  const quadUV = (fa, fb, v0, v1) => [[fa(v0), v0], [fb(v0), v0], [fb(v1), v1], [fa(v1), v1]];
  const between = (fa, fb, t) => (v) => lerp(fa(v), fb(v), t);

  for (const [a, b] of [[K.u0 - 0.4, K.u0 + 6], [K.j1, K.u1 + 0.4]]) {
    paintRect(ROAD_F, a, b, K.vSE, K.vNW, M.curb, groundY);
    for (const [v0, v1, m] of lanes(M.asphalt, EDGE)) paintRect(ROAD_F, a, b, v0, v1, m, groundY);
  }

  const surface = (fa, fb, mat) => {
    const S = steps(0, 1, seg / Math.max(1, fb(0) - fa(0)));
    for (let i = 1; i < S.length; i++) {
      const A_ = between(fa, fb, S[i - 1]), B_ = between(fa, fb, S[i]);
      for (const [v0, v1, m] of lanes(mat, EDGE)) {
        const P = quadUV(A_, B_, v0, v1);
        road.flat(P, P.map((p) => groundY(p[0], p[1])), m);
      }
    }
  };

  const [oS, oN] = K.abut;
  const J = 0.15;
  surface(sq(K.u0), sk(oS + J), M.asphalt);
  surface(sk(oS + J), sk(oN - J), M.deck);
  surface(sk(oN - J), sq(K.u1), M.asphalt);

  const body = (fa, fb, v0, v1, lo, hi, m) => {
    const P = quadUV(fa, fb, v0, v1);
    road.slab(P, P.map((p) => Y(p[0]) + lo), P.map((p) => Y(p[0]) + hi), m);
  };
  const shell = (fa, fb, lo) => {
    const P = quadUV(fa, fb, K.vSE, K.vNW);
    const L = P.map((p) => [p[0], p[1], Y(p[0]) + lo]), H = P.map((p) => [p[0], p[1], Y(p[0])]);
    const mid = [(P[0][0] + P[2][0]) / 2, 0, Y(P[0][0]) + lo / 2];
    for (const i of [0, 2]) road.quad(L[i], L[i + 1], H[i + 1], H[i], M.concrete, mid);
    road.quad(...L, M.soffit, mid);
  };
  const run = (fa, fb, fn, d = seg) => {
    const S = steps(0, 1, d / Math.max(1, fb(-1) - fa(-1)));
    for (let i = 1; i < S.length; i++) fn(between(fa, fb, S[i - 1]), between(fa, fb, S[i]));
  };
  run(sk(oS), sk(oN), (a, b) => shell(a, b, -SLAB), 10);
  run(sq(K.j0), sq(K.j1), (a, b) => body(a, b, K.vSE, -K.half, -0.02, LIFT, M.concrete));
  run(sq(K.j0), sq(K.j1), (a, b) => body(a, b, K.half, K.vNW, -0.02, 0.02, M.concrete));

  const under = (u) => Y(u) - K.depth;
  const base = (o) => R0(b2r(uAt(o, 0), 0)[0], o) - 1.2;
  const wall = (o0, o1) => {
    const P = quadUV(sk(o0), sk(o1), K.vSE - 0.3, K.vNW + 0.3);
    road.slab(P, base(o0), under(uAt(o0, 0)), M.concrete, { bottom: true });
    road.slab(P, under(uAt(o0, 0)), Y(uAt(o0, 0)) - 0.06, M.concrete, { bottom: true });
  };
  wall(oS + 6, oS + 0.6);
  wall(oN - 0.6, oN - 6);

  // Wing walls into the cut.
  const wing = (o, v0, v1) => {
    const t0 = b2r(uAt(o, v0), v0)[0], t1 = b2r(uAt(o, v1), v1)[0];
    rl.beam([t0, o], [t1, o], 0.32, base(o), Y(uAt(o, v0)) + 0.2, base(o), Y(uAt(o, v1)) - 0.3, M.concrete);
  };
  wing(oS + 0.5, K.vNW, K.vNW + 6);
  wing(oS + 0.5, K.vSE - 6, K.vSE);
  wing(oN - 0.5, K.vNW, K.vNW + 6);
  wing(oN - 0.5, K.vSE - 6, K.vSE);

  // Parapets and chain-link fencing along the deck.
  const fenceH = 1.55;
  const chain = (a, b, v, ya, yb) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.2) return;
    const at = (t, z) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(ya, yb, t) + z];
    road.bar(at(0, fenceH), at(1, fenceH), 0.03, M.iron);
    road.bar(at(0, 0.08), at(1, 0.08), 0.025, M.iron);
    if (detail) for (const t of steps(0, 1, 3 / l)) road.bar(at(t, 0), at(t, fenceH + 0.04), 0.04, M.iron);
  };
  for (const v of [K.vNW - 0.2, K.vSE + 0.2]) {
  for (const [ua, ub] of [[K.j0, K.j1]]) {
      const S = steps(ua, ub, 5);
      for (let i = 1; i < S.length; i++) {
        chain([S[i - 1], v], [S[i], v], v, TOP(S[i - 1]) + 0.65, TOP(S[i]) + 0.65);
      }
    }
  }
  for (const v of [K.half + 0.25, -K.half - 0.25]) {
    const S = steps(K.j0, K.j1, 4);
    for (let i = 1; i < S.length; i++) {
      road.beam([S[i - 1], v], [S[i], v], 0.14, Y(S[i - 1]), TOP(S[i - 1]) + 0.55, Y(S[i]), TOP(S[i]) + 0.55, M.lime);
    }
  }

  // Station platforms under the span.
  const platY = (t, o) => floorY(t);
  paintRect(RAIL_F, K.plat[0], K.plat[1], -13.5, -8.5, M.concrete, (u, v) => platY(u, v));
  paintRect(RAIL_F, K.plat[0], K.plat[1], -3.5, 1.5, M.concrete, (u, v) => platY(u, v));

}