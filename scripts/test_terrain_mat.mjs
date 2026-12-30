#!/usr/bin/env node
/** Assert the base terrain mesh stays on MAT_GRASS (0), not MAT_GROUND (14).

The fix6 dirt shading paints material 14 brown for the softball infield.
If the terrain grid also uses 14, every lawn turns orange. This guard keeps
buildTerrainMesh on grass.
*/
import { buildTerrainMesh, MESH_STRIDE } from "../web/terrain.js";
import assert from "node:assert/strict";

const MAT_GRASS = 0;
const MAT_GROUND = 14;

const grid = {
  minX: -100, minZ: -100, step: 50, cols: 5, rows: 5,
  heights: new Float32Array(25),
};
const { vertices } = buildTerrainMesh(grid);
assert.ok(vertices.length >= MESH_STRIDE, "terrain mesh has vertices");

const mats = new Set();
for (let i = 8; i < vertices.length; i += MESH_STRIDE) mats.add(vertices[i]);

assert.deepEqual([...mats], [MAT_GRASS],
  `terrain material ids must be only MAT_GRASS (0); got ${[...mats]}`);
assert.ok(!mats.has(MAT_GROUND),
  "terrain must not use MAT_GROUND (14) — that id is dirt/softball brown");

console.log("OK terrain material is MAT_GRASS (0); MAT_GROUND reserved for dirt");
