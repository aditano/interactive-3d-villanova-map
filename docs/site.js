/**
 * Hand-traced site work: the Drosdick and church fronts (data/sites.json from
 * scripts/bake_sites.py), the Lancaster Avenue pedestrian bridge, and the
 * North Spring Mill Road bridge over the tracks at Villanova Station, and the
 * Lancaster Avenue & Ithan Avenue intersection.
 * Output is merged into the mesh prepared by terrain.js.
 */
import { MESH_STRIDE, meshHeight, normalAt } from "./terrain.js?v=3c54f40-20261230215123";

// Material ids shared with gl.js and bake_sites.py.
const M = {
  stone: 1, concrete: 4, asphalt: 7, path: 8, glass: 12, dark: 16, gilt: 18, iron: 32, lime: 40,
  road: 28, curb: 29, arterial: 44,
  lawn: 45, pavers: 52, granite: 54, field: 55, shrub: 56, grass: 57, flower: 58, perennial: 59,
  lamp: 60, date: 61, soffit: 62,
  metal: 13, yellow: 82, red: 83, green: 84, amber: 85, blue: 86, white: 87, black: 88, blossom: 89,
};

function frame([ox, oz, c, s]) {
  return {
    w: (u, v) => [ox + u * c + v * s, oz + u * s - v * c],
    l: (x, z) => [(x - ox) * c + (z - oz) * s, (x - ox) * s - (z - oz) * c],
  };
}
const deg = (d) => [0, 0, Math.cos((d * Math.PI) / 180), Math.sin((d * Math.PI) / 180)];
const CHURCH = frame(deg(13.56));
const AXIS = -1.6;
const PLAZA = { u0: AXIS - 10, u1: AXIS + 10, v0: -36.5, v1: -20.5, rise: 0.5 };
const STEP_HALF = 2.1, STEP_RUN = 3.2;

// Bridge centreline in the church frame, north to south (OSM way/691286372, 724633806).
const LINE = [[-70, AXIS], [-105, 0.8], [-129, 0.9], [-161.2, 1.6], [-201.7, 2.4], [-213, 3.9]];
const NORTH = -70, SOUTH = -213, ROAD_V = -116, SPAN = 9.6, HALF = 2.2;

// North Spring Mill Road over the Keystone Corridor (OSM way/27925309).
const STATION = {
  road: [-4.68, -285.20, 18.89, -300.31, 42.47, -315.42, 66.04, -330.53, 88.70, -345.05],
  sidewalk: [-1.91, -279.94, 41.98, -306.45, 81.04, -329.95, 96.58, -339.44],
  tunnel: [77.08, -288.05, 83.67, -283.65, 93.24, -299.22, 95.37, -302.68, 88.06, -306.34],
  south_portal: [80.38, -285.85],
  north_portal: [91.72, -304.51],
  half: 5.0,
  sidewalk_w: 1.8,
};
const CLIP_PAVE = new Set([M.asphalt, M.path, M.road, M.curb, M.arterial]);

function axisU(v) {
  for (let i = 1; i < LINE.length; i++) {
    const [v1, u1] = LINE[i], [v0, u0] = LINE[i - 1];
    if (v >= v1 || i === LINE.length - 1) return u0 + (u1 - u0) * Math.max(0, Math.min(1, (v - v0) / (v1 - v0)));
  }
}

const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const pairs = (a) => { const o = []; for (let i = 0; i + 1 < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };

export function inRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const ax = ring[i], az = ring[i + 1], bx = ring[j], bz = ring[j + 1];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

const churchBase = (buildings) => buildings.find((b) => /Villanova Church/.test(b.name || ""))?.ground?.[0] ?? 0;

/** Lower the lawn below the church plaza and ease the slope up to the bridge ramp. */
export function gradeSites(grid, buildings) {
  if (!grid?.heights) return grid;
  const base = churchBase(buildings);
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols; c++) {
      const [u, v] = CHURCH.l(grid.minX + c * grid.step, grid.minZ + r * grid.step);
      if (Math.abs(u - AXIS) > 40 || v > -24 || v < -100) continue;
      const i = r * grid.cols + c;
      const side = 1 - smooth((Math.abs(u - AXIS) - 10) / 28);
      const dip = smooth((-v - 26) / 12) * (1 - smooth((-v - 46) / 14));
      const fill = smooth((-v - 54) / 14) * (1 - smooth((-v - 76) / 22));
      let h = grid.heights[i];
      h = lerp(h, Math.min(h, base - 0.6), dip * side);
      grid.heights[i] = h + fill * side * 1.1;
    }
  }
  return grid;
}

function stationSpec(data) {
  return { ...STATION, ...(data?.station || {}) };
}

function stationFrame(spec = STATION) {
  const P = pairs(spec.road);
  const a = P[0], b = P[P.length - 1];
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
  return { F: frame([a[0], a[1], dx / L, dz / L]), L, P };
}

function nearPoly(P, x, z, r) {
  for (let i = 1; i < P.length; i++) {
    const ax = P[i - 1][0], az = P[i - 1][1], bx = P[i][0], bz = P[i][1];
    const dx = bx - ax, dz = bz - az, d2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / d2));
    if (Math.hypot(x - (ax + dx * t), z - (az + dz * t)) < r) return true;
  }
  return false;
}

function stationDeckY(grid, F, L) {
  const yS = meshHeight(grid, ...F.w(10, 0));
  const yN = meshHeight(grid, ...F.w(L + 8, 0));
  return Math.max(yS, yN, -3.85);
}

/** Deck height on the Spring Mill span, or null off the raised roadway. */
export function stationDeckAt(grid, x, z, spec = STATION) {
  if (!grid?.heights) return null;
  const { F, L } = stationFrame(spec);
  const [u, v] = F.l(x, z);
  const half = spec.half + spec.sidewalk_w + 1.1;
  if (u < 16 || u > L + 10 || v > spec.half + 1.4 || v < -half) return null;
  const yDeck = stationDeckY(grid, F, L);
  const g = meshHeight(grid, x, z);
  if (u < 30) return lerp(g, yDeck, smooth((u - 16) / 14));
  if (u > L - 4) return lerp(yDeck, g, smooth((u - (L - 4)) / 14));
  return yDeck;
}

function onStationPave(spec, x, z) {
  const { F, L } = stationFrame(spec);
  const [u, v] = F.l(x, z);
  if (u >= 14 && u <= L + 12 && v <= spec.half + 1.6 && v >= -(spec.half + spec.sidewalk_w + 1.4)) return true;
  return nearPoly(pairs(spec.tunnel), x, z, 3.1);
}

function clipStationGround(ground, spec) {
  const keep = [];
  for (let i = 0; i < ground.length; i += 36) {
    const m = Math.round(ground[i + 8]);
    const cx = (ground[i] + ground[i + 12] + ground[i + 24]) / 3;
    const cz = (ground[i + 2] + ground[i + 14] + ground[i + 26]) / 3;
    const drop = CLIP_PAVE.has(m) && onStationPave(spec, cx, cz);
    if (!drop) for (let k = 0; k < 36; k++) keep.push(ground[i + k]);
  }
  return Float32Array.from(keep);
}

