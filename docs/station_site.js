/**
 * Villanova Station: the North Spring Mill Road (PA 320) bridge, NBI 14979,
 * over the Keystone Corridor, with the platforms, canopies and the 2019
 * pedestrian tunnel. Layout constants are mirrored in
 * scripts/fix8_sites/station.py; sources in docs/refs/fix8_sites_ledger.md.
 *
 * Bridge frame: u along the road toward the NE, v toward the NW.
 * Rail frame: t along the tracks toward the SE, o toward Mendel (SW).
 */
import { addTerrainPatch, meshHeight, normalAt } from "./terrain.js?v=767ce1b-20261231044003";

const M = {
  grass: 45, concrete: 4, roof: 5, asphalt: 7, glass: 12, metal: 13, wood: 19, deck: 20, rail: 22, curb: 29,
  cream: 30, black: 31, iron: 32, lime: 40, granite: 41, rust: 42, taupe: 43,
  pave: 47, herring: 48, bed: 50, white: 51, slab: 53, stone: 54, field: 55, lamp: 60, soffit: 62,
  yellow: 80, blue: 86, snow: 87,
};

const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ---- frames ----------------------------------------------------------------
const A = [-4.68, -285.2], E = [88.7, -345.05];
const LEN = Math.hypot(E[0] - A[0], E[1] - A[1]);
const C = (E[0] - A[0]) / LEN, S = (E[1] - A[1]) / LEN;
export const BRIDGE_F = {
  w: (u, v) => [A[0] + u * C + v * S, A[1] + u * S - v * C],
  l: (x, z) => [(x - A[0]) * C + (z - A[1]) * S, (x - A[0]) * S - (z - A[1]) * C],
};
const RO = BRIDGE_F.w(61.8, 0);
const RP = BRIDGE_F.w(103.8, -90.7), RL = Math.hypot(RP[0] - RO[0], RP[1] - RO[1]);
const RC = (RP[0] - RO[0]) / RL, RS = (RP[1] - RO[1]) / RL;
export const RAIL_F = {
  w: (t, o) => [RO[0] + t * RC - o * RS, RO[1] + t * RS + o * RC],
  l: (x, z) => [(x - RO[0]) * RC + (z - RO[1]) * RS, -(x - RO[0]) * RS + (z - RO[1]) * RC],
};
const b2r = (u, v) => RAIL_F.l(...BRIDGE_F.w(u, v));
// o as an affine function of (u, v), so skewed members follow the tracks.
const O0 = b2r(0, 0)[1], OU = b2r(1, 0)[1] - O0, OV = b2r(0, 1)[1] - O0;
const uAt = (o, v) => (o - O0 - OV * v) / OU;

// ---- layout ----------------------------------------------------------------
export const STATION_LAYOUT = {
  tracks: [4.1, 0.35, -3.4, -7.15],
  abut: [12, -43.5], pier: -15.5,
  half: 5, vNW: 5.6, vSE: -7.9,
  u0: -16, u1: 160, j0: 32, j1: 122,
  sw: { top: 50, foot: 41, v: -9.4 }, ne: { top: 92, mid: 84, v1: -9.1, v2: -11.3 },
  rail: [-110, 200],
  depth: 1.4,
};
const K = STATION_LAYOUT;
const DECK = -3.3;
const LIFT = 0.15;
/** Rail bed grade: 0.5 % falling to the SE, from the surveyed cut. */
export const railY = (t) => -9.95 - 0.005 * clamp(t, -200, 190);
const floorY = (t) => railY(t) + 0.22;
const centreSW = (u) => (u < 0 ? -u * 0.043 : u <= 110.9 ? 0 : u <= 167.7 ? (-2 * (u - 110.9)) / 56.8 : -2 - 0.025 * (u - 167.7));
// Road frame: v measured from the centreline.
const ROAD_F = { w: (u, v) => BRIDGE_F.w(u, v + centreSW(u)), l: (x, z) => { const [u, v] = BRIDGE_F.l(x, z); return [u, v - centreSW(u)]; } };

// Tunnel trenches in the rail frame: [t0, t1, o0, o1].
const DEPTH = 3.0;
const TR = {
  s: { well: [70.5, 76.5, 10.6, 16.0], stair: [60.8, 70.5, 14.0, 16.0], ramp: [76.5, 131, 10.6, 14.6], split: 12.6, top: 78.6, inner: 1 },
  n: { well: [70.5, 74.4, -18.2, -12.4], stair: [60, 70.5, -14.6, -12.6], ramp: [74.4, 122.5, -18.2, -14.2], split: -16.2, top: 77, inner: -1 },
};
const HOLES = [TR.s, TR.n].flatMap((q) => [q.well, q.stair, q.ramp]);
// Solid aprons that cover the terrain cut around each trench group.
const APRON = { s: [59.2, 132.6, 9.0, 17.6], n: [58.4, 124.1, -19.8, -10.8] };
const FOOTBRIDGE = [74.5, 76.7];
const inRect = (r, t, o, m = 0) => t > r[0] - m && t < r[1] + m && o > r[2] - m && o < r[3] + m;

const rampTurn = (q) => q.ramp[1] - 2.6;
const innerDepth = (q, t) => DEPTH - (DEPTH / 2) * clamp((t - q.ramp[0]) / (rampTurn(q) - q.ramp[0]), 0, 1);
const outerDepth = (q, t) => (DEPTH / 2) * clamp((t - q.top) / (rampTurn(q) - q.top), 0, 1);
const stairDepth = (q, t) => DEPTH * clamp((t - q.stair[0]) / (q.stair[1] - q.stair[0]), 0, 1);
const isInner = (q, o) => (q.inner > 0 ? o < q.split : o > q.split);

/** Depth below grade of the trench floor at (t, o), or 0 outside. */
function trenchDepth(t, o) {
  for (const q of [TR.s, TR.n]) {
    if (inRect(q.well, t, o)) return DEPTH;
    if (inRect(q.stair, t, o)) return stairDepth(q, t);
    if (inRect(q.ramp, t, o)) return isInner(q, o) ? innerDepth(q, t) : outerDepth(q, t);
  }
  return 0;
}

// ---- grading ---------------------------------------------------------------
function profileOf(yA, yB) {
  return (u) => {
    if (u < 30) return lerp(yA, DECK, smooth((u - K.u0) / (30 - K.u0)));
    if (u > 116) return lerp(DECK, yB, smooth((u - 116) / (K.u1 - 116)));
    return DECK;
  };
}

const SW_FOOT_Y = DECK - 2.4;
const RETURN = 12; // length of the northeast return walls
// Lower walk beside the southwest embankment: [u, v, y].
const LOWER = [[-14, -9.2, null], [30.8, -10.8, SW_FOOT_Y + 0.5], [38.5, -10.8, SW_FOOT_Y], [41, -9.8, SW_FOOT_Y], [47, -10.5, SW_FOOT_Y - 0.3]];
const RAMP = [[38.5, -10.8, SW_FOOT_Y], [56.4, -27.3, -8.9], [62.6, -29.0, -9.85], [66, -34, -9.9]];

function along(P, u, v, Y) {
  let best = Infinity, y = 0;
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], du = b[0] - a[0], dv = b[1] - a[1];
    const s = clamp(((u - a[0]) * du + (v - a[1]) * dv) / (du * du + dv * dv), 0, 1);
    const d = Math.hypot(u - a[0] - du * s, v - a[1] - dv * s);
    if (d < best) { best = d; y = lerp(a[2] ?? Y(a[0]), b[2], s); }
  }
  return [best, y];
}

