#!/usr/bin/env node
/** Area E: church → Stanford uses the rail deck, and the built deck is continuous. */
import fs from "node:fs";
import { prepareTerrain, prepareMesh, meshHeight } from "../web/terrain.js";
import { RAIL_SPAN, addSites, createSiteLevels, gradeSites } from "../web/site.js";

const load = (n) => JSON.parse(fs.readFileSync(new URL(`../data/${n}`, import.meta.url), "utf8"));
const campus = load("campus.min.json");
const sites = load("sites.json");
const errors = [];
const check = (ok, msg) => { console.log(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) errors.push(msg); };

const G = campus.graph;
const nodes = [];
for (let i = 0; i < G.nodes.length; i += 2) nodes.push([G.nodes[i], G.nodes[i + 1]]);
const adj = new Map();
for (const e of G.edges) {
  if (!adj.has(e.a)) adj.set(e.a, []);
  if (!adj.has(e.b)) adj.set(e.b, []);
  adj.get(e.a).push([e.b, e.cm]);
  adj.get(e.b).push([e.a, e.cm]);
}
const find = (name) => campus.buildings.findIndex((b) => b.name === name);
const route = (s, t) => {
  const dist = new Map([[s, 0]]), prev = new Map(), pq = [[0, s]];
  while (pq.length) {
    pq.sort((a, b) => a[0] - b[0]);
    const [d, u] = pq.shift();
    if (u === t) {
      const path = [t];
      while (path[0] !== s) path.unshift(prev.get(path[0]));
      return path;
    }
    if (d > dist.get(u)) continue;
    for (const [v, w] of adj.get(u) || []) {
      const nd = d + w;
      if (nd < (dist.get(v) ?? 1e18)) { dist.set(v, nd); prev.set(v, u); pq.push([nd, v]); }
    }
  }
  return null;
};

const church = find("St. Thomas of Villanova Church");
const stanford = find("Stanford Hall");
check(church >= 0 && stanford >= 0, "church and Stanford exist");
const path = route(G.building_nodes[church], G.building_nodes[stanford]);
check(path && path.length > 2, "graph route church → Stanford");
const pts = (path || []).map((i) => nodes[i]);

const segs = [];
for (const r of campus.rail) for (let i = 1; i < r.pts.length; i++) segs.push([r.pts[i - 1], r.pts[i]]);
const hitRail = (a, b) => {
  const out = [];
  for (const [p, q] of segs) {
    const rx = b[0] - a[0], rz = b[1] - a[1], sx = q.x - p.x, sz = q.z - p.z;
    const den = rx * sz - rz * sx;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((p.x - a[0]) * sz - (p.z - a[1]) * sx) / den;
    const u = ((p.x - a[0]) * rz - (p.z - a[1]) * rx) / den;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) out.push([a[0] + rx * t, a[1] + rz * t]);
  }
  return out;
};

const grid = gradeSites(prepareTerrain(load("terrain.json"), campus.buildings), campus.buildings);
const levels = createSiteLevels(grid, campus.buildings);
const base = prepareMesh(new Float32Array(0), new Uint32Array(0), grid, campus.buildings);
const { vertices: V, indices: I } = addSites(base, { sites: [] }, grid, levels, true);

const deg = (13.56 * Math.PI) / 180, C = Math.cos(deg), Sn = Math.sin(deg);
const world = (u, v) => [u * C + v * Sn, u * Sn - v * C];
const local = (x, z) => [x * C + z * Sn, x * Sn - z * C];

// Up- and down-facing triangles of the built bridge near the rail span.
const tris = [];
for (let i = 0; i < I.length; i += 3) {
  const a = I[i] * 12;
  const [u, v] = local(V[a], V[a + 2]);
  if (Math.abs(u) > 30 || v > -180 || v < -250 || Math.abs(V[a + 4]) < 0.7) continue;
  tris.push({ p: [a, I[i + 1] * 12, I[i + 2] * 12].map((k) => [V[k], V[k + 1], V[k + 2]]), up: V[a + 4] > 0, m: V[a + 8] });
}
const heights = (x, z, up, mats) => {
  const out = [];
  for (const t of tris) {
    if (t.up !== up || (mats && !mats.includes(t.m))) continue;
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
const WALK = [52, 54]; // pavers on the deck, granite on the stairs

const hits = pts.slice(1).flatMap((p, i) => hitRail(pts[i], p));
check(hits.length >= 2, `route crosses ${hits.length} tracks`);
for (const [x, z] of hits) {
  const g = meshHeight(grid, x, z);
  const top = heights(x, z, true, [52]), under = heights(x, z, false, [62]);
  const clear = Math.min(...under) - g;
  check(top.length > 0 && under.length > 0 && clear >= 7, `track at (${x.toFixed(1)}, ${z.toFixed(1)}) passes ${clear.toFixed(2)} m under the deck`);
  check(Math.abs(levels.walkAt(x, z) - Math.max(...top)) < 0.1, "walk height there is the deck");
}

// Walk the route in 0.1 m steps over the built walking surface.
let gap = 0, worst = 0, step = 0, prev = null, n = 0;
for (let i = 1; i < pts.length; i++) {
  const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [, va] = local(...a), [ub, vb] = local(...b);
  if (va > -190 || vb < -233.5 || ub > 17) continue;
  for (let s = 0.05; s < L; s += 0.1) {
    const x = a[0] + ((b[0] - a[0]) * s) / L, z = a[1] + ((b[1] - a[1]) * s) / L;
    const hs = heights(x, z, true, WALK);
    n++;
    if (!hs.length) { gap += 0.1; worst = Math.max(worst, gap); continue; }
    gap = 0;
    const y = Math.max(...hs);
    if (prev != null) step = Math.max(step, Math.abs(y - prev));
    prev = y;
  }
}
check(n > 400, `${n} samples along the deck and stair`);
check(worst <= 0.3, `largest gap in the walking surface ${worst.toFixed(1)} m`);
check(step <= 0.3, `largest step in the walking surface ${step.toFixed(2)} m`);

// Walkers follow the same surface down to the ground.
const dense = [];
for (let i = 1; i < pts.length; i++) {
  const a = pts[i - 1], b = pts[i], k = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2);
  for (let j = 0; j < k; j++) dense.push({ x: a[0] + ((b[0] - a[0]) * j) / k, z: a[1] + ((b[1] - a[1]) * j) / k });
}
const ys = levels.profile(dense);
let jump = 0;
for (let i = 1; i < ys.length; i++) if (local(dense[i].x, dense[i].z)[1] < -190 && Math.abs(local(dense[i].x, dense[i].z)[0]) < 25) jump = Math.max(jump, Math.abs(ys[i] - ys[i - 1]));
check(jump < 1.3, `walkers descend the stair smoothly (max ${jump.toFixed(2)} m per 2 m)`);
const foot = world(...RAIL_SPAN.south.at(-1));
check(Math.abs(levels.flights[1].y1 - meshHeight(grid, ...foot)) < 0.01, "south stair lands on the ground");

if (errors.length) { console.log(`${errors.length} failed`); process.exit(1); }
console.log("pedestrian bridge tests passed");
