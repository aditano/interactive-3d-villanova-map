/**
 * Campus life: Wildcat Shuttle, road traffic, pedestrians, and static site furniture.
 * Static props stay visible when the sim is off.
 */
import { signalPlan, walkAllowed } from "./crossings.js?v=hotfixgl-20261230223532";

const LOOP_STOPS = [
  { name: "Fedigan Hall / Tolentine Hall", x: -162.0, z: -113.0 },
  { name: "Farley Hall / St. Mary's Hall", x: -11.1, z: -465.3 },
  { name: "Law School / Garey Hall", x: 297.9, z: -401.4 },
  { name: "Connelly Center", x: 274.9, z: 25.6 },
  { name: "Ithan Ave. Entrance", x: 339.32, z: 253.04 },
  { name: "South (by Stanford Hall)", x: 159.6, z: 452.6 },
];

const ARTERIALS = [
  "East Lancaster Avenue",
  "North Ithan Avenue",
  "South Ithan Avenue",
  "East County Line Road",
  "North Spring Mill Road",
];

/** Mid-span of the pedestrian bridge over Lancaster Ave (OSM way/691286372). */
const BRIDGE = { x: -26.6, z: 113.9 };

function keyOf(x, z) {
  return `${Math.round(x * 2) / 2},${Math.round(z * 2) / 2}`;
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function stitchNamed(roads, name) {
  const segs = [];
  for (const road of roads || []) {
    if (road.name !== name || !road.pts || road.pts.length < 2) continue;
    segs.push(road.pts.map((p) => ({ x: p.x, z: p.z })));
  }
  const used = new Array(segs.length).fill(false);
  const chains = [];
  const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 10;
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = true;
    let chain = segs[i].slice();
    let grew = true;
    while (grew) {
      grew = false;
      for (let j = 0; j < segs.length; j++) {
        if (used[j]) continue;
        const s = segs[j];
        const head = chain[0];
        const tail = chain[chain.length - 1];
        if (near(tail, s[0])) {
          chain.push(...s.slice(1));
        } else if (near(tail, s[s.length - 1])) {
          chain.push(...s.slice(0, -1).reverse());
        } else if (near(head, s[s.length - 1])) {
          chain = s.slice(0, -1).concat(chain);
        } else if (near(head, s[0])) {
          chain = s.slice(1).reverse().concat(chain);
        } else {
          continue;
        }
        used[j] = true;
        grew = true;
      }
    }
    if (polylineLength(chain) >= 40) chains.push(chain);
  }
  return chains;
}

function buildRoadGraph(roads) {
  const nodes = [];
  const index = new Map();
  const adj = [];
  function idOf(p) {
    const k = keyOf(p.x, p.z);
    if (index.has(k)) return index.get(k);
    const id = nodes.length;
    index.set(k, id);
    nodes.push({ x: p.x, z: p.z });
    adj.push([]);
    return id;
  }
  function link(a, b) {
    if (a === b) return;
    const d = dist(nodes[a], nodes[b]);
    adj[a].push([b, d]);
    adj[b].push([a, d]);
  }
  for (const road of roads || []) {
    const pts = road.pts || [];
    let prev = -1;
    for (const p of pts) {
      const id = idOf(p);
      if (prev >= 0) link(prev, id);
      prev = id;
    }
  }
  const ends = nodes.map((_, i) => i).filter((i) => adj[i].length === 1);
  for (const i of ends) {
    let best = -1;
    let bestD = 12;
    for (let j = 0; j < nodes.length; j++) {
      if (j === i || adj[i].some(([k]) => k === j)) continue;
      const d = dist(nodes[i], nodes[j]);
      if (d < bestD) {
        bestD = d;
        best = j;
      }
    }
    if (best >= 0) link(i, best);
  }
  return { nodes, adj };
}

/** Walk graph from the campus bake, which includes the Lancaster bridge. */
function buildWalkGraph(campus, strict = false) {
  const g = campus.graph;
  if (!g?.nodes?.length || !g?.edges?.length) {
    // Raw paths may cross roads anywhere, so skip them once crossings exist.
    return buildPathGraph(strict ? [] : campus.paths || []);
  }
  const n = g.nodes.length / 2;
  const nodes = [];
  const adj = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) nodes.push({ x: g.nodes[i * 2], z: g.nodes[i * 2 + 1] });
  const link = (a, b, w) => {
    if (a === b || a < 0 || b < 0 || a >= n || b >= n) return;
    adj[a].push([b, w]);
    adj[b].push([a, w]);
  };
  for (const e of g.edges) link(e.a, e.b, (e.cm || 100) / 100);

  return { nodes, adj, buildingNodes: g.building_nodes || [] };
}

function buildPathGraph(paths) {
  const nodes = [];
  const index = new Map();
  const adj = [];
  function idOf(p) {
    const k = keyOf(p.x, p.z);
    if (index.has(k)) return index.get(k);
    const id = nodes.length;
    index.set(k, id);
    nodes.push({ x: p.x, z: p.z });
    adj.push([]);
    return id;
  }
  function link(a, b) {
    if (a === b) return;
    const d = dist(nodes[a], nodes[b]);
    adj[a].push([b, d]);
    adj[b].push([a, d]);
  }
  for (const path of paths || []) {
    const pts = path.pts || [];
    let prev = -1;
    for (const p of pts) {
      const id = idOf(p);
      if (prev >= 0) link(prev, id);
      prev = id;
    }
  }
  return { nodes, adj, buildingNodes: [] };
}

function nearestNode(graph, x, z) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < graph.nodes.length; i++) {
    if (!graph.adj[i].length) continue;
    const d = Math.hypot(graph.nodes[i].x - x, graph.nodes[i].z - z);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/** Shortest-path tree from `start`; stops early once `goal` is settled. */
function shortestTree(graph, start, goal = -1) {
  const n = graph.nodes.length;
  const prev = new Int32Array(n).fill(-1);
  const distA = new Float64Array(n).fill(Infinity);
  distA[start] = 0;
  const used = new Uint8Array(n);
  // Binary min-heap of [distance, node]; stale entries are skipped on pop.
  const heap = [[0, start]];
  const push = (e) => {
    let i = heap.length;
    heap.push(e);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= e[0]) break;
      heap[i] = heap[p];
      i = p;
    }
    heap[i] = e;
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
        if (heap[c][0] >= last[0]) break;
        heap[i] = heap[c];
        i = c;
      }
      heap[i] = last;
    }
    return top[1];
  };
  while (heap.length) {
    const u = pop();
    if (u === goal) break;
    if (used[u]) continue;
    used[u] = 1;
    for (const [v, w] of graph.adj[u]) {
      const nd = distA[u] + w;
      if (!used[v] && nd < distA[v]) {
        distA[v] = nd;
        push([nd, v]);
        prev[v] = u;
      }
    }
  }
  return { prev, cost: distA };
}

function dijkstra(graph, start, goal) {
  const { prev } = shortestTree(graph, start, goal);
  if (prev[goal] < 0 && start !== goal) return null;
  const path = [];
  let cur = goal;
  path.push(cur);
  while (cur !== start) {
    cur = prev[cur];
    if (cur < 0) return null;
    path.push(cur);
  }
  path.reverse();
  return path.map((i) => graph.nodes[i]);
}

