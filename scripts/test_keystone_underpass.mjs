#!/usr/bin/env node
/** North Ithan under the Keystone Corridor by Lower Bartley Lot.
 *  Samples the road profile, clearance under the deck, and level rails. */
import fs from "node:fs";
import { prepareTerrain, prepareMesh, meshHeight } from "../web/terrain.js";
import { addSites, createSiteLevels, gradeSites } from "../web/site.js";
import { clipGround } from "../web/keystone_underpass.js";

const load = (n) => JSON.parse(fs.readFileSync(new URL(`../data/${n}`, import.meta.url), "utf8"));
const campus = load("campus.min.json");
const sites = load("sites.json");
const errors = [];
const check = (ok, msg) => { console.log(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) errors.push(msg); };
const f2 = (v) => v.toFixed(2);

const K = sites.keystone_underpass;
check(!!K, "sites.json carries the keystone_underpass record");
check(Math.abs(K.posted_clearance - 3.15) < 0.01, `posted clearance is 10'4" (${K.posted_clearance} m)`);

const grid = gradeSites(prepareTerrain(load("terrain.json"), campus.buildings), campus.buildings, sites);
const L = grid.keystone;
check(!!L?.core, "terrain around the underpass is graded on a fine patch");
const levels = createSiteLevels(grid, campus.buildings);
const base = prepareMesh(new Float32Array(0), new Uint32Array(0), grid, campus.buildings);
const { vertices: V, indices: I } = addSites(base, { sites: [] }, grid, levels, true);

const [ox, oz] = K.frame;
const tris = [];
for (let i = 0; i < I.length; i += 3) {
  const a = I[i] * 12;
  if (Math.abs(V[a] - ox) > 80 || Math.abs(V[a + 2] - oz) > 80 || Math.abs(V[a + 4]) < 0.7) continue;
  const p = [a, I[i + 1] * 12, I[i + 2] * 12].map((k) => [V[k], V[k + 1], V[k + 2]]);
  tris.push({ p, up: V[a + 4] > 0, m: V[a + 8], x0: Math.min(p[0][0], p[1][0], p[2][0]), x1: Math.max(p[0][0], p[1][0], p[2][0]),
    z0: Math.min(p[0][2], p[1][2], p[2][2]), z1: Math.max(p[0][2], p[1][2], p[2][2]) });
}
const heights = (x, z, up, mats) => {
  const out = [];
  for (const t of tris) {
    if (t.up !== up || (mats && !mats.includes(t.m)) || x < t.x0 - 0.01 || x > t.x1 + 0.01 || z < t.z0 - 0.01 || z > t.z1 + 0.01) continue;
    const [A, B, D] = t.p;
    const den = (B[2] - D[2]) * (A[0] - D[0]) + (D[0] - B[0]) * (A[2] - D[2]);
    if (Math.abs(den) < 1e-9) continue;
    const w1 = ((B[2] - D[2]) * (x - D[0]) + (D[0] - B[0]) * (z - D[2])) / den;
    const w2 = ((D[2] - A[2]) * (x - D[0]) + (A[0] - D[0]) * (z - D[2])) / den;
    const w3 = 1 - w1 - w2;
    if (Math.min(w1, w2, w3) < -1e-4) continue;
    out.push(w1 * A[1] + w2 * B[1] + w3 * D[1]);
  }
  return out;
};
const RAIL = [22], STEEL = [41, 62];

// Rails stay level across the span.
let gaps = 0, off = 0, step = 0, railMin = Infinity, railMax = -Infinity;
for (const f of [L.sw, L.ne]) {
  let prev = null;
  for (let t = L.ta + 0.25; t < L.tb - 0.2; t += 0.25) {
    const hs = heights(...L.F.w(t, f(t)), true, RAIL);
    if (!hs.length) { gaps++; continue; }
    const y = Math.max(...hs);
    railMin = Math.min(railMin, y);
    railMax = Math.max(railMax, y);
    off = Math.max(off, Math.abs(y - L.railY(t)));
    if (prev != null) step = Math.max(step, Math.abs(y - prev));
    prev = y;
  }
}
check(gaps === 0, `deck is continuous along both outer tracks (${gaps} gaps)`);
check(off < 0.08 && step < 0.05, `rails follow the level lidar profile (off ${f2(off)} m, step ${f2(step)} m)`);
check(railMax - railMin < 0.12, `rails stay level across the span (Δ ${f2(railMax - railMin)} m)`);

