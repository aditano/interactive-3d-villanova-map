/**
 * Stadium station: the Norristown High Speed Line crosses over South Ithan
 * Avenue on a steel girder bridge, with a high platform on each side of the
 * tracks. The layout and the lidar profiles come from `ithan_bridge` in
 * data/sites.json (scripts/tone_areas/area_k.py).
 *
 * Rail frame: t along the tracks toward the SE, o toward the SW.
 * Road frame: u along the road toward the NE, s across it toward the SE.
 */
import { addTerrainPatch, meshHeight, normalAt } from "./terrain.js?v=bd0ee55-20261231141924";
import { kit, rectRegion, steps, subtract } from "./station_site.js?v=bd0ee55-20261231141924";

const M = {
  concrete: 4, roof: 13, glass: 12, metal: 13, wood: 19, rail: 22, iron: 32,
  lime: 40, steel: 41, rust: 42, pave: 47, bed: 81, stone: 54, lamp: 60, soffit: 62, yellow: 80, blue: 86, snow: 87,
};

const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const table = (P) => (x) => {
  if (x <= P[0][0]) return P[0][1];
  for (let i = 1; i < P.length; i++) if (x <= P[i][0]) return lerp(P[i - 1][1], P[i][1], (x - P[i - 1][0]) / (P[i][0] - P[i - 1][0]));
  return P[P.length - 1][1];
};

const EDGE = 2.6;   // deck edge outside each track
const FILL = 7;     // solid fill behind each abutment
const GAP = 1.6, WIDE = 3.6; // platform edge off the track, platform width
const STAIR = 1.0;  // half width of a stair
const WING = [9, 4.5]; // wing wall run along the road and setback at its tip

/** Frames and profiles of one bridge record. */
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
  /** t where the line of constant o meets road offset s. */
  const tAt = (s, o) => rt + (s - (o - ro) * so) / st;
  // The solid track bed runs from behind the northwest abutment to the platform ends.
  const ta = Math.min(tAt(K.span[0] - FILL, ne(0) - EDGE), tAt(K.span[0] - FILL, sw(0) + EDGE)) - 1, tb = K.platforms[0] + 4;
  return { K, F, R, toRail, toRoad, tAt, sw, ne, railY, tEnd, deckY: railY(0), floorY: (t) => railY(t) + K.lift, ta, tb, solid: [ta + 1.5, tb - 1.5] };
}

/** Road profile: the lidar grade under the span, eased onto the terrain on both approaches. */
function roadProfile(L, base) {
  const y = table(L.K.road_y), at = (u) => meshHeight(base, ...L.R.w(u, 0));
  const a = at(-70), b = at(75);
  return (u) => {
    if (u < -30) return lerp(y(-30), a, smooth((-30 - u) / 40));
    if (u > 8) { const k = clamp((u - 8) / 67, 0, 1); return lerp(y(8), b, (k + smooth(k)) / 2); }
    return y(u);
  };
}

/** Rail bed grade, eased onto the terrain at both ends of the graded stretch. */
function bedProfile(L, base) {
  const { K, F, sw, ne, railY, tEnd } = L;
  const at = (t) => meshHeight(base, ...F.w(t, (sw(t) + ne(t)) / 2));
  const a = at(K.t0 + 10), b = at(tEnd - 10);
  return (t) => {
    if (t < -40) return lerp(railY(-40), a, smooth((-40 - t) / (-50 - K.t0)));
    if (t > 70) return lerp(railY(70), b, smooth((t - 70) / (tEnd - 80)));
    return railY(t);
  };
}