function grade(x, z, h, Y) {
  const [t, o] = RAIL_F.l(x, z);
  const [u, v] = BRIDGE_F.l(x, z);
  let g = h;
  // Rail cut and station floor.
  const reach = smooth((t + 200) / 80) * (1 - smooth((t - 200) / 70));
  if (reach > 0) {
    const target = lerp(railY(t), floorY(t), smooth((Math.abs(o + 1.5) - 6.8) / 1.2));
    const core = smooth((t + 45) / 25) * (1 - smooth((t - 195) / 30));
    const ne = lerp(12, lerp(50, 44, smooth((t - 40) / 30)), core);
    const sw = lerp(9, lerp(lerp(14, 22, smooth((t - 30) / 20)), 16, smooth((t - 140) / 20)), core);
    const d = o < 0 ? -o - ne : o - sw;
    g = lerp(g, target, (1 - smooth(d / (o < 0 ? 16 : 12))) * reach);
  }
  if (u < K.u0 - 16 || u > K.u1 + 16 || v < -50 || v > 30) return g;
  // Lower walk and ramp below the southwest embankment.
  let low = null;
  if (u < 75 && v < -4) {
    const [d1, y1] = along(LOWER, u, v, Y), [d2, y2] = along(RAMP, u, v, Y);
    const [d, y] = d1 < d2 ? [d1, y1] : [d2, y2];
    low = y;
    g = lerp(g, y, 1 - smooth((d - 3) / 8));
  }
  // Road embankments behind both abutments.
  const behind = o > K.abut[0] ? o - K.abut[0] : o < K.abut[1] ? K.abut[1] - o : -1;
  if (behind > 2.6) {
    const cv = v - centreSW(u);
    const ends = smooth((u - (K.u0 - 14)) / 12) * (1 - smooth((u - K.u1 - 2) / 12));
    // The rise starts behind the abutment face so no terrain shows in front of it.
    let w = (1 - smooth((cv > 0 ? cv - 7 : -cv - 10) / 12)) * ends * smooth((behind - 2.6) / 2);
    // At the northeast end return walls hold the fill, so the walk below stays level.
    if (o < 0) w *= 1 - smooth((cv > 0 ? cv - 4 : -cv - 6.3) / 2.5) * (1 - smooth((behind - RETURN) / 10));
    // On the southwest side a retaining wall holds the fill at the walk edge.
    if (low != null && cv < 0) w *= lerp(1, 1 - smooth((-cv - 5.6) / 2.6), smooth((u - 14) / 14));
    // Sink the fill under the solid roadway, easing in from its flush ends.
    const sink = 0.3 * smooth(Math.min(u - K.u0, K.u1 - u) / 8) * (1 - smooth((cv > 0 ? cv - 5.6 : -cv - 7.9) / 1.2));
    g = lerp(g, Y(u) - sink, w);
  }
  return g;
}

const endY = (grid) => profileOf(meshHeight(grid, ...ROAD_F.w(K.u0, 0)), meshHeight(grid, ...ROAD_F.w(K.u1, 0)));

/** Grade the rail cut, embankments and tunnel trenches on a fine sub-grid. */
export function gradeStation(grid) {
  if (!grid?.heights || grid.station || grid.step < 8 || grid.step > 32) return grid;
  const Y = endY(grid);
  const box = (P) => [Math.min(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1]))];
  const outer = box([RAIL_F.w(-200, 40), RAIL_F.w(-200, -40), RAIL_F.w(260, 40), RAIL_F.w(260, -70), BRIDGE_F.w(-50, 0), BRIDGE_F.w(195, 0), RAIL_F.w(0, -90)]);
  const base = { ...grid, patches: null };
  const p = addTerrainPatch(grid, ...outer, Math.round(grid.step / 4), (x, z, h) => grade(x, z, h, Y), 20);
  if (!p) return grid;
  const core = box([RAIL_F.w(-40, 40), RAIL_F.w(-40, -70), RAIL_F.w(160, 40), RAIL_F.w(160, -70), BRIDGE_F.w(K.u0 - 16, 0), BRIDGE_F.w(K.u1 + 16, 0)]);
  addTerrainPatch(grid, ...core, 2, (x, z) => grade(x, z, meshHeight(base, x, z), Y), 10);
  const pit = box([RAIL_F.w(56, 20), RAIL_F.w(56, -22), RAIL_F.w(135, 20), RAIL_F.w(135, -22)]);
  const q = addTerrainPatch(grid, ...pit, 2, (x, z, h) => {
    const [t, o] = RAIL_F.l(x, z);
    if (HOLES.some((r) => inRect(r, t, o))) return floorY(t) - DEPTH - 0.4;
    // Keep the terrain just below the solid aprons.
    return inRect(APRON.s, t, o, 0.8) || inRect(APRON.n, t, o, 0.8) ? Math.min(h, floorY(t) - 0.12) : h;
  }, 0.5);
  // Open the terrain under the aprons; their solid slabs cover the cut edge.
  if (q) q.skip = (x, z) => { const [t, o] = RAIL_F.l(x, z); return inRect(APRON.s, t, o, -0.75) || inRect(APRON.n, t, o, -0.75); };
  grid.station = { Y };
  return grid;
}

const levelsOf = (grid) => grid.station || { Y: endY(grid) };

// ---- heights ---------------------------------------------------------------
/** Height of the raised deck at (x, z), or null off it. */
export function deckAt(grid, x, z) {
  if (!grid?.heights) return null;
  const [u, v] = ROAD_F.l(x, z);
  if (u < K.j0 - 6 || u > K.j1 + 6 || v > K.vNW || v < K.vSE) return null;
  return levelsOf(grid).Y(u) + (v < -5.3 ? LIFT : 0);
}

/** Height of the graded road and walk on the approaches, or null. */
function approachAt(grid, x, z) {
  if (!grid.station) return null;
  const [u, v] = ROAD_F.l(x, z);
  if (u < K.u0 + 6 || u > K.u1 - 6 || v > K.vNW || v < K.vSE) return null;
  return grid.station.Y(u);
}

const neFoot = (grid) => (grid.station ? floorY(b2r(K.ne.top, K.ne.v2)[0]) : meshHeight(grid, ...BRIDGE_F.w(K.ne.top, K.ne.v2)));
const swFoot = (grid) => (grid.station ? SW_FOOT_Y : meshHeight(grid, ...BRIDGE_F.w(K.sw.foot, K.sw.v)));
const TOP = DECK + LIFT;
const RUN = 1.0; // half length of a landing

function stairAt(grid, u, v) {
  if (v > K.vSE + 0.6 || v < -13) return null;
  const { sw, ne } = K;
  if (Math.abs(v - sw.v) < 1.6 && u > sw.foot && u < sw.top + 1.2) return lerp(TOP, swFoot(grid), clamp((sw.top - RUN - u) / (sw.top - RUN - sw.foot), 0, 1));
  if (u > ne.mid - 1.2 && u < ne.top + 1.2 && v > ne.v2 - 1.1) {
    const foot = neFoot(grid), mid = (TOP + foot) / 2;
    const k = clamp((ne.top - RUN - u) / (ne.top - ne.mid - 2 * RUN), 0, 1);
    return v > (ne.v1 + ne.v2) / 2 ? lerp(TOP, mid, k) : lerp(foot, mid, k);
  }
  return null;
}

const inApron = (t, o) => inRect(APRON.s, t, o, 2.2) || inRect(APRON.n, t, o, 2.2);
const onFootbridge = (t, o) => (t > FOOTBRIDGE[0] && t < FOOTBRIDGE[1] && o < TR.n.ramp[3] + 0.2 && o > TR.n.ramp[2] - 0.2)
  || (t > TR.s.ramp[0] && t < TR.s.top + 0.6 && o > TR.s.ramp[2] - 0.2 && o < TR.s.split);

/** Walking height on the ground and in the trenches. */
function lowAt(grid, x, z) {
  const [t, o] = RAIL_F.l(x, z);
  if (grid.station && inApron(t, o)) return floorY(t) - (onFootbridge(t, o) ? 0 : trenchDepth(t, o));
  return meshHeight(grid, x, z);
}

export function walkAt(grid, x, z) {
  const [u, v] = BRIDGE_F.l(x, z);
  return deckAt(grid, x, z) ?? stairAt(grid, u, v) ?? approachAt(grid, x, z) ?? lowAt(grid, x, z);
}

/**
 * Adjust per-point heights of a walk near the station. A run of points over
 * the deck rides it only when the run follows the road; runs that cross stay
 * underneath.
 */
export function walkProfile(grid, pts, out) {
  if (!grid?.heights) return out;
  const L = pts.map((p) => BRIDGE_F.l(p.x, p.z));
  const near = (i) => L[i][0] > -20 && L[i][0] < 200 && L[i][1] > -200 && L[i][1] < 60;
  const S = L.map(([u, v], i) => (near(i) ? stairAt(grid, u, v) : null));
  for (let i = 0; i < pts.length; i++) {
    if (!near(i)) continue;
    const [t, o] = RAIL_F.l(pts[i].x, pts[i].z);
    let y = lowAt(grid, pts[i].x, pts[i].z);
    if (grid.station && onFootbridge(t, o)) {
      // The footbridge over the north trench shares its plan with the ramp below.
      const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)];
      const a = RAIL_F.l(p.x, p.z), b = RAIL_F.l(q.x, q.z);
      if (Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1])) y = floorY(t) - trenchDepth(t, o);
    }
    out[i] = S[i] != null ? Math.max(y, S[i]) : y;
  }
  const D = pts.map((p, i) => (near(i) ? deckAt(grid, p.x, p.z) ?? approachAt(grid, p.x, p.z) : null));
  for (let i = 0; i < pts.length; i++) {
    if (D[i] == null) continue;
    let j = i;
    while (j + 1 < pts.length && D[j + 1] != null) j++;
    const a = L[Math.max(0, i - 1)], b = L[Math.min(pts.length - 1, j + 1)];
    const viaStair = S[i - 1] != null || S[j + 1] != null;
    const o = b2r((L[i][0] + L[j][0]) / 2, 0)[1];
    const onFill = o > K.abut[0] + 3 || o < K.abut[1] - 3;
    if (Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) || viaStair || onFill) for (let k = i; k <= j; k++) out[k] = Math.max(out[k], D[k]);
    i = j;
  }
  return out;
}

