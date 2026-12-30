#!/usr/bin/env node
// Villanova Station bridge: clean joins, continuous markings, open underpass.
import fs from "node:fs";
import { buildTerrainMesh, meshHeight, prepareMesh, prepareTerrain } from "../web/terrain.js";
import { addSites, createSiteLevels, gradeSites, settleActors, stationDeckAt } from "../web/site.js";
import { BRIDGE_F, RAIL_F, STATION_LAYOUT as K, clipGround, railY } from "../web/station_site.js";

const load = (n) => JSON.parse(fs.readFileSync(new URL(`../data/${n}`, import.meta.url), "utf8"));
const errors = [];
const check = (ok, msg) => { console.log(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) errors.push(msg); };

const campus = load("campus.min.json"), sites = load("sites.json");
const grid = gradeSites(prepareTerrain(load("terrain.json"), campus.buildings), campus.buildings);
const levels = createSiteLevels(grid, campus.buildings, sites);
const B = (u, v) => BRIDGE_F.w(u, v), R = (t, o) => RAIL_F.w(t, o);
const g = (p) => meshHeight(grid, ...p);

check(grid.patches?.length >= 2, "fine terrain around the station");
const tm = buildTerrainMesh(grid);
check(tm.vertices.every(Number.isFinite) && tm.indices.every((i) => i < tm.vertices.length / 12), "terrain mesh is valid");

// Clearance and grade.
const deck = stationDeckAt(grid, ...B(62, 0));
check(deck - K.depth - railY(0) > 5, `clearance over the rails ${(deck - K.depth - railY(0)).toFixed(2)} m`);
check(deck - K.depth - g(R(15, -34)) > 4.8, "underpass is open");
let rough = 0;
for (let t = -100; t <= 190; t += 10) for (const o of K.tracks) rough = Math.max(rough, Math.abs(g(R(t, o)) - railY(t)));
check(rough < 0.15, `rail bed follows one grade (max error ${rough.toFixed(2)} m)`);

// Terrain stays below the solid deck.
let poke = -Infinity;
for (let u = K.u0 + 16; u <= K.u1 - 16; u += 1) for (let v = -4.5; v <= 4; v += 1) {
  const p = B(u, v - (u > 111 ? (2 * (u - 110.9)) / 56.8 : 0));
  poke = Math.max(poke, g(p) - levels.walkAt(...p));
}
check(poke < -0.2, `terrain clears the deck by ${(-poke).toFixed(2)} m`);

// Geometry.
const base = prepareMesh(new Float32Array(0), new Uint32Array(0), grid, campus.buildings);
for (const detail of [true, false]) {
  const mesh = addSites(base, { sites: [] }, grid, levels, detail);
  const plain = addSites(base, { sites: [] }, null, levels, detail);
  check(mesh.vertices.every(Number.isFinite) && mesh.ground.every(Number.isFinite), `geometry is finite (detail ${detail})`);
  const tris = (mesh.indices.length - plain.indices.length) / 3;
  check(tris > 2000 && tris < (detail ? 120000 : 40000), `${tris} station triangles (detail ${detail})`);

  // Every metre of the road carries yellow and white paint.
  const cover = { 80: new Set(), 51: new Set() };
  const mark = (A, i, j, k) => {
    const set = cover[A[i + 8]];
    if (!set) return;
    const L = [i, j, k].map((q) => BRIDGE_F.l(A[q], A[q + 2]));
    if (L.some(([u, v]) => u < K.u0 - 1 || u > K.u1 + 1 || Math.abs(v) > 8)) return;
    const us = L.map((p) => p[0]);
    for (let u = Math.ceil(Math.min(...us)); u <= Math.max(...us); u++) set.add(u);
  };
  for (let i = 0; i < mesh.ground.length; i += 36) mark(mesh.ground, i, i + 12, i + 24);
  for (let i = 0; i < mesh.indices.length; i += 3) mark(mesh.vertices, mesh.indices[i] * 12, mesh.indices[i + 1] * 12, mesh.indices[i + 2] * 12);
  for (const [m, name] of [[80, "double yellow"], [51, "white edge lines"]]) {
    let miss = 0;
    for (let u = K.u0 + 1; u < K.u1; u++) if (!cover[m].has(u)) miss++;
    check(miss === 0, `${name} continuous across the bridge (${miss} gaps)`);
  }
}

// A long road ribbon is cut exactly at the start of the approach.
{
  const V = (u, v) => { const [x, z] = B(u, v); return [x, 0, z, 0, 1, 0, v, u, 28, 0, 0, 0]; };
  const tri = Float32Array.from([...V(-60, -3), ...V(60, -3), ...V(60, 3), ...V(-60, -3), ...V(60, 3), ...V(-60, 3)]);
  const out = clipGround(tri, grid, true);
  let maxU = -Infinity;
  for (let i = 0; i < out.length; i += 12) maxU = Math.max(maxU, BRIDGE_F.l(out[i], out[i + 2])[0]);
  check(Math.abs(maxU - K.u0) < 0.01, "road ribbon clipped exactly at the approach");
}