function polylineLength(pts) {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += dist(pts[i - 1], pts[i]);
  return len;
}

// ---- Daily density curves -------------------------------------------------
// `hour` is America/New_York wall-clock time in [0, 24); `weekday` is 0 (Sunday) to 6.

const LANCASTER = "East Lancaster Avenue";

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const wrapHour = (hour) => {
  const h = Number(hour);
  return Number.isFinite(h) ? ((h % 24) + 24) % 24 : 12;
};
export const isWeekend = (weekday = 3) => !(weekday >= 1 && weekday <= 5);

/** Smooth interpolation through [hour, value] keys spanning 0..24. */
function curve(keys, h) {
  for (let i = 1; i < keys.length; i++) {
    const [h1, v1] = keys[i];
    if (h <= h1) {
      const [h0, v0] = keys[i - 1];
      return v0 + (v1 - v0) * smooth(h0, h1, h);
    }
  }
  return keys[keys.length - 1][1];
}

/** 1 inside [b, c], easing in from a and out to d. */
const window4 = (h, a, b, c, d) => smooth(a, b, h) * (1 - smooth(c, d, h));

const DAY_WEEKDAY = [
  [0, 0.1], [1, 0.03], [2, 0.02], [5.5, 0.02], [6, 0.03], [7, 0.2], [8, 0.46], [9.5, 0.5],
  [15.5, 0.5], [18, 0.42], [20, 0.32], [22, 0.2], [24, 0.1],
];
const DAY_WEEKEND = [
  [0, 0.1], [1, 0.035], [2, 0.02], [5.5, 0.02], [6, 0.025], [8, 0.07], [9.5, 0.18], [11.5, 0.32],
  [16, 0.32], [18, 0.28], [20, 0.24], [22, 0.17], [24, 0.1],
];

/** Baseline share of a full crowd, shared by walkers and traffic. */
const dayCurve = (h, weekday) => curve(isWeekend(weekday) ? DAY_WEEKEND : DAY_WEEKDAY, h);

/**
 * Weekday class-change surge in [0, 1], about 8:00–18:00.
 * Strongest at class endings (:50 / :20); still high at :00 / :30 starts.
 * Window is wide enough that 10:50 reads as a peak, not empty.
 */
export function classChange(hour, weekday = 3) {
  if (isWeekend(weekday)) return 0;
  const h = wrapHour(hour);
  if (h < 7.7 || h > 18.3) return 0;
  const mins = (h - Math.floor(h)) * 60;
  // Ending-class (:50, :20) slightly outranks the on-hour start.
  const peaks = [[0, 0.82], [20, 1], [30, 0.82], [50, 1]];
  let best = 0;
  for (const [p, amp] of peaks) {
    const d = Math.min(Math.abs(mins - p), 60 - Math.abs(mins - p));
    best = Math.max(best, amp * (1 - smooth(7, 14, d)));
  }
  return best * (0.85 + 0.15 * window4(h, 7.5, 9, 16, 18.5));
}

/** Meal-time pull toward dining in [0, 1]. */
export function mealActivity(hour, weekday = 3) {
  const h = wrapHour(hour);
  if (isWeekend(weekday)) {
    return Math.max(0.9 * window4(h, 10.75, 12, 13.25, 14.25), window4(h, 17, 18, 19.25, 20.25));
  }
  return Math.max(window4(h, 11, 11.9, 13, 14), window4(h, 17, 17.9, 19, 20));
}

/** Share of the pedestrian budget out walking, in [0, 1]. */
export function pedActivity(hour, weekday = 3) {
  const h = wrapHour(hour);
  const day = dayCurve(h, weekday);
  const cc = classChange(h, weekday);
  const meal = mealActivity(h, weekday);
  // Class change dominates; lunch is busy but stays below a pure changeover peak.
  // Evening keeps a soft presence so dusk > late night > 3am.
  const evening = window4(h, 17.5, 18.5, 20.5, 22.5) * 0.22;
  return clamp01(0.18 * day + 0.95 * cc + 0.28 * meal * (1 - 0.75 * cc) + evening);
}

/** Commute intensity in [0, 1]: weekday morning and evening rush. */
export function commuteActivity(hour, weekday = 3) {
  if (isWeekend(weekday)) return 0;
  const h = wrapHour(hour);
  return Math.max(window4(h, 6.75, 7.75, 9, 10), window4(h, 15.5, 16.5, 18, 19.25));
}

/** Share of the traffic budget on the road, in [0, 1]; pass a road name for that road's share. */
export function carActivity(hour, weekday = 3, laneName = null) {
  const h = wrapHour(hour);
  const day = dayCurve(h, weekday);
  const rush = commuteActivity(h, weekday);
  const cc = classChange(h, weekday);
  const meal = 0.04 * mealActivity(h, weekday);
  // Class-change surges fill campus roads; Lancaster still carries through traffic.
  const through = 0.06 + 0.55 * day + 0.4 * cc + meal;
  const arterial = clamp01(through + (1 - through) * Math.max(rush, 0.85 * cc));
  const other = clamp01(0.04 + 0.45 * day + 0.7 * cc + meal + 0.25 * rush);
  if (laneName === null || laneName === undefined) return clamp01(0.5 * (arterial + other));
  return laneName === LANCASTER ? arterial : other;
}

/** Relative traffic load on a road: about 0.4 overnight, 1 at midday, highest on Lancaster at rush hour. */
export function trafficFactor(hour, laneName = "", weekday = 3) {
  const h = wrapHour(hour);
  const rush = commuteActivity(h, weekday);
  const load = 0.4 + 1.2 * dayCurve(h, weekday) + 0.5 * rush;
  return laneName === LANCASTER ? load * (1.3 + 0.35 * rush) : load;
}

function shuttleRunning(hour, weekday = 3) {
  return weekday >= 1 && weekday <= 5 && hour >= 7.5 && hour < 22.5;
}

/** Instance layout: x, y, z, yaw, r, g, b, kind, vx, vz, phase, scale. */
export const ACTOR_STRIDE = 12;
export const KIND = {
  car: 0, bus: 1, ped: 2, bench: 3, sign: 4,
  light: 5, bin: 6, bike: 7, table: 8, chair: 9, planter: 10,
};

const CAR_COLORS = [
  [0.62, 0.1, 0.09], [0.1, 0.16, 0.36], [0.86, 0.86, 0.84], [0.1, 0.1, 0.11],
  [0.55, 0.56, 0.58], [0.2, 0.3, 0.24], [0.32, 0.33, 0.35], [0.78, 0.76, 0.7],
];
const SHIRTS = [
  [0.1, 0.18, 0.42], [0.55, 0.72, 0.9], [0.85, 0.85, 0.82], [0.6, 0.15, 0.15],
  [0.3, 0.3, 0.32], [0.75, 0.6, 0.3], [0.25, 0.42, 0.3],
];

function makePath(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
  return { pts, cum, len: cum[cum.length - 1] || 1 };
}

