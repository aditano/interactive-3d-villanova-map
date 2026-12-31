#!/usr/bin/env node
/** Area K: the rail bridge over South Ithan Avenue at Stadium station.
 *  Samples the built deck, both approaches, the clearance and the walk graph. */
import fs from "node:fs";
import { prepareTerrain, prepareMesh, meshHeight } from "../web/terrain.js";
import { addSites, createSiteLevels, gradeSites } from "../web/site.js";
import { clipGround } from "../web/ithan_bridge.js";

const load = (n) => JSON.parse(fs.readFileSync(new URL(`../data/${n}`, import.meta.url), "utf8"));
const campus = load("campus.min.json");
const sites = load("sites.json");
const errors = [];
const check = (ok, msg) => { console.log(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) errors.push(msg); };
const f2 = (v) => v.toFixed(2);

const K = sites.ithan_bridge;
check(!!K, "sites.json carries the ithan_bridge record");
const grid = gradeSites(prepareTerrain(load("terrain.json"), campus.buildings), campus.buildings, sites);
const L = grid.ithan;
check(!!L?.core, "terrain around the bridge is graded on a fine patch");
const levels = createSiteLevels(grid, campus.buildings);
const base = prepareMesh(new Float32Array(0), new Uint32Array(0), grid, campus.buildings);
const { vertices: V, indices: I } = addSites(base, { sites: [] }, grid, levels, true);

