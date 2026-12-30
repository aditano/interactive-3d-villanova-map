/**
 * Crosswalk markings and traffic signals from data/crossings.json, plus the
 * signal timing shared with sim.js. Output is merged into the mesh from addSites.
 */
import { MESH_STRIDE, meshHeight, normalAt } from "./terrain.js?v=hotfixgl-20261230223532";
import { stationDeckAt } from "./site.js?v=hotfixgl-20261230223532";

// Material ids shared with gl.js (90-95 are the signal materials).
const M = {
  brick: 48, paint: 51, metal: 13, black: 31,
  red: 90, amber: 91, green: 92, hand: 93, walk: 94, housing: 95,
};

const OVERHANG = 1.5; // crossing endpoints sit this far beyond the road edge
const BAR = 0.6, PITCH = 1.2, EDGE = 0.3;
const LIFT = 0.02, DECK_LIFT = 0.08;

// Signal cycle in seconds; gl.js repeats these numbers.
export const SIGNAL_CYCLE = 40;
const WALK = 12, CLEAR = 20, GREEN_END = 36;

const list = (data) => (Array.isArray(data) ? data : Array.isArray(data?.crossings) ? data.crossings : []);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const unit = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };

/** Polyline geometry of one crossing, or null when it is unusable. */
export function crossingGeom(x) {
  const f = x?.pts;
  if (!Array.isArray(f) || f.length < 4) return null;
  const pts = [];
  for (let i = 0; i + 1 < f.length; i += 2) {
    const p = [f[i], f[i + 1]];
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) return null;
    const q = pts[pts.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.01) pts.push(p);
  }
  if (pts.length < 2) return null;
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = cum[cum.length - 1];
  const seg = (s) => { let i = 1; while (i < pts.length - 1 && cum[i] < s) i++; return i; };
  const at = (s) => {
    const i = seg(s), a = pts[i - 1], b = pts[i], t = (s - cum[i - 1]) / (cum[i] - cum[i - 1]);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  const along = (s) => { const i = seg(s); return unit(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); };
  const project = (px, pz) => {
    let best = Infinity, out = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], L = cum[i] - cum[i - 1];
      const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
      const t = clamp((px - a[0]) * dx + (pz - a[1]) * dz, 0, L);
      const d = Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t);
      if (d < best) { best = d; out = cum[i - 1] + t; }
    }
    return out;
  };
  const mid = Array.isArray(x.c) ? project(x.c[0], x.c[1]) : len / 2;
  const w = along(mid);
  let dir = Array.isArray(x.dir) && Math.hypot(x.dir[0], x.dir[1]) > 0.1 ? unit(x.dir[0], x.dir[1]) : [w[1], -w[0]];
  // Too shallow a skew would smear the markings along the road.
  if (Math.abs(dir[0] * w[1] - dir[1] * w[0]) < 0.45) dir = [w[1], -w[0]];
  const half = x.half > 0 ? x.half : 3;
  const depth = x.depth > 0 ? clamp(x.depth, 1, 8) : 3;
  const inset = Math.min(OVERHANG, len * 0.2);
  return { x, pts, cum, len, at, along, project, mid, dir, half, depth, s0: inset, s1: len - inset, c: at(mid) };
}

/** Seconds into the cycle at time t for a crossing with the given offset. */
const cycleAt = (offset, t) => (((t + offset) % SIGNAL_CYCLE) + SIGNAL_CYCLE) % SIGNAL_CYCLE;

/** Phase of a signal: { walk, clear, vehicle: "red" | "amber" | "green" }. */
export function signalPhase(offset, t) {
  const p = cycleAt(offset, t);
  return { walk: p < WALK, clear: p >= WALK && p < CLEAR, vehicle: p < CLEAR ? "red" : p < GREEN_END ? "green" : "amber" };
}
export const walkAllowed = (offset, t) => cycleAt(offset, t) < WALK;

/**
 * Signalized crossings with their cycle offsets. Crossings of one junction
 * share a clock; legs at right angles alternate.
 */
