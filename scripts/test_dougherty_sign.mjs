#!/usr/bin/env node
// Area L: the Dougherty monument spells VILLANOVA, faces Lancaster Avenue and reads left to right.
import fs from "node:fs";
import { prepareMesh, prepareTerrain } from "../web/terrain.js";
import { addSites, createSiteLevels, gradeSites } from "../web/site.js";

const load = (n) => JSON.parse(fs.readFileSync(new URL(`../data/${n}`, import.meta.url), "utf8"));
const errors = [];
const check = (ok, msg) => { console.log(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) errors.push(msg); };

const campus = load("campus.min.json"), sites = load("sites.json");
const site = sites.sites.find((s) => s.monument);
check(site?.monument.text === "VILLANOVA", `sign text is ${site?.monument.text}`);
if (!site) process.exit(1);

const grid = gradeSites(prepareTerrain(load("terrain.json"), campus.buildings), campus.buildings);
const levels = createSiteLevels(grid, campus.buildings);
const base = prepareMesh(new Float32Array(0), new Uint32Array(0), grid, campus.buildings);
const { vertices: V, indices: I } = addSites(base, { sites: [site] }, grid, levels, true);

// Front faces of the raised letters (material 66).
const ink = [];
for (let i = 0; i < V.length; i += 12) if (V[i + 8] === 66) ink.push(Array.from(V.slice(i, i + 6)));
check(ink.length > 200, `${ink.length} letter vertices`);
const c = [0, 1, 2].map((k) => ink.reduce((t, p) => t + p[k], 0) / ink.length);

// Nearest point on Lancaster Avenue.
let best = null;
for (const r of campus.roads) if (/Lancaster/.test(r.name)) for (let i = 1; i < r.pts.length; i++) {
  const a = r.pts[i - 1], b = r.pts[i], dx = b.x - a.x, dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((c[0] - a.x) * dx + (c[2] - a.z) * dz) / (dx * dx + dz * dz || 1)));
  const p = [a.x + dx * t - c[0], a.z + dz * t - c[2]], d = Math.hypot(...p);
  if (!best || d < best.d) best = { d, n: [p[0] / d, p[1] / d] };
}
const front = ink.filter((p) => p[3] * best.n[0] + p[5] * best.n[1] > 0.9);
check(front.length > ink.length / 8, `letter faces point toward Lancaster Avenue (${best.d.toFixed(0)} m away)`);
const n = [front[0][3], front[0][5]];
// A viewer facing the sign looks along -n; their right is up x n.
const right = [n[1], -n[0]];
const flat = (i) => [(V[i] - c[0]) * right[0] + (V[i + 2] - c[2]) * right[1], V[i + 1]];
const tris = [];
for (let i = 0; i < I.length; i += 3) {
  const a = I[i] * 12;
  if (V[a + 8] !== 66 || V[a + 3] * best.n[0] + V[a + 5] * best.n[1] <= 0.9) continue;
  const t = [a, I[i + 1] * 12, I[i + 2] * 12].map(flat);
  tris.push({ t, lo: Math.min(...t.map((p) => p[0])), hi: Math.max(...t.map((p) => p[0])) });
}
tris.sort((a, b) => a.lo - b.lo);
const glyphs = [];
let hi = -Infinity;
for (const t of tris) {
  if (t.lo - hi > 0.1) glyphs.push([]);
  glyphs.at(-1).push(...t.t);
  hi = Math.max(hi, t.hi);
}
const pts = glyphs.flat();
check(glyphs.length === 9, `${glyphs.length} separate letters`);
const ys = pts.map((p) => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys);
const width = (g, top) => {
  const xs = g.filter((p) => (top ? p[1] > y1 - 0.02 : p[1] < y0 + 0.02)).map((p) => p[0]);
  return [Math.min(...xs), Math.max(...xs)];
};
const span = (g, top) => { const [a, b] = width(g, top); return b - a; };
check(span(glyphs[0], true) > 2 * span(glyphs[0], false), "first letter on the viewer's left is a V");
check(span(glyphs[8], false) > 2 * span(glyphs[8], true), "last letter on the viewer's right is an A");
const [l0, l1] = width(glyphs[2], true), [b0, b1] = width(glyphs[2], false);
check(Math.abs(l0 - b0) < 0.05 && b1 - l1 > 0.2, "the L's foot runs to the right (not mirrored)");
check(site.layers.some((l) => l.m === 50) && site.shrubs.length > 50, "planting bed kept around the sign");

if (errors.length) { console.log(`${errors.length} failed`); process.exit(1); }
console.log("dougherty sign tests passed");