// Walkers and vehicles.
const walk = (P) => {
  const pts = [];
  for (let i = 1; i < P.length; i++) {
    const n = Math.ceil(Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) / 3);
    for (let k = i === 1 ? 0 : 1; k <= n; k++) pts.push({ x: P[i - 1][0] + ((P[i][0] - P[i - 1][0]) * k) / n, z: P[i - 1][1] + ((P[i][1] - P[i - 1][1]) * k) / n });
  }
  return { pts, ys: levels.profile(pts) };
};
const jump = (ys) => Math.max(...ys.slice(1).map((y, i) => Math.abs(y - ys[i])));
const over = walk([B(0, -6.6), B(150, -7.8)]);
check(jump(over.ys) < 0.6 && Math.abs(over.ys[25] - deck) < 0.3, "walkers cross on the deck");
const under = walk([B(93.3, 1.3), B(101.5, -15.5)]);
check(under.ys.every((y) => y < deck - 5), "walkers beneath the deck stay on the ground");
const { sw, ne } = K;
const viaNE = walk([B(60, -6.6), B(ne.top, -6.6), B(ne.top, ne.v1), B(ne.mid, ne.v1), B(ne.mid, ne.v2), B(ne.top, ne.v2), B(101.5, -15.5)]);
check(jump(viaNE.ys) < 2.2 && viaNE.ys.at(-1) < deck - 5, `walkers use the switchback stair (max step ${jump(viaNE.ys).toFixed(2)})`);
const viaSW = walk([B(38.5, -10.8), B(sw.foot, sw.v), B(sw.top, sw.v), B(sw.top, -6.6), B(70, -6.6)]);
check(jump(viaSW.ys) < 1.5 && viaSW.ys.at(-1) > deck, `walkers use the southwest stair (max step ${jump(viaSW.ys).toFixed(2)})`);
const land = walk([R(70, 9.2), R(77.6, 9.4), R(77.8, 13.2), R(77.6, 15.6)]);
check(jump(land.ys) < 0.3, "south ramp head is reached at grade");
const well = walk([R(58, 15), R(73, 15)]);
check(well.ys[0] - well.ys.at(-1) > 2.5, "walkers descend into the tunnel well");

const car = (p, q) => {
  const a = new Float32Array(12);
  a.set([p[0], deck, p[1], Math.atan2(q[0] - p[0], q[1] - p[1])]);
  return settleActors(grid, a)[1];
};
check(Math.abs(car(B(70, 2), B(80, 2)) - deck) < 0.01, "cars on the road ride the deck");
check(car(R(15, -34), R(25, -34)) < deck - 5, "cars on the access road pass beneath");

// Data.
const N = campus.graph.nodes;
const node = (i) => [N[2 * i], N[2 * i + 1]];
const adj = new Map();
for (const e of campus.graph.edges) for (const [a, b] of [[e.a, e.b], [e.b, e.a]]) (adj.get(a) || adj.set(a, []).get(a)).push(b);
const nearest = (p) => { let best = -1, d = Infinity; for (const i of adj.keys()) { const q = node(i), e = Math.hypot(q[0] - p[0], q[1] - p[1]); if (e < d) { d = e; best = i; } } return best; };
const reach = (a, b, limit) => {
  const seen = new Map([[a, 0]]), todo = [a];
  while (todo.length) {
    const i = todo.shift();
    if (i === b) return true;
    for (const j of adj.get(i) || []) {
      const d = seen.get(i) + Math.hypot(node(i)[0] - node(j)[0], node(i)[1] - node(j)[1]);
      if (d <= limit && d < (seen.get(j) ?? Infinity)) { seen.set(j, d); todo.push(j); }
    }
  }
  return false;
};
check(reach(nearest(R(34.3, 8.6)), nearest(R(40.9, -10.6)), 200), "platforms connect through the tunnel");
check(reach(nearest(B(38.5, -10.8)), nearest(B(101.5, -15.5)), 200), "both bridge stairs are on the walk graph");
check(reach(nearest(B(ne.top, -6.6)), nearest(B(122, -9)), 40), "deck sidewalk continues onto the northeast approach");
check(!reach(nearest(B(93.3, 1.3)), nearest(B(ne.top, -6.6)), 20), "underpass walk is not welded to the deck");
check(sites.station?.nbi === "14979", "station spec present");

if (errors.length) { console.log(`${errors.length} failed`); process.exit(1); }
console.log("station tests passed");