export function signalPlan(data) {
  const out = [];
  for (const x of list(data)) {
    if (x?.type !== "traffic_signals") continue;
    const g = crossingGeom(x);
    if (!g) continue;
    let lead = out.find((o) => Math.hypot(o.g.c[0] - g.c[0], o.g.c[1] - g.c[1]) < 45);
    let offset;
    if (lead) {
      lead = lead.lead;
      const parallel = Math.abs(lead.g.dir[0] * g.dir[0] + lead.g.dir[1] * g.dir[1]) > 0.7;
      offset = (lead.offset + (parallel ? 0 : SIGNAL_CYCLE / 2)) % SIGNAL_CYCLE;
    } else {
      const h = Math.sin(Math.round(g.c[0]) * 12.9898 + Math.round(g.c[1]) * 78.233) * 43758.5453;
      offset = Math.floor((h - Math.floor(h)) * SIGNAL_CYCLE);
    }
    const e = { g, offset };
    e.lead = lead || e;
    out.push(e);
  }
  return out;
}

// ---- markings -------------------------------------------------------------

/** Stretches of the crossing that lie on drawn road surface. */
function roadSpans(g, onRoad) {
  if (!onRoad) return [[g.s0, g.s1]];
  const spans = [], step = 0.25;
  let open = null;
  for (let s = 0; s <= g.len + 1e-6; s += step) {
    const on = onRoad(...g.at(s));
    if (on && open == null) open = s;
    if (!on && open != null) { spans.push([open, s - step]); open = null; }
  }
  if (open != null) spans.push([open, g.len]);
  const out = [];
  for (const sp of spans) {
    const last = out[out.length - 1];
    if (last && sp[0] - last[1] < 1) last[1] = sp[1];
    else out.push(sp);
  }
  const keep = out.filter(([a, b]) => b - a >= BAR);
  return keep.length ? keep : null;
}

function paintCrossing(g, emit, maxEdge, onRoad) {
  const spans = roadSpans(g, onRoad);
  for (const [a, b] of spans || [[g.s0, g.s1]]) paintSpan(g, a, b, emit, maxEdge, spans ? onRoad : null);
}

function paintSpan(g, s0, s1, emit, maxEdge, onRoad) {
  const span = s1 - s0;
  if (span < BAR) return;
  const w = g.along((s0 + s1) / 2);
  const sin = Math.max(0.45, Math.abs(g.dir[0] * w[1] - g.dir[1] * w[0]));
  // Quad from s0..s1 along the walk and t0..t1 along traffic.
  const rect = (s0, s1, t0, t1, m) => {
    const cuts = [s0, ...g.cum.filter((c) => c > s0 + 0.01 && c < s1 - 0.01), s1];
    const nt = Math.max(1, Math.ceil((t1 - t0) / maxEdge));
    const P = (s, t) => {
      const p = g.at(s);
      return [p[0] + g.dir[0] * t, p[1] + g.dir[1] * t, s, t];
    };
    for (let k = 1; k < cuts.length; k++) {
      const ns = Math.max(1, Math.ceil((cuts[k] - cuts[k - 1]) / maxEdge));
      for (let i = 0; i < ns; i++) {
        const a = cuts[k - 1] + ((cuts[k] - cuts[k - 1]) * i) / ns, b = cuts[k - 1] + ((cuts[k] - cuts[k - 1]) * (i + 1)) / ns;
        for (let j = 0; j < nt; j++) {
          const c = t0 + ((t1 - t0) * j) / nt, d = t0 + ((t1 - t0) * (j + 1)) / nt;
          emit(P(a, c), P(b, c), P(b, d), P(a, d), m);
        }
      }
    }
  };
  const h = g.depth / 2;
  // Trim a bar's ends on curves so they stay on the asphalt.
  const reach = (s, t, sign) => {
    if (!onRoad) return t;
    const p = g.at(s);
    let r = t;
    while (r > 0.4 && !onRoad(p[0] + g.dir[0] * r * sign, p[1] + g.dir[1] * r * sign)) r -= 0.25;
    return Math.max(0.4, r);
  };
  const bars = (t) => {
    const bar = Math.min(span, BAR / sin), pitch = PITCH / sin;
    const n = Math.max(1, Math.floor((span - bar) / pitch + 1e-6) + 1);
    const first = s0 + (span - ((n - 1) * pitch + bar)) / 2;
    for (let i = 0; i < n; i++) {
      const a = first + i * pitch, b = a + bar;
      rect(a, b, -Math.min(reach(a, t, -1), reach(b, t, -1)), Math.min(reach(a, t, 1), reach(b, t, 1)), M.paint);
    }
  };
  const edges = () => { rect(s0, s1, -h, -h + EDGE, M.paint); rect(s0, s1, h - EDGE, h, M.paint); };
  switch (g.x.pattern) {
    case "zebra": bars(h); break;
    case "ladder": edges(); bars(h - EDGE); break;
    case "lines": edges(); break;
    case "pavers": rect(s0, s1, -h, h, M.brick); break;
    default: break;
  }
}