// Clearance between the road and the girders ≥ posted maxheight.
let clear = Infinity, roadOff = 0;
for (const s of [-3, -1, 1, 3]) for (const o of [-2, 0, 2]) {
  const [x, z] = L.R.w(s, o), g = meshHeight(grid, x, z);
  const under = heights(x, z, false, STEEL);
  clear = Math.min(clear, under.length ? Math.min(...under) - g : -1);
  roadOff = Math.max(roadOff, Math.abs(g - L.road(s)));
}
check(clear >= K.posted_clearance && clear < 5, `clearance under the girders ${f2(clear)} m (posted ${K.posted_clearance} m)`);
check(roadOff < 0.15, `road under the span sits on the lidar cut (off ${f2(roadOff)} m)`);

// Road approaches: smooth vertical curves into the cut.
let grade = 0, kink = 0, last = null, lastG = null;
const profile = [];
for (let u = -40; u <= 50; u += 2) {
  const y = meshHeight(grid, ...L.R.w(u, 0));
  profile.push([u, y]);
  if (last != null) {
    const g = (y - last) / 2;
    grade = Math.max(grade, Math.abs(g));
    if (lastG != null) kink = Math.max(kink, Math.abs(g - lastG));
    lastG = g;
  }
  last = y;
}
check(grade < 0.12, `steepest road grade ${(grade * 100).toFixed(1)}%`);
check(kink < 0.06, `largest change of road grade ${(kink * 100).toFixed(1)}%`);
const underY = meshHeight(grid, ...L.R.w(0, 0));
const swApproach = meshHeight(grid, ...L.R.w(-30, 0));
check(underY < swApproach - 0.8, `road is cut below the SW approach (under ${f2(underY)}, approach ${f2(swApproach)})`);
check(L.deckY - underY >= K.posted_clearance + K.depth - 0.05,
  `rail-to-road gap ${f2(L.deckY - underY)} m covers deck + posted clearance`);
check(L.ta < L.tb, `solid bed runs low→high along the rails (ta ${f2(L.ta)}, tb ${f2(L.tb)})`);

// Abutments stand on both sides of the road.
for (const s of [K.span[0] - 0.4, K.span[1] + 0.4]) {
  const hs = heights(...L.R.w(0, s), true, [4]);
  check(hs.length && Math.abs(Math.max(...hs) - (L.deckY - K.depth)) < 0.08, `abutment seat at s=${s.toFixed(1)}`);
}

// Lower Bartley lot entrance side sits near the SW approach grade.
{
  const [lx, lz] = K.lot;
  const lotY = meshHeight(grid, lx + 35, lz + 12);
  const swY = meshHeight(grid, ...L.R.w(-20, -6));
  check(Math.abs(lotY - swY) < 2.5, `Lower Bartley entrance grade ties in (lot ${f2(lotY)}, approach ${f2(swY)})`);
}

// Generated rail ribbon is cut away beneath the deck.
{
  const tri = [[-1, -1], [1, -1], [0, 1]].flatMap(([t, o]) => { const [x, z] = L.F.w(t, o); return [x, 0, z, 0, 1, 0, 0, 0, 22, 0, 0, 0]; });
  check(clipGround(Float32Array.from(tri), grid, true).length === 0, "no draped rail is left under the deck");
}

// Walk graph follows the sidewalk tunnel under the span.
const G = campus.graph, nodes = [];
for (let i = 0; i < G.nodes.length; i += 2) nodes.push([G.nodes[i], G.nodes[i + 1]]);
const adj = new Map();
for (const e of G.edges) for (const [a, b] of [[e.a, e.b], [e.b, e.a]]) { if (!adj.has(a)) adj.set(a, []); adj.get(a).push(b); }
const nearest = ([x, z]) => {
  let best = -1, d = Infinity;
  nodes.forEach((p, i) => { const q = Math.hypot(p[0] - x, p[1] - z); if (adj.has(i) && q < d) { d = q; best = i; } });
  return best;
};
const route = (s, t) => {
  const prev = new Map([[s, -1]]), q = [s];
  for (let i = 0; i < q.length; i++) {
    if (q[i] === t) { const P = []; for (let n = t; n >= 0; n = prev.get(n)) P.unshift(nodes[n]); return P; }
    for (const v of adj.get(q[i]) || []) if (!prev.has(v)) { prev.set(v, q[i]); q.push(v); }
  }
  return null;
};
const swEnd = nearest(L.R.w(-12, K.walk)), neEnd = nearest(L.R.w(12, K.walk));
const through = route(swEnd, neEnd);
check(!!through && through.length < 10, "walk graph runs through the sidewalk underpass");
if (through) {
  const ys = levels.profile(through.map(([x, z]) => ({ x, z })));
  const mid = through[Math.floor(through.length / 2)];
  const [u] = L.R.l(...mid);
  check(Math.abs(u) < 14, "route crosses under the span");
  check(Math.abs(ys[Math.floor(ys.length / 2)] - L.road(u)) < 0.5, "walkers follow the cut grade under the deck");
}

console.log(errors.length ? `\n${errors.length} failure(s)` : "\nall keystone underpass checks passed");
process.exit(errors.length ? 1 : 0);
