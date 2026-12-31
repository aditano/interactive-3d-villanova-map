#!/usr/bin/env node
/** Lancaster Ave / SEPTA pedestrian bridge (web/site.js): deck continuity + rail clearance. */
import fs from "fs";
import { createSiteLevels, gradeSites } from "../web/site.js";
import { prepareTerrain, sampleTerrain } from "../web/terrain.js";
import { RAIL_F, railY } from "../web/station_site.js";

const campus = JSON.parse(fs.readFileSync(new URL("../data/campus.min.json", import.meta.url), "utf8"));
const terrain = JSON.parse(fs.readFileSync(new URL("../data/terrain.json", import.meta.url), "utf8"));
const grid = gradeSites(prepareTerrain(terrain, campus.buildings), campus.buildings);
const meshHeight = (x, z) => sampleTerrain(grid, x, z);
const levels = createSiteLevels(grid, campus.buildings);

const deg = (d) => [0, 0, Math.cos((d * Math.PI) / 180), Math.sin((d * Math.PI) / 180)];
const CHURCH = {
  w: (u, v) => {
    const [, , c, s] = deg(13.56);
    return [u * c + v * s, u * s - v * c];
  },
};
const axisU = (v) => 0.8 - (v + 105) * 0.0165;

const NORTH = -70, ROAD_V = -116;
// Raised deck only (south step ramp at v < −202 is discrete treads in buildBridge).
const DECK_V0 = -202;

let maxGap = 0;
let prev = null;
for (let v = DECK_V0; v <= NORTH; v += 1) {
  const y = levels.deckAt(v);
  if (prev) maxGap = Math.max(maxGap, Math.abs(y - prev.y));
  prev = { v, y };
}
if (maxGap >= 0.3) {
  console.error(`FAIL: deck profile gap ${maxGap.toFixed(3)} m (want < 0.3)`);
  process.exit(1);
}

let minClear = 1e9;
for (let v = -198; v <= -125; v += 2) {
  if (v > ROAD_V - 10) continue;
  const u = axisU(v);
  const [x, z] = CHURCH.w(u, v);
  const deckY = levels.deckAt(v);
  const [t] = RAIL_F.l(x, z);
  const under = Math.max(meshHeight(x, z), railY(t));
  minClear = Math.min(minClear, deckY - under - 0.55);
}
if (minClear < 7) {
  console.error(`FAIL: rail/ground clearance ${minClear.toFixed(2)} m (want ≥ 7)`);
  process.exit(1);
}

const lancClear = levels.deckAt(ROAD_V) - levels.road;
if (lancClear < 5.5) {
  console.error(`FAIL: Lancaster Ave clearance ${lancClear.toFixed(2)} m (want ≥ 5.5)`);
  process.exit(1);
}

console.log(
  `ok lancaster_ped_bridge: max_deck_step=${maxGap.toFixed(3)}m min_rail_clear=${minClear.toFixed(2)}m lanc=${lancClear.toFixed(2)}m`,
);