const [ox, oz] = K.frame;
const tris = [];
for (let i = 0; i < I.length; i += 3) {
  const a = I[i] * 12;
  if (Math.abs(V[a] - ox) > 110 || Math.abs(V[a + 2] - oz) > 110 || Math.abs(V[a + 4]) < 0.7) continue;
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
const RAIL = [22], STEEL = [41, 62], WALKWAY = [54, 47, 80];

// Deck: continuous over the span and matching the lidar rail profile.
let gaps = 0, off = 0, step = 0;
for (const f of [L.sw, L.ne]) {
  let prev = null;
  for (let t = L.ta + 0.25; t < L.tb - 0.2; t += 0.25) {
    const hs = heights(...L.F.w(t, f(t)), true, RAIL);
    if (!hs.length) { gaps++; continue; }
    const y = Math.max(...hs);
    off = Math.max(off, Math.abs(y - L.railY(t)));
    if (prev != null) step = Math.max(step, Math.abs(y - prev));
    prev = y;
  }
}
check(gaps === 0, `deck is continuous along both tracks (${gaps} gaps)`);
check(off < 0.05 && step < 0.05, `deck follows the lidar rail profile (off ${f2(off)} m, step ${f2(step)} m)`);

// Clearance between the road and the girders.
let clear = Infinity, roadOff = 0;
for (const f of [L.sw, L.ne]) for (const d of [-0.9, 0.9]) for (const s of [-3, -1, 1, 3]) {
  const o = f(0) + d, [x, z] = L.F.w(L.tAt(s, o), o), g = meshHeight(grid, x, z);
  const under = heights(x, z, false, STEEL);
  clear = Math.min(clear, under.length ? Math.min(...under) - g : -1);
  roadOff = Math.max(roadOff, Math.abs(g - L.road(L.toRoad(L.tAt(s, o), o)[0])));
}
check(clear >= K.posted_clearance && clear < 4, `clearance under the girders ${f2(clear)} m (posted ${K.posted_clearance} m)`);
check(roadOff < 0.1, `road under the span sits on the lidar grade (off ${f2(roadOff)} m)`);
check(Math.abs(L.deckY - meshHeight(grid, ...L.R.w(0, 0)) - 4.26) < 0.15, "rail and road are 4.26 m apart, as measured");

// Abutments stand on both sides of the road.
for (const s of [K.span[0] - 0.4, K.span[1] + 0.4]) {
  const hs = heights(...L.R.w(0, s), true, [4]);
  check(hs.length && Math.abs(Math.max(...hs) - (L.deckY - K.depth)) < 0.05, `abutment seat at s=${s.toFixed(1)}`);
}

// Road approaches: smooth from the southwest up to the garage entrance and beyond.
let grade = 0, kink = 0, last = null, lastG = null;
for (let u = -80; u <= 90; u += 2) {
  const y = meshHeight(grid, ...L.R.w(u, 0));
  if (last != null) {
    const g = (y - last) / 2;
    grade = Math.max(grade, Math.abs(g));
    if (lastG != null) kink = Math.max(kink, Math.abs(g - lastG));
    lastG = g;
  }
  last = y;
}
check(grade < 0.1, `steepest road grade ${(grade * 100).toFixed(1)}%`);
check(kink < 0.05, `largest change of road grade ${(kink * 100).toFixed(1)}%`);
let cross = 0;
for (let u = -30; u <= 40; u += 2) for (const s of [-3.5, 3.5]) cross = Math.max(cross, Math.abs(meshHeight(grid, ...L.R.w(u, s)) - meshHeight(grid, ...L.R.w(u, 0))));
check(cross < 0.2, `road cross-section is level (max ${f2(cross)} m)`);

// Rail approaches meet the solid bed at both ends.
for (const f of [L.sw, L.ne]) {
  for (const [t, d] of [[L.ta, -0.5], [L.tb, 0.5]]) {
    const dy = Math.abs(meshHeight(grid, ...L.F.w(t + d, f(t + d))) - L.railY(t));
    check(dy < 0.15, `rail approach meets the deck at t=${t.toFixed(1)} (${f2(dy)} m)`);
  }
  let g = 0, prev = null;
  for (let t = K.t0 + 10; t <= L.tEnd - 10; t += 5) {
    const y = t > L.ta && t < L.tb ? L.railY(t) : meshHeight(grid, ...L.F.w(t, f(t)));
    if (prev != null) g = Math.max(g, Math.abs(y - prev) / 5);
    prev = y;
  }
  check(g < 0.06, `steepest rail grade ${(g * 100).toFixed(1)}%`);
}

// The generated rail ribbon is cut away beneath the deck.
{
  const tri = [[-1, -1], [1, -1], [0, 1]].flatMap(([t, o]) => { const [x, z] = L.F.w(t, o); return [x, 0, z, 0, 1, 0, 0, 0, 22, 0, 0, 0]; });
  check(clipGround(Float32Array.from(tri), grid, true).length === 0, "no draped rail is left under the deck");
}

// Walk graph.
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
const dense = (P, d = 0.5) => {
  const out = [];
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / d));
    for (let j = 0; j < k; j++) out.push({ x: a[0] + ((b[0] - a[0]) * j) / k, z: a[1] + ((b[1] - a[1]) * j) / k });
  }
  out.push({ x: P.at(-1)[0], z: P.at(-1)[1] });
  return out;
};
const north = nearest(L.R.w(K.paved[1] + 1.5, 8)), south = nearest(L.R.w(-16, K.walk + 0.4));
const through = route(north, south);
check(!!through && through.length < 8, "walk graph runs through the underpass");
{
  const P = dense(through || [[0, 0], [1, 1]]), ys = levels.profile(P);
  const sink = Math.max(...P.map((p, i) => Math.abs(ys[i] - meshHeight(grid, p.x, p.z))));
  const inside = P.every((p) => { const [u, s] = L.R.l(p.x, p.z); return Math.abs(u) > 6 || (s > K.span[0] + 0.5 && s < K.span[1] - 0.5); });
  check(sink < 0.01 && inside, "walkers pass under the deck on the ground, between the abutments");
}
for (const q of L.stairs) {
  const P = route(north, nearest(L.F.w(K.platforms[0] + 8, q.b[1])));
  check(!!P, `stair at o=${q.a[1]} is on the walk graph`);
  if (!P) continue;
  const D = dense(P), ys = levels.profile(D);
  let miss = 0, jump = 0;
  D.forEach((p, i) => {
    if (i) jump = Math.max(jump, Math.abs(ys[i] - ys[i - 1]));
    const [t] = L.F.l(p.x, p.z);
    if (t < q.a[0] + 0.5 || Math.abs(L.F.l(p.x, p.z)[1] - q.a[1]) > 0.2) return;
    const hs = heights(p.x, p.z, true, WALKWAY);
    miss = Math.max(miss, hs.length ? Math.min(...hs.map((h) => Math.abs(h - ys[i]))) : 9);
  });
  check(miss < 0.25 && jump < 0.4, `walkers follow the stair treads (off ${f2(miss)} m, step ${f2(jump)} m)`);
  check(Math.abs(ys.at(-1) - L.floorY(K.platforms[0] + 8)) < 0.05, "the walk ends on the platform");
}

// No other walk crosses the tracks at grade near the bridge.
let atGrade = 0;
for (const e of G.edges) {
  const a = L.F.l(...nodes[e.a]), b = L.F.l(...nodes[e.b]);
  if ((a[1] > 0) === (b[1] > 0)) continue;
  const t = a[0] + ((b[0] - a[0]) * a[1]) / (a[1] - b[1]);
  if (t < -60 || t > 100) continue;
  const s = L.toRoad(t, 0)[1];
  if (s < K.span[0] || s > K.span[1]) atGrade++;
}
check(atGrade === 0, `no walk crosses the tracks beside the bridge (${atGrade})`);

if (errors.length) { console.log(`${errors.length} failed`); process.exit(1); }
console.log("ithan bridge tests passed");
