#!/usr/bin/env node
/**
 * Bartley SW continuous-curve mesh guards (post-#18 endpoint fix).
 *
 * Runs real Blood mesh generation + prepareMesh, then checks:
 *  1. Every wall outside the curve keeps the same window count as main@ccc88bb
 *  2. The continuous curve has ≥33 windows with no clipped column
 *  3. SW facade total ≥56
 *  4. No smoothed normals average across a corner >30°
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { callLoad, copyMesh } from "../web/glue.js";
import { prepareMesh, prepareTerrain } from "../web/terrain.js";

const ROOT = path.dirname(fileURLToPath(new URL(".", import.meta.url)));
const read = (p) => fs.readFileSync(path.join(ROOT, p));
const campusText = read("data/campus.min.json").toString();
const campus = JSON.parse(campusText);
const BARTLEY_ID = 23529504;
const PRE17_SW = 56;
const MIN_CURVE_WINS = 33;
const errors = [];
const fail = (m) => errors.push(m);

const bartley = campus.buildings.find((b) => b.id === BARTLEY_ID);
if (!bartley) {
  console.error("FAIL: Bartley Hall missing");
  process.exit(1);
}
const pick = campus.buildings.findIndex((b) => b.id === BARTLEY_ID) + 1;
const arc = Number(bartley.tone_sw_arc || bartley.tone_sw?.[0] || 0);
const ends = bartley.tone_sw_ends;
if (!ends || ends.length < 4) {
  // Still allow the test to run on broken main so it can fail on mesh checks;
  // endpoint coords are required for the fix.
  fail("missing tone_sw_ends [ax,az,bx,bz] on Bartley");
}

const bay = 3.4;
const winsFor = (L, H) => {
  if (!(L > 1.8)) return 0;
  const nb = Math.max(1, Math.floor((L - 0.8) / bay));
  const nf = Math.max(1, Math.floor((H - 1.0) / 3.5 + 0.3));
  return nb * nf;
};

/** ccc88bb outside-wall window counts, keyed by rounded (midX, midZ, length). */
const CCC88BB_OUTSIDE = {
  "361.4,197.7,2.7": 4,
  "358.1,195.1,7.7": 8,
  "375.0,180.3,44.7": 48,
  "429.6,112.0,15.9": 16,
  "448.3,126.6,44.6": 48,
  "454.6,149.1,13.5": 12,
  "450.0,154.4,4.1": 4,
  "445.7,159.6,12.8": 12,
  "408.8,184.0,75.7": 88,
  "375.5,202.1,4.3": 4,
  "370.9,202.7,8.5": 8,
  "365.0,201.1,9.4": 8,
};

const keyOf = (mid, L) => `${mid[0].toFixed(1)},${mid[1].toFixed(1)},${L.toFixed(1)}`;

const { instance } = await WebAssembly.instantiate(read(process.env.WASM || "docs/villanova_map.wasm"), {});
const exp = instance.exports;
exp.__wasm_call_ctors?.();
const handle = callLoad(exp, campusText);
if (!handle) {
  console.error("FAIL: vm_load failed");
  process.exit(1);
}
const raw = copyMesh(exp, handle);
const terrain = prepareTerrain(JSON.parse(read("data/terrain.json").toString()), campus.buildings);
const mesh = prepareMesh(raw.vertices, raw.indices, terrain, campus.buildings, 14);

// Solid stride 12: pos(3), nrm(3), uv(2), mat, pick, L, H
const V = mesh.vertices;
const stride = 12;
const nV = V.length / stride;

/** Collect Bartley windowed wall quads from the solid mesh. */
const quads = [];
for (let i = 0; i + 3 < nV; ) {
  const mat = V[i * stride + 8];
  const p = Math.round(V[i * stride + 9]);
  if (mat < 100 || p !== pick) {
    i += 1;
    continue;
  }
  // Windowed walls are emitted as 4 sequential verts (BL,BR,TR,TL).
  const verts = [0, 1, 2, 3].map((k) => {
    const o = (i + k) * stride;
    return {
      x: V[o], y: V[o + 1], z: V[o + 2],
      nx: V[o + 3], ny: V[o + 4], nz: V[o + 5],
      u: V[o + 6], v: V[o + 7],
      L: V[o + 10], H: V[o + 11],
    };
  });
  const us = verts.map((v) => v.u);
  const uMin = Math.min(...us);
  const uMax = Math.max(...us);
  const ax = verts[0].x; const az = verts[0].z;
  const bx = verts[1].x; const bz = verts[1].z;
  const Lseg = Math.hypot(bx - ax, bz - az);
  const mid = [(ax + bx) * 0.5, (az + bz) * 0.5];
  const L = verts[0].L;
  const H = verts[0].H;
  const continuous = arc > 1.8 && uMin > 0.0005 && uMax <= arc + 0.05 && Math.abs(L - arc) < 0.05;
  quads.push({ verts, mid, Lseg, L, H, uMin, uMax, continuous });
  i += 4;
}

const curveQuads = quads.filter((q) => q.continuous);
const otherQuads = quads.filter((q) => !q.continuous);

// --- 1. Outside walls match ccc88bb ---
const seen = new Map();
for (const q of otherQuads) {
  // Main window band only (skip short trim/base bands).
  if (q.H < 8) continue;
  const k = keyOf(q.mid, q.Lseg);
  const w = winsFor(q.L, q.H);
  // Prefer the max across bands if multiple match (shouldn't).
  seen.set(k, Math.max(seen.get(k) || 0, w));
}
for (const [k, want] of Object.entries(CCC88BB_OUTSIDE)) {
  const got = seen.get(k);
  if (got == null) {
    fail(`outside wall ${k}: missing in mesh (want ${want} windows)`);
  } else if (got !== want) {
    fail(`outside wall ${k}: windows ${got} != ccc88bb ${want}`);
  }
}