// ---- solids ---------------------------------------------------------------

class Solids {
  constructor(base) { this.base = base; this.v = []; this.i = []; this.phase = 0; }
  quad(P, n, m, uv) {
    const k = this.base + this.v.length / MESH_STRIDE;
    const ex = m >= 90 ? this.phase : 0;
    for (let j = 0; j < 4; j++) {
      const t = uv ? uv[j] : [P[j][0] + P[j][2], P[j][1]];
      this.v.push(P[j][0], P[j][1], P[j][2], n[0], n[1], n[2], t[0], t[1], m, 0, ex, 0);
    }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /** Box centred at (x, z); `f` is its forward axis, hf and hs the half sizes. */
  box(x, z, f, hf, hs, y0, y1, m) {
    const s = [-f[1], f[0]];
    const C = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => [x + f[0] * hf * a + s[0] * hs * b, z + f[1] * hf * a + s[1] * hs * b]);
    const N = [s, [-f[0], -f[1]], [-s[0], -s[1]], f];
    for (let k = 0; k < 4; k++) {
      const a = C[k], b = C[(k + 1) % 4];
      this.quad([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], [N[k][0], 0, N[k][1]], m);
    }
    this.quad(C.map((p) => [p[0], y1, p[1]]), [0, 1, 0], m);
    this.quad(C.map((p) => [p[0], y0, p[1]]), [0, -1, 0], m);
  }
  /** Flat panel facing f, centred at (x, y, z). */
  panel(x, y, z, f, hw, hh, m) {
    const s = [-f[1] * hw, f[0] * hw];
    this.quad([[x - s[0], y - hh, z - s[1]], [x + s[0], y - hh, z + s[1]], [x + s[0], y + hh, z + s[1]], [x - s[0], y + hh, z - s[1]]],
      [f[0], 0, f[1]], m, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }
  post(x, z, r0, r1, y0, y1, m, n) {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.2832, b = ((k + 1) / n) * 6.2832, c = (a + b) / 2;
      const A = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)];
      this.quad([[x + A[0] * r0, y0, z + A[1] * r0], [x + B[0] * r0, y0, z + B[1] * r0], [x + B[0] * r1, y1, z + B[1] * r1], [x + A[0] * r1, y1, z + A[1] * r1]],
        [Math.cos(c), 0, Math.sin(c)], m);
      this.quad([[x, y1, z], [x + A[0] * r1, y1, z + A[1] * r1], [x + B[0] * r1, y1, z + B[1] * r1], [x, y1, z]], [0, 1, 0], m);
    }
  }
}

const ASPHALT = new Set([7, 28, 44, 46, 53]);