/** Heights of the raised plaza and the bridge deck. */
export function createSiteLevels(grid, buildings = [], sites = null) {
  const ground = (u, v) => meshHeight(grid, ...CHURCH.w(u, v));
  const plaza = churchBase(buildings) + PLAZA.rise;
  const foot = ground(AXIS, PLAZA.v0 - STEP_RUN);
  const start = ground(AXIS, NORTH) + 0.05;
  const road = ground(axisU(ROAD_V), ROAD_V);
  const deck = road + 6.8;
  const end = ground(axisU(SOUTH), SOUTH);
  const deckAt = (v) => {
    const head = ROAD_V + SPAN + 1;
    if (v > head) { const t = Math.max(0, (NORTH - v) / (NORTH - head)); return lerp(start, deck, (t + smooth(t)) / 2); }
    if (v > -203) return deck - 0.4 * Math.max(0, (-129 - v) / 74);
    return lerp(deck - 0.4, end, Math.min(1, (-203 - v) / (-203 - SOUTH)));
  };
  // Side stairs off the landing at v = -161 (OSM way/864840014 and 864840015).
  const stairs = [
    { u: axisU(-161) + HALF + 1.9, top: -159, bottom: -146 },
    { u: axisU(-161) - HALF - 1.3, top: -164, bottom: -176 },
  ].map((s) => ({ ...s, y0: deckAt(-161), y1: ground(s.u, s.bottom) }));

  const raised = (u, v) => {
    if (u > PLAZA.u0 && u < PLAZA.u1 && v > PLAZA.v0 && v < PLAZA.v1) return plaza;
    if (Math.abs(u - AXIS) < STEP_HALF && v <= PLAZA.v0 && v > PLAZA.v0 - STEP_RUN) return lerp(plaza, foot, (PLAZA.v0 - v) / STEP_RUN);
    return null;
  };
  const onDeck = (u, v, slack = 0.6) => v <= NORTH && v >= SOUTH && Math.abs(u - axisU(v)) < HALF + slack;
  const stairAt = (u, v) => {
    for (const s of stairs) {
      const t = (v - s.top) / (s.bottom - s.top);
      if (Math.abs(u - s.u) < 1.6 && t > -0.25 && t < 1) return lerp(s.y0, s.y1, Math.max(0, t));
    }
    return null;
  };

  const spec = stationSpec(sites);
  const walkAt = (x, z) => {
    const g = meshHeight(grid, x, z);
    const deck = stationDeckAt(grid, x, z, spec);
    if (deck != null) return Math.max(g, deck);
    const [u, v] = CHURCH.l(x, z);
    if (Math.abs(u) > 14 || v > -20 || v < SOUTH) return g;
    const y = raised(u, v) ?? (onDeck(u, v) ? deckAt(v) : null);
    return y == null ? g : Math.max(g, y);
  };

  /**
   * Per-point heights along a walk. The deck only counts when the walk runs
   * along it, so people on the sidewalk underneath stay on the ground.
   */
  const profile = (pts) => {
    const L = pts.map((p) => CHURCH.l(p.x, p.z));
    const out = pts.map((p) => meshHeight(grid, p.x, p.z));
    for (let i = 0; i < pts.length; i++) {
      const deck = stationDeckAt(grid, pts[i].x, pts[i].z, spec);
      if (deck != null) out[i] = Math.max(out[i], deck);
      const [u, v] = L[i];
      if (Math.abs(u) > 14 || v > -20 || v < SOUTH - 2) continue;
      const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)];
      const along = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]) * 0.8;
      let y = raised(u, v);
      if (y == null && onDeck(u, v, 0.8) && (along || Math.abs(v + 161.5) < 3 || v > -100)) y = deckAt(Math.max(SOUTH, v));
      if (y == null) y = stairAt(u, v);
      if (y != null) out[i] = Math.max(out[i], y);
    }
    return out;
  };
  return { plaza, foot, start, road, deck, deckAt, stairs, ground, walkAt, profile };
}

// ---- mesh builder ---------------------------------------------------------