function grade(L, x, z, h) {
  const { K, F, sw, ne, bed, road } = L;
  const [t, o] = F.l(x, z);
  const [u, s] = L.toRoad(t, o);
  const [p0, p1] = K.platforms;
  const out = o > sw(t) ? o - sw(t) : o < ne(t) ? ne(t) - o : 0;
  let g = h;

  // Embankment under the tracks, wider beneath the platforms.
  const reach = smooth((t - K.t0) / 12) * (1 - smooth((t - L.tEnd + 12) / 12));
  const station = smooth((t - p0 + 4) / 6) * (1 - smooth((t - p1) / 8));
  const crest = lerp(2.4, GAP + WIDE - 1.2, station);
  // Sink the terrain beneath the solid bed so it cannot show through.
  const sink = 0.4 * smooth(Math.min(t - L.ta, L.tb - t) / 2) * (1 - smooth((out - EDGE) / 1));
  if (reach > 0 && out < 16) g = lerp(g, bed(t) - sink, (1 - smooth((out - crest) / 7)) * reach);

  // The cut that carries the road beneath the span.
  const behind = s < K.span[0] ? K.span[0] - s : s > K.span[1] ? s - K.span[1] : 0;
  const ends = smooth((u + 80) / 12) * (1 - smooth((u - 72) / 14));
  if (ends <= 0) return g;
  // Beside the fill the cut stays low; away from the tracks it opens into a slope.
  const open = smooth((out - EDGE - 1) / 8);
  let w = 1 - smooth((behind - 2.5) / lerp(2.5, 14, open));
  if (s < 0) {
    // Hold the embankment up behind each wing wall.
    const run = clamp(out - EDGE, 0, WING[0]), face = 0.4 + (WING[1] - 0.4) * (run / WING[0]);
    const hold = (1 - smooth((out - EDGE - WING[0]) / 6)) * (1 - smooth((behind - 14) / 10)) * smooth((out - EDGE + 1) / 1);
    if (hold > 0) {
      const back = smooth((behind - face - 0.3) / 1.0);
      const y = lerp(road(u), Math.max(lerp(bed(t), h, run / WING[0]), road(u)), back);
      return lerp(lerp(g, road(u), w * ends), y, hold * ends);
    }
  } else {
    // Keep the ground low around both stairs up to the platform ends.
    const low = (1 - smooth((t - p0 + 1) / 3)) * smooth((out - EDGE + 0.6) / 1.5) * (1 - smooth((out - 9) / 8));
    w = Math.max(w, low * (1 - smooth((Math.abs(u) - 16) / 10)));
    if (o > 0) {
      // A low corridor for the apron and the foot of the ramp.
      const [rt, ro] = K.ramp;
      const lane = (1 - smooth((t - rt - 2) / 16)) * smooth((out - ro + 3) / 1.5) * (1 - smooth((out - ro - 2) / 7));
      w = Math.max(w, lane);
    }
  }
  return lerp(g, road(u), w * ends);
}

const bounds = (P) => [Math.min(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1]))];

export function gradeIthan(grid, K) {
  if (!K || !grid?.heights || grid.ithan || grid.step < 8 || grid.step > 32) return grid;
  const L = layout(K), base = { ...grid, patches: null };
  L.road = roadProfile(L, base);
  L.bed = bedProfile(L, base);
  const f = (x, z, h) => grade(L, x, z, h);
  const ring = (a, b, d) => steps(a, b, 20).flatMap((t) => [L.F.w(t, L.ne(t) - d), L.F.w(t, L.sw(t) + d)]);
  const outer = bounds([...ring(K.t0 - 20, L.tEnd + 20, 30), L.R.w(-100, -40), L.R.w(-100, 40), L.R.w(105, -40), L.R.w(105, 40)]);
  if (!addTerrainPatch(grid, ...outer, Math.round(grid.step / 4), f, 16)) return grid;
  const core = bounds([...ring(-30, 85, 26), L.R.w(-30, -20), L.R.w(30, 20)]);
  L.core = addTerrainPatch(grid, ...core, 4, (x, z) => f(x, z, meshHeight(base, x, z)), 8);
  L.stairs = K.stairs.map((q) => ({ ...q, y0: meshHeight(grid, ...L.F.w(...q.a)), y1: L.floorY(q.b[0]) }));
  grid.ithan = L;
  return grid;
}

/** True when (x, z) lies on or near the finely graded terrain. */
export function near(grid, x, z) {
  const P = grid?.ithan?.core;
  return !!P && x > P.minX - 60 && x < P.maxX + 60 && z > P.minZ - 60 && z < P.maxZ + 60;
}

// ---- heights ---------------------------------------------------------------

/** Walking height on a stair or platform, or null. */
export function walkAt(grid, x, z) {
  const L = grid?.ithan;
  if (!L || Math.abs(x - L.K.frame[0]) > 90 || Math.abs(z - L.K.frame[1]) > 90) return null;
  const [t, o] = L.F.l(x, z), [p0, p1] = L.K.platforms;
  for (const q of L.stairs) {
    if (Math.abs(o - q.a[1]) < STAIR + 0.3 && t > q.a[0] && t <= q.b[0]) return lerp(q.y0, q.y1, (t - q.a[0]) / (q.b[0] - q.a[0]));
  }
  if (t >= p0 && t <= p1) {
    const d = o > L.sw(t) ? o - L.sw(t) : L.ne(t) - o;
    if (d > GAP && d < GAP + WIDE + 0.2) return L.floorY(t);
  }
  return null;
}