/** Test for whether a point is on a road near (cx, cz). */
function roadTest(ground, roads, cx, cz, R, margin = 0.5) {
  const segs = [], tris = [];
  for (const r of roads || []) {
    const h = Math.max(2, Math.min(7, (r.w || 4) * 0.5)) + margin;
    for (let i = 1; i < (r.pts || []).length; i++) {
      const a = r.pts[i - 1], b = r.pts[i];
      if (Math.min(a.x, b.x) > cx + R + h || Math.max(a.x, b.x) < cx - R - h || Math.min(a.z, b.z) > cz + R + h || Math.max(a.z, b.z) < cz - R - h) continue;
      segs.push([a, b, h]);
    }
  }
  for (let i = 0; i < ground.length; i += 36) {
    if (!ASPHALT.has(ground[i + 8])) continue;
    const x0 = ground[i], x1 = ground[i + 12], x2 = ground[i + 24];
    if (Math.min(x0, x1, x2) > cx + R || Math.max(x0, x1, x2) < cx - R) continue;
    const z0 = ground[i + 2], z1 = ground[i + 14], z2 = ground[i + 26];
    if (Math.min(z0, z1, z2) > cz + R || Math.max(z0, z1, z2) < cz - R) continue;
    tris.push([x0, z0, x1, z1, x2, z2]);
  }
  const side = (ax, az, bx, bz, x, z) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
  const hit = (x, z) => segs.some(([a, b, h]) => {
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    return Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < h;
  }) || tris.some(([ax, az, bx, bz, qx, qz]) => {
    const p = side(ax, az, bx, bz, x, z), q = side(bx, bz, qx, qz, x, z), r = side(qx, qz, ax, az, x, z);
    return (p >= 0 && q >= 0 && r >= 0) || (p <= 0 && q <= 0 && r <= 0);
  });
  if (margin <= 0) return hit;
  return (x, z) => hit(x, z) || hit(x + 0.4, z) || hit(x - 0.4, z) || hit(x, z + 0.4) || hit(x, z - 0.4);
}

function buildSignals(S, { g, offset }, onRoad, heightAt, poles, detail) {
  S.phase = offset;
  const n = detail ? 8 : 5;
  for (const end of [0, 1]) {
    const sEnd = end ? g.len : 0, sign = end ? 1 : -1;
    const w = g.along(end ? g.len - 0.01 : 0);
    const out = [w[0] * sign, w[1] * sign];
    // Right-hand traffic passes with this pole on its right: right of d is (-dz, dx).
    let d = g.dir;
    if (-d[1] * out[0] + d[0] * out[1] < 0) d = [-d[0], -d[1]];
    const face = [-d[0], -d[1]];
    const inward = [d[1], -d[0]]; // left of traffic, back over the road
    const side = g.depth / 2 + 0.7;
    let spot = null;
    search: for (let k = 0; k <= 16; k++) {
      const p = g.at(sEnd + sign * (k * 0.5 - 0.5));
      for (const o of [side, -side, side + 1, -side - 1]) {
        const x = p[0] + d[0] * o, z = p[1] + d[1] * o;
        if (!onRoad(x, z)) { spot = [x, z]; break search; }
      }
    }
    if (!spot) continue;
    const [x, z] = spot;
    const y = heightAt(x, z);
    const toRoad = [-out[0], -out[1]];
    // Neighbouring legs of a junction share one mast.
    const shared = poles.some((p) => Math.hypot(p[0] - x, p[1] - z) < 4);
    let px = x, pz = z, py = y;
    if (shared) {
      const q = [x + toRoad[0] * 0.8, z + toRoad[1] * 0.8];
      if (!onRoad(q[0], q[1])) { [px, pz] = q; py = heightAt(px, pz); }
      S.post(px, pz, 0.08, 0.07, py - 0.4, py + 3.3, M.black, n);
    } else {
      poles.push(spot);
      const top = y + 6.6;
      S.post(x, z, 0.24, 0.22, y - 0.4, y + 0.5, M.metal, n);
      S.post(x, z, 0.15, 0.1, y + 0.5, top, M.metal, n);
      const reach = (g.c[0] - x) * inward[0] + (g.c[1] - z) * inward[1];
      const arm = clamp(reach - g.half * 0.45, 2.5, 11);
      const ay = top - 0.35;
      S.box(x + inward[0] * arm / 2, z + inward[1] * arm / 2, inward, arm / 2, 0.07, ay - 0.07, ay + 0.07, M.metal);
      const heads = arm > 6.5 ? [arm - 0.3, arm * 0.5] : [arm - 0.3];
      for (const r of heads) {
        const hx = x + inward[0] * r, hz = z + inward[1] * r, hy = ay - 0.75;
        S.box(hx, hz, face, 0.15, 0.2, hy - 0.55, hy + 0.55, M.housing);
        S.box(hx - face[0] * 0.1, hz - face[1] * 0.1, face, 0.02, 0.33, hy - 0.68, hy + 0.68, M.black);
        S.box(hx, hz, face, 0.04, 0.04, hy + 0.55, ay, M.black);
        [M.red, M.amber, M.green].forEach((m, k) => S.panel(hx + face[0] * 0.18, hy + 0.34 - k * 0.34, hz + face[1] * 0.18, face, 0.14, 0.14, m));
      }
    }
    // Pedestrian head faces walkers waiting on the far curb.
    const hx = px + toRoad[0] * 0.3, hz = pz + toRoad[1] * 0.3, hy = py + 2.9;
    S.box(hx, hz, toRoad, 0.14, 0.46, hy - 0.26, hy + 0.26, M.black);
    const across = [-toRoad[1], toRoad[0]];
    for (const [m, o] of [[M.hand, -0.22], [M.walk, 0.22]]) {
      S.panel(hx + toRoad[0] * 0.17 + across[0] * o, hy, hz + toRoad[1] * 0.17 + across[1] * o, toRoad, 0.19, 0.21, m);
    }
  }
}