function at(path, s) {
  const { pts, cum } = path;
  const d = Math.max(0, Math.min(path.len, s));
  let lo = 0;
  let hi = cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= d) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[hi] || a;
  const t = (d - cum[lo]) / Math.max(1e-4, cum[hi] - cum[lo]);
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
}

function lanePose(path, s, dir, off, span = 3) {
  const p = at(path, s);
  const a = at(path, s - span * dir);
  const b = at(path, s + span * dir);
  const yaw = Math.hypot(b.x - a.x, b.z - a.z) > 0.2 ? Math.atan2(b.x - a.x, b.z - a.z) : p.yaw + (dir < 0 ? Math.PI : 0);
  return { x: p.x - Math.cos(yaw) * off, z: p.z + Math.sin(yaw) * off, yaw };
}

function inRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const ax = ring[i], az = ring[i + 1], bx = ring[j], bz = ring[j + 1];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

/** Half width of a road as drawn by road_half in geom.blood. */
export const roadHalf = (r) => Math.max(2, Math.min(7, (r.w || 4) * 0.5));

function segDist(x, z, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
}

/** Returns a test for whether a point lies on (or within `margin` of) any road. */
export function roadMask(roads, margin = 0) {
  const CELL = 32, cells = new Map();
  for (const r of roads || []) {
    const h = roadHalf(r) + margin;
    for (let i = 1; i < (r.pts || []).length; i++) {
      const a = r.pts[i - 1], b = r.pts[i];
      for (let cx = Math.floor((Math.min(a.x, b.x) - h) / CELL); cx <= Math.floor((Math.max(a.x, b.x) + h) / CELL); cx++) {
        for (let cz = Math.floor((Math.min(a.z, b.z) - h) / CELL); cz <= Math.floor((Math.max(a.z, b.z) + h) / CELL); cz++) {
          const k = cx * 4096 + cz;
          if (!cells.has(k)) cells.set(k, []);
          cells.get(k).push([a, b, h]);
        }
      }
    }
  }
  return (x, z) => (cells.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) || []).some(([a, b, h]) => segDist(x, z, a, b) < h);
}

const flatRing = (fp) => (fp || []).flatMap((p) => [p.x, p.z]);

// ---- Walkable and drivable areas -------------------------------------------

/** Half width of the corridor around a walk-graph edge that walkers may use. */
export const WALK_HALF = 0.8;
const PED_MAX_OFF = 0.65;
/** Room kept between a car's centre and the edge of the road. */
const CAR_EDGE = 0.9;

/** Grid of segments { a, b, half }; clearance is distance to the segment minus its half width. */
function segIndex(segs, reach = 4) {
  const CELL = 16, cells = new Map();
  const key = (cx, cz) => cx * 8192 + cz;
  for (const s of segs) {
    const r = s.half + reach;
    for (let cx = Math.floor((Math.min(s.a.x, s.b.x) - r) / CELL); cx <= Math.floor((Math.max(s.a.x, s.b.x) + r) / CELL); cx++) {
      for (let cz = Math.floor((Math.min(s.a.z, s.b.z) - r) / CELL); cz <= Math.floor((Math.max(s.a.z, s.b.z) + r) / CELL); cz++) {
        const k = key(cx, cz);
        let list = cells.get(k);
        if (!list) cells.set(k, (list = []));
        list.push(s);
      }
    }
  }
  const near = (x, z) => cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || [];
  const best = (list, x, z) => {
    let seg = null, d = Infinity;
    for (const s of list) {
      const c = segDist(x, z, s.a, s.b) - s.half;
      if (c < d) { d = c; seg = s; }
    }
    return { seg, d };
  };
  return {
    /** Clearance, exact up to `reach` and Infinity beyond it. */
    local(x, z) {
      let d = Infinity;
      for (const s of near(x, z)) d = Math.min(d, segDist(x, z, s.a, s.b) - s.half);
      return d <= reach ? d : Infinity;
    },
    clearance(x, z) {
      const { d } = best(near(x, z), x, z);
      return d <= reach ? d : best(segs, x, z).d;
    },
    /** Nearest point on a centreline, or null when there are no segments. */
    snap(x, z) {
      let hit = best(near(x, z), x, z);
      if (hit.d > reach) hit = best(segs, x, z);
      if (!hit.seg) return null;
      const { a, b } = hit.seg, dx = b.x - a.x, dz = b.z - a.z;
      const t = clamp01(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1));
      return { x: a.x + dx * t, z: a.z + dz * t };
    },
    /** Whether the short hop from p to q crosses any centreline. */
    crosses(p, q) {
      const rx = q.x - p.x, rz = q.z - p.z;
      for (const { a, b } of near(p.x, p.z)) {
        const sx = b.x - a.x, sz = b.z - a.z, den = rx * sz - rz * sx;
        if (Math.abs(den) < 1e-9) continue;
        const qx = a.x - p.x, qz = a.z - p.z;
        const t = (qx * sz - qz * sx) / den, u = (qx * rz - qz * rx) / den;
        if (t > 1e-6 && t <= 1 && u >= 0 && u <= 1) return true;
      }
      return false;
    },
  };
}

function walkIndexOf(graph) {
  const segs = [];
  graph.adj.forEach((out, i) => {
    for (const [j] of out) if (i < j) segs.push({ a: graph.nodes[i], b: graph.nodes[j], half: 0 });
  });
  return segIndex(segs);
}

function roadIndexOf(roads) {
  const segs = [];
  for (const r of roads || []) {
    const half = roadHalf(r), pts = r.pts || [];
    for (let i = 1; i < pts.length; i++) segs.push({ a: pts[i - 1], b: pts[i], half });
  }
  return segIndex(segs);
}

const walkIndexes = new WeakMap(), roadIndexes = new WeakMap();
function cached(cache, key, make) {
  if (!key || typeof key !== "object") return make();
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}
const walkIndex = (campus) => cached(walkIndexes, campus?.graph || campus, () => walkIndexOf(buildWalkGraph(campus || {})));
const roadIndex = (roads) => cached(roadIndexes, roads, () => roadIndexOf(roads));

/** Metres from (x, z) to the nearest walk-graph edge. */
export const walkGraphDistance = (campus, x, z) => walkIndex(campus).clearance(x, z);
/** Whether (x, z) lies on a sidewalk, path or crosswalk of the walk graph. */
export const onWalkGraph = (campus, x, z, tol = WALK_HALF) => walkGraphDistance(campus, x, z) <= tol;
/** Metres from (x, z) to the nearest road edge; negative on the road surface. */
export const roadClearance = (roads, x, z) => roadIndex(roads).clearance(x, z);
/** Whether (x, z) lies on a road surface. */
export const onDrivable = (roads, x, z, tol = 0) => roadClearance(roads, x, z) <= tol;