// --- 2. Curve ≥33 windows, no clipped column ---
let curveWins = 0;
if (curveQuads.length === 0) {
  fail("no continuous-curve window quads in mesh");
} else {
  const H = Math.max(...curveQuads.map((q) => q.H));
  curveWins = winsFor(arc, H);
  if (curveWins < MIN_CURVE_WINS) {
    fail(`curve windows ${curveWins} < ${MIN_CURVE_WINS}`);
  }
  const uLo = Math.min(...curveQuads.map((q) => q.uMin));
  const uHi = Math.max(...curveQuads.map((q) => q.uMax));
  // Window shader draws in [0.4, L-0.8]; require full coverage so no bay is clipped.
  const winLo = 0.4;
  const winHi = arc - 0.8;
  if (uLo > winLo + 0.05) {
    fail(`curve UV starts at ${uLo.toFixed(3)} — first window column clipped (need ≤ ${winLo})`);
  }
  if (uHi < winHi - 0.05) {
    fail(`curve UV ends at ${uHi.toFixed(3)} — last window column clipped (need ≥ ${winHi.toFixed(2)})`);
  }
  const nb = Math.max(1, Math.floor((arc - 0.8) / bay));
  const bw = (arc - 0.8) / nb;
  for (let ci = 0; ci < nb; ci++) {
    const c0 = 0.4 + ci * bw;
    const c1 = c0 + bw;
    const covered = curveQuads.some((q) => q.uMin < c1 - 1e-6 && q.uMax > c0 + 1e-6);
    if (!covered) fail(`curve bay ${ci}/${nb} [${c0.toFixed(2)},${c1.toFixed(2)}] not covered by any face`);
  }
}

// --- 3. SW facade total ≥56 ---
const door = [409.2, 142.1];
const outDir = [-0.799, -0.601];
const cen = [bartley.cx, bartley.cz];
let swWins = curveWins;
for (const q of otherQuads) {
  if (q.H < 8) continue;
  const [mx, mz] = q.mid;
  const d = Math.hypot(mx - door[0], mz - door[1]);
  let nx = q.verts[1].z - q.verts[0].z;
  let nz = -(q.verts[1].x - q.verts[0].x);
  const ln = Math.hypot(nx, nz) || 1;
  nx /= ln; nz /= ln;
  if ((mx + nx - cen[0]) ** 2 + (mz + nz - cen[1]) ** 2 < (mx - nx - cen[0]) ** 2 + (mz - nz - cen[1]) ** 2) {
    nx = -nx; nz = -nz;
  }
  if (d < 32 && nx * outDir[0] + nz * outDir[1] > 0.3) {
    swWins += winsFor(q.L, q.H);
  }
}
if (swWins < PRE17_SW) fail(`SW facade windows ${swWins} < pre-#17 ${PRE17_SW}`);

// --- 4. No smoothed normals across corners >30° ---
// On the continuous chain, consecutive quads share a joint. If the turn between
// their edge directions exceeds 30°, vertex normals at the joint must not be
// averaged (each side should match its own face normal within a small tolerance).
const deg = (a, b) => {
  const d = Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]);
  return Math.abs(d * 180 / Math.PI);
};
const sorted = [...curveQuads].sort((a, b) => a.uMin - b.uMin);
for (let i = 0; i + 1 < sorted.length; i++) {
  const a = sorted[i];
  const b = sorted[i + 1];
  if (Math.abs(a.uMax - b.uMin) > 0.05) continue;
  const t1 = [a.verts[1].x - a.verts[0].x, a.verts[1].z - a.verts[0].z];
  const t2 = [b.verts[1].x - b.verts[0].x, b.verts[1].z - b.verts[0].z];
  const n1 = Math.hypot(...t1) || 1;
  const n2 = Math.hypot(...t2) || 1;
  const turn = deg([t1[0] / n1, t1[1] / n1], [t2[0] / n2, t2[1] / n2]);
  if (turn <= 30) continue;
  // Joint verts: a.BR/TR should match face A; b.BL/TL should match face B.
  const faceA = (() => {
    const ex = a.verts[1].x - a.verts[0].x; const ez = a.verts[1].z - a.verts[0].z;
    const ln = Math.hypot(ez, -ex) || 1;
    return [ez / ln, -ex / ln];
  })();
  const faceB = (() => {
    const ex = b.verts[1].x - b.verts[0].x; const ez = b.verts[1].z - b.verts[0].z;
    const ln = Math.hypot(ez, -ex) || 1;
    return [ez / ln, -ex / ln];
  })();
  const nA = [a.verts[1].nx, a.verts[1].nz];
  const nB = [b.verts[0].nx, b.verts[0].nz];
  const align = (n, f) => n[0] * f[0] + n[1] * f[1];
  // If both joint normals are clearly averaged (closer to each other than to own face), fail.
  if (align(nA, faceA) < 0.92 || align(nB, faceB) < 0.92) {
    fail(`smoothed normals across ${turn.toFixed(1)}° corner at u≈${a.uMax.toFixed(2)} (n·faceA=${align(nA, faceA).toFixed(3)}, n·faceB=${align(nB, faceB).toFixed(3)})`);
  }
}

if (errors.length) {
  console.error(`${errors.length} bartley curve mesh check(s) failed:`);
  for (const e of errors) console.error(" -", e);
  process.exit(1);
}
console.log(
  "ok bartley_curve_mesh:",
  `curve_wins=${curveWins}`,
  `sw_wins=${swWins}`,
  `curve_faces=${curveQuads.length}`,
  `outside_checked=${Object.keys(CCC88BB_OUTSIDE).length}`,
);