/** Put vehicles crossing beneath the deck back on the ground (actor stride 12). */
export function settleActors(grid, actors) {
  if (!grid?.heights) return actors;
  for (let i = 0; i < actors.length; i += 12) {
    if (actors[i + 7] > 1) continue;
    const x = actors[i], z = actors[i + 2];
    if (Math.abs(x - RO[0]) > 90 || Math.abs(z - RO[1]) > 90) continue;
    const deck = deckAt(grid, x, z), road = deck ?? approachAt(grid, x, z);
    if (road == null) continue;
    const dir = Math.abs(Math.sin(actors[i + 3]) * C + Math.cos(actors[i + 3]) * S);
    if (dir < 0.7) { if (deck != null) actors[i + 1] = meshHeight(grid, x, z); }
    else actors[i + 1] = Math.max(actors[i + 1], road);
  }
  return actors;
}

/** True where trees would stand in the bridge, tracks, platforms or trenches. */
export function stationClears(x, z) {
  const [u, v] = BRIDGE_F.l(x, z), [t, o] = RAIL_F.l(x, z);
  if (u > K.u0 && u < K.u1 && v > -14 && v < 9) return true;
  if (t > -20 && t < 185 && o > -15 && o < 13) return true;
  if (t > -10 && t < 30 && o >= 13 && o < 24) return true;
  if (t > 28 && t < 48 && o > -58 && o < -40) return true;
  return inRect(APRON.s, t, o, 0.5) || inRect(APRON.n, t, o, 0.5) || inRect([14, 32, -30, -14], t, o);
}

// ---- ground clipping -------------------------------------------------------
/** Convex clip region in a frame: inside where every f(p) >= 0. */
export function region(F, fs, corners) {
  const W = corners.map((p) => F.w(...p));
  return { F, fs, box: [Math.min(...W.map((p) => p[0])), Math.min(...W.map((p) => p[1])), Math.max(...W.map((p) => p[0])), Math.max(...W.map((p) => p[1]))] };
}
export const rectRegion = (F, [a0, a1, b0, b1]) => region(F, [(p) => p[0] - a0, (p) => a1 - p[0], (p) => p[1] - b0, (p) => b1 - p[1]], [[a0, b0], [a1, b0], [a1, b1], [a0, b1]]);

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
export function subtract(poly, R) {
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

const PATH_MATS = new Set([8, 21]);

/** Exactly clip the draped ribbons the station replaces and re-drape the rest. */
export function clipGround(ground, grid, detail) {
  const patches = grid?.patches;
  const road = region(ROAD_F, [(p) => p[0] - K.u0, (p) => K.u1 - p[0], (p) => 5.8 - p[1], (p) => p[1] + 5.8],
    [[K.u0, -9], [K.u1, -9], [K.u1, 9], [K.u0, 9]]);
  const curbs = [rectRegion(BRIDGE_F, [K.u0, 80, -6, 6.5]), rectRegion(BRIDGE_F, [114, K.u1, -8, 5.8])];
  const walk = rectRegion(BRIDGE_F, [0, K.u1 + 4, -10, 6]);
  const lower = rectRegion(BRIDGE_F, [29, 44, -12.5, -9.5]);
  const ramp = rectRegion(RAIL_F, [-1, 28, 11, 26.5]);
  const stairs = rectRegion(BRIDGE_F, [82, 94, -13, -9]);
  const rail = rectRegion(RAIL_F, [K.rail[0], K.rail[1], -14, 12]);
  const plat = rectRegion(RAIL_F, [0, 190, -14, 12]);
  const onPlat = [rectRegion(RAIL_F, [27.5, 60, 6, 12]), rectRegion(RAIL_F, [31, 60, -14, -9])];
  const holes = patches ? [rectRegion(RAIL_F, APRON.s), rectRegion(RAIL_F, APRON.n)] : [];
  const P0 = patches?.[0], core = patches?.[1] || P0;
  const bb = P0 ? [P0.minX, P0.minZ, P0.maxX, P0.maxZ] : [RO[0] - 250, RO[1] - 250, RO[0] + 250, RO[1] + 250];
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
  // Preserve paint order: flush kept runs between edited triangles.
  const chunks = [];
  let run = 0;
  const flush = (end) => {
    if (end > run) chunks.push(ground.subarray(run, end));
    if (out.length) { chunks.push(Float32Array.from(out)); out.length = 0; }
  };
  for (let i = 0; i < ground.length; i += 36) {
    const x0 = Math.min(ground[i], ground[i + 12], ground[i + 24]), x1 = Math.max(ground[i], ground[i + 12], ground[i + 24]);
    const z0 = Math.min(ground[i + 2], ground[i + 14], ground[i + 26]), z1 = Math.max(ground[i + 2], ground[i + 14], ground[i + 26]);
    if (x1 < bb[0] || x0 > bb[2] || z1 < bb[1] || z0 > bb[3]) continue;
    const m = Math.round(ground[i + 8]);
    const regs = [...holes];
    if (m === 28) regs.push(road);
    else if (m === 29) regs.push(...curbs);
    else if (PATH_MATS.has(m)) regs.push(walk, stairs, lower, ramp, ...onPlat);
    else if (m === 22) regs.push(rail);
    else if (m === 9) regs.push(plat);
    const act = regs.filter((R) => hits(R, x0, z0, x1, z1));
    const drape = !!patches && Math.max(x1 - x0, z1 - z0) > maxEdge && x1 > core.minX && x0 < core.maxX && z1 > core.minZ && z0 < core.maxZ;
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

// ---- geometry --------------------------------------------------------------

/** Builder bound to one frame that writes into shared arrays. */
export function kit(B, F) {
  const use = (fn) => (...a) => { B.F = F; return B[fn](...a); };
  const k = { F, quad: use("quad"), hexa: use("hexa"), box: use("box"), post: use("post"), beam: use("beam"), cyl: use("cyl") };
  /** Prism over four plan corners with per-corner bottom and top heights. */
  k.slab = (P, lo, hi, m, o) => k.hexa(P.map((p, i) => [p[0], p[1], lo[i] ?? lo]), P.map((p, i) => [p[0], p[1], hi[i] ?? hi]), m, o);
  k.flat = (P, ys, m, uvs) => k.quad(...P.map((p, i) => [p[0], p[1], ys[i] ?? ys]), m, null, uvs);
  /** Thin member between two 3D points, drawn as two crossed strips. */
  k.bar = (a, b, r, m) => {
    const du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv);
    const [nu, nv] = l > 1e-3 ? [(-dv / l) * r, (du / l) * r] : [r, 0];
    k.quad([a[0] - nu, a[1] - nv, a[2]], [b[0] - nu, b[1] - nv, b[2]], [b[0] + nu, b[1] + nv, b[2]], [a[0] + nu, a[1] + nv, a[2]], m);
    if (l > 1e-3) k.quad([a[0], a[1], a[2] - r], [b[0], b[1], b[2] - r], [b[0], b[1], b[2] + r], [a[0], a[1], a[2] + r], m);
    else k.quad([a[0], a[1] - r, a[2]], [b[0], b[1] - r, b[2]], [b[0], b[1] + r, b[2]], [a[0], a[1] + r, a[2]], m);
  };
  return k;
}

export const steps = (a, b, d) => { const n = Math.max(1, Math.ceil(Math.abs(b - a) / d)); return Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n)); };
const mix2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const len2 = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Roadway cross-section: [v0, v1, material]. Strips share edges, so paint never z-fights. */
function lanes(surface, edge) {
  const w = 0.07, y = 0.065, c = 0.16;
  const cuts = [[-edge, w, M.white], [-c, y, M.yellow], [c, y, M.yellow], [edge, w, M.white]];
  const out = [];
  let v = -K.half;
  for (const [m, h, mat] of cuts) { out.push([v, m - h, surface], [m - h, m + h, mat]); v = m + h; }
  out.push([v, K.half, surface]);
  return out;
}

/**
 * Append the station to a Builder from site.js and to the ground layer array.
 * `text(c, f, y, s, size, w, m)` letters a sign in the rail frame.
 */