class Builder {
  constructor(F) { this.F = F; this.v = []; this.i = []; this.plan = []; this.phase = 0; }
  P(u, v, y) { const [x, z] = this.F.w(u, v); return [x, y, z]; }
  vert(p, n, uv, m) {
    this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], uv[0], uv[1], m, 0, m >= 90 ? this.phase : 0, 0);
    return this.v.length / MESH_STRIDE - 1;
  }
  /** Quad in local coords. `inside` orients the normal outward. */
  quad(a, b, c, d, m, inside, uvs) {
    const W = [a, b, c, d].map((p) => this.P(...p));
    let n = cross(sub(W[1], W[0]), sub(W[2], W[0]));
    if (Math.hypot(...n) < 1e-9) n = cross(sub(W[2], W[0]), sub(W[3], W[0]));
    n = norm(n);
    if (inside) {
      const o = this.P(...inside);
      if (dot(n, sub(W[0], o)) + dot(n, sub(W[2], o)) < 0) n = n.map((t) => -t);
    } else if (n[1] < 0) n = n.map((t) => -t);
    const L = [a, b, c, d];
    const flat = Math.abs(n[1]) > 0.7;
    let tu = b[0] - a[0], tv = b[1] - a[1];
    if (Math.hypot(tu, tv) < 1e-4) { tu = c[0] - a[0]; tv = c[1] - a[1]; }
    const tl = Math.hypot(tu, tv) || 1;
    const base = this.v.length / MESH_STRIDE;
    L.forEach((p, k) => this.vert(W[k], n, uvs ? uvs[k] : flat ? [p[0], p[1]] : [(p[0] * tu + p[1] * tv) / tl, p[2]], m));
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  /** Hexahedron from four bottom and four top corners. */
  hexa(B, T, m, { top = m, bottom = false } = {}) {
    const mid = [0, 1, 2].map((k) => [...B, ...T].reduce((s, p) => s + p[k], 0) / 8);
    for (let k = 0; k < 4; k++) this.quad(B[k], B[(k + 1) % 4], T[(k + 1) % 4], T[k], m, mid);
    this.quad(T[0], T[1], T[2], T[3], top, mid);
    if (bottom) this.quad(B[0], B[1], B[2], B[3], m, mid);
  }
  box(u0, v0, u1, v1, y0, y1, m, o) {
    const r = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    this.hexa(r.map(([u, v]) => [u, v, y0]), r.map(([u, v]) => [u, v, y1]), m, o);
  }
  post(u, v, h, y0, y1, m, o) { this.box(u - h, v - h, u + h, v + h, y0, y1, m, o); }
  /** Prism along a segment a->b with half width h; heights per end. */
  beam(a, b, h, a0, a1, b0, b1, m, o) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nu = (-(b[1] - a[1]) / l) * h, nv = ((b[0] - a[0]) / l) * h;
    const r = (ya, yb) => [[a[0] - nu, a[1] - nv, ya], [b[0] - nu, b[1] - nv, yb], [b[0] + nu, b[1] + nv, yb], [a[0] + nu, a[1] + nv, ya]];
    this.hexa(r(a0, b0), r(a1, b1), m, o);
  }
  cyl(u, v, r0, r1, y0, y1, m, n = 10, cap = true) {
    const ring = (r, y, k) => [u + r * Math.cos((k / n) * 6.2832), v + r * Math.sin((k / n) * 6.2832), y];
    const mid = [u, v, (y0 + y1) / 2];
    for (let k = 0; k < n; k++) {
      this.quad(ring(r0, y0, k), ring(r0, y0, k + 1), ring(r1, y1, k + 1), ring(r1, y1, k), m, mid);
      if (cap && r1 > 0.01) this.quad([u, v, y1], ring(r1, y1, k), ring(r1, y1, k + 1), [u, v, y1], m, mid);
    }
  }
  blob(u, v, y, r, h, m, seed) {
    const n = 9, rings = [[0, 0.75], [0.35, 1], [0.7, 0.85], [0.92, 0.5], [1, 0.05]];
    const base = this.v.length / MESH_STRIDE;
    const c = this.P(u, v, y + h * 0.3);
    rings.forEach(([t, k], j) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832 + seed * 6 + j * 0.3;
        const w = k * (0.9 + 0.2 * hash(seed * 91 + i * 3 + j));
        const p = this.P(u + Math.cos(a) * r * w, v + Math.sin(a) * r * w, y + h * t - 0.05);
        this.vert(p, norm([p[0] - c[0], p[1] - c[1] + h * 0.3, p[2] - c[2]]), [p[0] + p[1], p[2] + p[1] * 0.7], m);
      }
    });
    for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) {
      const a = base + j * n + i, b = base + j * n + ((i + 1) % n);
      this.i.push(a, b, b + n, a, b + n, a + n);
    }
  }
  /** Black picket railing between two points at base heights ya, yb. */
  rail(a, b, ya, yb, h, pitch = 0.16) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.1) return;
    this.beam(a, b, 0.025, ya + h - 0.16, ya + h - 0.11, yb + h - 0.16, yb + h - 0.11, M.iron);
    this.beam(a, b, 0.025, ya + 0.1, ya + 0.15, yb + 0.1, yb + 0.15, M.iron);
    const n = Math.max(1, Math.round(l / pitch));
    const du = ((b[0] - a[0]) / l) * 0.014, dv = ((b[1] - a[1]) / l) * 0.014;
    for (let k = 0; k <= n; k++) {
      const t = k / n, u = lerp(a[0], b[0], t), v = lerp(a[1], b[1], t), y = lerp(ya, yb, t);
      this.quad([u - du, v - dv, y], [u + du, v + dv, y], [u + du, v + dv, y + h], [u - du, v - dv, y + h], M.iron);
    }
    const posts = Math.max(1, Math.round(l / 2.4));
    for (let k = 0; k <= posts; k++) {
      const t = k / posts, y = lerp(ya, yb, t);
      this.post(lerp(a[0], b[0], t), lerp(a[1], b[1], t), 0.045, y - 0.2, y + h + 0.05, M.iron);
    }
  }
  /** Cross with its arm along v, or along u when `across` is set. */
  cross(u, v, y, s, m = M.gilt, across = false) {
    const a = across ? s * 0.3 : 0.06, b = across ? 0.06 : s * 0.3;
    this.box(u - 0.06, v - 0.06, u + 0.06, v + 0.06, y, y + s, m);
    this.box(u - a, v - b, u + a, v + b, y + s * 0.62, y + s * 0.62 + 0.12, m);
  }
  lantern(u, v, y, h) {
    this.post(u, v, 0.07, y, y + h, M.iron);
    this.post(u, v, 0.17, y + h, y + h + 0.45, M.lamp);
    this.cyl(u, v, 0.28, 0.02, y + h + 0.45, y + h + 0.7, M.iron, 4, false);
  }
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const hash = (n) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };

// ---- traced sites ---------------------------------------------------------

function drape(out, F, layer, grid, maxEdge) {
  const P = pairs(layer.v);
  const emit = (p) => {
    const [x, z] = F.w(p[0], p[1]);
    const n = normalAt(grid, x, z);
    out.push(x, meshHeight(grid, x, z), z, n[0], n[1], n[2], p[0], p[1], layer.m, 0, 0, 0);
  };
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const rec = (a, b, c, depth) => {
    const ab = d(a, b), bc = d(b, c), ca = d(c, a), m = Math.max(ab, bc, ca);
    if (m <= maxEdge || depth > 12) { emit(a); emit(b); emit(c); return; }
    if (m === ab) { const q = mid(a, b); rec(a, q, c, depth + 1); rec(q, b, c, depth + 1); }
    else if (m === bc) { const q = mid(b, c); rec(a, b, q, depth + 1); rec(a, q, c, depth + 1); }
    else { const q = mid(c, a); rec(a, b, q, depth + 1); rec(q, b, c, depth + 1); }
  };
  for (let t = 0; t < layer.i.length; t += 3) rec(P[layer.i[t]], P[layer.i[t + 1]], P[layer.i[t + 2]], 0);
}

function buildSite(B, s, grid, detail) {
  const g = (p) => meshHeight(grid, ...B.F.w(p[0], p[1]));
  for (const c of s.curbs) {
    const P = pairs(c);
    for (let i = 1; i < P.length; i++) {
      const a = g(P[i - 1]), b = g(P[i]);
      B.beam(P[i - 1], P[i], 0.09, a - 0.3, a + 0.14, b - 0.3, b + 0.14, M.granite);
    }
  }
  for (const w of s.walls) {
    const P = pairs(w.p);
    for (let i = 1; i < P.length; i++) {
      const a = g(P[i - 1]), b = g(P[i]);
      if (w.c < 0) { B.rail(P[i - 1], P[i], a, b, w.h, detail ? 0.16 : 0.5); continue; }
      const m = w.m === M.stone ? M.field : w.m;
      B.beam(P[i - 1], P[i], w.t / 2, a - 0.5, a + w.h, b - 0.5, b + w.h, m);
      B.beam(P[i - 1], P[i], w.t / 2 + 0.05, a + w.h, a + w.h + 0.12, b + w.h, b + w.h + 0.12, w.c);
    }
  }
  const kinds = [M.shrub, M.grass, M.flower, M.perennial, M.blossom];
  for (let i = 0, k = 0; i < s.shrubs.length; i += 5, k++) {
    if (!detail && k % 2) continue;
    const [u, v, r, h, kind] = s.shrubs.slice(i, i + 5);
    const y = g([u, v]);
    if (kind === 1) B.blob(u, v, y, r * 0.7, h * 1.3, M.grass, hash(k));
    else B.blob(u, v, y, kind >= 2 ? r * 0.7 : r * 0.85, kind >= 2 ? h * 0.7 : h, kinds[kind], hash(k));
  }
  for (let i = 0; i < s.boxes.length; i += 7) {
    const [u, v, hu, hv, y0, y1, m] = s.boxes.slice(i, i + 7);
    const y = g([u, v]);
    B.box(u - hu, v - hv, u + hu, v + hv, y + (y0 > 0 ? y0 : -0.2), y + y1, m, { bottom: y0 > 0 });
  }
  if (s.signals) buildSignals(B, s, g, detail);
}