/**
 * Append crosswalk markings and signals to a mesh from addSites.
 * `roads` (campus.roads) and `station` (sites.station) are optional.
 */
export function addCrossings(mesh, data, grid, { roads = null, station, detail = true } = {}) {
  const all = list(data);
  if (!all.length) return mesh;
  const ground = [];
  const S = new Solids(mesh.vertices.length / MESH_STRIDE);
  const deckAt = (x, z) => stationDeckAt(grid, x, z, station || undefined);
  const heightAt = (x, z) => { const g = meshHeight(grid, x, z), d = deckAt(x, z); return d == null ? g : Math.max(g, d); };
  const emitGround = (a, b, c, d, m) => {
    for (const [x, z, u, v] of [a, b, c, a, c, d]) {
      const n = normalAt(grid, x, z);
      ground.push(x, meshHeight(grid, x, z) + LIFT, z, n[0], n[1], n[2], u, v, m, 0, 0, 0);
    }
  };
  // The Spring Mill deck is solid geometry drawn after the ground layers.
  const emitDeck = (a, b, c, d, m) => {
    const Q = [a, b, c, d];
    S.quad(Q.map(([x, z]) => [x, heightAt(x, z) + DECK_LIFT, z]), [0, 1, 0], m, Q.map((p) => [p[2], p[3]]));
  };
  for (const x of all) {
    if (!x || x.drawn_by || !x.pattern || x.pattern === "none" || x.type === "bridge" || x.type === "underpass") continue;
    const g = crossingGeom(x);
    if (!g) continue;
    const onRoad = roads?.length || mesh.ground.length ? roadTest(mesh.ground, roads, g.c[0], g.c[1], g.len + g.depth, 0) : null;
    paintCrossing(g, deckAt(g.c[0], g.c[1]) != null ? emitDeck : emitGround, detail ? 1.5 : 3, onRoad);
  }
  const poles = [];
  for (const sig of signalPlan(all)) {
    if (sig.g.x.drawn_by === "lancaster_ithan") continue;
    const onRoad = roadTest(mesh.ground, roads, sig.g.c[0], sig.g.c[1], sig.g.len + 14);
    buildSignals(S, sig, onRoad, heightAt, poles, detail);
  }
  const cat = (T, a, b) => { const o = new T(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
  return {
    ...mesh,
    ground: cat(Float32Array, mesh.ground, ground),
    vertices: cat(Float32Array, mesh.vertices, S.v),
    indices: cat(Uint32Array, mesh.indices, S.i),
  };
}
