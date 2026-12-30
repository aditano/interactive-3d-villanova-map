/** Tap recognition and helpers for Go navigation. */

export const TAP_SLOP_PX = 10;
export const TAP_MAX_MS = 250;
export const WALK_SPEED_MPS = 1.4;

/**
 * Tracks one press and decides whether it was a real tap.
 * Any travel past the slop, a second finger, a pinch or a pan disqualifies it.
 */
export function createTapTracker() {
  let g = null;
  return {
    down(id, x, y, t, { touch = true } = {}) {
      if (g) { g.spoiled = true; return false; }
      g = { id, x, y, t, touch, spoiled: false };
      return true;
    },
    move(id, x, y) {
      if (g && g.id === id && Math.hypot(x - g.x, y - g.y) >= TAP_SLOP_PX) g.spoiled = true;
    },
    spoil() { if (g) g.spoiled = true; },
    owns(id) { return !!g && g.id === id; },
    /** Ends the press; returns true only for a clean tap. */
    up(id, x, y, t) {
      if (!g || g.id !== id) return false;
      this.move(id, x, y);
      // The hold limit is for fingers; a mouse click may be held longer.
      const quick = !g.touch || t - g.t < TAP_MAX_MS;
      const tap = !g.spoiled && quick;
      g = null;
      return tap;
    },
    cancel() { g = null; },
  };
}

/** Same equirectangular projection the campus bake uses. */
export function geoToWorld(meta, lat, lon) {
  const k = 111320;
  return {
    x: (lon - meta.origin_lon) * k * Math.cos((meta.origin_lat * Math.PI) / 180),
    z: -(lat - meta.origin_lat) * k,
  };
}

/** On campus means within reach of a named building. */
export function isOnCampus(buildings, x, z, reach = 180) {
  return buildings.some((b) => b.name && Math.hypot(b.cx - x, b.cz - z) < reach);
}

export function formatRoute(distanceM) {
  const minutes = Math.max(1, Math.round(distanceM / WALK_SPEED_MPS / 60));
  const dist = distanceM >= 1000 ? `${(distanceM / 1000).toFixed(1)} km` : `${Math.round(distanceM)} m`;
  return { minutes, text: `${dist} · ~${minutes} min walk` };
}

/** March a camera ray down to the terrain. */
export function groundHit(cam, sx, sy, w, h, heightAt) {
  const f = norm(cam.target.map((v, i) => v - cam.eye[i]));
  const r = norm([-f[2], 0, f[0]]);
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const nx = ((sx / w) * 2 - 1) * cam.tanX, ny = (1 - (sy / h) * 2) * cam.tanY;
  const d = norm(f.map((v, i) => v + r[i] * nx + u[i] * ny));
  if (d[1] > -0.01) return null;
  const at = (t) => cam.eye.map((v, i) => v + d[i] * t);
  const above = (t) => { const p = at(t); return p[1] - heightAt(p[0], p[2]); };
  let t0 = 0, t1 = 0;
  const step = Math.max(2, cam.dist / 150);
  while (above(t1) > 0) {
    t0 = t1;
    t1 += step;
    if (t1 > 6000) return null;
  }
  for (let i = 0; i < 20; i++) {
    const m = (t0 + t1) / 2;
    if (above(m) > 0) t0 = m; else t1 = m;
  }
  const p = at(t1);
  return { x: p[0], z: p[2] };
}

function norm(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

/**
 * Ribbon for the glowing route. Vertex: centre xyz, offset xz, across, along, kind
 * (0 line, 1 start marker, 2 end marker). The shader scales the width with distance.
 */
export function routeRibbon(pts, heightAt, profile = null) {
  const out = [];
  if (pts.length < 2) return new Float32Array(0);
  const line = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 4));
    for (let k = 1; k <= n; k++) line.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
  }
  const dir = (a, b) => {
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return [(b.x - a.x) / l, (b.z - a.z) / l];
  };
  const ys = profile ? profile(line) : line.map((p) => heightAt(p.x, p.z));
  let along = 0, prev = null;
  for (let i = 0; i < line.length; i++) {
    const p = line[i];
    const d0 = dir(line[Math.max(0, i - 1)], line[Math.max(1, i)]);
    const d1 = dir(line[Math.min(line.length - 2, i)], line[Math.min(line.length - 1, i + 1)]);
    let mx = -(d0[1] + d1[1]), mz = d0[0] + d1[0];
    const ml = Math.hypot(mx, mz) || 1;
    mx /= ml; mz /= ml;
    const k = 1 / Math.max(0.6, mx * -d0[1] + mz * d0[0]);
    if (i) along += Math.hypot(p.x - line[i - 1].x, p.z - line[i - 1].z);
    const y = ys[i] + 0.5;
    const cur = [-1, 1].map((s) => [p.x, y, p.z, mx * k * s, mz * k * s, s, along, 0]);
    if (prev) out.push(...prev[0], ...prev[1], ...cur[1], ...prev[0], ...cur[1], ...cur[0]);
    prev = cur;
  }
  [[pts[0], 1, ys[0]], [pts[pts.length - 1], 2, ys[ys.length - 1]]].forEach(([p, kind, g]) => {
    const y = g + 0.6;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) out.push(p.x, y, p.z, a, b, a, b, kind);
  });
  return new Float32Array(out);
}
