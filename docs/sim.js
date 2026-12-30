/**
 * Campus life: Wildcat Shuttle, road traffic, pedestrians, and static site furniture.
 * Static props stay visible when the sim is off.
 */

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

/** Villanova Pedestrian Bridge over Lancaster Ave (main campus ↔ Commons). */
const BRIDGE = {
  north: { x: 286.0, z: 208.0 },
  south: { x: 288.0, z: 248.0 },
  mid: { x: 287.0, z: 226.0 },
};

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

/** Walk graph from campus bake, plus the Lancaster ped bridge. */
function buildWalkGraph(campus) {
  const g = campus.graph;
  if (!g?.nodes?.length || !g?.edges?.length) {
    return buildPathGraph(campus.paths || []);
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

  // Bridge was missing as an elevated OSM way; stitch north↔south across Lancaster.
  const addBridgeNode = (p) => {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      const d = dist(nodes[i], p);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (bestD < 8) return best;
    const id = nodes.length;
    nodes.push({ x: p.x, z: p.z });
    adj.push([]);
    link(id, best, bestD);
    return id;
  };
  const nId = addBridgeNode(BRIDGE.north);
  const mId = addBridgeNode(BRIDGE.mid);
  const sId = addBridgeNode(BRIDGE.south);
  link(nId, mId, dist(BRIDGE.north, BRIDGE.mid));
  link(mId, sId, dist(BRIDGE.mid, BRIDGE.south));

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
    const d = Math.hypot(graph.nodes[i].x - x, graph.nodes[i].z - z);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

function dijkstra(graph, start, goal) {
  const n = graph.nodes.length;
  const prev = new Int32Array(n).fill(-1);
  const distA = new Float64Array(n).fill(Infinity);
  distA[start] = 0;
  const used = new Uint8Array(n);
  const open = new Set([start]);
  while (open.size) {
    let u = -1;
    let best = Infinity;
    for (const i of open) {
      if (distA[i] < best) {
        best = distA[i];
        u = i;
      }
    }
    open.delete(u);
    if (u < 0 || u === goal) break;
    used[u] = 1;
    for (const [v, w] of graph.adj[u]) {
      const nd = distA[u] + w;
      if (!used[v] && nd < distA[v]) {
        distA[v] = nd;
        open.add(v);
        prev[v] = u;
      }
    }
  }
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

function pedActivity(hour) {
  if (hour < 6.5 || hour >= 22.5) return 0.12;
  if (hour < 8) return 0.45;
  const peaks = [8.9, 10.05, 11.2, 12.35, 13.5, 14.65, 15.8, 17.0];
  let boost = 0;
  for (const p of peaks) boost = Math.max(boost, Math.max(0, 1 - Math.abs(hour - p) / 0.28));
  const day = hour >= 8 && hour < 18 ? 0.62 : 0.38;
  return Math.min(1, day + boost * 0.55);
}

function trafficFactor(hour, laneName) {
  // Morning / evening rush on Lancaster Ave (US 30).
  let rush = 1;
  if ((hour >= 7.5 && hour < 9.5) || (hour >= 16.5 && hour < 18.5)) rush = 1.55;
  else if ((hour >= 9.5 && hour < 11) || (hour >= 15 && hour < 16.5)) rush = 1.2;
  else if (hour < 6 || hour >= 22) rush = 0.45;
  if (laneName === "East Lancaster Avenue") rush *= 1.35;
  return rush;
}

function shuttleRunning(hour, weekday = 3) {
  return weekday >= 1 && weekday <= 5 && hour >= 7.5 && hour < 22.5;
}

/** Instance layout: x, y, z, yaw, r, g, b, kind, vx, vz, phase, scale. */
export const ACTOR_STRIDE = 12;
export const KIND = {
  car: 0, bus: 1, ped: 2, bench: 3, sign: 4,
  light: 5, bin: 6, bike: 7, table: 8, chair: 9, bollard: 10, planter: 11,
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

/** Even lamp placement along long paths/roads when OSM has no street_lamp nodes. */
function lampsAlong(paths, spacing, cap) {
  const out = [];
  for (const p of paths) {
    const pts = p.pts || p;
    if (!pts || pts.length < 2) continue;
    const path = makePath(pts.map((q) => ({ x: q.x, z: q.z })));
    if (path.len < spacing * 1.2) continue;
    for (let s = spacing * 0.5; s < path.len && out.length < cap; s += spacing) {
      const q = at(path, s);
      const yaw = q.yaw + Math.PI / 2;
      out.push({ x: q.x - Math.cos(yaw) * 1.6, z: q.z + Math.sin(yaw) * 1.6, yaw: q.yaw });
    }
  }
  return out;
}

function projectAmenities(raw) {
  // Already projected lists may live on props; raw OSM lat/lon handled at bake time.
  return raw || {};
}

export function createCampusLife(campus, props, phone, heightAt = () => 0) {
  const roadGraph = buildRoadGraph(campus.roads || []);
  const walkGraph = buildWalkGraph(campus);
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
        ...makePath(pts), named: true, name,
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

  const carCap = phone ? 18 : 56;
  const pedCap = phone ? 30 : 110;
  const busCount = phone ? 1 : 3;
  const parkCap = phone ? 80 : 320;
  const propCap = phone ? 180 : 900;

  const cars = [];
  const arterial = lanes.filter((l) => l.named).sort((a, b) => b.len - a.len);
  const local = lanes.filter((l) => !l.named);
  const weight = (l) => l.len * (l.wide ? 3 : 1) * (l.name === "East Lancaster Avenue" ? 1.8 : 1);
  const total = arterial.reduce((s, l) => s + weight(l), 0) || 1;
  const arterialCars = Math.round(carCap * 0.85);
  arterial.forEach((lane, li) => {
    const n = Math.max(li < 6 ? 2 : 0, Math.round((arterialCars * weight(lane)) / total));
    const gap = lane.len / Math.max(1, n);
    for (let k = 0; k < n && cars.length < arterialCars + 4; k++) {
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

  // Building door hubs for ped routes.
  const buildings = campus.buildings || [];
  const doorNodes = [];
  if (walkGraph.buildingNodes?.length) {
    for (let i = 0; i < Math.min(buildings.length, walkGraph.buildingNodes.length); i++) {
      const ni = walkGraph.buildingNodes[i];
      if (ni >= 0 && ni < walkGraph.nodes.length) doorNodes.push(ni);
    }
  }
  if (doorNodes.length < 8) {
    for (const b of buildings) {
      if (b.cx == null) continue;
      doorNodes.push(nearestNode(walkGraph, b.cx, b.cz));
    }
  }

  const pickRoute = (rng) => {
    if (doorNodes.length < 2) return null;
    const a = doorNodes[Math.floor(rng() * doorNodes.length)];
    let b = doorNodes[Math.floor(rng() * doorNodes.length)];
    let guard = 0;
    while (b === a && guard++ < 8) b = doorNodes[Math.floor(rng() * doorNodes.length)];
    if (a === b) return null;
    const pts = dijkstra(walkGraph, a, b);
    if (!pts || pts.length < 2 || polylineLength(pts) < 25) return null;
    return makePath(pts);
  };

  const seed = (i) => {
    let x = Math.sin(i * 12.9898) * 43758.5453;
    return () => {
      x = Math.sin(x) * 43758.5453;
      return x - Math.floor(x);
    };
  };

  const peds = [];
  for (let i = 0; i < pedCap; i++) {
    const rng = seed(i * 17 + 3);
    const route = pickRoute(rng) || pickRoute(rng);
    if (!route) continue;
    peds.push({
      walk: route,
      dir: 1,
      s: rng() * route.len * 0.2,
      speed: 1.15 + (i % 5) * 0.08,
      off: 0.25 + (i % 3) * 0.18,
      color: SHIRTS[(i * 3) % SHIRTS.length],
      rng,
    });
  }

  const buses = [];
  for (let i = 0; i < busCount; i++) {
    buses.push({
      s: i === 0 ? stopS[0] : (stopS[0] + (i * loop.len) / busCount) % loop.len,
      dwell: i === 0 ? 6 : 0,
      stop: i === 0 ? 0 : -1,
    });
  }

  const push = (out, x, z, yaw, c, kind, vx = 0, vz = 0, phase = 0, scale = 1) =>
    out.push(x, heightAt(x, z), z, yaw, c[0], c[1], c[2], kind, vx, vz, phase, scale);

  const fixed = [];
  const amen = projectAmenities(props);
  const benches = props.benches || amen.benches || [];
  for (const row of benches) {
    const x = row[0];
    const z = row[1];
    let best = Infinity;
    let yaw = 0;
    for (const w of (campus.paths || []).map((p) => makePath(p.pts || [])).filter((w) => w.len > 10)) {
      for (let i = 1; i < w.pts.length; i++) {
        const a = w.pts[i - 1];
        const b = w.pts[i];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
        const ox = a.x + dx * t - x;
        const oz = a.z + dz * t - z;
        const d = Math.hypot(ox, oz);
        if (d < best) {
          best = d;
          yaw = Math.atan2(oz, -ox);
        }
      }
    }
    push(fixed, x, z, yaw, [0.36, 0.25, 0.17], KIND.bench);
  }

  const parked = props.cars || [];
  const stride = Math.max(1, parked.length / parkCap);
  for (let f = 0; f < parked.length && fixed.length / ACTOR_STRIDE < propCap; f += stride) {
    const [x, z, yaw, c] = parked[Math.floor(f)];
    push(fixed, x, z, yaw, CAR_COLORS[c % 8], KIND.car);
  }
  for (const m of stopMarks) push(fixed, m.x, m.z, m.yaw, [0.05, 0.16, 0.42], KIND.sign);

  // OSM amenity nodes (bins, bike racks, picnic tables) + photo-placed seating.
  for (const [x, z] of props.bins || []) push(fixed, x, z, 0, [0.12, 0.12, 0.14], KIND.bin, 0, 0, 0, 1);
  for (const [x, z] of props.bike_racks || []) push(fixed, x, z, 0, [0.15, 0.15, 0.18], KIND.bike);
  for (const [x, z] of props.picnic_tables || []) push(fixed, x, z, 0.2, [0.42, 0.3, 0.18], KIND.table);

  // Adirondack / movable seating (props.chairs from bake; photos when OSM empty).
  const seating = props.chairs || [];
  for (const [x, z] of seating) {
    if (fixed.length / ACTOR_STRIDE >= propCap) break;
    push(fixed, x, z, (x + z) * 0.01, [0.15, 0.35, 0.55], KIND.chair);
  }

  // Street lamps: photo-placed first, then even spacing along paths/roads (OSM empty).
  const lampSrc = props.lamps || [];
  const photoLamps = lampSrc.map((row) => ({ x: row[0], z: row[1], yaw: row[2] || 0 }));
  const proceduralLamps = [
    ...photoLamps,
    ...lampsAlong((campus.paths || []).filter((p) => (p.w || 1.8) >= 1.8 && polylineLength(p.pts || []) > 40), phone ? 36 : 28, phone ? 60 : 220),
    ...lampsAlong(arterial.map((l) => l.pts), phone ? 40 : 32, phone ? 40 : 120),
  ];
  for (const lamp of proceduralLamps) {
    if (fixed.length / ACTOR_STRIDE >= propCap) break;
    push(fixed, lamp.x, lamp.z, lamp.yaw || 0, [0.08, 0.08, 0.1], KIND.light);
  }

  for (const [x, z] of props.bollards || []) push(fixed, x, z, 0, [0.55, 0.55, 0.52], KIND.bollard);
  for (const [x, z] of props.planters || []) {
    push(fixed, x, z, 0, [0.45, 0.45, 0.42], KIND.planter);
  }

  const fixedBuf = new Float32Array(fixed);

  let enabled = true;
  let weekday = 3;
  let simTime = 0;
  let hourNow = 12;
  const pedCount = (hour) => Math.min(peds.length, Math.max(2, Math.round(peds.length * pedActivity(hour))));
  const running = (hour) => shuttleRunning(hour, weekday);

  const respawnCar = (car) => {
    const lane = car.lane;
    car.s = car.dir > 0 ? 0 : lane.len;
    car.alive = true;
  };

  const leaderGap = (car) => {
    let best = Infinity;
    for (const other of cars) {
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

  return {
    stops: LOOP_STOPS,
    loop: loop.pts,
    fixed: fixedBuf,
    bridge: BRIDGE,
    lampNote: lampSrc.length
      ? "OSM street_lamp nodes"
      : "No OSM street_lamp nodes in bbox; lamps placed evenly along main paths/roads (~28–36 m) plus photo-placed posts at Drosdick and the church approach.",
    setEnabled(on) { enabled = !!on; },
    isEnabled() { return enabled; },
    setWeekday(d) { weekday = d; },
    shuttleRunning: running,
    tick(dt, hour) {
      if (!enabled) return;
      if (typeof document !== "undefined" && document.hidden) return;
      const step = Math.min(0.1, Math.max(0, dt));
      simTime += step;
      hourNow = hour;
      const rush = (name) => trafficFactor(hour, name);

      for (const car of cars) {
        if (!car.alive) {
          car._wait = (car._wait || 0) + step;
          if (car._wait > 2.5) {
            car._wait = 0;
            respawnCar(car);
          }
          continue;
        }
        const pose = lanePose(car.lane, car.s, car.dir, car.off);
        const gap = leaderGap(car);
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
          }
        } else if (car.s > car.lane.len || car.s < 0) {
          car.dir = -car.dir;
          car.s = Math.max(0, Math.min(car.lane.len, car.s));
        }
      }

      // Density: wake extra Lancaster cars at rush by shortening respawn wait.
      if (rush("East Lancaster Avenue") > 1.3) {
        for (const car of cars) {
          if (!car.alive && car.lane.name === "East Lancaster Avenue" && (car._wait || 0) > 0.8) {
            car._wait = 2.6;
          }
        }
      }

      for (let i = 0; i < pedCount(hour); i++) {
        const ped = peds[i];
        ped.s += ped.dir * ped.speed * step;
        if (ped.s >= ped.walk.len - 0.5) {
          const next = pickRoute(ped.rng);
          if (next) {
            ped.walk = next;
            ped.s = 0;
            ped.dir = 1;
          } else {
            ped.dir = -1;
            ped.s = ped.walk.len - 0.5;
          }
        } else if (ped.s <= 0.5 && ped.dir < 0) {
          const next = pickRoute(ped.rng);
          if (next) {
            ped.walk = next;
            ped.s = 0;
            ped.dir = 1;
          } else {
            ped.dir = 1;
            ped.s = 0.5;
          }
        }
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
      const out = [];
      const n = pedCount(hour);
      for (let i = 0; i < n; i++) {
        const ped = peds[i];
        const p = lanePose(ped.walk, ped.s, ped.dir, ped.off, 1);
        push(out, p.x, p.z, p.yaw, ped.color, KIND.ped, 0, 0, simTime * 7 + i);
      }
      const dens = trafficFactor(hour, "East Lancaster Avenue");
      let lancShown = 0;
      const lancBudget = Math.ceil(cars.filter((c) => c.lane.name === "East Lancaster Avenue").length * Math.min(1.25, dens / 1.1));
      for (const car of cars) {
        if (!car.alive) continue;
        if (car.lane.name === "East Lancaster Avenue") {
          if (lancShown >= lancBudget) continue;
          lancShown++;
        }
        const p = lanePose(car.lane, car.s, car.dir, car.off);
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
    debugActors(hour = 12) {
      const b = buses[0];
      const bus = lanePose(loop, b.s, 1, 1.2, 4);
      let car = null;
      for (const src of cars) {
        if (!src.alive || src.lane.name !== "East Lancaster Avenue") continue;
        const p = lanePose(src.lane, src.s, src.dir, src.off);
        const d = Math.hypot(p.x, p.z - 116);
        if (!car || d < car.d) car = { ...p, d };
      }
      let ped = null;
      for (let i = 0; i < pedCount(hour); i++) {
        const p = at(peds[i].walk, peds[i].s);
        const d = Math.hypot(p.x + 10, p.z + 100);
        if (!ped || d < ped.d) ped = { ...p, d };
      }
      return {
        bus, car, ped, dwell: b.dwell, stopName: LOOP_STOPS[b.stop]?.name || "",
        stopMark: stopMarks[b.stop] || null, loopLen: loop.len, hour: hourNow,
      };
    },
    movingCount(hour) {
      if (!enabled) return 0;
      const liveCars = cars.filter((c) => c.alive).length;
      return liveCars + pedCount(hour) + (running(hour) ? buses.length : 0);
    },
  };
}
