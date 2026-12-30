#!/usr/bin/env node
/** Drawn routes (Blood wasm -> routeRibbon) and sim pedestrians cross roads only at mapped crossings. */
import fs from "node:fs";
import { callLoad, readRoutePoints } from "../web/glue.js";
import { routeRibbon } from "../web/nav.js";
import { createCampusLife, ACTOR_STRIDE, KIND } from "../web/sim.js";
import { prepareTerrain, prepareMesh } from "../web/terrain.js";
import { addCrossings, signalPlan } from "../web/crossings.js";
import { addSites, createSiteLevels } from "../web/site.js";

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url));
const load = (n) => JSON.parse(read(`data/${n}`));
const text = read("data/campus.min.json").toString();
const campus = JSON.parse(text), data = load("crossings.json");
const TOL = 3;
const errors = [];
const check = (c, m) => { if (!c) errors.push(m); };

const segs = [];
for (const r of campus.roads) for (let i = 1; i < r.pts.length; i++) {
  const a = r.pts[i - 1], b = r.pts[i];
  segs.push({ a, b, r, x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z) });
}
const xsegs = [];
for (const x of data.crossings) for (let i = 2; i < x.pts.length; i += 2) xsegs.push(x.pts.slice(i - 2, i + 2));
const distTo = (px, pz, [ax, az, bx, bz]) => {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
};
let hits = 0;
function scan(a, b, label) {
  const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), z0 = Math.min(a.z, b.z), z1 = Math.max(a.z, b.z);
  for (const s of segs) {
    if (s.x1 < x0 || s.x0 > x1 || s.z1 < z0 || s.z0 > z1) continue;
    const rx = b.x - a.x, rz = b.z - a.z, sx = s.b.x - s.a.x, sz = s.b.z - s.a.z, den = rx * sz - rz * sx;
    if (Math.abs(den) < 1e-9) continue;
    const qx = s.a.x - a.x, qz = s.a.z - a.z, t = (qx * sz - qz * sx) / den, u = (qx * rz - qz * rx) / den;
    if (t < 0 || t > 1 || u < 0 || u > 1) continue;
    hits++;
    const px = a.x + rx * t, pz = a.z + rz * t;
    if (!xsegs.some((q) => distTo(px, pz, q) <= TOL)) errors.push(`${label} crosses way ${s.r.id} at (${px.toFixed(1)}, ${pz.toFixed(1)})`);
  }
}

// 1. Routes as drawn.
const { instance } = await WebAssembly.instantiate(read(process.env.WASM || "docs/villanova_map.wasm"), {});
const exp = instance.exports;
exp.__wasm_call_ctors?.();
const h = callLoad(exp, text);
exp.vm_set_viewport(h, 1440, 900);
const find = (n) => campus.buildings.findIndex((b) => b.name.includes(n));
const named = campus.buildings.map((b, i) => (b.name ? i : -1)).filter((i) => i >= 0);
const todo = [["Villanova Church", "Drosdick"], ["McGuinn", "Connelly"], ["Falvey Memorial", "Mendel"], ["Bartley", "Corr"], ["Finneran", "Villanova Church"]].map((p) => p.map(find));
let seed = 5;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
while (todo.length < 65) {
  const a = named[Math.floor(rnd() * named.length)], b = named[Math.floor(rnd() * named.length)];
  if (a !== b) todo.push([a, b]);
}
const drawn = (label) => {
  const rib = routeRibbon(readRoutePoints(exp, h), () => 0);
  let prev = null;
  for (let i = 0; i < rib.length; i += 8) {
    if (rib[i + 7] !== 0) break;
    const p = { x: rib[i], z: rib[i + 2] };
    if (prev && (p.x !== prev.x || p.z !== prev.z)) scan(prev, p, label);
    prev = p;
  }
  check(prev, `${label}: no drawn route`);
};
for (const [a, b] of todo) {
  exp.vm_route(h, a, b);
  drawn(`${campus.buildings[a].name} -> ${campus.buildings[b].name}`);
}
for (let k = 0; k < 20; k++) {
  const b = campus.buildings[named[Math.floor(rnd() * named.length)]];
  if (exp.vm_route_from_point(h, b.cx + 15, b.cz + 10, find("Tolentine")) > 0) drawn(`point near ${b.name}`);
}
console.log(`drawn routes: ${todo.length} pairs + 20 free starts, ${hits} road crossings`);

