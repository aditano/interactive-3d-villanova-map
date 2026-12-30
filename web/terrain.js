/** Real campus relief, metres relative to St. Thomas of Villanova Church. */

export function sampleTerrain(grid, x, z) {
  if (!grid || !grid.heights) return 0;
  const fx = (x - grid.minX) / grid.step;
  const fz = (z - grid.minZ) / grid.step;
  const c0 = Math.max(0, Math.min(grid.cols - 2, Math.floor(fx)));
  const r0 = Math.max(0, Math.min(grid.rows - 2, Math.floor(fz)));
  const tx = Math.max(0, Math.min(1, fx - c0));
  const tz = Math.max(0, Math.min(1, fz - r0));
  const at = (c, r) => grid.heights[r * grid.cols + c] || 0;
  const a = at(c0, r0) * (1 - tx) + at(c0 + 1, r0) * tx;
  const b = at(c0, r0 + 1) * (1 - tx) + at(c0 + 1, r0 + 1) * tx;
  return a * (1 - tz) + b * tz;
}

function fbm(x, z) {
  let amp = 0.55;
  let freq = 0.035;
  let sum = 0;
  let norm = 0;
  for (let o = 0; o < 4; o++) {
    const n = Math.sin(x * freq * 1.7 + z * freq * 0.9) * Math.cos(z * freq * 1.3 - x * freq * 0.4);
    sum += n * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.05;
  }
  return sum / Math.max(norm, 1e-4);
}

/** Lift every mesh vertex by the local ground height so buildings follow the slope. */
export function liftMeshToTerrain(vertices, grid) {
  if (!grid) return vertices;
  for (let i = 0; i < vertices.length; i += 10) {
    const x = vertices[i];
    const z = vertices[i + 2];
    let h = sampleTerrain(grid, x, z);
    // Ground and lawns get a little extra multi-octave relief on top of the surveyed slope.
    const mat = vertices[i + 8];
    const grassy = Math.abs(mat - 14) < 0.2 || Math.abs(mat) < 0.2;
    if (grassy && vertices[i + 4] > 0.65) {
      h += fbm(x, z) * 0.22;
    }
    vertices[i + 1] += h;
  }
  // Re-light the ground from the local slope so the relief reads.
  for (let i = 0; i < vertices.length; i += 10) {
    const mat = vertices[i + 8];
    const grassy = Math.abs(mat - 14) < 0.2 || Math.abs(mat) < 0.2;
    if (!grassy || vertices[i + 4] < 0.65) continue;
    const x = vertices[i];
    const z = vertices[i + 2];
    const e = 2.5;
    const hx = sampleTerrain(grid, x + e, z) - sampleTerrain(grid, x - e, z) + (fbm(x + e, z) - fbm(x - e, z)) * 0.22;
    const hz = sampleTerrain(grid, x, z + e) - sampleTerrain(grid, x, z - e) + (fbm(x, z + e) - fbm(x, z - e)) * 0.22;
    let nx = -hx;
    let ny = e * 2;
    let nz = -hz;
    const len = Math.hypot(nx, ny, nz) || 1;
    vertices[i + 3] = nx / len;
    vertices[i + 4] = ny / len;
    vertices[i + 5] = nz / len;
  }
  return vertices;
}

function edgeKey(a, b) {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}

function groundMaterial(mat) {
  return (
    Math.abs(mat) < 0.2 ||
    Math.abs(mat - 7) < 0.2 ||
    Math.abs(mat - 8) < 0.2 ||
    Math.abs(mat - 9) < 0.2 ||
    Math.abs(mat - 14) < 0.2
  );
}

/** Split long ground triangles so lawns and roads follow the surveyed slope. */
export function subdivideGroundMesh(vertices, indices, maxEdge = 12) {
  let verts = Array.from(vertices);
  let tris = Array.from(indices);
  const stride = 10;
  const midpoint = (a, b, cache) => {
    const key = edgeKey(a, b);
    if (cache.has(key)) return cache.get(key);
    const ia = a * stride;
    const ib = b * stride;
    const idx = verts.length / stride;
    for (let k = 0; k < stride; k++) verts.push((verts[ia + k] + verts[ib + k]) * 0.5);
    const n = idx * stride;
    const len = Math.hypot(verts[n + 3], verts[n + 4], verts[n + 5]) || 1;
    verts[n + 3] /= len;
    verts[n + 4] /= len;
    verts[n + 5] /= len;
    cache.set(key, idx);
    return idx;
  };
  const span = (a, b) => {
    const ia = a * stride;
    const ib = b * stride;
    return Math.hypot(verts[ia] - verts[ib], verts[ia + 2] - verts[ib + 2]);
  };
  for (let pass = 0; pass < 6; pass++) {
    const long = new Set();
    for (let t = 0; t + 2 < tris.length; t += 3) {
      const a = tris[t];
      const b = tris[t + 1];
      const c = tris[t + 2];
      if (!groundMaterial(verts[a * stride + 8])) continue;
      if (span(a, b) > maxEdge) long.add(edgeKey(a, b));
      if (span(b, c) > maxEdge) long.add(edgeKey(b, c));
      if (span(c, a) > maxEdge) long.add(edgeKey(c, a));
    }
    if (!long.size) break;
    const cache = new Map();
    const next = [];
    for (let t = 0; t + 2 < tris.length; t += 3) {
      const a = tris[t];
      const b = tris[t + 1];
      const c = tris[t + 2];
      if (!groundMaterial(verts[a * stride + 8])) {
        next.push(a, b, c);
        continue;
      }
      const ab = long.has(edgeKey(a, b));
      const bc = long.has(edgeKey(b, c));
      const ca = long.has(edgeKey(c, a));
      const n = (ab ? 1 : 0) + (bc ? 1 : 0) + (ca ? 1 : 0);
      if (n === 0) {
        next.push(a, b, c);
      } else if (n === 3) {
        const mab = midpoint(a, b, cache);
        const mbc = midpoint(b, c, cache);
        const mca = midpoint(c, a, cache);
        next.push(a, mab, mca, mab, b, mbc, mca, mbc, c, mab, mbc, mca);
      } else if (n === 1) {
        if (ab) {
          const m = midpoint(a, b, cache);
          next.push(a, m, c, m, b, c);
        } else if (bc) {
          const m = midpoint(b, c, cache);
          next.push(b, m, a, m, c, a);
        } else {
          const m = midpoint(c, a, cache);
          next.push(c, m, b, m, a, b);
        }
      } else if (!ab) {
        const mbc = midpoint(b, c, cache);
        const mca = midpoint(c, a, cache);
        next.push(c, mca, mbc, mca, a, b, mca, b, mbc);
      } else if (!bc) {
        const mab = midpoint(a, b, cache);
        const mca = midpoint(c, a, cache);
        next.push(a, mab, mca, mab, b, c, mab, c, mca);
      } else {
        const mab = midpoint(a, b, cache);
        const mbc = midpoint(b, c, cache);
        next.push(b, mbc, mab, mbc, c, a, mbc, a, mab);
      }
    }
    tris = next;
  }
  return { vertices: new Float32Array(verts), indices: new Uint32Array(tris) };
}
