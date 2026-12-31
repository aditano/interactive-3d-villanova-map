/** Real campus relief, metres relative to St. Thomas of Villanova Church. */

/** The fine sub-grid covering (x, z), if any (see addTerrainPatch). */
function patchAt(grid, x, z) {
  const P = grid?.patches;
  // Finest (latest, possibly nested) patch wins.
  if (P) for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; if (x > p.minX && x < p.maxX && z > p.minZ && z < p.maxZ) return p; }
  return null;
}

/**
 * Replace a block of coarse cells with a finer sub-grid so sharp grading
 * (rail cuts, bridge abutments) can be represented. `grade(x, z, h)` returns
 * the new height; the border stays pinned to the coarse mesh. An optional
 * `skip(x, z)` on the result leaves cells out of the mesh (open trenches).
 */
export function addTerrainPatch(root, x0, z0, x1, z1, k, grade, fade = 12) {
  const grid = patchAt(root, (x0 + x1) / 2, (z0 + z1) / 2) || root;
  const c0 = Math.max(0, Math.floor((x0 - grid.minX) / grid.step)), r0 = Math.max(0, Math.floor((z0 - grid.minZ) / grid.step));
  const c1 = Math.min(grid.cols - 1, Math.ceil((x1 - grid.minX) / grid.step)), r1 = Math.min(grid.rows - 1, Math.ceil((z1 - grid.minZ) / grid.step));
  if (c1 - c0 < 2 || r1 - r0 < 2) return null;
  const p = {
    parent: grid, c0, r0, c1, r1, step: grid.step / k, cols: (c1 - c0) * k + 1, rows: (r1 - r0) * k + 1,
    minX: grid.minX + c0 * grid.step, minZ: grid.minZ + r0 * grid.step,
    maxX: grid.minX + c1 * grid.step, maxZ: grid.minZ + r1 * grid.step,
  };
  p.heights = new Float32Array(p.cols * p.rows);
  for (let r = 0; r < p.rows; r++) {
    for (let c = 0; c < p.cols; c++) {
      const x = p.minX + c * p.step, z = p.minZ + r * p.step;
      const h = meshHeight(grid, x, z);
      const e = Math.min(1, Math.min(x - p.minX, p.maxX - x, z - p.minZ, p.maxZ - z) / fade);
      p.heights[r * p.cols + c] = e > 0 ? h + (grade(x, z, h) - h) * e * e * (3 - 2 * e) : h;
    }
  }
  (root.patches ||= []).push(p);
  return p;
}

export function sampleTerrain(grid, x, z) {
  if (!grid || !grid.heights) return 0;
  grid = patchAt(grid, x, z) || grid;
  const fx = (x - grid.minX) / grid.step;
  const fz = (z - grid.minZ) / grid.step;
  const c0 = Math.max(0, Math.min(grid.cols - 2, Math.floor(fx)));
  const r0 = Math.max(0, Math.min(grid.rows - 2, Math.floor(fz)));
  const tx = Math.max(0, Math.min(1, fx - c0));
  const tz = Math.max(0, Math.min(1, fz - r0));
  const H = grid.heights;
  const i = r0 * grid.cols + c0;
  const a = H[i] * (1 - tx) + H[i + 1] * tx;
  const b = H[i + grid.cols] * (1 - tx) + H[i + grid.cols + 1] * tx;
  return a * (1 - tz) + b * tz;
}

/** Height on the exact triangles of the terrain mesh. */
export function meshHeight(grid, x, z) {
  if (!grid || !grid.heights) return 0;
  grid = patchAt(grid, x, z) || grid;
  const fx = Math.max(0, Math.min(grid.cols - 1, (x - grid.minX) / grid.step));
  const fz = Math.max(0, Math.min(grid.rows - 1, (z - grid.minZ) / grid.step));
  const c0 = Math.min(grid.cols - 2, Math.floor(fx)), r0 = Math.min(grid.rows - 2, Math.floor(fz));
  const tx = fx - c0, tz = fz - r0, H = grid.heights, i = r0 * grid.cols + c0;
  const a = H[i], b = H[i + 1], d = H[i + grid.cols], e = H[i + grid.cols + 1];
  return tx + tz <= 1 ? a + (b - a) * tx + (d - a) * tz : e + (d - e) * (1 - tx) + (b - e) * (1 - tz);
}