function buildingIndex(buildings) {
  const CELL = 32, cells = new Map();
  for (const b of buildings) {
    const ring = flatRing(b.footprint);
    if (ring.length < 6) continue;
    const xs = b.footprint.map((p) => p.x), zs = b.footprint.map((p) => p.z);
    for (let cx = Math.floor(Math.min(...xs) / CELL); cx <= Math.floor(Math.max(...xs) / CELL); cx++) {
      for (let cz = Math.floor(Math.min(...zs) / CELL); cz <= Math.floor(Math.max(...zs) / CELL); cz++) {
        const k = cx * 8192 + cz;
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(ring);
      }
    }
  }
  return (x, z) => (cells.get(Math.floor(x / CELL) * 8192 + Math.floor(z / CELL)) || []).some((r) => inRing(x, z, r));
}

const clampS = (path, s) => (Number.isFinite(s) ? Math.max(0, Math.min(path.len, s)) : 0);

/** Centreline point at arc length s, never extrapolated past either end. */
function clampedAt(path, s) {
  const { pts, cum } = path;
  const d = clampS(path, s);
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= d) lo = mid;
    else hi = mid;
  }
  const a = pts[lo], b = pts[hi] || a;
  const t = clamp01((d - cum[lo]) / Math.max(1e-4, cum[hi] - cum[lo]));
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
}

/** Pose beside the centreline, pulled in toward it until `fits(pose, centre)` holds. */
function clampedPose(path, s, dir, off, span, maxOff, fits) {
  const d = clampS(path, s);
  const c = clampedAt(path, d);
  const a = clampedAt(path, d - span * dir), b = clampedAt(path, d + span * dir);
  const yaw = Math.hypot(b.x - a.x, b.z - a.z) > 0.2 ? Math.atan2(b.x - a.x, b.z - a.z) : c.yaw + (dir < 0 ? Math.PI : 0);
  const o = Number.isFinite(off) ? Math.max(-maxOff, Math.min(maxOff, off)) : 0;
  const ox = -Math.cos(yaw) * o, oz = Math.sin(yaw) * o;
  for (const k of [1, 0.75, 0.5, 0.25]) {
    const p = { x: c.x + ox * k, z: c.z + oz * k, yaw };
    if (fits(p, c)) return p;
  }
  return { x: c.x, z: c.z, yaw };
}

// ---- Dining hubs -----------------------------------------------------------

const DINING_WEIGHTS = [[/connelly/i, 1.4], [/dougherty/i, 1.3], [/donahue/i, 1.1]];

function diningWeight(b) {
  const name = b?.name || "";
  if (!name) return 0;
  for (const [re, w] of DINING_WEIGHTS) if (re.test(name)) return w;
  if (b.category === "Dining") return 1;
  return /dining hall/i.test(b.inside || "") ? 0.7 : 0;
}

function doorOf(graph, buildings, i) {
  const ni = graph.buildingNodes?.[i];
  if (Number.isInteger(ni) && ni >= 0 && ni < graph.nodes.length && graph.adj[ni].length) return ni;
  const b = buildings[i];
  return b && b.cx != null && graph.nodes.length ? nearestNode(graph, b.cx, b.cz) : -1;
}

function hubsOf(graph, buildings) {
  const hubs = [];
  buildings.forEach((b, i) => {
    const weight = diningWeight(b);
    if (!weight) return;
    const node = doorOf(graph, buildings, i);
    if (node < 0 || !graph.adj[node]?.length) return;
    const { x, z } = graph.nodes[node];
    hubs.push({ name: b.name, node, x, z, weight });
  });
  return hubs;
}

/** Door nodes of Connelly Center and the dining halls: [{ name, node, x, z, weight }]. */
export function diningHubs(campus) {
  return hubsOf(buildWalkGraph(campus || {}), campus?.buildings || []);
}

/** Share of walkers bound for (or leaving) a dining hub. */
export const diningShare = (hour, weekday = 3) => 0.65 * mealActivity(hour, weekday);

/** Lamps beside a path or road, alternating sides, clear of roads and buildings. */
function lampsAlong(ways, spacing, cap, blocked) {
  const out = [];
  for (const { pts, half } of ways) {
    if (!pts || pts.length < 2) continue;
    const path = makePath(pts);
    if (path.len < spacing * 1.2) continue;
    let side = 1;
    for (let s = spacing * 0.5; s < path.len && out.length < cap; s += spacing, side = -side) {
      for (const k of [side, -side]) {
        const q = lanePose(path, s, 1, k * (half + 1.0), 1);
        if (blocked(q.x, q.z) || out.some((o) => dist(o, q) < spacing * 0.5)) continue;
        out.push(q);
        break;
      }
    }
  }
  return out;
}

function projectAmenities(raw) {
  // Already projected lists may live on props; raw OSM lat/lon handled at bake time.
  return raw || {};
}

/** Curb-to-curb stretches of a walk path that use a signalized crossing. */
function signalGates(path, signals) {
  const gates = [];
  const { pts, cum } = path;
  for (const { g, offset } of signals) {
    const [cx, cz] = g.c, R = g.len;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], L = cum[i] - cum[i - 1];
      if (L < 1e-3 || Math.min(a.x, b.x) > cx + R || Math.max(a.x, b.x) < cx - R ||
          Math.min(a.z, b.z) > cz + R || Math.max(a.z, b.z) < cz - R) continue;
      const ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
      const t = (cx - a.x) * ux + (cz - a.z) * uz;
      if (t < 0 || t >= L || Math.abs((cx - a.x) * uz - (cz - a.z) * ux) > 2.5) continue;
      const w = g.along(g.mid), al = ux * w[0] + uz * w[1];
      if (Math.abs(al) < 0.7) continue;
      const s = cum[i - 1] + t, back = g.mid - g.s0 + 0.8, fwd = g.s1 - g.mid + 0.8;
      gates.push({
        a: Math.max(0, s - (al > 0 ? back : fwd)),
        b: Math.min(path.len, s + (al > 0 ? fwd : back)),
        offset,
      });
      break;
    }
  }
  return gates.sort((p, q) => p.a - q.a);
}

