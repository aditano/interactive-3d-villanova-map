#!/usr/bin/env node
/** Area M: audited brick segments are off the car graph and render as MAT_BRICKPATH. */
import fs from "node:fs";
import { callLoad, copyMesh } from "../web/glue.js";
import { onDrivable, roadClearance } from "../web/sim.js";

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url));
const text = read("data/campus.min.json").toString();
const campus = JSON.parse(text);
const audit = JSON.parse(read("docs/audits/core_roads_vs_brick.json").toString());
const csv = read("docs/audits/core_roads_vs_brick.csv").toString().trim().split("\n");
const errors = [];
const check = (ok, msg, bad = []) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${msg}${bad.length ? ` e.g. ${bad.slice(0, 6).join(", ")}` : ""}`);
  if (!ok) errors.push(msg);
};

const MAT_BRICKPATH = Number(/MAT_BRICKPATH: f32 = ([\d.]+)/.exec(read("geom.blood").toString())[1]);
const segs = audit.segments;
check(segs.length > 80 && csv.length === segs.length + 1, `audit lists ${segs.length} segments in JSON and CSV`);
check(segs.every((s) => s.segment_id && s.old_class && s.new_class && s.evidence), "every row has id, old class, new class and evidence");

const brick = segs.filter((s) => s.new_class === "brick path");
const ids = new Set(brick.map((s) => s.segment_id));
const MUST = [23557471, 28457794, 28807549, 40532628, 864844347, 1060027517, 575595865, 98000007, 98000011, 98000014];
check(MUST.every((i) => ids.has(i)), "core walks, the Oreo ring and its spurs are classed brick", MUST.filter((i) => !ids.has(i)));

const roads = new Set(campus.roads.map((r) => r.id));
const onCar = [...ids].filter((i) => roads.has(i));
check(!onCar.length, "no car-graph road uses a brick segment", onCar);
const KEEP = [423650576, 1318105753, 40532673, 575589688, 23557440, 23557305, 27027909];
check(KEEP.every((i) => roads.has(i) && !ids.has(i)), "Lancaster, Ithan, Connelly access, rail-side drive and lot approaches stay roads");

const paths = new Map();
for (const p of campus.paths) paths.set(p.id, [...(paths.get(p.id) || []), p]);
const listed = new Set(campus.brick_paths);
const missing = [...ids].filter((i) => !paths.has(i) || !listed.has(i));
check(!missing.length, `all ${ids.size} brick segments are paths in brick_paths`, missing);

// Sample points along each segment.
const samples = (p) => {
  const out = [];
  for (let i = 1; i < p.pts.length; i++) {
    const a = p.pts[i - 1], b = p.pts[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 4));
    for (let k = 0; k < n; k++) out.push([a.x + ((b.x - a.x) * (k + 0.37)) / n, a.z + ((b.z - a.z) * (k + 0.37)) / n]);
  }
  return out;
};
const driven = brick.filter((s) => s.old_class.endsWith("road")).filter((s) => {
  const S = (paths.get(s.segment_id) || []).flatMap(samples);
  return S.filter(([x, z]) => onDrivable(campus.roads, x, z)).length > 0.25 * S.length;
}).map((s) => s.segment_id);
check(!driven.length, "converted segments are not drivable under another id", driven);
check(roadClearance(campus.roads, 100, -17) > 20, "the Alumni to Austin walk is far from any drivable road");

// The material the Blood mesher really emits along each segment.
const { instance } = await WebAssembly.instantiate(read(process.env.WASM || "docs/villanova_map.wasm"), {});
const exp = instance.exports;
exp.__wasm_call_ctors?.();
const { vertices: V, indices: I } = copyMesh(exp, callLoad(exp, text));
const cells = new Map(), C = 10, key = (i, j) => i * 4096 + j;
for (let t = 0; t < I.length; t += 3) {
  const a = I[t] * 10, b = I[t + 1] * 10, c = I[t + 2] * 10;
  if (V[a + 8] !== MAT_BRICKPATH || V[a + 1] !== 0) continue;
  const xs = [V[a], V[b], V[c]], zs = [V[a + 2], V[b + 2], V[c + 2]];
  for (let i = Math.floor(Math.min(...xs) / C); i <= Math.floor(Math.max(...xs) / C); i++)
    for (let j = Math.floor(Math.min(...zs) / C); j <= Math.floor(Math.max(...zs) / C); j++) {
      const k = key(i, j);
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push([xs, zs]);
    }
}
const inside = (x, z) => (cells.get(key(Math.floor(x / C), Math.floor(z / C))) || []).some(([X, Z]) => {
  const e = (i, j) => (X[j] - X[i]) * (z - Z[i]) - (Z[j] - Z[i]) * (x - X[i]);
  const s = [e(0, 1), e(1, 2), e(2, 0)];
  return s.every((v) => v >= -1e-3) || s.every((v) => v <= 1e-3);
});
const wrong = [...ids].filter((i) => {
  const S = (paths.get(i) || []).flatMap(samples);
  return !S.length || S.filter(([x, z]) => inside(x, z)).length < 0.9 * S.length;
});
check(!wrong.length, `the built mesh draws every brick segment with MAT_BRICKPATH (${MAT_BRICKPATH})`, wrong);
check(inside(345, 112) && !campus.plazas.some((p) => p.id === 705834186), "the Sullivan courtyard ring is brick");

if (errors.length) { console.log(`${errors.length} failed`); process.exit(1); }
console.log("core surface tests passed");