function hash(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  let fx = x - ix, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx);
  fz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return (a + (b - a) * fx) * (1 - fz) + (c + (d - c) * fx) * fz - 0.5;
}

/** Multi-octave relief added on top of the surveyed slope. */
function fbm(x, z) {
  return vnoise(x / 90, z / 90) * 1.0 + vnoise(x / 41, z / 41) * 0.5 + vnoise(x / 19, z / 19) * 0.25;
}

function distToRing(x, z, ring) {
  let inside = false;
  let best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
  }
  return inside ? 0 : best;
}

/**
 * Add subtle procedural relief and grade level pads under the landmark
 * buildings so their entrances meet the ground.
 */
export function prepareTerrain(grid, buildings = []) {
  if (!grid?.heights) return grid;
  const out = { ...grid, heights: Float32Array.from(grid.heights) };
  // Level pads under landmarks and large flat-roof buildings so entrances meet grade.
  const pads = buildings.filter((b) => b.ground && !b.pad_parent && /Villanova Church|Drosdick|Maggitti|Villanova Stadium|Falvey|Connelly|Bartley|Mendel|Tolentine|Finneran|Mullen|Scarpa|Commons/.test(`${b.name} ${b.aliases || ""}`)).map((b) => (b.pad_ring ? { ...b, footprint: b.pad_ring } : b)).map((b) => {
    const xs = b.footprint.map((p) => p.x), zs = b.footprint.map((p) => p.z);
    const pad = /Maggitti|Finneran|Stadium|Mullen/.test(b.name) ? 52 : 36;
    return { b, x0: Math.min(...xs) - pad, x1: Math.max(...xs) + pad, z0: Math.min(...zs) - pad, z1: Math.max(...zs) + pad };
  });
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols; c++) {
      const x = grid.minX + c * grid.step, z = grid.minZ + r * grid.step;
      const i = r * grid.cols + c;
      // Survey grid plus two scales of fine relief; pads still pin landmark plazas.
      let h = out.heights[i] + fbm(x, z) * 0.55 + fbm(x * 0.35 + 40, z * 0.35 - 17) * 0.28;
      for (const { b, x0, x1, z0, z1 } of pads) {
        if (x < x0 || x > x1 || z < z0 || z > z1) continue;
        const d = distToRing(x, z, b.footprint);
        const t = Math.max(0, Math.min(1, (d - 14) / 30));
        h = b.ground[0] + (h - b.ground[0]) * t * t * (3 - 2 * t);
      }
      out.heights[i] = h;
    }
  }
  return out;
}

const GROUND = new Set([0, 6, 7, 8, 9, 10, 14, 21, 22, 23, 24, 25, 26, 27, 28, 29, 33, 44, 48, 49, 50, 51, 81]);
export const MESH_STRIDE = 12;
// Oreo, flagpole and fountain centres from geom.blood.
const LANDMARKS = [[200.09, 17.0], [-47.6, -203.7], [61.8, -90.6]];

export function normalAt(grid, x, z) {
  const e = patchAt(grid, x, z) ? 3 : 8;
  const nx = sampleTerrain(grid, x - e, z) - sampleTerrain(grid, x + e, z);
  const nz = sampleTerrain(grid, x, z - e) - sampleTerrain(grid, x, z + e);
  const l = Math.hypot(nx, 2 * e, nz);
  return [nx / l, (2 * e) / l, nz / l];
}

class Grow {
  constructor(n) { this.a = new Float32Array(n); this.n = 0; }
  need(k) {
    if (this.n + k > this.a.length) {
      const b = new Float32Array(this.a.length * 2);
      b.set(this.a);
      this.a = b;
    }
  }
  done() { return this.a.slice(0, this.n); }
}

