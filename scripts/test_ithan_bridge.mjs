#!/usr/bin/env node
/** South Ithan Ave bridge: deck clearance over NHSL rails. */
import fs from "node:fs";
import { prepareTerrain, meshHeight, prepareMesh } from "../web/terrain.js";
import { gradeSites, stationDeckAt, addSites, createSiteLevels } from "../web/site.js";
import { BRIDGE_F, RAIL_F, ITHAN_LAYOUT as K, railY, deckAt } from "../web/ithan_bridge.js";

const load = (n) => JSON.parse(fs.readFileSync(new URL(`../data/${n}`, import.meta.url), "utf8"));
const errors = [];
const check = (ok, msg) => { console.log(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) errors.push(msg); };

const campus = load("campus.min.json");
const grid = gradeSites(prepareTerrain(load("terrain.json"), campus.buildings), campus.buildings);
const levels = createSiteLevels(grid, campus.buildings);
const B = (u, v) => BRIDGE_F.w(u, v);
const R = (t, o) => RAIL_F.w(t, o);

check(grid.ithan?.Y, "ithan grading attached to terrain grid");
check(grid.patches?.length >= 2, "fine terrain patches near the crossing");

const midU = (K.j0 + K.j1) / 2;
const deck = deckAt(grid, ...B(midU, 0)) ?? stationDeckAt(grid, ...B(midU, 0));
const tCross = RAIL_F.l(...B(midU, 0))[0];
const clearance = deck - K.depth - railY(tCross);
check(clearance >= 5.2 && clearance <= 6.5, `clearance over rails ${clearance.toFixed(2)} m (target 5–6)`);

for (const o of K.tracks) {
  const bed = meshHeight(grid, ...R(tCross, o));
  check(Math.abs(bed - railY(tCross)) < 0.25, `track o=${o} bed follows railY (${bed.toFixed(2)} vs ${railY(tCross).toFixed(2)})`);
}

let poke = -Infinity;
for (let u = K.j0; u <= K.j1; u += 2) {
  for (let v = -4; v <= 3; v += 1) {
    const p = B(u, v);
    poke = Math.max(poke, meshHeight(grid, ...p) - levels.walkAt(...p));
  }
}
check(poke < -0.15, `terrain below deck by ${(-poke).toFixed(2)} m`);

const base = prepareMesh(new Float32Array(0), new Uint32Array(0), grid, campus.buildings);
const mesh = addSites(base, load("sites.json"), grid, levels, true);
const tris = mesh.indices.length / 3;
check(tris > 5000, `${tris} mesh triangles after addSites`);
check(mesh.vertices.every(Number.isFinite), "ithan bridge geometry is finite");

if (errors.length) {
  console.error(`\n${errors.length} failure(s)`);
  process.exit(1);
}
console.log("\nAll ithan bridge checks passed.");