export function createCampusLife(campus, props, phone, heightAt = () => 0, walkProfile = null, crossings = null) {
  const roadGraph = buildRoadGraph(campus.roads || []);
  const hasCrossings = !!(Array.isArray(crossings) ? crossings : crossings?.crossings)?.length;
  const signals = signalPlan(crossings);
  const walkGraph = buildWalkGraph(campus, hasCrossings);
  const loopPts = [];
  const stopS = [];
  let walked = 0;
  for (let i = 0; i < LOOP_STOPS.length; i++) {
    const a = LOOP_STOPS[i];
    const b = LOOP_STOPS[(i + 1) % LOOP_STOPS.length];
    const path = dijkstra(roadGraph, nearestNode(roadGraph, a.x, a.z), nearestNode(roadGraph, b.x, b.z));
    stopS.push(walked);
    if (!path || path.length < 2) continue;
    walked += polylineLength(path);
    loopPts.push(...(loopPts.length ? path.slice(1) : path));
  }
  const loop = makePath(loopPts.length > 1 ? loopPts : [{ x: 0, z: 0 }, { x: 1, z: 0 }]);
  for (let i = 0; i < stopS.length; i++) stopS[i] = (stopS[i] + 12) % loop.len;
  const stopMarks = stopS.map((s) => lanePose(loop, s + 3, 1, 4.2, 4));

  const lanes = [];
  for (const name of ARTERIALS) {
    const w = (campus.roads || []).find((r) => r.name === name)?.w || 8;
    for (const pts of stitchNamed(campus.roads || [], name)) {
      lanes.push({
        ...makePath(pts), named: true, name, half: roadHalf({ w }),
        speed: w > 12 ? 13 : 10, off: w > 12 ? 2.2 : 2.0, wide: w > 12,
      });
    }
  }
  for (const road of campus.roads || []) {
    if (road.name || !road.pts || road.pts.length < 2) continue;
    const len = polylineLength(road.pts);
    if (len < 70) continue;
    lanes.push({ ...makePath(road.pts), named: false, name: "", speed: 6, off: 1.0, wide: false });
  }

  // Intersection nodes: high-degree road graph junctions near arterials.
  const junctions = [];
  for (let i = 0; i < roadGraph.nodes.length; i++) {
    if (roadGraph.adj[i].length >= 3) {
      const n = roadGraph.nodes[i];
      if (lanes.some((l) => l.named && Math.min(...l.pts.map((p) => Math.hypot(p.x - n.x, p.z - n.z))) < 18)) {
        junctions.push(n);
      }
    }
  }

  // Caps sized so a weekday class change can fill Tone's busy-campus targets:
  // full ≈ 300+ peds / 60 cars; phone ≈ 120 peds / 30 cars. Instanced + VS walk cycle.
  const carCap = phone ? 30 : 64;
  const pedCap = phone ? 120 : 320;
  const busCount = phone ? 1 : 3;
  const parkCap = phone ? 80 : 320;
  const propCap = phone ? 180 : 900;

  const cars = [];
  const arterial = lanes.filter((l) => l.named).sort((a, b) => b.len - a.len);
  const local = lanes.filter((l) => !l.named);
  const weight = (l) => l.len * (l.wide ? 3 : 1) * (l.name === LANCASTER ? 1.8 : 1);
  const total = arterial.reduce((s, l) => s + weight(l), 0) || 1;
  const arterialCars = Math.round(carCap * 0.85);
  arterial.forEach((lane, li) => {
    const n = Math.max(li < 6 ? 2 : 0, Math.round((arterialCars * weight(lane)) / total));
    const gap = lane.len / Math.max(1, n);
    for (let k = 0; k < n && cars.length < carCap; k++) {
      const i = cars.length;
      const dir = k % 2 === 0 ? 1 : -1;
      cars.push({
        lane, dir,
        s: ((k + 0.37 * (li % 3)) / n) * lane.len,
        speed: lane.speed * (0.92 + (i % 4) * 0.05),
        off: lane.off + (lane.wide && k % 4 >= 2 ? 3.2 : 0),
        color: CAR_COLORS[(i * 5) % CAR_COLORS.length],
        gap: Math.max(14, gap * 0.85),
        alive: true,
      });
    }
  });
  for (let k = 0; cars.length < carCap && local.length; k++) {
    const lane = local[(k * 7) % local.length];
    cars.push({
      lane, dir: k % 2 ? -1 : 1, s: (k * 37) % lane.len, speed: lane.speed, off: lane.off,
      color: CAR_COLORS[(k * 3) % 8], gap: 12, alive: true,
    });
  }

  // Each car gets a fixed rank in its group, so a thinner flow is a subset
  // of a busier one and stays spread over every lane.
  const lancCars = cars.filter((c) => c.lane.name === LANCASTER);
  const otherCars = cars.filter((c) => c.lane.name !== LANCASTER);
  for (const group of [lancCars, otherCars]) {
    const order = group.map((car, i) => ({ car, k: (i * 0.6180339887) % 1 })).sort((p, q) => p.k - q.k);
    order.forEach(({ car }, r) => { car.rank = r; });
  }
  const carBudget = (group, hour, name) =>
    group.length ? Math.min(group.length, Math.max(1, Math.round(group.length * carActivity(hour, weekday, name)))) : 0;
  const activeCars = (hour) => {
    const lanc = carBudget(lancCars, hour, LANCASTER), other = carBudget(otherCars, hour, "");
    return cars.filter((c) => c.rank < (c.lane.name === LANCASTER ? lanc : other));
  };

  // Building door hubs for ped routes.
  const buildings = campus.buildings || [];
  const doorNodes = [];
  if (walkGraph.buildingNodes?.length) {
    for (let i = 0; i < Math.min(buildings.length, walkGraph.buildingNodes.length); i++) {
      const ni = walkGraph.buildingNodes[i];
      if (ni >= 0 && ni < walkGraph.nodes.length && walkGraph.adj[ni].length) doorNodes.push(ni);
    }
  }
  if (doorNodes.length < 8) {
    for (const b of buildings) {
      if (b.cx == null) continue;
      doorNodes.push(nearestNode(walkGraph, b.cx, b.cz));
    }
  }
  // Named campus buildings draw most trips; fall back to every door when too few are distinct.
  const namedDoors = [...new Set(buildings.map((b, i) => (b.name ? doorOf(walkGraph, buildings, i) : -1)))]
    .filter((n) => n >= 0 && walkGraph.adj[n]?.length);
  const tripDoors = namedDoors.length >= 8 ? namedDoors : [...new Set(doorNodes)];
  const pick = (list, rng) => list[Math.floor(rng() * list.length)];

  const makeRoute = (pts, from, to, hub = null) => {
    if (!pts || pts.length < 2 || polylineLength(pts) < 25) return null;
    const gates = signals.length ? signalGates(makePath(pts), signals) : null;
    const meta = { gates, from, to, hub };
    if (!walkProfile) return Object.assign(makePath(pts), meta);
    // Subdivide so heights follow the bridge deck and plaza steps.
    const dense = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(dist(a, b) / 3));
      for (let k = 1; k <= n; k++) dense.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
    }
    const path = makePath(dense);
    path.ys = walkProfile(dense);
    return Object.assign(path, meta);
  };

  // Dining hubs, each with a shortest-path tree and a lazily filled pool of routes ending at its door.
  const hubs = hubsOf(walkGraph, buildings);
  const hubPool = phone ? 10 : 20;
  const prepareHub = (hub) => {
    if (hub.tree) return hub.origins.length > 0;
    hub.tree = shortestTree(walkGraph, hub.node);
    hub.routes = new Map();
    const hubNodes = new Set(hubs.map((h) => h.node));
    const reach = (list) => list.filter((n) => n !== hub.node && hub.tree.cost[n] >= 30 && Number.isFinite(hub.tree.cost[n]));
    let origins = reach(tripDoors.filter((n) => !hubNodes.has(n)));
    const close = origins.filter((n) => hub.tree.cost[n] <= 700);
    if (close.length >= 4) origins = close;
    if (!origins.length) origins = reach([...new Set(doorNodes)]);
    hub.origins = origins;
    return origins.length > 0;
  };
  const diningRoute = (rng) => {
    let left = hubs.reduce((s, h) => s + h.weight, 0) * rng();
    const first = Math.max(0, hubs.findIndex((h) => (left -= h.weight) < 0));
    for (let k = 0; k < hubs.length; k++) {
      const hub = hubs[(first + k) % hubs.length];
      if (!prepareHub(hub)) continue;
      if (hub.routes.size >= Math.min(hubPool, hub.origins.length)) {
        const pool = [...hub.routes.values()].filter(Boolean);
        if (pool.length) return pick(pool, rng);
        continue;
      }
      for (let tries = 0; tries < 6; tries++) {
        const from = pick(hub.origins, rng);
        if (!hub.routes.has(from)) {
          const pts = [];
          for (let n = from; n >= 0; n = hub.tree.prev[n]) pts.push(walkGraph.nodes[n]);
          hub.routes.set(from, makeRoute(pts, from, hub.node, hub.name));
        }
        if (hub.routes.get(from)) return hub.routes.get(from);
      }
    }
    return null;
  };

  const generalRoute = (rng) => {
    if (tripDoors.length < 2) return null;
    const a = pick(tripDoors, rng);
    // Most trips are a short walk across campus.
    const pa = walkGraph.nodes[a];
    const nearby = tripDoors.length > 8 ? tripDoors.filter((n) => {
      const d = dist(pa, walkGraph.nodes[n]);
      return d > 60 && d < 550;
    }) : [];
    const choices = nearby.length >= 3 ? nearby : tripDoors.filter((n) => n !== a);
    const b = pick(choices, rng);
    return makeRoute(dijkstra(walkGraph, a, b), a, b);
  };

  /** A walker's next route; diners get one that ends at a dining hub's door. */
  const pickRoute = (rng, toDining = false) => {
    if (toDining) return hubs.length ? diningRoute(rng) : null;
    for (let tries = 0; tries < 4; tries++) {
      const route = generalRoute(rng);
      if (route) return route;
    }
    return null;
  };

  const seed = (i) => {
    let x = Math.sin(i * 12.9898) * 43758.5453;
    return () => {
      x = Math.sin(x) * 43758.5453;
      return x - Math.floor(x);
    };
  };

  const clearOfGates = (route, s, dir = 1) => {
    for (const g of route.gates || []) if (s > g.a && s < g.b) s = dir > 0 ? g.a : g.b;
    return s;
  };

  const peds = [];
  for (let i = 0; i < pedCap; i++) {
    const rng = seed(i * 17 + 3);
    const route = pickRoute(rng);
    if (!route) continue;
    peds.push({
      walk: route,
      dir: 1,
      s: clearOfGates(route, rng() * route.len * 0.2),
      speed: 1.15 + (i % 5) * 0.08,
      off: Math.min(PED_MAX_OFF, 0.25 + (i % 3) * 0.18),
      color: SHIRTS[(i * 3) % SHIRTS.length],
      rng,
      wait: false,
      // Spread evenly so any active prefix holds the right share of diners.
      mealRank: (i * 0.6180339887 + 0.31) % 1,
      dining: false,
      saved: null,
    });
  }

  /** Put a diner on a hub route, gathered on the stretch nearest the door. */
  const placeDiner = (ped, route, fresh) => {
    const back = ped.rng() < 0.3;
    const away = Math.min(route.len * 0.9, fresh ? 4 + ped.rng() * 160 : back ? 1 : 60 + ped.rng() * 140);
    ped.walk = route;
    ped.dir = back ? -1 : 1;
    ped.s = clearOfGates(route, clampS(route, route.len - away), ped.dir);
    ped.wait = false;
  };

  /** Move walkers on or off dining routes to match the meal-time share. */
  const syncMeals = (n, hour) => {
    if (!hubs.length) return;
    const share = diningShare(hour, weekday);
    for (let i = 0; i < n; i++) {
      const ped = peds[i];
      const want = ped.mealRank < share;
      if (want === ped.dining) continue;
      ped.dining = want;
      if (want) {
        const route = pickRoute(ped.rng, true);
        if (!route) continue;
        ped.saved = { walk: ped.walk, s: ped.s, dir: ped.dir };
        placeDiner(ped, route, true);
      } else if (ped.saved) {
        Object.assign(ped, ped.saved, { wait: false });
        ped.saved = null;
      }
    }
  };

  const reroute = (ped) => {
    if (ped.walk.hub) {
      const route = pickRoute(ped.rng, true);
      if (!route) return false;
      placeDiner(ped, route, false);
      return true;
    }
    const route = pickRoute(ped.rng);
    if (!route) return false;
    ped.walk = route;
    ped.s = 0;
    ped.dir = 1;
    return true;
  };

  const buses = [];
  for (let i = 0; i < busCount; i++) {
    buses.push({
      s: i === 0 ? stopS[0] : (stopS[0] + (i * loop.len) / busCount) % loop.len,
      dwell: i === 0 ? 6 : 0,
      stop: i === 0 ? 0 : -1,
    });
  }

  const push = (out, x, z, yaw, c, kind, vx = 0, vz = 0, phase = 0, scale = 1, y = heightAt(x, z)) =>
    out.push(x, y, z, yaw, c[0], c[1], c[2], kind, vx, vz, phase, scale);
  const walkY = (path, s, p) => {
    if (!path.ys) return heightAt(p.x, p.z);
    let lo = 0, hi = path.cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (path.cum[m] <= s) lo = m; else hi = m; }
    const t = Math.max(0, Math.min(1, (s - path.cum[lo]) / Math.max(1e-4, path.cum[hi] - path.cum[lo])));
    return path.ys[lo] + (path.ys[hi] - path.ys[lo]) * t;
  };

  const fixed = [];
  const amen = projectAmenities(props);
  const benches = props.benches || amen.benches || [];
  // Rows are [x, z] or [x, z, yaw]. The bench backrest is at +x, so the sitter faces (-cos(yaw), sin(yaw)).
  const benchPaths = (campus.paths || []).map((p) => makePath(p.pts || [])).filter((w) => w.len > 10);
  const faceNearest = (lines, x, z) => {
    let best = Infinity, yaw = 0;
    for (const pts of lines) {
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len2 = dx * dx + dz * dz;
        if (!len2) continue;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / len2));
        const ox = a.x + dx * t - x;
        const oz = a.z + dz * t - z;
        const d = Math.hypot(ox, oz);
        if (d < best) {
          best = d;
          // Sit square to the segment, also past its ends and on its centreline.
          const side = ox * -dz + oz * dx < 0 ? -1 : 1;
          yaw = Math.atan2(dx * side, dz * side);
        }
      }
    }
    return { best, yaw };
  };
  for (const row of benches) {
    const x = row[0];
    const z = row[1];
    let yaw = row[2];
    if (!Number.isFinite(yaw)) {
      let hit = faceNearest(benchPaths.map((w) => w.pts), x, z);
      // A bench far from any footway but beside a drive faces the drive.
      if (hit.best > 10) {
        const road = faceNearest((campus.roads || []).map((r) => r.pts || []), x, z);
        if (road.best < 8) hit = road;
      }
      yaw = hit.yaw;
    }
    push(fixed, x, z, yaw, [0.36, 0.25, 0.17], KIND.bench);
  }

  // Photo-placed furniture at the traced sites goes first so caps never drop it.
  for (const [x, z, yaw, c] of props.site_cars || []) push(fixed, x, z, yaw, CAR_COLORS[c % 8], KIND.car);
  for (const [x, z] of props.site_bins || []) push(fixed, x, z, 0, [0.12, 0.12, 0.14], KIND.bin);
  for (const [x, z, yaw] of props.site_racks || []) push(fixed, x, z, yaw, [0.15, 0.15, 0.18], KIND.bike);
  for (const [x, z] of props.planters || []) push(fixed, x, z, 0, [0.45, 0.45, 0.42], KIND.planter);

  // Street lamps: photo-placed first, then even spacing beside paths and roads (OSM has none).
  const onRoad = roadMask(campus.roads, 0.6);
  const keepOut = [...(props.site_zones || []), ...buildings.map((b) => flatRing(b.footprint)),
    ...(campus.surfaces || []).filter((s) => s.kind === "lot" || s.kind === "water").map((s) => flatRing(s.footprint))];
  const blocked = (x, z) => onRoad(x, z) || keepOut.some((r) => inRing(x, z, r));
  const lamps = [
    ...(props.lamps || []).map(([x, z]) => ({ x, z, yaw: 0 })),
    ...lampsAlong((campus.paths || []).filter((p) => (p.w || 1.8) >= 1.8 && polylineLength(p.pts || []) > 40)
      .map((p) => ({ pts: p.pts, half: (p.w || 1.8) * 0.5 + 0.2 })), phone ? 36 : 28, phone ? 60 : 220, blocked),
    ...lampsAlong(arterial, phone ? 40 : 32, phone ? 40 : 120, blocked),
  ];
  for (const lamp of lamps) push(fixed, lamp.x, lamp.z, lamp.yaw || 0, [0.08, 0.08, 0.1], KIND.light);
  // Lamps have their own budget, so they never crowd out parked cars or chairs.
  const roomLeft = () => fixed.length / ACTOR_STRIDE - lamps.length < propCap;

  // Adirondack / movable seating (props.chairs from bake; photos when OSM empty).
  const seating = props.chairs || [];
  // Rows are [x, z] or [x, z, yaw]. The chair backrest is at -z, so the sitter faces (sin(yaw), cos(yaw)).
  for (const [x, z, fixedYaw] of seating) {
    if (!roomLeft()) break;
    let yaw = fixedYaw;
    if (!Number.isFinite(yaw)) {
      // Face the middle of the chairs on the same lawn, with a little scatter.
      let sx = 0, sz = 0, n = 0;
      for (const [ox, oz] of seating) if (Math.hypot(ox - x, oz - z) < 60) { sx += ox; sz += oz; n++; }
      yaw = Math.atan2(sx / n - x, sz / n - z) + 0.3 * Math.sin(x * 12.9898 + z * 78.233);
    }
    push(fixed, x, z, yaw, [0.15, 0.35, 0.55], KIND.chair);
  }

  const parked = props.cars || [];
  const stride = Math.max(1, parked.length / parkCap);
  for (let f = 0; f < parked.length && roomLeft(); f += stride) {
    const [x, z, yaw, c] = parked[Math.floor(f)];
    push(fixed, x, z, yaw, CAR_COLORS[c % 8], KIND.car);
  }
  for (const m of stopMarks) push(fixed, m.x, m.z, m.yaw, [0.05, 0.16, 0.42], KIND.sign);

  // OSM amenity nodes.
  for (const [x, z] of props.bins || []) push(fixed, x, z, 0, [0.12, 0.12, 0.14], KIND.bin, 0, 0, 0, 1);
  for (const [x, z] of props.bike_racks || []) push(fixed, x, z, 0, [0.15, 0.15, 0.18], KIND.bike);
  for (const [x, z] of props.picnic_tables || []) push(fixed, x, z, 0.2, [0.42, 0.3, 0.18], KIND.table);

  const fixedBuf = new Float32Array(fixed);

  let enabled = true;
  let weekday = 3;
  let simTime = 0;
  let hourNow = 12;
  const hourOr = (hour) => (Number.isFinite(hour) ? hour : hourNow);
  const pedCount = (hour) => Math.min(pedCap, peds.length, Math.max(1, Math.round(peds.length * pedActivity(hour, weekday))));
  const running = (hour) => shuttleRunning(hour, weekday);

  const walkArea = walkIndexOf(walkGraph);
  const roadArea = roadIndex(campus.roads || []);
  const inBuilding = buildingIndex(buildings);
  const pedFits = (p, c) => {
    if (Math.hypot(p.x - c.x, p.z - c.z) > WALK_HALF || walkArea.local(p.x, p.z) > WALK_HALF) return false;
    // The sideways offset must not carry a walker off the curb, across a road or into a wall.
    const pc = roadArea.local(p.x, p.z);
    if (pc < 0) {
      if (roadArea.local(c.x, c.z) >= 0 || roadArea.crosses(c, p)) return false;
    }
    return !inBuilding(p.x, p.z) || inBuilding(c.x, c.z);
  };
  const carFits = (p) => roadArea.local(p.x, p.z) <= -CAR_EDGE;
  const keepOn = (area, p, tol) => {
    if (area.local(p.x, p.z) <= tol) return p;
    const q = area.snap(p.x, p.z);
    return q ? { x: q.x, z: q.z, yaw: p.yaw } : p;
  };
  const pedPose = (ped) => keepOn(walkArea, clampedPose(ped.walk, ped.s, ped.dir, ped.off, 1, PED_MAX_OFF, pedFits), WALK_HALF);
  const carPose = (car) => keepOn(roadArea, clampedPose(car.lane, car.s, car.dir, car.off, 3, 6, carFits), 0);

  const respawnCar = (car) => {
    const lane = car.lane;
    car.s = car.dir > 0 ? 0 : lane.len;
    car.alive = true;
  };

  const leaderGap = (car, flow) => {
    let best = Infinity;
    for (const other of flow) {
      if (other === car || other.lane !== car.lane || other.dir !== car.dir || !other.alive) continue;
      let ahead = (other.s - car.s) * car.dir;
      if (ahead <= 0) ahead += car.lane.len;
      if (ahead < best) best = ahead;
    }
    return best;
  };

  const nearJunction = (pose) => {
    for (const j of junctions) {
      if (Math.hypot(pose.x - j.x, pose.z - j.z) < 9) return true;
    }
    return false;
  };

  const shownCars = (hour) => activeCars(hour).filter((c) => c.alive).slice(0, carCap);

  /** Active agents at `hour`, matching what instances(hour) draws. */
  const countsByKind = (hour) => {
    const h = hourOr(hour);
    if (!enabled) return { ped: 0, car: 0, bus: 0, total: 0, lancaster: 0, dining: 0 };
    const ped = pedCount(h);
    syncMeals(ped, h);
    const flow = shownCars(h);
    const bus = running(h) ? buses.length : 0;
    let dining = 0;
    for (let i = 0; i < ped; i++) if (peds[i].walk.hub) dining++;
    return {
      ped, car: flow.length, bus, total: ped + flow.length + bus,
      lancaster: flow.filter((c) => c.lane.name === LANCASTER).length,
      dining,
    };
  };

  return {
    stops: LOOP_STOPS,
    loop: loop.pts,
    fixed: fixedBuf,
    bridge: BRIDGE,
    lamps,
    lampNote: "No OSM street_lamp nodes in bbox; lamps placed beside main paths/roads (~28–36 m) plus photo-placed posts at Drosdick and the church approach.",
    caps: { car: carCap, ped: pedCap },
    diningHubs: hubs.map(({ name, node, x, z, weight }) => ({ name, node, x, z, weight })),
    onWalkGraph: (x, z, tol = WALK_HALF) => walkArea.clearance(x, z) <= tol,
    onDrivable: (x, z, tol = 0) => roadArea.clearance(x, z) <= tol,
    signalTime: () => simTime,
    setEnabled(on) { enabled = !!on; },
    isEnabled() { return enabled; },
    setWeekday(d) { weekday = d; },
    shuttleRunning: running,
    tick(dt, hour) {
      if (!enabled) return;
      if (typeof document !== "undefined" && document.hidden) return;
      const step = Math.min(0.1, Math.max(0, dt)) || 0;
      simTime += step;
      hour = hourOr(hour);
      hourNow = hour;
      const rush = (name) => trafficFactor(hour, name, weekday);
      const flow = activeCars(hour);
      const commuting = commuteActivity(hour, weekday) > 0.5;

      for (const car of flow) {
        if (!car.alive) {
          car._wait = (car._wait || 0) + step;
          // Lancaster refills faster at rush hour.
          if (car._wait > (commuting && car.lane.name === LANCASTER ? 0.8 : 2.5)) {
            car._wait = 0;
            respawnCar(car);
          }
          continue;
        }
        const pose = lanePose(car.lane, car.s, car.dir, car.off);
        const gap = leaderGap(car, flow);
        const follow = gap < car.gap ? Math.max(0, (gap - 6) / Math.max(1, car.gap - 6)) : 1;
        const stop = nearJunction(pose) && gap < 22 ? 0.15 : 1;
        const dens = rush(car.lane.name);
        // Slightly slower when denser so following distance holds.
        const spd = car.speed * follow * stop * (0.85 + 0.15 / dens);
        car.s += car.dir * spd * step;

        if (car.lane.named) {
          // Spawn/despawn at map edges instead of wrapping.
          if (car.s > car.lane.len + 2 || car.s < -2) {
            car.alive = false;
            car._wait = 0;
            car.s = clampS(car.lane, car.s);
          }
        } else if (car.s > car.lane.len || car.s < 0) {
          car.dir = -car.dir;
          car.s = clampS(car.lane, car.s);
        }
      }

      const walking = pedCount(hour);
      syncMeals(walking, hour);
      for (let i = 0; i < walking; i++) {
        const ped = peds[i];
        ped.s = clampS(ped.walk, ped.s);
        const next = ped.s + ped.dir * ped.speed * step;
        ped.wait = false;
        if (ped.walk.gates?.length) {
          for (const g of ped.walk.gates) {
            const curb = ped.dir > 0 ? g.a : g.b;
            if ((curb - ped.s) * ped.dir >= 0 && (next - curb) * ped.dir > 0 && !walkAllowed(g.offset, simTime)) {
              ped.s = curb;
              ped.wait = true;
              break;
            }
          }
          if (ped.wait) continue;
        }
        ped.s = next;
        if (ped.s >= ped.walk.len - 0.5) {
          if (!reroute(ped)) {
            ped.dir = -1;
            ped.s = ped.walk.len - 0.5;
          }
        } else if (ped.s <= 0.5 && ped.dir < 0) {
          if (!reroute(ped)) {
            ped.dir = 1;
            ped.s = 0.5;
          }
        }
        ped.s = clampS(ped.walk, ped.s);
      }

      if (!running(hour)) return;
      for (const bus of buses) {
        if (bus.dwell > 0) {
          bus.dwell -= step;
          continue;
        }
        const adv = 8 * step;
        for (let i = 0; i < stopS.length; i++) {
          const ahead = (stopS[i] - bus.s + loop.len) % loop.len;
          if (i !== bus.stop && ahead <= adv) {
            bus.s = stopS[i];
            bus.dwell = 6;
            bus.stop = i;
            break;
          }
        }
        if (bus.dwell <= 0) bus.s = (bus.s + adv) % loop.len;
      }
    },
    instances(hour) {
      if (!enabled) return new Float32Array(0);
      hour = hourOr(hour);
      const out = [];
      const n = pedCount(hour);
      syncMeals(n, hour);
      for (let i = 0; i < n; i++) {
        const ped = peds[i];
        const p = pedPose(ped);
        push(out, p.x, p.z, p.yaw, ped.color, KIND.ped, 0, 0, ped.wait ? 0 : simTime * 7 + i, 1, walkY(ped.walk, clampS(ped.walk, ped.s), p));
      }
      for (const car of shownCars(hour)) {
        const p = carPose(car);
        push(out, p.x, p.z, p.yaw, car.color, KIND.car, Math.sin(p.yaw) * car.speed, Math.cos(p.yaw) * car.speed);
      }
      if (running(hour)) {
        for (const bus of buses) {
          const p = lanePose(loop, bus.s, 1, 1.2, 4);
          const v = bus.dwell > 0 ? 0 : 8;
          push(out, p.x, p.z, p.yaw, [0.05, 0.16, 0.42], KIND.bus, Math.sin(p.yaw) * v, Math.cos(p.yaw) * v);
        }
      }
      return new Float32Array(out);
    },
    /** Where each active walker is headed: [{ from, to, hub, x, z }] with (x, z) the destination. */
    pedTrips(hour) {
      if (!enabled) return [];
      const h = hourOr(hour), n = pedCount(h);
      syncMeals(n, h);
      return peds.slice(0, n).map(({ walk, dir }) => {
        const end = walk.pts[dir > 0 ? walk.pts.length - 1 : 0];
        return { from: dir > 0 ? walk.from : walk.to, to: dir > 0 ? walk.to : walk.from, hub: walk.hub, x: end.x, z: end.z };
      });
    },
    debugActors(hour = 12) {
      const b = buses[0];
      const bus = lanePose(loop, b.s, 1, 1.2, 4);
      let car = null;
      for (const src of shownCars(hour)) {
        if (src.lane.name !== LANCASTER) continue;
        const p = carPose(src);
        const d = Math.hypot(p.x, p.z - 116);
        if (!car || d < car.d) car = { ...p, d };
      }
      let ped = null;
      const n = pedCount(hour);
      syncMeals(n, hour);
      for (let i = 0; i < n; i++) {
        const p = clampedAt(peds[i].walk, peds[i].s);
        const d = Math.hypot(p.x + 10, p.z + 100);
        if (!ped || d < ped.d) ped = { ...p, d };
      }
      return {
        bus, car, ped, dwell: b.dwell, stopName: LOOP_STOPS[b.stop]?.name || "",
        stopMark: stopMarks[b.stop] || null, loopLen: loop.len, hour: hourNow,
      };
    },
    countsByKind,
    movingCount(hour) {
      return countsByKind(hour).total;
    },
  };
}