/** Terrain grid mesh with a wide skirt so the horizon stays closed. */
export function buildTerrainMesh(grid) {
  const g = grid || { minX: -900, minZ: -1100, step: 100, cols: 21, rows: 21, heights: new Float32Array(441) };
  const cols = g.cols + 2, rows = g.rows + 2;
  const v = new Float32Array(cols * rows * MESH_STRIDE);
  const coord = (i, n, min) => (i === 0 ? min - 5000 : i === n - 1 ? min + (n - 3) * g.step + 5000 : min + (i - 1) * g.step);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = coord(c, cols, g.minX), z = coord(r, rows, g.minZ);
      const n = normalAt(g, x, z);
      // Material 0 = MAT_GRASS. Do not use 14 (MAT_GROUND) here: that id is
      // the dirt/softball infield colour, and painting the whole terrain with
      // it turns every lawn brown.
      v.set([x, sampleTerrain(g, x, z), z, n[0], n[1], n[2], x, z, 0, 0, 0, 0], (r * cols + c) * MESH_STRIDE);
    }
  }
  const idx = new Uint32Array((cols - 1) * (rows - 1) * 6);
  const holed = (G, c, r) => g.patches?.some((p) => p.parent === G && c >= p.c0 && c < p.c1 && r >= p.r0 && r < p.r1);
  let k = 0;
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      if (g.patches && holed(g, c - 1, r - 1)) continue;
      const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1;
      idx.set([a, d, b, b, d, e], k);
      k += 6;
    }
  }
  if (!g.patches?.length) return { vertices: v, indices: idx };
  const nv = g.patches.reduce((n, p) => n + p.cols * p.rows, cols * rows);
  const ni = g.patches.reduce((n, p) => n + (p.cols - 1) * (p.rows - 1) * 6, k);
  const V = new Float32Array(nv * MESH_STRIDE), I = new Uint32Array(ni);
  V.set(v); I.set(idx.subarray(0, k));
  let base = cols * rows;
  for (const p of g.patches) {
    for (let r = 0; r < p.rows; r++) {
      for (let c = 0; c < p.cols; c++) {
        const x = p.minX + c * p.step, z = p.minZ + r * p.step, i = r * p.cols + c;
        const n = normalAt(g, x, z);
        V.set([x, p.heights[i], z, n[0], n[1], n[2], x, z, 0, 0, 0, 0], (base + i) * MESH_STRIDE);
        if (r < p.rows - 1 && c < p.cols - 1 && !holed(p, c, r) && !p.skip?.(x + p.step / 2, z + p.step / 2)) {
          const a = base + i, b = a + 1, d = a + p.cols, e = d + 1;
          I.set([a, d, b, b, d, e], k);
          k += 6;
        }
      }
    }
    base += p.cols * p.rows;
  }
  return { vertices: V, indices: I.subarray(0, k) };
}

function splitTri(src, a, b, c, maxEdge, emit) {
  const d = (P, Q) => Math.hypot(P[0] - Q[0], P[2] - Q[2]);
  const get = (i) => Array.from(src.subarray(i * 10, i * 10 + 10));
  const rec = (A, B, C, depth) => {
    const ab = d(A, B), bc = d(B, C), ca = d(C, A);
    const m = Math.max(ab, bc, ca);
    if (m <= maxEdge || depth > 14) return emit(A, B, C);
    const mid = (P, Q) => P.map((v, k) => (v + Q[k]) * 0.5);
    if (m === ab) { const M = mid(A, B); rec(A, M, C, depth + 1); rec(M, B, C, depth + 1); }
    else if (m === bc) { const M = mid(B, C); rec(A, B, M, depth + 1); rec(A, M, C, depth + 1); }
    else { const M = mid(C, A); rec(A, B, M, depth + 1); rec(M, B, C, depth + 1); }
  };
  rec(get(a), get(b), get(c), 0);
}

/**
 * Split the Blood mesh into draped ground layers and solid geometry.
 * Output stride 12: pos, normal, uv, material, pick, wall length, wall height.
 */