export function walkProfile(grid, pts, out) {
  if (!grid?.ithan) return out;
  for (let i = 0; i < pts.length; i++) {
    const y = walkAt(grid, pts[i].x, pts[i].z);
    if (y != null) out[i] = Math.max(out[i], y);
  }
  return out;
}

// ---- ground clipping -------------------------------------------------------

/** Cut the draped rails out under the deck and re-drape the rest over the fine terrain. */
export function clipGround(ground, grid, detail) {
  const L = grid?.ithan;
  if (!L?.core) return ground;
  const P = L.core, [a, b] = L.solid;
  const cut = rectRegion(L.F, [a, b, -8, 8]);
  // The traced paving replaces the generated ribbon and curbs under the span.
  const paved = rectRegion(L.R, [L.K.paved[0] + 0.3, L.K.paved[1], -5.5, 5.5]);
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

// ---- geometry --------------------------------------------------------------

export function buildIthan(B, ground, grid, detail = true) {
  const L = grid?.ithan;
  if (!L) return;
  const { K, F, R, sw, ne, railY, floorY, tAt, deckY } = L;
  const k = kit(B, F), r = kit(B, R);
  const G = (t, o) => meshHeight(grid, ...F.w(t, o));
  const [p0, p1] = K.platforms;
  const lo = L.road(0) - 1.5, under = deckY - K.depth;
  const seg = detail ? 4 : 10;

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

  // Plan quad between two road offsets, following the tracks at fixed offsets.
  const oN = ne(0) - EDGE, oS = sw(0) + EDGE;
  const span = (s0, s1, a, b) => [[tAt(s0, a), a], [tAt(s1, a), a], [tAt(s1, b), b], [tAt(s0, b), b]];
  const [s0, s1] = K.span;
  const { ta, tb } = L;

  // ---- solid track bed over the span and both fills
  const S = steps(ta, tb, seg);
  const bedQuad = (a, b, f0, f1) => [[a, f0(a)], [b, f0(b)], [b, f1(b)], [a, f1(a)]];
  const top = (P, m, uvs) => k.flat(P, P.map((p) => railY(p[0])), m, uvs);
  const off = (f, d) => (t) => f(t) + d;
  for (let i = 1; i < S.length; i++) {
    const a = S[i - 1], b = S[i];
    for (const f of [ne, sw]) {
      const P = bedQuad(a, b, off(f, -1.8), off(f, 1.8));
      top(P, M.rail, P.map(([t, o]) => [o - f(t), t]));
    }
    top(bedQuad(a, b, off(ne, -EDGE), off(ne, -1.8)), M.bed);
    top(bedQuad(a, b, off(ne, 1.8), off(sw, -1.8)), M.bed);
    top(bedQuad(a, b, off(sw, 1.8), off(sw, EDGE)), M.bed);
  }

  // ---- deck: slab, steel girders and fascia girders with parapet railings
  const SLAB = 0.35;
  const member = (a, b, c, d, y0, y1, m, o) => {
    const P = span(a, b, c, d);
    k.slab(P, P.map((p) => railY(p[0]) + y0), P.map((p) => railY(p[0]) + y1), m, o);
  };
  {
    const P = span(s0 - 0.6, s1 + 0.6, oN, oS);
    k.quad(...P.map((p) => [p[0], p[1], railY(p[0]) - SLAB]), M.soffit, [0, 0, deckY]);
  }
  for (const f of [ne, sw]) for (const d of [-0.9, 0.9]) {
    const o = f(0) + d;
    member(s0 - 0.4, s1 + 0.4, o - 0.07, o + 0.07, -K.depth + 0.08, -SLAB, M.steel);
    member(s0 - 0.4, s1 + 0.4, o - 0.28, o + 0.28, -K.depth, -K.depth + 0.08, M.steel, { bottom: true });
  }
  if (detail) for (let s = s0 + 2; s < s1 - 1; s += 2.5) member(s, s + 0.1, oN + 0.3, oS - 0.3, -K.depth + 0.25, -SLAB - 0.05, M.steel, { bottom: true });
  for (const [o, sg] of [[oN, 1], [oS, -1]]) {
    const a = Math.min(o, o + sg * 0.3), b = Math.max(o, o + sg * 0.3);
    member(s0 - 1, s1 + 1, a, b, -K.depth, 0.45, M.steel, { bottom: true });
    const c = Math.min(o - sg * 0.12, o + sg * 0.42), d = Math.max(o - sg * 0.12, o + sg * 0.42);
    member(s0 - 1, s1 + 1, c, d, 0.45, 0.55, M.steel, { bottom: true });
    member(s0 - 1, s1 + 1, c, d, -K.depth, -K.depth + 0.1, M.steel, { bottom: true });
    if (detail) for (let s = s0; s <= s1; s += 1.5) member(s, s + 0.08, Math.min(o, o - sg * 0.1), Math.max(o, o - sg * 0.1), -K.depth + 0.1, 0.45, M.steel);
    const e = o + sg * 0.15, A = [tAt(s0 - 1, e), e], Bq = [tAt(s1 + 1, e), e];
    handrail(k, A, Bq, railY(A[0]) + 0.55, railY(Bq[0]) + 0.55, 1.0, M.iron);
    // Clearance board on the fascia.
    const m = tAt((s0 + s1) / 2, o), f = o - sg * 0.14;
    k.box(m - 1.1, Math.min(f, f - sg * 0.04), m + 1.1, Math.max(f, f - sg * 0.04), deckY - 0.75, deckY - 0.15, 82);
  }
  // Lamps under the deck.
  for (const o of [-2, 2]) k.box(tAt(1, o) - 0.6, o - 0.15, tAt(1, o) + 0.6, o + 0.15, under + 0.02, under + 0.12, M.lamp, { bottom: true });

  // ---- abutments and the fill they hold
  const block = (P, y1, m = M.concrete) => {
    const H = P.map((p) => [p[0], p[1], y1(p[0])]), D = P.map((p) => [p[0], p[1], lo]);
    const mid = [P.reduce((q, p) => q + p[0], 0) / 4, P.reduce((q, p) => q + p[1], 0) / 4, lo + 1];
    for (let i = 0; i < 4; i++) k.quad(D[i], D[(i + 1) % 4], H[(i + 1) % 4], H[i], m, mid);
  };
  for (const [s, sg, end] of [[s0, -1, ta], [s1, 1, tb]]) {
    // Bearing seat, then the backwall up to the bed.
    const seat = span(s, s + sg * 1.0, oN - 0.4, oS + 0.4);
    k.slab(seat, lo, under, M.concrete);
    const back = s + sg * 0.8;
    const nE = (t) => ne(t) - EDGE, sE = (t) => sw(t) + EDGE;
    const t0 = tAt(back, 0), T = steps(t0, end, seg);
    for (let i = 1; i < T.length; i++) {
      const a = T[i - 1], b = T[i];
      const P = i === 1 ? [[tAt(back, nE(a)), nE(a)], [b, nE(b)], [b, sE(b)], [tAt(back, sE(a)), sE(a)]] : bedQuad(a, b, nE, sE);
      block(P, railY);
      if (sg < 0 || b <= p0 + 0.01) for (const [f, d] of [[nE, 0.12], [sE, -0.12]]) {
        const A = [i === 1 ? tAt(back, f(a)) : a, f(a) + d], Bq = [b, f(b) + d];
        k.beam(A, Bq, 0.14, railY(A[0]) - 0.1, railY(A[0]) + 0.4, railY(b) - 0.1, railY(b) + 0.4, M.concrete);
        if (sg < 0) handrail(k, A, Bq, railY(A[0]) + 0.4, railY(b) + 0.4, 0.9, M.iron);
      }
    }
  }

  // Wing walls splay out from the northwest abutment and hold the embankment.
  for (const [o, dir] of [[oN - 0.2, 1], [oS + 0.2, -1]]) {
    const u0 = L.toRoad(tAt(s0, o), o)[0];
    const A = [u0, s0 - 0.4], Bq = [u0 + dir * WING[0], s0 - WING[1]];
    const g = Math.max(meshHeight(grid, ...R.w(...Bq)), L.road(Bq[0]));
    r.beam(A, Bq, 0.45, lo, deckY + 0.3, Math.min(lo, g - 1), g + 0.4, M.concrete);
    r.beam(A, Bq, 0.55, deckY + 0.3, deckY + 0.45, g + 0.4, g + 0.55, M.lime);
  }
  // On the southeast side the stairs flank the fill; close the joint at each abutment.
  for (const q of L.stairs) {
    const o = q.a[1] < 0 ? oN - 0.3 : oS + 0.3, inner = q.a[1] - (q.a[1] < 0 ? -1 : 1) * (STAIR + 0.1);
    if (Math.abs(inner - o) > 0.05) k.slab(span(s1, s1 + 1.0, Math.min(o, inner), Math.max(o, inner)), lo, deckY, M.concrete);
  }

  // ---- draped ballast and rails beyond the solid bed
  const draped = (a, b) => {
    const T = steps(a, b, detail ? 3 : 8);
    for (let i = 1; i < T.length; i++) {
      const p = T[i - 1], q = T[i];
      paint(bedQuad(p, q, off(ne, -2.6), off(sw, 2.6)), M.bed);
      for (const f of [ne, sw]) {
        const P = bedQuad(p, q, off(f, -2), off(f, 2));
        paint(P, M.rail, P.map(([t, o]) => [o - f(t), t]));
      }
    }
  };
  draped(Math.max(K.t0 + 60, ta - 30), L.solid[0]);
  draped(L.solid[1], Math.min(L.tEnd - 40, tb + 80));
  if (detail) {
    const T = steps(ta - 30, tb + 70, 5);
    const y = (t, o) => (t >= ta && t <= tb ? railY(t) : G(t, o));
    for (const f of [ne, sw]) for (const d of [-0.72, 0.72]) for (let i = 1; i < T.length; i++) {
      const a = T[i - 1], b = T[i], ya = y(a, f(a) + d), yb = y(b, f(b) + d);
      k.beam([a, f(a) + d], [b, f(b) + d], 0.04, ya - 0.05, ya + 0.14, yb - 0.05, yb + 0.14, M.rust, { top: M.metal });
    }
  }

  // ---- stairs
  for (const q of L.stairs) {
    const [a, o] = q.a, b = q.b[0], n = Math.max(4, Math.round((q.y1 - q.y0) / (detail ? 0.19 : 0.4)));
    for (let i = 0; i < n; i++) {
      const y = lerp(q.y0, q.y1, (i + 0.5) / n);
      k.box(lerp(a, b, i / n), o - STAIR, lerp(a, b, (i + 1) / n), o + STAIR, q.y0 - 1.5, y, M.stone);
    }
    for (const d of [-1, 1]) {
      const e = o + d * (STAIR + 0.1);
      k.beam([a, e], [b, e], 0.12, q.y0 - 1.5, q.y0 + 0.25, q.y0 - 1.5, q.y1 + 0.25, M.concrete);
      handrail(k, [a, e], [b, e], q.y0 + 0.25, q.y1 + 0.25, 0.85);
    }
  }

  // ---- platforms
  const lamp = (t, o, y, d) => {
    k.post(t, o, 0.07, y - 0.2, y + 4, M.iron);
    k.bar([t, o, y + 3.95], [t, o + d, y + 3.95], 0.04, M.iron);
    k.box(t - 0.35, o + d - 0.15, t + 0.35, o + d + 0.15, y + 3.8, y + 3.95, M.lamp, { top: M.iron, bottom: true });
  };
  for (const [f, sg] of [[sw, 1], [ne, -1]]) {
    const e = off(f, sg * GAP), w = off(f, sg * (GAP + 0.6)), bk = off(f, sg * (GAP + WIDE));
    const T = steps(p0, p1, seg);
    for (let i = 1; i < T.length; i++) {
      const a = T[i - 1], b = T[i], ya = floorY(a), yb = floorY(b);
      const mid = [a, (e(a) + bk(a)) / 2, ya - 1];
      k.flat(bedQuad(a, b, e, w), [ya, yb, yb, ya], M.yellow);
      k.flat(bedQuad(a, b, w, bk), [ya, yb, yb, ya], M.pave);
      for (const g of [e, bk]) k.quad([a, g(a), ya - 5], [b, g(b), yb - 5], [b, g(b), yb], [a, g(a), ya], M.concrete, mid);
      if (!(sg > 0 && a >= p1 - 8)) handrail(k, [a, bk(a) - sg * 0.1], [b, bk(b) - sg * 0.1], ya, yb, 1.1);
    }
    for (const t of [p0, p1]) k.quad([t, e(t), floorY(t) - 5], [t, bk(t), floorY(t) - 5], [t, bk(t), floorY(t)], [t, e(t), floorY(t)], M.concrete, [(p0 + p1) / 2, e(t), floorY(t) - 1]);
    handrail(k, [p1 - 0.1, e(p1) + sg * 0.3], [p1 - 0.1, bk(p1)], floorY(p1), floorY(p1), 1.1);
    handrail(k, [p0 + 0.1, e(p0) + sg * 0.3], [p0 + 0.1, f(p0) + sg * (4.0 - STAIR)], floorY(p0), floorY(p0), 1.1);

    // Shelter with a pale mono-pitch roof.
    const c0 = sg > 0 ? 31 : 36, c1 = c0 + (sg > 0 ? 9 : 8), y = floorY((c0 + c1) / 2);
    const i0 = f(c0) + sg * (GAP + 1.0), i1 = f(c0) + sg * (GAP + WIDE - 0.1);
    const roof = [[c0, i0, y + 3.1], [c1, i0, y + 3.1], [c1, i1, y + 2.7], [c0, i1, y + 2.7]];
    k.hexa(roof.map(([t, o, h]) => [t, o, h - 0.15]), roof, M.roof, { bottom: true });
    const wall = i1 - sg * 0.3;
    for (const t of [c0 + 0.6, (c0 + c1) / 2, c1 - 0.6]) k.post(t, wall, 0.08, y - 0.3, y + 2.7, M.iron);
    k.box(c0 + 0.6, wall - 0.03, c1 - 0.6, wall + 0.03, y + 0.3, y + 2.5, M.glass);
    k.box(c0 + 2, Math.min(wall - sg * 0.3, wall - sg * 0.75), c1 - 2, Math.max(wall - sg * 0.3, wall - sg * 0.75), y + 0.4, y + 0.48, M.wood, { bottom: true });
    k.box(c0 + 2, (i0 + i1) / 2 - 0.1, c1 - 2, (i0 + i1) / 2 + 0.1, y + 2.62, y + 2.7, M.lamp, { bottom: true });
    for (const t of [p0 + 3, 50, 60]) lamp(t, bk(t) - sg * 0.35, floorY(t), -sg * 1.2);
    // Station sign.
    const st = p0 + 7, so = bk(st) - sg * 0.4, sy = floorY(st);
    for (const d of [-1, 1]) k.post(st + d, so, 0.04, sy, sy + 2.4, M.iron);
    k.box(st - 1.2, so - 0.04, st + 1.2, so + 0.04, sy + 1.8, sy + 2.3, M.blue, { bottom: true });
    k.box(st - 0.8, so - 0.06, st + 0.8, so + 0.06, sy + 2.0, sy + 2.1, M.snow);
  }

  // ---- long access ramp behind the southwest platform
  {
    const c = (t) => sw(t) + K.ramp[1], hw = 1.1;
    const head = p1 - 2, turn = p1 - 6, foot = K.ramp[0];
    const yH = floorY(turn), yF = G(foot, c(foot)) + 0.05;
    const y = (t) => lerp(yF, yH, clamp((t - foot) / (turn - foot), 0, 1));
    const T = steps(foot, head, seg);
    for (let i = 1; i < T.length; i++) {
      const a = T[i - 1], b = T[i];
      k.slab(bedQuad(a, b, off(c, -hw), off(c, hw)), [y(a) - 5, y(b) - 5, y(b) - 5, y(a) - 5], [y(a), y(b), y(b), y(a)], M.concrete, { top: M.pave });
      handrail(k, [a, c(a) + hw - 0.08], [b, c(b) + hw - 0.08], y(a), y(b));
      if (b <= turn) handrail(k, [a, c(a) - hw + 0.08], [b, c(b) - hw + 0.08], y(a), y(b));
    }
    k.slab(bedQuad(turn, head, off(sw, GAP + WIDE - 0.1), off(c, -hw + 0.1)), yH - 5, yH, M.concrete, { top: M.pave });
    handrail(k, [head, c(head) - hw], [head, c(head) + hw], yH, yH);
  }

  // ---- fencing along the foot of the embankment
  for (const [a, b, f, d] of [[p1 + 2, p1 + 40, sw, 4.5], [p1 + 2, p1 + 40, ne, -4.5], [ta - 36, ta - 2, sw, 4.5], [ta - 36, ta - 2, ne, -4.5]]) {
    const T = steps(a, b, 8);
    for (let i = 1; i < T.length; i++) {
      const A = [T[i - 1], f(T[i - 1]) + d], Bq = [T[i], f(T[i]) + d];
      picket(k, A, Bq, G(...A) - 0.05, G(...Bq) - 0.05, 1.5);
    }
  }
}