// ---- Lancaster & Ithan signals and entrance wall --------------------------

// Stroke font on a 4x6 grid; strokes split by spaces, each point two digits.
const FONT = {
  A: "002640 1133", C: "4536160501103041", D: "00062644422000", E: "46060040 0333", F: "460600 0333",
  G: "45361605011030414323", H: "0006 4046 0343", I: "1030 2026 1636", L: "060040", N: "00064046",
  O: "100105163645413010", R: "00063645443303 2340", S: "453616050413334241301001", T: "0646 2620",
  U: "060110304146", V: "062046", Y: "062346 2320",
};

/** Lettering centred on a plane. `at(x, y)` maps plane offsets to a local point. */
function lettering(B, text, h, w, at, inside, m, weight = 0.13) {
  const adv = w * 1.45, x0 = -((text.length - 1) * adv + w) / 2, t = (h * weight) / 2;
  [...text.toUpperCase()].forEach((ch, i) => {
    for (const s of (FONT[ch] || "").split(" ")) {
      for (let k = 2; k < s.length; k += 2) {
        const ax = x0 + i * adv + (s[k - 2] / 4) * w, ay = (s[k - 1] / 6 - 0.5) * h;
        const bx = x0 + i * adv + (s[k] / 4) * w, by = (s[k + 1] / 6 - 0.5) * h;
        const l = Math.hypot(bx - ax, by - ay) || 1, dx = ((bx - ax) / l) * t, dy = ((by - ay) / l) * t;
        B.quad(at(ax - dx - dy, ay - dy + dx), at(bx + dx - dy, by + dy + dx), at(bx + dx + dy, by + dy - dx), at(ax - dx + dy, ay - dy - dx), m, inside);
      }
    }
  });
}

/** Upright panel frame at c facing f. `at(x, y, o)`: x to the viewer's right, o toward the viewer. */
function panelAt(B, c, f, y) {
  const r = [-f[1], f[0]];
  const at = (x, h, o = 0) => [c[0] + r[0] * x + f[0] * o, c[1] + r[1] * x + f[1] * o, y + h];
  const slab = (x0, x1, y0, y1, o0, o1, m) => {
    const ring = (h) => [at(x0, h, o0), at(x1, h, o0), at(x1, h, o1), at(x0, h, o1)];
    B.hexa(ring(y0), ring(y1), m, { bottom: true });
  };
  const face = (x0, x1, y0, y1, o, m) => B.quad(at(x0, y0, o), at(x1, y0, o), at(x1, y1, o), at(x0, y1, o), m, at(0, 0, o - 1));
  const disc = (x, h, rad, o, m) => {
    const p = (k) => at(x + rad * Math.cos(k * 0.7854), h + rad * Math.sin(k * 0.7854), o);
    for (let k = 0; k < 8; k += 2) B.quad(at(x, h, o), p(k), p(k + 1), p(k + 2), m, at(x, h, o - 1));
  };
  const text = (s, h, size, w, o, m) => lettering(B, s, size, w, (x, dy) => at(x, h + dy, o), at(0, h, o - 1), m);
  // Animated lens from crossings.js (materials 90-94) on the shared signal clock.
  const live = (x0, x1, y0, y1, o, m) => B.quad(at(x0, y0, o), at(x1, y0, o), at(x1, y1, o), at(x0, y1, o), m, at(0, 0, o - 1), [[0, 0], [1, 0], [1, 1], [0, 1]]);
  return { at, slab, face, disc, text, live };
}

/** Put the builder on the clock of the planned crossing that `score` rates lowest. */
function syncSignal(B, c, f, score) {
  const p = B.F.w(c[0], c[1]), q = B.F.w(c[0] + f[0], c[1] + f[1]);
  const w = [q[0] - p[0], q[1] - p[1]];
  let best = null, low = Infinity;
  for (const e of B.plan) {
    if (Math.hypot(e.g.c[0] - p[0], e.g.c[1] - p[1]) > 45) continue;
    const k = score(e.g, p, w);
    if (k < low) { low = k; best = e; }
  }
  if (best) B.phase = best.offset;
  return !!best;
}

function signalHead(B, c, f, y, lit, dog, border) {
  const P = panelAt(B, c, f, y), hw = dog ? 0.36 : 0.19;
  if (border) P.slab(-hw - 0.17, hw + 0.17, -0.7, 0.7, -0.03, 0, M.yellow);
  P.slab(-hw - 0.12, hw + 0.12, -0.65, 0.65, 0, 0.03, M.black);
  P.slab(-0.19, 0.19, -0.53, 0.53, 0.03, 0.27, M.yellow);
  if (dog) P.slab(-hw, hw, -0.53, 0.17, 0.03, 0.26, M.yellow);
  const live = syncSignal(B, c, f, (g, p, w) => -Math.abs(g.dir[0] * w[0] + g.dir[1] * w[1]));
  const lens = (x, h, on) => live ? P.live(x - 0.14, x + 0.14, h - 0.14, h + 0.14, 0.29, 90 + Math.round((0.34 - h) / 0.34)) : P.disc(x, h, 0.14, 0.29, on || M.black);
  lens(0, 0.34, lit === "r" && M.red);
  for (const x of dog ? [-0.17, 0.17] : [0]) {
    lens(x, 0, 0);
    lens(x, -0.34, lit === "g" && M.green);
  }
}