export function buildStation(B, ground, grid, detail = true, text = null) {
  if (!grid?.heights) return;
  const { Y } = levelsOf(grid);
  const graded = !!grid.station;
  const seg = detail ? 4 : 8;
  const G = (F, u, v) => meshHeight(grid, ...F.w(u, v));
  const F0 = (t, o) => (graded ? floorY(t) : G(RAIL_F, t, o));
  const R0 = (t, o) => (graded ? railY(t) : G(RAIL_F, t, o));

  // Ground layer quad in frame F. `h(u, v)` overrides the terrain height.
  const paint = (F, P, m, h = null, uvs = null) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [u, v] = P[i], [x, z] = F.w(u, v);
      const n = h ? [0, 1, 0] : normalAt(grid, x, z);
      const uv = uvs ? uvs[i] : [u, v];
      ground.push(x, h ? h(u, v) : meshHeight(grid, x, z), z, n[0], n[1], n[2], uv[0], uv[1], m, 0, 0, 0);
    }
  };
  const paintRect = (F, a0, a1, b0, b1, m, h, uv, d = seg) => {
    const A = steps(a0, a1, d), C_ = steps(b0, b1, h ? 50 : d);
    for (let i = 1; i < A.length; i++) for (let j = 1; j < C_.length; j++) {
      const P = [[A[i - 1], C_[j - 1]], [A[i], C_[j - 1]], [A[i], C_[j]], [A[i - 1], C_[j]]];
      paint(F, P, m, h, uv && P.map(uv));
    }
  };
  const paintLine = (F, P, hw, m) => {
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], l = len2(a, b) || 1, nu = (-(b[1] - a[1]) / l) * hw, nv = ((b[0] - a[0]) / l) * hw;
      const S = steps(0, 1, (detail ? 2.5 : 5) / l);
      for (let j = 1; j < S.length; j++) {
        const p = mix2(a, b, S[j - 1]), q = mix2(a, b, S[j]);
        paint(F, [[p[0] - nu, p[1] - nv], [q[0] - nu, q[1] - nv], [q[0] + nu, q[1] + nv], [p[0] + nu, p[1] + nv]], m, null,
          [[-hw, S[j - 1] * l], [-hw, S[j] * l], [hw, S[j] * l], [hw, S[j - 1] * l]]);
      }
    }
  };

  const road = kit(B, ROAD_F), br = kit(B, BRIDGE_F), rl = kit(B, RAIL_F);

  // ---- fences and rails
  const chain = (k, a, b, ya, yb, h, m = M.iron) => {
    const l = len2(a, b);
    if (l < 0.3) return;
    const at = (t, z) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(ya, yb, t) + z];
    k.bar(at(0, h), at(1, h), 0.035, m);
    k.bar(at(0, 0.08), at(1, 0.08), 0.025, m);
    for (const t of steps(0, 1, (detail ? 3 : 6) / l)) k.bar(at(t, 0), at(t, h + 0.05), 0.045, m);
    if (!detail) { k.bar(at(0, h / 2), at(1, h / 2), 0.02, m); return; }
    const n = Math.max(1, Math.round(l / 0.9));
    for (let i = 0; i < n; i++) {
      k.bar(at(i / n, 0.08), at((i + 1) / n, h), 0.012, m);
      k.bar(at(i / n, h), at((i + 1) / n, 0.08), 0.012, m);
    }
  };
  const picket = (k, a, b, ya, yb, h, m, pitch = 0.22) => {
    const l = len2(a, b);
    if (l < 0.2) return;
    const at = (t, z) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(ya, yb, t) + z];
    k.bar(at(0, h), at(1, h), 0.04, m);
    k.bar(at(0, 0.12), at(1, 0.12), 0.03, m);
    const du = ((b[0] - a[0]) / l) * 0.022, dv = ((b[1] - a[1]) / l) * 0.022;
    for (const t of steps(0, 1, (detail ? pitch : 1.2) / l)) {
      const [u, v, y] = at(t, 0.1);
      k.quad([u - du, v - dv, y], [u + du, v + dv, y], [u + du, v + dv, y + h - 0.1], [u - du, v - dv, y + h - 0.1], m);
    }
    for (const t of steps(0, 1, 2.5 / l)) k.bar(at(t, -0.05), at(t, h + 0.04), 0.045, m);
  };
  const handrail = (k, a, b, ya, yb, m = M.metal, h = 1.05) => {
    const l = len2(a, b);
    if (l < 0.2) return;
    const at = (t, z) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(ya, yb, t) + z];
    for (const z of detail ? [h, h * 0.66, h * 0.33] : [h, h * 0.5]) k.bar(at(0, z), at(1, z), 0.035, m);
    for (const t of steps(0, 1, 2.2 / l)) k.bar(at(t, 0), at(t, h), 0.04, m);
  };

  // ---- roadway
  const EDGE = 3.7;
  const groundY = (u, v) => {
    // Ease from the true terrain at the outer ends onto the deck profile.
    const e = smooth(Math.min(u - K.u0, K.u1 - u) / 10);
    return e >= 1 ? Y(u) : lerp(G(ROAD_F, u, v), Y(u), e);
  };
  // The whole graded stretch is solid, so its depth matches the terrain at the
  // flush outer ends. Ground layers run on beneath those ends.
  for (const [a, b] of [[K.u0 - 0.5, K.u0 + 6], [K.u1 - 6, K.u1 + 0.5]]) {
    paintRect(ROAD_F, a, b, -5.5, 5.5, M.curb, groundY, null, 3);
    for (const [v0, v1, m] of lanes(M.asphalt, EDGE)) paintRect(ROAD_F, a, b, v0, v1, m, groundY, null, 3);
  }
  paintLine(ROAD_F, [[K.u1 - 3, -6.45], [K.u1 + 1, -6.45], [166, -6.8]], 1.3, M.pave);
  paintLine(ROAD_F, [[3, -6.45], [-1, -6.2]], 1.2, M.pave);

  // Solid deck. Stations are functions of v so the joints follow the skew.
  const sq = (u) => () => u;
  const sk = (o) => (v) => uAt(o, v + centreSW(80));
  const [oS, oN] = K.abut;
  const quadUV = (fa, fb, v0, v1) => [[fa(v0), v0], [fb(v0), v0], [fb(v1), v1], [fa(v1), v1]];
  const between = (fa, fb, t) => (v) => lerp(fa(v), fb(v), t);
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
  const J = 0.18;
  // Flush walk and verge on the approaches, with skirts down to the terrain.
  // Grassed shoulder from the solid edge down into the terrain.
  const shoulder = (a, b, edge) => {
    const out = edge + Math.sign(edge) * 2.2, S = steps(a, b, seg);
    const lo = (u) => Math.min(G(ROAD_F, u, out), groundY(u, edge)) - 0.12;
    for (let i = 1; i < S.length; i++) {
      const p = S[i - 1], q = S[i];
      road.quad([p, edge, groundY(p, edge)], [q, edge, groundY(q, edge)], [q, out, lo(q)], [p, out, lo(p)], M.grass);
    }
  };
  const strip = (a, b, v0, v1, m) => {
    const S = steps(a, b, seg);
    for (let i = 1; i < S.length; i++) {
      const P = quadUV(sq(S[i - 1]), sq(S[i]), v0, v1);
      road.flat(P, P.map((p) => groundY(p[0], p[1])), m);
    }
  };
  strip(0, K.j0, K.vSE, -K.half, M.pave);
  strip(K.j1, K.u1, K.vSE, -K.half, M.pave);
  strip(K.u0, 0, -5.5, -K.half, M.curb);
  shoulder(K.u0, 0, -5.5);
  shoulder(0, 20, K.vSE);
  shoulder(uAt(oN - RETURN - 10, K.vSE), K.u1 - 1, K.vSE);
  shoulder(K.u0, uAt(oS + 6, K.vNW), K.vNW);
  shoulder(uAt(oN - RETURN - 10, K.vNW), K.u1, K.vNW);
  for (const [a, b] of [[K.u0, K.j0], [K.j1, K.u1]]) strip(a, b, K.half, K.vNW, M.curb);
  surface(sq(K.u0), sk(oS + J), M.asphalt);
  surface(sk(oS + J), sk(oS), M.granite);
  surface(sk(oS), sk(oN), M.deck);
  surface(sk(oN), sk(oN - J), M.granite);
  surface(sk(oN - J), sq(K.u1), M.asphalt);

  const SLAB = 0.35;
  const body = (fa, fb, v0, v1, lo, hi, m, o) => {
    const P = quadUV(fa, fb, v0, v1);
    road.slab(P, P.map((p) => Y(p[0]) + lo), P.map((p) => Y(p[0]) + hi), m, o);
  };
  // Open-topped shell: the tiled roadway is its lid.
  const shell = (fa, fb, lo, bottom) => {
    const P = quadUV(fa, fb, K.vSE, K.vNW);
    const L = P.map((p) => [p[0], p[1], Y(p[0]) + lo]), H = P.map((p) => [p[0], p[1], Y(p[0])]);
    const mid = [(P[0][0] + P[2][0]) / 2, -1, Y(P[0][0]) + lo / 2];
    for (const i of [0, 2]) road.quad(L[i], L[i + 1], H[i + 1], H[i], M.concrete, mid);
    if (bottom) road.quad(...L, M.soffit, mid);
  };
  const run = (fa, fb, fn, d = seg) => {
    const S = steps(0, 1, d / Math.max(1, fb(-1) - fa(-1)));
    for (let i = 1; i < S.length; i++) fn(between(fa, fb, S[i - 1]), between(fa, fb, S[i]));
  };
  // Deck slab under the roadway, and the raised walk.
  run(sk(oS), sk(oN), (a, b) => shell(a, b, -SLAB, true), 12);
  for (const [a, b] of [[sq(K.j0), sk(oS)], [sk(oN), sq(K.j1)]]) run(a, b, (p, q) => shell(p, q, -1.6, false));
  run(sq(K.j0), sq(K.j1), (a, b) => body(a, b, K.vSE, -K.half, -0.03, LIFT, M.concrete, { top: M.pave }), 6);
  run(sq(K.j0), sq(K.j1), (a, b) => body(a, b, K.half, K.vNW, -0.03, 0.02, M.concrete), 12);

  // Seven steel girders with cross frames.
  const gv = Array.from({ length: 7 }, (_, i) => lerp(K.vSE + 0.9, K.vNW - 0.9, i / 6));
  for (const v of gv) {
    body(sk(oS + 0.5), sk(oN - 0.5), v - 0.06, v + 0.06, -K.depth + 0.06, -SLAB, M.wood);
    body(sk(oS + 0.5), sk(oN - 0.5), v - 0.25, v + 0.25, -K.depth, -K.depth + 0.07, M.wood, { bottom: true });
  }
  if (detail) {
    for (const [a, b] of [[oS, K.pier], [K.pier, oN]]) for (let i = 1; i < 5; i++) {
      const o = lerp(a, b, i / 5);
      body(sk(o + 0.05), sk(o - 0.05), gv[0], gv[6], -K.depth + 0.25, -SLAB - 0.2, M.wood, { bottom: true });
    }
  }

  // Abutments with wing walls, and the three-column pier.
  const under = DECK - K.depth;
  const base = (o) => F0(b2r(uAt(o, 0), 0)[0], o) - 1.5;
  const wall = (o0, o1, v0, v1, lo, hi, m = M.concrete) => road.slab(quadUV(sk(o0), sk(o1), v0, v1), lo, hi, m, { bottom: true });
  wall(oS + 7, oS, K.vSE - 0.3, K.vNW + 0.4, base(oS), under);
  wall(oS + 7, oS + 0.8, K.vSE - 0.3, K.vNW + 0.4, under, DECK - 0.05);
  wall(oN, oN - 7, K.vSE - 0.4, K.vNW + 0.4, base(oN), under);
  wall(oN - 0.8, oN - 7, K.vSE - 0.4, K.vNW + 0.4, under, DECK - 0.05);
  const wing = (o, v0, v1, top0, top1) => {
    const t0 = b2r(uAt(o, v0), v0)[0], t1 = b2r(uAt(o, v1), v1)[0], lo = base(o);
    rl.beam([t0, o], [t1, o], 0.35, lo, top0, lo, top1, M.concrete);
  };
  wing(oS + 0.4, K.vNW, K.vNW + 7, DECK + 0.3, base(oS) + 2.2);
  for (const v of [K.vNW + 0.1, K.vSE - 0.1]) {
    const a = uAt(oN - 0.5, v), b = uAt(oN - RETURN - 6, v), c = uAt(oN - RETURN - 14, v);
    road.beam([a, v], [b, v], 0.28, base(oN), Y(a) + 0.25, base(oN), Y(b) + 0.25, M.concrete);
    road.beam([b, v], [c, v], 0.28, base(oN), Y(b) + 0.25, base(oN), Y(c) - 0.1, M.concrete);
  }
  // Retaining wall under the southwest walk, behind the stair.
  {
    const a = 20, b = uAt(oS + 1, K.vSE);
    br.beam([a, K.vSE + 0.15], [b, K.vSE + 0.15], 0.2, SW_FOOT_Y - 2.5, Y(a) - 0.02, SW_FOOT_Y - 2.5, DECK - 0.02, M.concrete);
  }
  {
    const t = b2r(uAt(K.pier, -1), -1)[0], lo = F0(t, K.pier) - 0.5;
    rl.box(t - 8, K.pier - 0.75, t + 8, K.pier + 0.75, under - 1.3, under, M.concrete, { bottom: true });
    for (const d of [-5.2, 0, 5.2]) rl.cyl(t + d, K.pier, 0.6, 0.6, lo, under - 1.3, M.concrete, detail ? 14 : 8, false);
    if (detail) for (const d of [-2.6, 2.6]) rl.box(t + d - 0.3, K.pier - 0.85, t + d + 0.3, K.pier - 0.75, under - 0.9, under - 0.6, M.lamp);
  }

  // Jersey barriers.
  const jersey = (a, b, v, y0 = 0, h = 0.85) => {
    const S = steps(a, b, 8);
    for (let i = 1; i < S.length; i++) {
      const p = S[i - 1], q = S[i], ya = groundY(p, v) + y0, yb = groundY(q, v) + y0;
      const ring = (hw, z) => [[p, v - hw, ya + z], [q, v - hw, yb + z], [q, v + hw, yb + z], [p, v + hw, ya + z]];
      road.hexa(ring(0.3, -0.1), ring(0.2, 0.28), M.lime);
      road.hexa(ring(0.2, 0.28), ring(0.12, h), M.lime);
    }
  };
  const guard = (a, b, v) => {
    const S = steps(a, b, 6);
    for (let i = 1; i < S.length; i++) {
      const p = S[i - 1], q = S[i], ya = groundY(p, v), yb = groundY(q, v);
      road.beam([p, v], [q, v], 0.2, ya - 0.3, ya + 0.15, yb - 0.3, yb + 0.15, M.concrete);
      road.beam([p, v], [q, v], 0.05, ya + 0.5, ya + 0.82, yb + 0.5, yb + 0.82, M.metal, { bottom: true });
      if (detail) for (const u of [p + 1, p + 4]) if (u < q) road.post(u, v, 0.07, groundY(u, v), groundY(u, v) + 0.78, M.metal);
    }
  };
  const vN = K.half + 0.3, vI = -K.half - 0.3, vO = K.vSE + 0.15;
  const nS = uAt(oS, vN), nN = uAt(oN, vN), iS = uAt(oS, vI), iN = uAt(oN, vI), oA = uAt(oS, vO), oB = uAt(oN, vO);
  jersey(nS - 30, nN + 1, vN);
  guard(nN + 1, K.u1 - 8, vN);
  jersey(iS - 2, iN + 1, vI);
  guard(4, iS - 2, vI);
  guard(iN + 1, K.u1 - 8, vI);

  // Outer parapet on the walk side, open at both stairs.
  const gaps = [K.sw.top, K.ne.top];
  const spans = [[oA - 1, gaps[0] - RUN], [gaps[0] + RUN, gaps[1] - RUN], [gaps[1] + RUN, oB + 1]];
  for (const [a, b] of spans) road.beam([a, vO], [b, vO], 0.15, DECK, TOP + 0.6, DECK, TOP + 0.6, M.lime);

  // Solid screens over the tracks, chain-link elsewhere.
  const screen = (a, b, v, y0) => {
    const h = 1.25, r = 0.5;
    road.box(a + r, v - 0.04, b - r, v + 0.04, y0, y0 + h, M.taupe);
    for (const [e, d] of [[a, 1], [b, -1]]) {
      const P = (z, s) => [[e + d * s, v - 0.04, z], [e + d * r, v - 0.04, z], [e + d * r, v + 0.04, z], [e + d * s, v + 0.04, z]];
      road.hexa(P(y0, 0), P(y0 + h - r, 0), M.taupe);
      road.hexa(P(y0 + h - r, 0), P(y0 + h - 0.15, 0.15), M.taupe);
      road.hexa(P(y0 + h - 0.15, 0.15), P(y0 + h, r - 0.01), M.taupe);
    }
    if (detail) for (const u of steps(a + r, b - r, 3)) {
      road.post(u, v, 0.07, y0, y0 + h + 0.03, M.iron);
    }
    if (detail) for (let u = a + 5; u < b - 3; u += 9) road.box(u - 0.3, v - 0.07, u + 0.3, v + 0.07, y0 + 0.45, y0 + 0.9, M.snow);
  };
  const fence = (a, b, v, lift, h) => {
    const S = steps(a, b, 9);
    for (let i = 1; i < S.length; i++) chain(road, [S[i - 1], v], [S[i], v], groundY(S[i - 1], v) + lift, groundY(S[i], v) + lift, h);
  };
  const sN0 = nS, sN1 = uAt(K.pier + 1, vN), sO0 = Math.max(oA, gaps[0] + RUN + 0.2), sO1 = uAt(K.pier + 1, vO);
  screen(sN0, sN1, vN, DECK + 0.85);
  screen(sO0, sO1, vO, TOP + 0.6);
  fence(nS - 30, sN0, vN, 0.85, 1.6);
  fence(sN1, nN + 1, vN, 0.85, 1.6);
  fence(sO1, gaps[1] - RUN, vO, LIFT + 0.6, 1.7);
  fence(gaps[1] + RUN, oB + 1, vO, LIFT + 0.6, 1.7);
  fence(6, gaps[0] - RUN, vO - 0.1, 0, 1.9);
  fence(oB + 1, K.u1 - 10, vO - 0.1, 0, 1.9);

  // ---- stairs off the deck
  const flight = (a, b, v, hw, ya, yb, solid) => {
    const n = Math.max(2, Math.round(Math.abs(ya - yb) / (detail ? 0.18 : 0.36)));
    for (let i = 0; i < n; i++) {
      const p = lerp(a, b, i / n), q = lerp(a, b, (i + 1) / n), y = lerp(ya, yb, (i + 0.5) / n);
      br.box(Math.min(p, q), v - hw, Math.max(p, q), v + hw, solid ? yb - 3 : y - 0.4, y, M.stone, { bottom: !solid });
    }
  };
  {
    const { top, foot, v } = K.sw, fy = swFoot(grid);
    br.box(top - RUN, v - 1, top + RUN, K.vSE, fy - 3, TOP, M.concrete, { top: M.pave });
    flight(top - RUN, foot, v, 1, TOP, fy, true);
    handrail(br, [top - RUN, v - 1], [foot, v - 1], TOP, fy);
    handrail(br, [top + RUN, K.vSE], [top + RUN, v - 1], TOP, TOP);
    handrail(br, [top + RUN, v - 1], [top - RUN, v - 1], TOP, TOP);
    handrail(br, [top - RUN, v + 0.95], [foot, v + 0.95], TOP, fy, M.metal, 0.95);
  }
  {
    const { top, mid, v1, v2 } = K.ne, fy = neFoot(grid), my = (TOP + fy) / 2, hw = 1;
    const a = top - RUN, b = mid + RUN;
    br.box(a, v1 - hw, top + RUN, K.vSE, TOP - 0.3, TOP, M.concrete, { top: M.pave, bottom: true });
    br.box(mid - RUN, v2 - hw, b, v1 + hw, my - 0.3, my, M.concrete, { top: M.pave, bottom: true });
    flight(a, b, v1, hw, TOP, my, false);
    flight(b, a, v2, hw, my, fy, false);
    for (const [u, v, y] of [[mid - RUN + 0.15, v2 - hw + 0.15, my], [mid - RUN + 0.15, v1 + hw - 0.15, my], [b, v2 - hw + 0.15, my], [top + RUN - 0.15, v1 - hw + 0.15, TOP], [a, v1 - hw + 0.15, TOP]]) {
      br.post(u, v, 0.15, fy - 0.5, y - 0.3, M.concrete);
    }
    handrail(br, [top + RUN, K.vSE], [top + RUN, v1 - hw], TOP, TOP);
    handrail(br, [top + RUN, v1 - hw], [a, v1 - hw], TOP, TOP);
    for (const s of [-1, 1]) {
      handrail(br, [a, v1 + s * hw], [b, v1 + s * hw], TOP, my);
      handrail(br, [b, v2 + s * hw], [a, v2 + s * hw], my, fy);
    }
    handrail(br, [b, v1 + hw], [mid - RUN, v1 + hw], my, my);
    handrail(br, [mid - RUN, v1 + hw], [mid - RUN, v2 - hw], my, my);
    handrail(br, [mid - RUN, v2 - hw], [b, v2 - hw], my, my);
    paintLine(BRIDGE_F, [[a, v2], [top + 1, v2], [101.5, -15.5]], 1.1, M.pave);
  }

  // ---- lamps
  const boxLamp = (k, u, v, y, du, dv, h = 8) => {
    k.post(u, v, 0.09, y - 0.5, y + h, M.iron);
    k.bar([u, v, y + h - 0.1], [u + du, v + dv, y + h - 0.1], 0.05, M.iron);
    k.box(u + du - 0.3, v + dv - 0.3, u + du + 0.3, v + dv + 0.3, y + h - 0.3, y + h - 0.05, M.iron, { bottom: true });
    k.flat([[u + du - 0.25, v + dv - 0.25], [u + du + 0.25, v + dv - 0.25], [u + du + 0.25, v + dv + 0.25], [u + du - 0.25, v + dv + 0.25]], y + h - 0.33, M.lamp);
  };
  const goose = (u, v, y, arms = [1, -1], h = 4.2) => {
    rl.post(u, v, 0.06, y - 0.3, y + h, M.iron);
    rl.post(u, v, 0.11, y - 0.3, y + 0.7, M.iron);
    for (const s of arms) {
      const P = [[0, 0], [0.15, 0.35], [0.45, 0.5], [0.75, 0.35], [0.85, 0.1]].map(([d, z]) => [u, v + s * d, y + h + z]);
      for (let i = 1; i < P.length; i++) rl.bar(P[i - 1], P[i], 0.03, M.iron);
      const e = v + s * 0.85;
      rl.cyl(u, e, 0.3, 0.06, y + h - 0.2, y + h + 0.12, M.iron, detail ? 8 : 4, false);
      rl.cyl(u, e, 0.12, 0.12, y + h - 0.32, y + h - 0.15, M.lamp, 4);
    }
  };
  boxLamp(br, K.sw.top + 0.8, K.sw.v - 0.8, TOP, 0, 2.2);
  boxLamp(road, 12, K.vSE - 0.6, groundY(12, K.vSE), 0, 1.8);
  boxLamp(road, 144, K.vSE - 0.6, groundY(144, K.vSE), 0, 1.8);
  boxLamp(rl, 40, -42.8, G(RAIL_F, 40, -42.8), 0, 1.6);
  boxLamp(rl, -4, -28, G(RAIL_F, -4, -28), 0, -1.6);

  // ---- track bed
  const bedH = graded ? (t) => railY(t) : null;
  paintRect(RAIL_F, K.rail[0], K.rail[1], -9.4, 6.3, M.bed, bedH, null, 10);
  for (const o of K.tracks) {
    paintRect(RAIL_F, K.rail[0] - 0.5, K.rail[1] + 0.5, o - 1.85, o + 1.85, M.rail, bedH, ([t, w]) => [w - o, t], 10);
    const S = steps(-60, 190, 25);
    for (const s of [-0.72, 0.72]) for (let i = 1; i < S.length; i++) {
      const a = S[i - 1], b = S[i], ya = R0(a, o), yb = R0(b, o);
      rl.beam([a, o + s], [b, o + s], 0.04, ya - 0.05, ya + 0.13, yb - 0.05, yb + 0.13, M.rust, { top: M.metal });
    }
  }
  // Timber crossings to the inner tracks.
  for (const [t, o] of [[30, 4.1], [44, 4.1], [36, -7.15]]) {
    const y = R0(t, o);
    for (const [a, b] of [[-1.5, -0.8], [-0.64, 0.64], [0.8, 1.5]]) rl.box(t - 2.5, o + a, t + 2.5, o + b, y - 0.1, y + 0.15, M.taupe);
  }

  // Intertrack fence.
  {
    const o = (K.tracks[1] + K.tracks[2]) / 2, S = steps(-10, 185, 15);
    for (let i = 1; i < S.length; i++) chain(rl, [S[i - 1], o], [S[i], o], R0(S[i - 1], o), R0(S[i], o), 1.4, M.rust);
    if (detail) for (let t = 20; t < 180; t += 30) rl.box(t - 0.3, o - 0.05, t + 0.3, o + 0.05, R0(t, o) + 0.7, R0(t, o) + 1.15, M.snow);
  }

  // Catenary portals and contact wires.
  const portals = [-95, -35, 21, 100, 170];
  const wire = (t) => R0(t, 0) + (t >= -14 && t <= 21 ? 4.75 : 5.8);
  for (const t of portals) {
    const y = R0(t, 0), top = y + 8.5;
    const oa = t > 14 && t < 180 ? -12.0 : -10.2, ob = t > 8 && t < 110 ? 10.2 : 7.0;
    for (const o of [oa, ob]) rl.post(t, o, 0.18, y - 0.5, top + 0.6, M.rust);
    rl.beam([t, oa], [t, ob], 0.15, top - 0.2, top + 0.2, top - 0.2, top + 0.2, M.rust, { bottom: true });
    rl.bar([t, oa, top - 1.2], [t, ob, top - 1.2], 0.07, M.rust);
    if (detail) for (const o of K.tracks) rl.bar([t, o, top - 1.2], [t, o, wire(t)], 0.04, M.iron);
  }
  if (detail) {
    const W = [-95, -35, -14, 16, 21, 40, 100, 170];
    for (const o of K.tracks) for (let i = 1; i < W.length; i++) rl.bar([W[i - 1], o, wire(W[i - 1])], [W[i], o, wire(W[i])], 0.025, M.iron);
  }

  // ---- platforms
  const flH = graded ? (t) => floorY(t) : null;
  const platform = (t0, t1, edge, back, brick) => {
    const s = Math.sign(back - edge), e2 = edge + s * 0.6;
    const lo = Math.min(e2, back), hi = Math.max(e2, back);
    paintRect(RAIL_F, t0, t1, Math.min(edge, e2), Math.max(edge, e2), M.yellow, flH, null, 10);
    for (const [a, b, m] of [[t0, brick[0], M.asphalt], [brick[0], brick[1], M.herring], [brick[1], t1, M.asphalt]]) if (b > a) paintRect(RAIL_F, a, b, lo, hi, m, flH, null, 10);
    const S = steps(t0, t1, 20);
    for (let i = 1; i < S.length; i++) {
      const a = S[i - 1], b = S[i];
      rl.quad([a, edge, R0(a, edge) - 0.1], [b, edge, R0(b, edge) - 0.1], [b, edge, F0(b, edge)], [a, edge, F0(a, edge)], M.concrete, [a, back, F0(a, edge)]);
    }
  };
  platform(8, 108, 5.7, 11.6, [22, 57]);
  platform(14, 179, -8.75, -13.6, [14, 56]);
  // Paved forecourts around the station building and stair heads.
  paintRect(RAIL_F, 24, 31.5, -28, -13.6, M.pave, flH, null, 10);
  paintRect(RAIL_F, 48.5, 60, -21, -13.6, M.pave, flH, null, 10);
  paintRect(RAIL_F, 31, 49, -15, -13.6, M.herring, flH, null, 10);
  paintRect(RAIL_F, 56, 61, 11.6, 17.6, M.pave, flH, null, 10);
  paintRect(RAIL_F, 122, 127, -21, -13.6, M.pave, flH, null, 10);
  paintLine(BRIDGE_F, [[K.sw.foot + 0.5, K.sw.v], [38.5, -10.8], [30.8, -10.8], [28, -10.7]], 1.1, M.pave);
  paintLine(BRIDGE_F, [[38.5, -10.8], [56.4, -27.3], [62.6, -29.0], [66.5, -32.5]], 1.2, M.pave);

  // ---- canopies
  const gable = (t0, t1, o0, o1, y, rise) => {
    const m = (o0 + o1) / 2;
    for (const o of [o0, o1]) {
      const P = [[t0, o, y], [t1, o, y], [t1, m, y + rise], [t0, m, y + rise]];
      rl.quad(...P, M.roof);
      rl.quad(...P.map(([a, b, c]) => [a, b, c - 0.12]), M.cream, [(t0 + t1) / 2, (o + m) / 2, y + 5]);
      rl.quad(P[0], P[1], [t1, o, y - 0.16], [t0, o, y - 0.16], M.iron, [t0, m, y]);
      for (const t of [t0, t1]) rl.quad([t, o, y + 0.02], [t, m, y + rise + 0.02], [t, m, y + rise - 0.2], [t, o, y - 0.2], M.iron, [(t0 + t1) / 2, m, y]);
    }
  };
  const bracket = (t, o, y, d) => {
    rl.bar([t, o, y], [t, o + d, y], 0.07, M.iron);
    if (!detail) return;
    rl.bar([t, o, y - 0.9], [t, o + d * 0.25, y - 0.35], 0.05, M.iron);
    rl.bar([t, o + d * 0.25, y - 0.35], [t, o + d * 0.65, y - 0.02], 0.05, M.iron);
  };
  const bench = (t, o, y, face) => {
    rl.box(t - 0.9, o - 0.22, t + 0.9, o + 0.22, y + 0.4, y + 0.47, M.wood, { bottom: true });
    rl.box(t - 0.9, o - face * 0.22 - 0.03, t + 0.9, o - face * 0.22 + 0.03, y + 0.5, y + 0.9, M.wood);
    for (const d of [-0.75, 0.75]) rl.box(t + d - 0.04, o - 0.2, t + d + 0.04, o + 0.2, y, y + 0.4, M.iron);
  };
  const sign = (t, o, y, f) => {
    const r = [-f[1], f[0]], w = 1.3;
    rl.beam([t - r[0] * w, o - r[1] * w], [t + r[0] * w, o + r[1] * w], 0.04, y - 0.25, y + 0.25, y - 0.25, y + 0.25, M.black, { bottom: true });
    if (text && detail) for (const s of [1, -1]) text([t + f[0] * 0.07 * s, o + f[1] * 0.07 * s], [f[0] * s, f[1] * s], y, "VILLANOVA", 0.24, 0.17, M.snow);
  };
  {
    // North (westbound): one central row of posts.
    const t0 = 28, t1 = 54, o = -11.9, y = F0(41, o), eave = y + 3.0;
    gable(t0, t1, -13.5, -10.3, eave, 1.1);
    for (const t of steps(t0 + 1.5, t1 - 1.5, 5)) {
      rl.post(t, o, 0.11, y - 0.2, eave + 1.0, M.iron);
      rl.post(t, o, 0.14, y - 0.2, y + 0.9, M.snow);
      bracket(t, o, eave, 1.45); bracket(t, o, eave, -1.45);
    }
    for (const t of [33, 42, 49]) bench(t, o - 0.5, y, 1);
    for (const t of [36, 46]) rl.box(t - 0.4, o - 0.1, t + 0.4, o + 0.1, eave - 0.3, eave - 0.2, M.lamp, { bottom: true });
    sign(t0 + 1.2, o, y + 2.4, [1, 0]);
  }
  {
    // South (eastbound): back wall and a waiting room at the east end.
    const t0 = 28, t1 = 55, o0 = 7.6, o1 = 12.2, y = F0(41, 10), eave = y + 3.0, back = 11.7, front = 9.7;
    gable(t0, t1, o0, o1, eave, 1.3);
    rl.box(t0 + 4, back, t1 - 0.8, back + 0.2, y - 0.3, eave + 0.3, M.cream);
    for (const t of steps(t0 + 1, 47, 4.5)) {
      rl.post(t, front, 0.1, y - 0.2, eave + 0.9, M.iron);
      bracket(t, front, eave, -1.9);
      rl.bar([t, front, eave], [t, back, eave], 0.07, M.iron);
    }
    rl.box(47, front, t1 - 0.8, back, y - 0.3, eave + 0.9, M.cream);
    for (const t of [48.4, 50.6, 52.8]) rl.box(t - 0.8, front - 0.05, t + 0.8, front, y + 0.9, y + 2.4, M.glass);
    rl.box(46.95, front + 0.4, 47, back - 0.4, y + 0.9, y + 2.4, M.glass);
    for (const t of [35, 40, 45]) bench(t, back - 0.4, y, -1);
    for (const t of [35, 43]) rl.box(t - 0.4, 10.6, t + 0.4, 10.8, eave - 0.3, eave - 0.2, M.lamp, { bottom: true });
    sign(t0 + 1.2, 10.7, y + 2.5, [1, 0]);
    // Low wall behind the platform.
    rl.beam([12, 12.4], [24, 12.4], 0.2, y - 1, y + 0.6, y - 1, y + 0.6, M.concrete);
  }

  // ---- tunnel wells, stairs and ramps
  if (graded) for (const key of ["s", "n"]) {
    const q = TR[key], A_ = APRON[key], holes = [q.well, q.stair, q.ramp];
    const top = (t) => floorY(t);
    const pad = key === "s" ? [A_[0] - 2.4, A_[1] + 2.4, 11.6, A_[3] + 0.6] : [A_[0] - 2.4, A_[1] + 2.4, A_[2] - 0.9, -13.6];
    paintRect(RAIL_F, ...pad, M.pave, flH, null, 10);
    paintRect(RAIL_F, ...A_, M.pave, flH, null, 10);
    if (key === "s") paintRect(RAIL_F, 108, A_[1] + 2.4, A_[2] - 0.6, 11.6, M.pave, flH, null, 10);
    // Apron slab around the openings.
    const ts = [...new Set([A_[0], A_[1], ...holes.flatMap((h) => [h[0], h[1]])])].sort((a, b) => a - b);
    const os = [...new Set([A_[2], A_[3], ...holes.flatMap((h) => [h[2], h[3]])])].sort((a, b) => a - b);
    for (let i = 1; i < ts.length; i++) for (let j = 1; j < os.length; j++) {
      const tm = (ts[i - 1] + ts[i]) / 2, om = (os[j - 1] + os[j]) / 2;
      if (holes.some((h) => inRect(h, tm, om))) continue;
      const S = steps(ts[i - 1], ts[i], 12);
      for (let k = 1; k < S.length; k++) {
        const P = [[S[k - 1], os[j - 1]], [S[k], os[j - 1]], [S[k], os[j]], [S[k - 1], os[j]]];
        rl.flat(P, P.map((p) => top(p[0])), M.pave);
      }
    }
    const floor = (a, b, o0, o1, dep) => {
      const S = steps(a, b, 12);
      for (let k = 1; k < S.length; k++) {
        const P = [[S[k - 1], o0], [S[k], o0], [S[k], o1], [S[k - 1], o1]];
        rl.flat(P, P.map((p) => top(p[0]) - dep(p[0])), M.slab);
      }
    };
    // Trench wall on the line a-b; `out` points away from the opening.
    const twall = (a, b, out, dep, rail = true) => {
      const S = steps(0, 1, 12 / Math.max(1, len2(a, b)));
      for (let k = 1; k < S.length; k++) {
        const p = mix2(a, b, S[k - 1]), r = mix2(a, b, S[k]);
        const ins = [p[0] + out[0], p[1] + out[1], top(p[0]) - 1];
        rl.quad([p[0], p[1], top(p[0]) - dep(p[0]) - 0.3], [r[0], r[1], top(r[0]) - dep(r[0]) - 0.3], [r[0], r[1], top(r[0])], [p[0], p[1], top(p[0])], M.field, ins);
        if (!rail) continue;
        const c = (z) => [z[0] + out[0] * 0.12, z[1] + out[1] * 0.12];
        rl.beam(c(p), c(r), 0.12, top(p[0]) - 0.1, top(p[0]) + 0.15, top(r[0]) - 0.1, top(r[0]) + 0.15, M.concrete);
        picket(rl, c(p), c(r), top(p[0]) + 0.15, top(r[0]) + 0.15, 1.0, M.blue);
      }
    };
    const full = () => DEPTH;
    const [w0, w1, wa, wb] = q.well, [s0, s1, sa, sb] = q.stair, [r0, r1, ra, rb] = q.ramp;
    const turn = rampTurn(q);
    const inner = q.inner > 0 ? [ra, q.split] : [q.split, rb], outer = q.inner > 0 ? [q.split, rb] : [ra, q.split];
    const dI = (t) => innerDepth(q, t), dO = (t) => outerDepth(q, t), dS = (t) => stairDepth(q, t);

    floor(w0, w1, wa, wb, full);
    floor(r0, turn, inner[0], inner[1], dI);
    floor(r0, turn, outer[0], outer[1], dO);
    floor(turn, r1, ra, rb, () => DEPTH / 2);
    const n = detail ? 16 : 8;
    for (let i = 0; i < n; i++) {
      const a = lerp(s0, s1, i / n), b = lerp(s0, s1, (i + 1) / n), y = top(a) - dS((a + b) / 2);
      rl.box(a, sa, b, sb, y - 0.5, y, M.stone);
    }
    twall([s0, sa], [s1, sa], [0, -1], dS);
    twall([s0, sb], [s1, sb], [0, 1], dS);
    for (const o of [sa + 0.12, sb - 0.12]) rl.bar([s0, o, top(s0) + 0.9], [s1, o, top(s1) - DEPTH + 0.9], 0.035, M.blue);

    twall([w0, wa], [w1, wa], [0, -1], full);
    twall([w0, wb], [w1, wb], [0, 1], full);
    if (sa - wa > 0.05) twall([w0, wa], [w0, sa], [-1, 0], full);
    if (wb - sb > 0.05) twall([w0, sb], [w0, wb], [-1, 0], full);
    // Wall between the well and the head of the outer ramp.
    twall([w1, outer[0]], [w1, outer[1]], [1, 0], full);
    if (key === "s") picket(rl, [w1 + 0.12, inner[0]], [w1 + 0.12, inner[1]], top(w1), top(w1), 1.1, M.blue);
    if (ra - wa > 0.05) twall([w1, wa], [w1, ra], [1, 0], full);
    if (wb - rb > 0.05) twall([w1, rb], [w1, wb], [1, 0], full);

    const fb = key === "n" ? FOOTBRIDGE : null;
    // Both outer ramps leave sideways at their head.
    const exit = fb ? fb[1] : q.top + 0.6;
    const side = (o, d, dep) => { twall([r0, o], [exit, o], [0, d], dep, false); twall([exit, o], [r1, o], [0, d], dep); };
    side(ra, -1, q.inner > 0 ? dI : dO);
    side(rb, 1, q.inner > 0 ? dO : dI);
    twall([r1, ra], [r1, rb], [1, 0], () => DEPTH / 2);
    // Divider between the two ramp legs.
    const S = steps(exit, turn, 10);
    for (let k = 1; k < S.length; k++) {
      const a = S[k - 1], b = S[k];
      rl.beam([a, q.split], [b, q.split], 0.12, top(a) - dI(a) - 0.3, top(a) - dO(a) + 0.15, top(b) - dI(b) - 0.3, top(b) - dO(b) + 0.15, M.concrete);
      picket(rl, [a, q.split], [b, q.split], top(a) - dO(a) + 0.15, top(b) - dO(b) + 0.15, 1.0, M.blue);
    }
    if (!fb) {
      // Landing over the inner leg at the head of the south ramp.
      rl.box(r0, inner[0], exit, inner[1], top(r0) - 0.3, top(r0), M.concrete, { top: M.pave, bottom: true });
      picket(rl, [exit, inner[0]], [exit, inner[1]], top(exit), top(exit), 1.1, M.blue);
    }
    for (let t = r0 + 6; t < r0 + 26; t += 6) rl.bar([t, inner[0], top(t) - 0.1], [t, inner[1], top(t) - 0.1], 0.07, M.blue);
    if (fb) {
      rl.box(fb[0], ra - 0.1, fb[1], rb + 0.1, top(fb[0]) - 0.3, top(fb[0]) + 0.01, M.concrete, { top: M.pave, bottom: true });
      for (const t of fb) picket(rl, [t, ra], [t, rb], top(t), top(t), 1.1, M.blue);
    }

    // Arched portal on the track side of the well.
    const po = q.inner > 0 ? wa : wb, d = q.inner > 0 ? 1 : -1, tc = (w0 + w1) / 2, y = top(tc) - DEPTH;
    const arch = (rad, off, m) => {
      const o = po + d * off, ins = [tc, po - d, y + 1], spring = y + 2.6 - 1.3;
      rl.quad([tc - rad, o, y], [tc + rad, o, y], [tc + rad, o, spring], [tc - rad, o, spring], m, ins);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI, b = ((i + 1) / 8) * Math.PI;
        rl.quad([tc, o, spring], [tc + rad * Math.cos(a), o, spring + rad * Math.sin(a)], [tc + rad * Math.cos(b), o, spring + rad * Math.sin(b)], [tc, o, spring], m, ins);
      }
    };
    arch(1.65, 0.04, M.cream);
    arch(1.3, 0.08, M.black);
    rl.box(w0 + 0.3, (wa + wb) / 2 - 0.3, w0 + 0.4, (wa + wb) / 2 + 0.3, y + 2.2, y + 2.4, M.lamp);
  }

  // ---- platform lamps and fencing
  for (const t of [66, 82, 98, 114]) goose(t, -18.8, F0(t, -18.8));
  for (const t of [84, 104, 118]) goose(t, -13.4, F0(t, -13.4), [1]);
  for (const t of [134, 152, 170]) goose(t, -13.2, F0(t, -13.2), [1]);
  for (const t of [64, 84, 104]) goose(t, 10.1, F0(t, 10.1), [-1]);
  goose(26, -20, F0(26, -20));
  goose(54, -19, F0(54, -19));
  // Black picket fence along the lawn northwest of the bridge.
  {
    const S = steps(-26, -4, 11);
    for (let i = 1; i < S.length; i++) picket(rl, [S[i - 1], -27.5], [S[i], -27.5], G(RAIL_F, S[i - 1], -27.5), G(RAIL_F, S[i], -27.5), 1.2, M.iron, 0.3);
  }
  // Fence closing off the track bed beyond the platforms.
  for (const [a, b, o] of [[-100, -12, 7.6], [112, 195, 7.2], [-100, -2, -10.8], [180, 198, -10.4]]) {
    const S = steps(a, b, 15);
    for (let i = 1; i < S.length; i++) chain(rl, [S[i - 1], o], [S[i], o], G(RAIL_F, S[i - 1], o), G(RAIL_F, S[i], o), 1.8);
  }
  // Bike racks by the north stair head.
  if (detail) for (let i = 0; i < 4; i++) {
    const t = 55.5 + i * 0.9, y = F0(t, -17);
    rl.bar([t, -17.4, y], [t, -17.4, y + 0.8], 0.03, M.blue);
    rl.bar([t, -16.6, y], [t, -16.6, y + 0.8], 0.03, M.blue);
    rl.bar([t, -17.4, y + 0.8], [t, -16.6, y + 0.8], 0.03, M.blue);
  }
}