// 2. Sim pedestrians, forced across the signalized Lancaster crossing.
const props = load("props.json");
const sig = data.crossings.find((x) => x.drawn_by === "church");
const G = campus.graph, nodes = [];
for (let i = 0; i < G.nodes.length; i += 2) nodes.push({ x: G.nodes[i], z: G.nodes[i + 1] });
const nearest = (x, z) => nodes.reduce((best, p, i) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(nodes[best].x - x, nodes[best].z - z) ? i : best), 0);
const A = nearest(-100, 92), B = nearest(-110, 112);
const only = { ...campus, graph: { ...G, edges: G.edges.filter((e) => Math.hypot(nodes[e.a].x + 100, nodes[e.a].z - 100) < 60), building_nodes: campus.buildings.map((_, i) => (i % 2 ? A : B)) } };
const peds = (life) => {
  const a = life.instances(12.35), out = [];
  for (let i = 0; i < a.length; i += ACTOR_STRIDE) if (a[i + 7] === KIND.ped) out.push({ x: a[i], z: a[i + 2], still: a[i + 10] === 0 });
  return out;
};
const life = createCampusLife(only, props, false, () => 0, null, { crossings: [sig] });
let waited = 0, prev = peds(life);
hits = 0;
for (let k = 0; k < 1500; k++) {
  life.tick(0.1, 12.35);
  if (k % 5) continue;
  const cur = peds(life);
  cur.forEach((p, i) => {
    if (p.still) waited++;
    if (prev[i] && Math.hypot(p.x - prev[i].x, p.z - prev[i].z) < 3) scan(prev[i], p, "pedestrian");
  });
  prev = cur;
}
check(waited > 0, "no pedestrian waited at the signal");
check(hits > 0, "no pedestrian crossed at the signal");
console.log(`sim: ${waited} waiting samples, ${hits} crossings at the signal`);

// 3. Geometry.
const grid = prepareTerrain(load("terrain.json"), campus.buildings);
const empty = prepareMesh(new Float32Array(0), new Uint32Array(0), grid, campus.buildings);
const base = { ...empty, ground: empty.ground || new Float32Array(0) };
const mesh = addCrossings(base, data, grid, { roads: campus.roads });
check(mesh.ground.length > base.ground.length && mesh.ground.every(Number.isFinite), "no crosswalk paint");
check(mesh.vertices.length > base.vertices.length && mesh.vertices.every(Number.isFinite), "no signal geometry");
const ithan = addCrossings(base, { crossings: data.crossings.filter((x) => x.drawn_by === "lancaster_ithan") }, grid, { roads: campus.roads });
check(ithan.ground.length === base.ground.length && ithan.vertices.length === base.vertices.length, "Lancaster & Ithan drawn twice");
// The hand-modeled Lancaster & Ithan signals follow the same clock as the pedestrians.
{
  const plan = signalPlan(data), mine = plan.filter((e) => e.g.x.drawn_by === "lancaster_ithan");
  const sites = load("sites.json");
  const v = addSites(base, sites, grid, createSiteLevels(grid, campus.buildings), false, plan).vertices;
  const seen = new Set();
  for (let i = 0; i < v.length; i += 12) if (v[i + 8] >= 90 && v[i + 8] <= 94) seen.add(`${v[i + 8]}:${v[i + 10]}`);
  const phases = new Set(mine.map((e) => e.offset));
  check(phases.size === 2, "Lancaster & Ithan has two signal phases");
  for (const o of phases) for (const m of [90, 91, 92, 93, 94]) check(seen.has(`${m}:${o}`), `Ithan lens ${m} missing on phase ${o}`);
}
console.log(`geometry: ${(mesh.ground.length - base.ground.length) / 36} paint triangles, ${signalPlan(data).length} signalized crossings`);

if (errors.length) {
  console.log("FAIL\n - " + [...new Set(errors)].slice(0, 30).join("\n - "));
  process.exit(1);
}
console.log("PASS drawn crossings");