function buildSignals(B, s, g, detail) {
  for (const m of s.signals) {
    const y0 = g(m.p), yA = Math.max(y0, g(m.t)) + 5.9;
    const L = Math.hypot(m.t[0] - m.p[0], m.t[1] - m.p[1]);
    const along = (k) => [lerp(m.p[0], m.t[0], k), lerp(m.p[1], m.t[1], k)];
    B.box(m.p[0] - 0.35, m.p[1] - 0.35, m.p[0] + 0.35, m.p[1] + 0.35, y0 - 0.3, y0 + 0.3, M.granite);
    B.cyl(m.p[0], m.p[1], 0.2, 0.13, y0, yA + 2.6, M.iron, 10);
    B.beam(m.p, along(1.04), 0.09, yA - 0.12, yA + 0.12, yA - 0.06, yA + 0.1, M.iron, { bottom: true });
    // Curved street-light arm above the signal arm.
    const reach = Math.min(4.5, L * 0.5) / L, top = yA + 2.3;
    const arc = (k) => top + 0.9 * Math.sin(k * 1.5);
    for (let k = 0; k < 6; k++) {
      const a = k / 6, b = (k + 1) / 6;
      B.beam(along(a * reach), along(b * reach), 0.05, arc(a), arc(a) + 0.1, arc(b), arc(b) + 0.1, M.iron, { bottom: true });
    }
    B.beam(along(reach), along(reach + 0.7 / L), 0.16, arc(1) - 0.05, arc(1) + 0.12, arc(1) - 0.05, arc(1) + 0.1, M.lamp, { top: M.iron, bottom: true });
    if (m.mast) B.post(...along(reach * 0.9), 0.03, arc(0.9), arc(0.9) + 1.8, M.iron);

    const back = [-m.f[0], -m.f[1]];
    for (const [k, kind] of m.fit) {
      const c = along(k), P = panelAt(B, c, m.f, yA);
      if (kind === "head" || kind === "dog") signalHead(B, c, m.f, yA, m.lit, kind === "dog", m.border);
      else if (kind === "back") signalHead(B, c, back, yA, m.lit, false, false);
      else if (kind === "blade") {
        const hw = m.name.length > 10 ? 1.5 : 1.15;
        P.slab(-hw, hw, -0.25, 0.25, 0.12, 0.16, M.blue);
        P.text(m.name, 0, 0.26, 0.13, 0.18, M.white);
      } else {
        P.slab(-0.32, 0.32, -0.42, 0.42, 0.12, 0.16, M.white);
        if (!detail) continue;
        const rows = kind === "ntor" ? ["NO", "TURN", "ON RED"] : ["LEFT", "TURN", "YIELD", "ON", "GREEN"];
        const step = 0.72 / rows.length;
        rows.forEach((r, i) => P.text(r, 0.36 - step * (i + 0.5), step * 0.68, Math.min(0.09, 0.54 / (r.length * 1.45)), 0.18, M.black));
      }
    }
  }
  for (const [u, v, fu, fv, onPole] of s.peds || []) {
    const y = g([u, v]), o = onPole ? 0.15 : 0;
    if (!onPole) B.cyl(u, v, 0.07, 0.06, y - 0.2, y + 3.0, M.iron, 8);
    const P = panelAt(B, [u + fu * o, v + fv * o], [fu, fv], y + 2.75);
    P.slab(-0.22, 0.22, -0.22, 0.22, 0.06, 0.26, M.yellow);
    P.face(-0.18, 0.18, -0.18, 0.18, 0.28, M.black);
    const live = syncSignal(B, [u, v], [fu, fv], (g, p, w) => {
      const a = g.pts[0], b = g.pts[g.pts.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const skew = 1 - Math.abs(((b[0] - a[0]) * w[0] + (b[1] - a[1]) * w[1]) / L);
      return Math.hypot(g.c[0] - p[0] - w[0] * 12, g.c[1] - p[1] - w[1] * 12) + skew * 30;
    });
    if (live) { P.live(-0.17, 0.17, -0.17, 0.17, 0.3, 93); P.live(-0.17, 0.17, -0.17, 0.17, 0.31, 94); }
    else P.face(-0.07, 0.07, -0.1, 0.1, 0.3, M.amber);
    P.slab(-0.07, 0.07, -1.8, -1.55, 0.05, 0.12, M.yellow);
  }
  for (const [u, v, fu, fv] of s.signs || []) {
    const y = g([u, v]);
    B.post(u, v, 0.035, y - 0.2, y + 2.7, M.metal);
    panelAt(B, [u, v], [fu, fv], y + 2.4).slab(-0.3, 0.3, -0.38, 0.38, 0.04, 0.07, M.white);
  }
  for (const p of s.banners || []) {
    const y = g(p), P = panelAt(B, p, [1, 0], y + 2.75);
    P.slab(0.1, 0.75, -0.55, 0.55, -0.01, 0.01, M.blue);
    P.slab(0, 0.8, 0.55, 0.59, -0.02, 0.02, M.iron);
  }
  if (s.entrance) buildEntrance(B, pairs(s.entrance), g, detail);
}

/** Piers with crosses, a pediment and the carved name on the entrance wall. */
function buildEntrance(B, W, g, detail) {
  const len = [0];
  for (let i = 1; i < W.length; i++) len.push(len[i - 1] + Math.hypot(W[i][0] - W[i - 1][0], W[i][1] - W[i - 1][1]));
  const total = len[len.length - 1], y = g(W[W.length >> 1]);
  // Point `d` along the wall, `o` out from its face (right of travel).
  const on = (d, h, o) => {
    let i = 1;
    while (i < W.length - 1 && len[i] < d) i++;
    const a = W[i - 1], b = W[i], l = len[i] - len[i - 1] || 1, t = (d - len[i - 1]) / l;
    const nu = (b[1] - a[1]) / l, nv = -(b[0] - a[0]) / l;
    return [lerp(a[0], b[0], t) + nu * o, lerp(a[1], b[1], t) + nv * o, y + h];
  };
  for (const d of [0, total]) {
    const [u, v] = on(d, 0, 0), [eu, ev] = on(d, 0, 1);
    const P = panelAt(B, [u, v], [eu - u, ev - v], y);
    P.slab(-0.5, 0.5, -0.6, 2.2, -0.5, 0.5, M.field);
    P.slab(-0.6, 0.6, 2.2, 2.4, -0.6, 0.6, M.lime);
    P.slab(-0.4, 0.4, 2.4, 2.55, -0.4, 0.4, M.lime);
    P.slab(-0.08, 0.08, 2.55, 3.15, -0.08, 0.08, M.lime);
    P.slab(-0.22, 0.22, 2.88, 3.02, -0.08, 0.08, M.lime);
  }
  const mid = total / 2, n = 24;
  for (let k = 0; k < n; k++) {
    const a = lerp(0.5, total - 0.5, k / n), b = lerp(0.5, total - 0.5, (k + 1) / n);
    B.quad(on(a, 0.7, 0.4), on(b, 0.7, 0.4), on(b, 1.65, 0.4), on(a, 1.65, 0.4), M.lime, on(a, 1, 0));
    const rise = (d) => 1.85 + Math.max(0, 0.8 - Math.abs(d - mid) * 0.32);
    const ra = rise(a), rb = rise(b);
    if (ra > 1.85 || rb > 1.85) {
      const ring = (ha, hb) => [on(a, ha, -0.3), on(b, hb, -0.3), on(b, hb, 0.3), on(a, ha, 0.3)];
      B.hexa(ring(1.75, 1.75), ring(ra, rb), M.lime);
    }
  }
  B.cross(...on(mid, 0, 0).slice(0, 2), y + 2.6, 0.5, M.lime, true);
  lettering(B, "VILLANOVA UNIVERSITY", 0.4, 0.26, (x, h) => on(mid + x, 1.2 + h, 0.44), on(mid, 1.2, -5), M.black, 0.16);
}

// ---- church plaza ---------------------------------------------------------

function buildPlaza(B, L) {
  const { u0, u1, v0, v1 } = PLAZA, y = L.plaza;
  B.box(u0, v0, u1, v1, y - 4, y, M.field, { top: M.pavers });
  const wall = (a, b, h = 0.55) => {
    B.beam(a, b, 0.3, y - 4, y + h, y - 4, y + h, M.field);
    B.beam(a, b, 0.4, y + h, y + h + 0.22, y + h, y + h + 0.22, M.lime);
  };
  for (const s of [-1, 1]) {
    const inner = AXIS + s * (STEP_HALF + 0.3), outer = s < 0 ? u0 : u1;
    wall([inner, v0], [outer, v0]);
    // Side returns stop short of the drives that meet the plaza.
    wall([outer, v0], [outer, -31]);
    wall([outer, -26], [outer, v1 - 1]);
    B.post(inner, v0, 0.45, y - 4, y + 0.75, M.field);
    B.post(inner, v0, 0.55, y + 0.75, y + 1.0, M.lime);
    B.lantern(inner, v0, y + 1.0, 0.35);
    B.post(outer, v0, 0.45, y - 4, y + 0.7, M.field);
    B.post(outer, v0, 0.55, y + 0.7, y + 0.95, M.lime);
    // Gentle side ramps down to the drives.
    const g = L.ground(outer + s * 5, -28.5);
    B.beam([outer, -28.5], [outer + s * 5, -28.5], 2.4, g - 2, y, g - 2, g - 0.05, M.field, { top: M.pavers });
  }
  const n = Math.max(4, Math.round((y - L.foot) / 0.17));
  for (let k = 0; k < n; k++) {
    const t = (k + 1) / n, v = v0 - (k / n) * STEP_RUN;
    B.box(AXIS - STEP_HALF, v - STEP_RUN / n, AXIS + STEP_HALF, v, L.foot - 2, lerp(y, L.foot, t - 1 / n) - 0.02, M.granite);
  }
  for (const s of [-0.9, 0.9]) {
    const u = AXIS + s;
    B.beam([u, v0], [u, v0 - STEP_RUN], 0.025, y + 0.9, y + 0.95, L.foot + 0.9, L.foot + 0.95, M.iron);
    B.post(u, v0 - 0.1, 0.025, y, y + 0.92, M.iron);
    B.post(u, v0 - STEP_RUN + 0.1, 0.025, L.foot, L.foot + 0.95, M.iron);
  }
  // Poles carrying three floodlights aimed at the facade.
  for (const s of [-1, 1]) {
    const u = AXIS + s * 9, v = -47, g = L.ground(u, v), top = g + 7;
    B.cyl(u, v, 0.1, 0.06, g - 0.3, top, M.iron, 8);
    B.box(u - 1.2, v - 0.04, u + 1.2, v + 0.04, top - 0.6, top - 0.52, M.iron);
    for (const d of [-1.15, 0, 1.15]) {
      B.post(u + d, v, 0.03, top - 0.6, top - 0.2, M.iron);
      B.box(u + d - 0.2, v - 0.25, u + d + 0.2, v + 0.2, top - 0.25, top + 0.1, M.iron);
      B.box(u + d - 0.15, v + 0.2, u + d + 0.15, v + 0.23, top - 0.2, top + 0.05, M.lamp);
    }
  }
}

// ---- Lancaster pedestrian bridge -----------------------------------------

function buildBridge(B, L, detail) {
  const pitch = detail ? 0.16 : 0.5;
  const at = (v, o = 0) => [axisU(v) + o, v];
  const Y = L.deckAt;
  const vN = ROAD_V + SPAN, vS = ROAD_V - SPAN; // arch springings

  // Solid embankment of the north ramp, with cream parapets.
  const embank = (va, vb, half, para) => {
    const n = Math.max(1, Math.ceil(Math.abs(vb - va) / 3));
    for (let k = 0; k < n; k++) {
      const a = lerp(va, vb, k / n), b = lerp(va, vb, (k + 1) / n);
      B.beam(at(a), at(b), half, Y(a) - 9, Y(a), Y(b) - 9, Y(b), M.field, { top: M.pavers });
      for (const s of [-1, 1]) {
        const pa = at(a, s * (half - 0.2)), pb = at(b, s * (half - 0.2));
        if (para === "none") continue;
        if (para === "stone") {
          B.beam(pa, pb, 0.2, Y(a), Y(a) + 0.85, Y(b), Y(b) + 0.85, M.field);
          B.beam(pa, pb, 0.28, Y(a) + 0.85, Y(a) + 1.05, Y(b) + 0.85, Y(b) + 1.05, M.lime);
        } else {
          B.beam(pa, pb, 0.26, Y(a) - 0.1, Y(a) + 0.25, Y(b) - 0.1, Y(b) + 0.25, M.lime);
          B.rail(pa, pb, Y(a) + 0.25, Y(b) + 0.25, 1.0, pitch);
        }
      }
    }
  };
  const pier = (u, v, h, y0, y1) => {
    B.post(u, v, h, y0, y1, M.field);
    B.post(u, v, h + 0.1, y1, y1 + 0.25, M.lime);
  };
  embank(NORTH, -75, HALF + 0.2, "stone");
  embank(-75, -79, HALF + 1.6, "stone");
  embank(-79, -90, HALF + 0.2, "stone");
  embank(-90, vN, HALF + 0.2, "rail");
  for (const s of [-1, 1]) {
    for (const v of [-75, -79]) {
      B.beam(at(v, s * (HALF)), at(v, s * (HALF + 1.4)), 0.2, Y(v), Y(v) + 0.85, Y(v), Y(v) + 0.85, M.field);
      B.beam(at(v, s * (HALF)), at(v, s * (HALF + 1.4)), 0.28, Y(v) + 0.85, Y(v) + 1.05, Y(v) + 0.85, Y(v) + 1.05, M.lime);
      pier(...at(v, s * (HALF + 1.4)), 0.4, Y(v) - 6, Y(v) + 1.1);
    }
    pier(...at(-90, s * HALF), 0.4, Y(-90) - 6, Y(-90) + 1.2);
    // Rounded piers with small stone crosses at the head of the ramp.
    const [u, v] = at(NORTH, s * (HALF + 0.2)), y = Y(v);
    B.cyl(u, v, 0.6, 0.55, y - 2, y + 1.6, M.lime, 12);
    B.cyl(u, v, 0.68, 0.68, y + 1.6, y + 1.8, M.lime, 12);
    B.cyl(u, v, 0.55, 0.1, y + 1.8, y + 2.2, M.lime, 12, false);
    B.cross(u, v, y + 2.15, 0.6, M.lime, true);
  }

  // Shallow segmental arch over Lancaster Avenue.
  const top = L.deck, crown = top - 1.7, spring = top - 3.3;
  const R = (SPAN * SPAN + (crown - spring) ** 2) / (2 * (crown - spring));
  const soffit = (v) => crown - R + Math.sqrt(Math.max(0, R * R - (v - ROAD_V) ** 2));
  const cu = axisU(ROAD_V), hw = HALF + 0.2;
  const N = 20;
  for (let k = 0; k < N; k++) {
    const a = lerp(vN, vS, k / N), b = lerp(vN, vS, (k + 1) / N);
    const sa = soffit(a), sb = soffit(b), mid = [cu, (a + b) / 2, top - 0.5];
    B.quad([cu - hw, a, sa], [cu - hw, b, sb], [cu + hw, b, sb], [cu + hw, a, sa], M.soffit, mid);
    B.quad([cu - hw, a, top], [cu - hw, b, top], [cu + hw, b, top], [cu + hw, a, top], M.pavers, mid);
    for (const s of [-1, 1]) {
      const u = cu + s * hw, o = u + s * 0.08;
      B.quad([u, a, sa], [u, b, sb], [u, b, top], [u, a, top], M.field, mid);
      // Limestone voussoirs.
      const gap = 0.03, va = a - gap, vb = b + gap;
      const ha = soffit(va) + 0.75 + (k % 2) * 0.18, hb = soffit(vb) + 0.75 + (k % 2) * 0.18;
      B.hexa([[u, va, soffit(va)], [u, vb, soffit(vb)], [o, vb, soffit(vb)], [o, va, soffit(va)]],
        [[u, va, ha], [u, vb, hb], [o, vb, hb], [o, va, ha]], M.lime, { bottom: true });
    }
  }
  for (const s of [-1, 1]) {
    const u = cu + s * hw;
    // Carved "1842" panel over the crown, mirrored so it reads from both sides.
    const pu = u + s * 0.14, w = 2.1, y0 = crown + 0.3, y1 = top - 0.25;
    const va = ROAD_V - s * w, vb = ROAD_V + s * w;
    B.quad([pu, va, y0], [pu, vb, y0], [pu, vb, y1], [pu, va, y1], M.date, [cu, ROAD_V, y0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    B.beam([u - s * 0.15, vN], [u - s * 0.15, vS], 0.3, top - 0.12, top + 0.25, top - 0.12, top + 0.25, M.lime, { bottom: true });
    B.rail([u - s * 0.2, vN - 1], [u - s * 0.2, vS + 1], top + 0.25, top + 0.25, 1.0, pitch);
    // The four piers flanking the arch carry gilt crosses in the reference photos.
    for (const v of [vN + 0.7, vS - 0.7]) {
      const pu2 = cu + s * (hw - 0.1);
      pier(pu2, v, 0.75, L.road - 2, top + 1.9);
      B.cyl(pu2, v, 0.6, 0.15, top + 2.15, top + 2.5, M.lime, 4, false);
      B.cross(pu2, v, top + 2.45, 1.1);
    }
  }

  // South abutment, then open spans on capped fieldstone piers.
  embank(vS, -131, HALF + 0.2, "rail");
  const span = (va, vb, half = HALF) => {
    B.beam(at(va), at(vb), half, Y(va) - 0.6, Y(va), Y(vb) - 0.6, Y(vb), M.soffit, { top: M.pavers, bottom: true });
  };
  const edge = (va, vb, o) => B.rail(at(va, o), at(vb, o), Y(va), Y(vb), 1.2, pitch);
  const bent = (v, half = HALF) => {
    const y = Y(v);
    B.beam(at(v - 0.5), at(v + 0.5), half + 0.2, y - 9, y - 0.6, y - 9, y - 0.6, M.field);
    for (const s of [-1, 1]) pier(...at(v, s * (half + 0.1)), 0.5, y - 9, y + 1.35);
  };
  const run = (vs) => {
    for (let k = 1; k < vs.length; k++) {
      span(vs[k - 1], vs[k]);
      for (const s of [-1, 1]) edge(vs[k - 1] - 0.5, vs[k] + 0.5, s * (HALF - 0.1));
    }
    for (const v of vs.slice(1, -1)) bent(v);
  };
  run([-131, -140.5, -150, -159]);
  run([-164, -174, -184, -192.5, -200.5, -203]);
  bent(-131.3); bent(-159); bent(-164);

  // Mid landing with the stairs and the glass elevator pavilion.
  const lu = axisU(-161.5), ly = Y(-161.5);
  B.box(lu - HALF - 2.4, -164, lu + HALF + 3, -159, ly - 0.6, ly, M.soffit, { top: M.pavers, bottom: true });
  for (const s of L.stairs) {
    const n = Math.round((s.y0 - s.y1) / 0.2);
    for (let k = 0; k < n; k++) {
      const a = lerp(s.top, s.bottom, k / n), b = lerp(s.top, s.bottom, (k + 1) / n), y = lerp(s.y0, s.y1, (k + 1) / n);
      B.box(s.u - 1.1, Math.min(a, b), s.u + 1.1, Math.max(a, b), y - 0.5, y, M.granite, { bottom: true });
    }
    for (const o of [-1.15, 1.15]) B.beam([s.u + o, s.top], [s.u + o, s.bottom], 0.12, s.y0 - 0.8, s.y0 + 0.3, s.y1 - 0.8, s.y1 + 0.3, M.field, { top: M.lime });
    for (const o of [-1.15, 1.15]) B.rail([s.u + o, s.top], [s.u + o, s.bottom], s.y0 + 0.3, s.y1 + 0.3, 0.8, pitch);
  }
  const eu = lu + HALF + 1.5, ev = -166.2;
  B.box(eu - 1.6, ev - 1.8, eu + 1.6, ev + 2.2, ly - 9, ly, M.field);
  B.box(eu - 1.4, ev - 1.6, eu + 1.4, ev + 1.6, ly, ly + 3.2, M.glass);
  for (const a of [-1, 1]) for (const b of [-1, 1]) B.post(eu + a * 1.4, ev + b * 1.6, 0.1, ly, ly + 3.2, M.iron);
  B.post(eu + 1.4, ev, 0.06, ly, ly + 3.2, M.iron);
  B.box(eu - 1.8, ev - 2, eu + 1.8, ev + 2, ly + 3.2, ly + 3.5, M.iron, { bottom: true });
  B.rail([lu - HALF - 2.3, -159.1], [lu - HALF - 2.3, -163.9], ly, ly, 1.2, pitch);
  B.rail([lu - HALF - 2.3, -159.1], [lu - HALF, -159.1], ly, ly, 1.2, pitch);
  B.rail([lu + HALF + 2.9, -159.1], [lu + HALF + 2.9, -163.9], ly, ly, 1.2, pitch);

  // Steps down at the south end (OSM way/672695723).
  const n = Math.round((Y(-203) - Y(SOUTH)) / 0.2);
  for (let k = 0; k < n; k++) {
    const a = lerp(-203, SOUTH, k / n), b = lerp(-203, SOUTH, (k + 1) / n);
    B.beam(at(a), at(b), 1.6, Y(b) - 8, Y(b), Y(b) - 8, Y(b), M.field, { top: M.granite });
  }
  for (const s of [-1, 1]) B.beam(at(-203, s * 1.75), at(SOUTH, s * 1.75), 0.15, Y(-203) - 8, Y(-203) + 1, Y(SOUTH) - 8, Y(SOUTH) + 1, M.field, { top: M.lime });
}

// ---- Villanova Station: Spring Mill road bridge and track underpass ------

function buildStationBridge(B, grid, spec, detail) {
  const { F, L } = stationFrame(spec);
  B.F = F;
  const yDeck = stationDeckY(grid, F, L);
  const half = spec.half, walk = spec.sidewalk_w;
  const gAt = (u, v = 0) => meshHeight(grid, ...F.w(u, v));
  const Y = (u) => {
    const g = gAt(u);
    if (u < 30) return lerp(g, yDeck, smooth((u - 16) / 14));
    if (u > L - 4) return lerp(yDeck, g, smooth((u - (L - 4)) / 14));
    return yDeck;
  };
  const U0 = 12, U1 = L + 14;
  const n = Math.max(8, Math.round((U1 - U0) / (detail ? 3.2 : 6)));
  const open0 = 46, open1 = 78; // track band under the deck
  for (let k = 0; k < n; k++) {
    const a = lerp(U0, U1, k / n), b = lerp(U0, U1, (k + 1) / n);
    const ya = Y(a), yb = Y(b), ga = gAt(a), gb = gAt(b);
    const open = (a + b) / 2 > open0 && (a + b) / 2 < open1;
    const thick = open ? 0.85 : 0.35;
    B.beam([a, 0], [b, 0], half, ya - thick, ya, yb - thick, yb, M.soffit, { top: M.road, bottom: open });
    B.beam([a, -(half + walk / 2)], [b, -(half + walk / 2)], walk / 2, ya - 0.12, ya + 0.08, yb - 0.12, yb + 0.08, M.concrete, { top: M.path });
    if (!open) {
      B.beam([a, 0], [b, 0], half + 0.35, Math.min(ga, gb) - 1.2, ya - thick, Math.min(ga, gb) - 1.2, yb - thick, M.concrete);
    }
    for (const s of [1, -1]) {
      const v = s > 0 ? half + 0.18 : -(half + walk + 0.18);
      B.beam([a, v], [b, v], 0.22, ya, ya + 1.05, yb, yb + 1.05, M.concrete);
      B.beam([a, v], [b, v], 0.28, ya + 1.05, ya + 1.18, yb + 1.05, yb + 1.18, M.lime);
    }
  }
  // Abutments at the ends of the open rail span.
  for (const u of [open0, open1]) {
    const y = Y(u), g = gAt(u);
    B.box(u - 1.1, -(half + walk + 0.4), u + 1.1, half + 0.5, g - 1.4, y - 0.8, M.concrete);
  }
  // Wing walls easing the fill back to grade.
  for (const [u, dir] of [[U0 + 2, -1], [U1 - 2, 1]]) {
    const y = Y(u), g = gAt(u);
    for (const s of [1, -1]) {
      const v = s > 0 ? half + 0.4 : -(half + walk + 0.4);
      B.beam([u, v], [u + dir * 8, v + s * 1.6], 0.28, g - 0.8, y + 0.4, g - 0.4, g + 0.7, M.concrete);
    }
  }

  // Pedestrian underpass: hide the draped tunnel ribbons and show the portals.
  const south = spec.south_portal, north = spec.north_portal;
  const portal = (p, q) => {
    const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
    const dx = q[0] - p[0], dz = q[1] - p[1], len = Math.hypot(dx, dz) || 1;
    const ux = dx / len, uz = dz / len, px = -uz, pz = ux;
    const g = meshHeight(grid, mx, mz);
    const hw = 1.7, hd = 1.3, h = 2.6;
    const corner = (sx, sz, y) => [mx + ux * sx * hd + px * sz * hw, mz + uz * sx * hd + pz * sz * hw, y];
    const W = WORLD;
    const save = B.F;
    B.F = W;
    B.hexa(
      [corner(-1, -1, g - 0.4), corner(1, -1, g - 0.4), corner(1, 1, g - 0.4), corner(-1, 1, g - 0.4)],
      [corner(-1, -1, g + h), corner(1, -1, g + h), corner(1, 1, g + h), corner(-1, 1, g + h)],
      M.concrete, { bottom: false },
    );
    B.quad(corner(-1, -0.72, g + 0.05), corner(-1, 0.72, g + 0.05), corner(-1, 0.72, g + 2.15), corner(-1, -0.72, g + 2.15), M.dark, [mx, mz, g + 1]);
    B.F = save;
  };
  portal(south, [south[0] + 2.4, south[1] + 1.6]);
  portal(north, [north[0] - 2.2, north[1] - 1.5]);
  const save = B.F;
  B.F = WORLD;
  const tun = pairs(spec.tunnel);
  for (let i = 1; i < tun.length; i++) {
    const a = tun[i - 1], b = tun[i];
    const ya = meshHeight(grid, a[0], a[1]) - 0.15, yb = meshHeight(grid, b[0], b[1]) - 0.15;
    B.beam(a, b, 1.15, ya - 0.2, ya, yb - 0.2, yb, M.dark, { top: M.path });
  }
  B.F = save;
}

const WORLD = { w: (x, z) => [x, z], l: (x, z) => [x, z] };

/** Append site ground layers and solids to a mesh from prepareMesh. */
export function addSites(mesh, data, grid, levels, detail = true, plan = []) {
  const spec = stationSpec(data);
  const ground = [], verts = [], idx = [];
  const merge = (B) => {
    const base = mesh.vertices.length / MESH_STRIDE + verts.length / MESH_STRIDE;
    for (const t of B.v) verts.push(t);
    for (const t of B.i) idx.push(base + t);
  };
  for (const s of data?.sites || []) {
    const F = frame(s.frame);
    for (const layer of s.layers) drape(ground, F, layer, grid, detail ? 10 : 24);
    const B = new Builder(F);
    B.plan = plan;
    buildSite(B, s, grid, detail);
    merge(B);
  }
  const B = new Builder(CHURCH);
  buildPlaza(B, levels);
  buildBridge(B, levels, detail);
  merge(B);
  const S = new Builder(stationFrame(spec).F);
  buildStationBridge(S, grid, spec, detail);
  merge(S);
  const cat = (T, a, b) => { const o = new T(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
  return {
    ground: cat(Float32Array, clipStationGround(mesh.ground, spec), ground),
    vertices: cat(Float32Array, mesh.vertices, verts),
    indices: cat(Uint32Array, mesh.indices, idx),
  };
}

/** Drop generated trees on traced paving or cleared lawns and add the traced ones. */
export function siteTrees(trees, data) {
  if (!data?.sites) return trees;
  const sites = data.sites.map((s) => ({ F: frame(s.frame), zone: s.zone, clear: s.clear, hard: s.layers.filter((l) => l.m !== M.lawn && l.m !== 50) }));
  const paved = (x, z) => sites.some(({ F, zone, clear, hard }) => {
    const [u, v] = F.l(x, z);
    if (clear && inRing(u, v, clear)) return true;
    if (!inRing(u, v, zone)) return false;
    return hard.some(({ v: P, i }) => {
      for (let t = 0; t < i.length; t += 3) {
        const a = i[t] * 2, b = i[t + 1] * 2, c = i[t + 2] * 2;
        const e = (p, q) => (P[q] - P[p]) * (v - P[p + 1]) - (P[q + 1] - P[p + 1]) * (u - P[p]);
        const s1 = e(a, b), s2 = e(b, c), s3 = e(c, a);
        if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) return true;
      }
      return false;
    });
  });
  return [...trees.filter((t) => !paved(t[0], t[1])), ...(data.trees || [])];
}