export function prepareMesh(vertices, indices, grid, buildings = [], maxEdge = 14) {
  const src = vertices instanceof Float32Array ? vertices : Float32Array.from(vertices);
  const ground = new Grow(1 << 20);
  const solid = new Grow(1 << 20);
  const solidIdx = [];
  const count = src.length / 10;
  const remap = new Int32Array(count).fill(-1);
  const dims = new Float32Array(count * 2);
  for (let i = 0; i + 3 < count; i++) {
    if (src[i * 10 + 8] >= 100) {
      // Default: L/H from top-right UV (edge length × wall height).
      let L = src[(i + 2) * 10 + 6];
      let H = src[(i + 2) * 10 + 7];
      // Continuous facade (Bartley SW): UVs run along the whole arc (uMin > 0)
      // so every short segment inherits L = tone_sw_arc and skips the 1.8 m gate.
      const pick = Math.round(src[i * 10 + 9]);
      const bld = pick > 0 ? buildings[pick - 1] : null;
      const arc = Number(bld?.tone_sw_arc || bld?.tone_sw?.[0] || 0);
      if (arc > 1.8) {
        const us = [0, 1, 2, 3].map((k) => src[(i + k) * 10 + 6]);
        const uMin = Math.min(...us);
        const uMax = Math.max(...us);
        if (uMin > 0.0005 && uMax <= arc + 0.05) L = arc;
      }
      for (let k = 0; k < 4; k++) {
        dims[(i + k) * 2] = L;
        dims[(i + k) * 2 + 1] = H;
      }
      i += 3;
    }
  }
  const emit = (A, B, C) => {
    ground.need(36);
    for (const P of [A, B, C]) {
      const n = normalAt(grid, P[0], P[2]);
      const o = ground.n;
      const g = ground.a;
      g[o] = P[0]; g[o + 1] = meshHeight(grid, P[0], P[2]); g[o + 2] = P[2];
      g[o + 3] = n[0]; g[o + 4] = n[1]; g[o + 5] = n[2];
      g[o + 6] = P[6]; g[o + 7] = P[7]; g[o + 8] = P[8]; g[o + 9] = 0; g[o + 10] = 0; g[o + 11] = 0;
      ground.n += 12;
    }
  };
  // Context houses carry a negative group id as pick; each group sits level.
  const groups = new Map();
  for (let i = 0; i < count; i++) {
    const g = src[i * 10 + 9];
    if (g >= 0) continue;
    let a = groups.get(g);
    if (!a) groups.set(g, (a = [0, 0]));
    a[0] += sampleTerrain(grid, src[i * 10], src[i * 10 + 2]);
    a[1]++;
  }
  let inGround = true;
  for (let t = 0; t + 2 < indices.length; t += 3) {
    const o = indices[t] * 10;
    if (inGround && src[o + 9] === 0 && src[o + 1] === 0 && GROUND.has(Math.round(src[o + 8]))) {
      splitTri(src, indices[t], indices[t + 1], indices[t + 2], maxEdge, emit);
      continue;
    }
    inGround = false;
    for (let k = 0; k < 3; k++) {
      const i = indices[t + k];
      if (remap[i] < 0) {
        const s = i * 10;
        const pick = Math.round(src[s + 9]);
        const b = pick > 0 ? buildings[pick - 1] : null;
        // Small unpicked landmarks sit level on the ground at their centre.
        const grp = pick < 0 ? groups.get(src[s + 9]) : null;
        const mark = b || grp ? null : LANDMARKS.find(([x, z]) => Math.hypot(src[s] - x, src[s + 2] - z) < 6);
        const base = grp ? grp[0] / grp[1] : b?.ground ? b.ground[0] : mark ? sampleTerrain(grid, mark[0], mark[1]) : sampleTerrain(grid, src[s], src[s + 2]);
        solid.need(12);
        solid.a.set(src.subarray(s, s + 10), solid.n);
        if (grp) solid.a[solid.n + 9] = 0;
        solid.a[solid.n + 1] += base;
        solid.a[solid.n + 10] = dims[i * 2];
        solid.a[solid.n + 11] = dims[i * 2 + 1];
        remap[i] = solid.n / 12;
        solid.n += 12;
      }
      solidIdx.push(remap[i]);
    }
  }
  return { ground: ground.done(), vertices: solid.done(), indices: Uint32Array.from(solidIdx) };
}
