/**
 * Campus life: Wildcat Shuttle Villanova Campus Loop, road traffic, pedestrians.
 * Static props (benches, parked cars, light poles) stay visible when the sim is off.
 */

const LOOP_STOPS = [
  { name: "Law School / Garey Hall", x: 297.9, z: -401.4 },
  { name: "Farley Hall / St. Mary's Hall", x: -11.1, z: -465.3 },
  { name: "Fedigan Hall / Tolentine Hall", x: -162.0, z: -113.0 },
  { name: "Ithan Ave. Entrance", x: 339.32, z: 253.04 },
  { name: "Connelly Center", x: 274.9, z: 25.6 },
  { name: "South (by Stanford Hall)", x: 159.6, z: 452.6 },
];

const ARTERIALS = [
  "East Lancaster Avenue",
  "North Ithan Avenue",
  "South Ithan Avenue",
  "East County Line Road",
  "North Spring Mill Road",
];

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
  // Bridge short gaps between nearby road ends.
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const d = dist(nodes[i], nodes[j]);
      if (d > 0.4 && d < 16) link(i, j);
    }
  }
  return { nodes, adj };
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
  const distA = new Float32Array(n).fill(Infinity);
  distA[start] = 0;
  const used = new Uint8Array(n);
  for (let step = 0; step < n; step++) {
    let u = -1;
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      if (!used[i] && distA[i] < best) {
        best = distA[i];
        u = i;
      }
    }
    if (u < 0 || u === goal) break;
    used[u] = 1;
    for (const [v, w] of graph.adj[u]) {
      const nd = distA[u] + w;
      if (nd < distA[v]) {
        distA[v] = nd;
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

function nearestS(pts, x, z) {
  let best = 0;
  let bestD = Infinity;
  let walked = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1e-4;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (len * len)));
    const px = a.x + dx * t;
    const pz = a.z + dz * t;
    const d = Math.hypot(px - x, pz - z);
    if (d < bestD) {
      bestD = d;
      best = walked + len * t;
    }
    walked += len;
  }
  return best;
}

function samplePoly(pts, s) {
  if (!pts.length) return { x: 0, z: 0, yaw: 0 };
  let left = Math.max(0, s);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const d = dist(a, b) || 1e-4;
    if (left <= d || i === pts.length - 1) {
      const t = Math.min(1, left / d);
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      return { x: a.x + dx * t, z: a.z + dz * t, yaw: Math.atan2(dx, dz) };
    }
    left -= d;
  }
  const last = pts[pts.length - 1];
  return { x: last.x, z: last.z, yaw: 0 };
}

function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const zi = ring[i][1];
    const xj = ring[j][0];
    const zj = ring[j][1];
    const hit = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

function pedActivity(hour) {
  // Class-change peaks and a quiet night, tied to the campus clock.
  if (hour < 6.5 || hour >= 22.5) return 0.12;
  if (hour < 8) return 0.45;
  const peaks = [8.9, 10.05, 11.2, 12.35, 13.5, 14.65, 15.8, 17.0];
  let boost = 0;
  for (const p of peaks) boost = Math.max(boost, Math.max(0, 1 - Math.abs(hour - p) / 0.28));
  const day = hour >= 8 && hour < 18 ? 0.62 : 0.38;
  return Math.min(1, day + boost * 0.55);
}

function shuttleRunning(hour) {
  // Villanova Campus Loop: Monday–Friday 7:30 a.m.–10:30 p.m.
  return hour >= 7.5 && hour < 22.5;
}

export function createCampusLife(campus, props, phone) {
  const graph = buildRoadGraph(campus.roads || []);
  const loop = [];
  for (let i = 0; i < LOOP_STOPS.length; i++) {
    const a = LOOP_STOPS[i];
    const b = LOOP_STOPS[(i + 1) % LOOP_STOPS.length];
    const path = dijkstra(graph, nearestNode(graph, a.x, a.z), nearestNode(graph, b.x, b.z));
    const seg = path && path.length > 1 ? path : [{ x: a.x, z: a.z }, { x: b.x, z: b.z }];
    if (loop.length) seg.shift();
    loop.push(...seg);
  }
  if (loop.length > 2) loop.push(loop[0]);
  const loopLen = polylineLength(loop) || 1;

  const stopMarks = LOOP_STOPS.map((stop) => {
    let bestI = 0;
    let bestD = Infinity;
    for (let i = 0; i < loop.length; i++) {
      const d = Math.hypot(loop[i].x - stop.x, loop[i].z - stop.z);
      if (d < bestD) {
        bestD = d;
        bestI = i;
      }
    }
    const p = loop[bestI] || { x: stop.x, z: stop.z };
    const a = loop[Math.max(0, bestI - 1)] || p;
    const b = loop[Math.min(loop.length - 1, bestI + 1)] || p;
    let tx = b.x - a.x;
    let tz = b.z - a.z;
    const len = Math.hypot(tx, tz) || 1;
    tx /= len;
    tz /= len;
    // Stand the sign beside the lane. Snapping it onto the loop put the pole
    // through the dwelling bus.
    return { x: p.x - tz * 4.2, z: p.z + tx * 4.2 };
  });

  const stopS = LOOP_STOPS.map((stop) => {
    let best = 0;
    let bestD = loop.length ? Math.hypot(loop[0].x - stop.x, loop[0].z - stop.z) : Infinity;
    let walked = 0;
    for (let i = 1; i < loop.length; i++) {
      walked += dist(loop[i - 1], loop[i]);
      const d = Math.hypot(loop[i].x - stop.x, loop[i].z - stop.z);
      if (d < bestD) {
        bestD = d;
        best = walked;
      }
    }
    return best;
  });

  const lanes = [];
  for (const name of ARTERIALS) {
    for (const pts of stitchNamed(campus.roads || [], name)) {
      lanes.push({ pts, len: polylineLength(pts), named: true, name, speed: 11 });
    }
  }
  for (const road of campus.roads || []) {
    const campusRoad = !road.name && (road.cls === "service" || road.cls === "residential" || road.cls === "unclassified" || road.cls === "tertiary");
    if (!campusRoad) continue;
    if (!road.pts || road.pts.length < 2) continue;
    const len = polylineLength(road.pts);
    if (len < 40) continue;
    lanes.push({ pts: road.pts, len, named: false, name: "", speed: 7 });
  }

  const walks = [];
  for (const path of campus.paths || []) {
    if (!path.pts || path.pts.length < 2) continue;
    const len = polylineLength(path.pts);
    if (len < 12) continue;
    walks.push({ pts: path.pts, len });
  }

  const carCap = phone ? 16 : 42;
  const pedCap = phone ? 22 : 70;
  const busCount = phone ? 1 : 2;
  const parkCap = phone ? 28 : 90;

  const arterialLanes = lanes.filter((lane) => lane.named);
  const campusLanes = lanes.filter((lane) => !lane.named);
  const cars = [];
  const arterialCars = Math.min(carCap, Math.max(arterialLanes.length, Math.round(carCap * 0.72)));
  let lancasterSeed = 0;
  for (let i = 0; i < arterialCars && arterialLanes.length; i++) {
    const lane = arterialLanes[i % arterialLanes.length];
    const dir = i % 2 === 0 ? 1 : -1;
    let s = ((i * 47) % Math.max(1, lane.len - 1)) + 1;
    // Keep a few cars on the Lancaster frontage by the church so the road reads as trafficked.
    if (lane.name === "East Lancaster Avenue" && lancasterSeed < 8) {
      s = (nearestS(lane.pts, 0, 116) + lancasterSeed * 28) % lane.len;
      lancasterSeed += 1;
    }
    cars.push({
      lane,
      dir,
      s,
      speed: lane.speed * (0.85 + (i % 5) * 0.04),
    });
  }
  for (let i = cars.length; i < carCap && campusLanes.length; i++) {
    const lane = campusLanes[i % campusLanes.length];
    const dir = i % 2 === 0 ? 1 : -1;
    cars.push({
      lane,
      dir,
      s: (i * 37) % lane.len,
      speed: lane.speed * (0.85 + (i % 5) * 0.04),
    });
  }

  const quadWalks = walks
    .map((walk) => {
      let best = Infinity;
      for (const p of walk.pts) best = Math.min(best, Math.hypot(p.x - 79.7, p.z - 79.0));
      return { walk, best };
    })
    .filter((item) => item.best < 90)
    .sort((a, b) => a.best - b.best)
    .slice(0, 2)
    .map((item) => item.walk);
  const peds = [];
  for (let i = 0; i < pedCap && walks.length; i++) {
    const pool = i < Math.round(pedCap * 0.45) && quadWalks.length ? quadWalks : walks;
    const walk = pool[(i * 7) % pool.length];
    let s = (i * 13) % walk.len;
    if (pool === quadWalks) s = (nearestS(walk.pts, 79.7, 79.0) + i * 6) % walk.len;
    peds.push({
      walk,
      dir: i % 2 === 0 ? 1 : -1,
      s,
      speed: 1.15 + (i % 4) * 0.08,
    });
  }

  const buses = [];
  for (let i = 0; i < busCount; i++) {
    // Start the lead bus just short of the first Campus Loop stop so dwell is observable.
    const start = i === 0 ? Math.max(0, (stopS[0] || 0) - 8) : (i * loopLen) / busCount;
    buses.push({ s: start, dwell: 0, stop: -1 });
  }

  const parked = [];
  const colors = [
    [0.75, 0.16, 0.14],
    [0.12, 0.18, 0.42],
    [0.85, 0.85, 0.82],
    [0.15, 0.15, 0.16],
    [0.55, 0.56, 0.58],
    [0.2, 0.38, 0.28],
  ];
  for (const lot of props.parking || []) {
    const xs = lot.ring.map((p) => p[0]);
    const zs = lot.ring.map((p) => p[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minZ = Math.min(...zs);
    const maxZ = Math.max(...zs);
    for (let x = minX + 3; x < maxX - 3 && parked.length < parkCap; x += 5.2) {
      for (let z = minZ + 3; z < maxZ - 3 && parked.length < parkCap; z += 2.8) {
        if (!pointInRing(x, z, lot.ring)) continue;
        const c = colors[parked.length % colors.length];
        parked.push({ x, z, yaw: 0.2, c });
      }
    }
  }

  let enabled = true;
  let simTime = 0;
  let drawnPeds = 0;

  function pushBox(out, x, y, z, yaw, sx, sy, sz, r, g, b) {
    out.push(x, y, z, yaw, sx, sy, sz, r, g, b);
  }

  // Matches the actor vertex shader: local +Z is the vehicle nose at yaw 0.
  function pushLocal(out, x, y, z, yaw, lx, ly, lz, sx, sy, sz, r, g, b) {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    pushBox(out, x + c * lx + s * lz, y + ly, z - s * lx + c * lz, yaw, sx, sy, sz, r, g, b);
  }

  function pushCar(out, x, z, yaw, color) {
    const [r, g, b] = color;
    pushBox(out, x, 0.28, z, yaw, 1.72, 0.62, 4.15, r, g, b);
    pushLocal(out, x, 0, z, yaw, 0, 0.88, -0.15, 1.48, 0.52, 2.15, r * 0.82, g * 0.82, b * 0.82);
    pushLocal(out, x, 0, z, yaw, 0, 0.98, 0.55, 1.32, 0.38, 0.08, 0.12, 0.16, 0.22);
    pushLocal(out, x, 0, z, yaw, 0, 0.98, -1.15, 1.28, 0.34, 0.08, 0.12, 0.16, 0.22);
    for (const side of [-1, 1]) {
      pushLocal(out, x, 0, z, yaw, side * 0.72, 0.02, 1.25, 0.28, 0.42, 0.42, 0.08, 0.08, 0.09);
      pushLocal(out, x, 0, z, yaw, side * 0.72, 0.02, -1.28, 0.28, 0.42, 0.42, 0.08, 0.08, 0.09);
    }
    pushLocal(out, x, 0, z, yaw, -0.52, 0.48, 2.02, 0.28, 0.16, 0.08, 0.95, 0.9, 0.7);
    pushLocal(out, x, 0, z, yaw, 0.52, 0.48, 2.02, 0.28, 0.16, 0.08, 0.95, 0.9, 0.7);
  }

  function pushBus(out, x, z, yaw) {
    // Villanova blue body, gold belt, dark glass, and black tires.
    pushBox(out, x, 0.42, z, yaw, 2.45, 2.15, 8.4, 0.05, 0.16, 0.42);
    pushLocal(out, x, 0, z, yaw, 0, 2.52, 0, 2.5, 0.28, 8.45, 0.77, 0.64, 0.35);
    pushLocal(out, x, 0, z, yaw, 0, 1.45, 0.05, 2.52, 0.72, 7.4, 0.1, 0.14, 0.2);
    pushLocal(out, x, 0, z, yaw, 0, 1.42, 4.12, 2.05, 0.85, 0.08, 0.12, 0.18, 0.28);
    pushLocal(out, x, 0, z, yaw, 0, 2.15, 4.18, 1.7, 0.28, 0.06, 0.85, 0.72, 0.28);
    for (const side of [-1, 1]) {
      pushLocal(out, x, 0, z, yaw, side * 1.05, 0.02, 2.55, 0.32, 0.62, 0.62, 0.07, 0.07, 0.08);
      pushLocal(out, x, 0, z, yaw, side * 1.05, 0.02, -2.45, 0.32, 0.62, 0.62, 0.07, 0.07, 0.08);
    }
  }

  function pushPed(out, x, z, yaw, shirt) {
    pushLocal(out, x, 0, z, yaw, -0.12, 0, 0, 0.16, 0.85, 0.18, 0.16, 0.16, 0.2);
    pushLocal(out, x, 0, z, yaw, 0.12, 0, 0, 0.16, 0.85, 0.18, 0.16, 0.16, 0.2);
    pushBox(out, x, 0.82, z, yaw, 0.42, 0.72, 0.28, shirt[0], shirt[1], shirt[2]);
    pushBox(out, x, 1.52, z, yaw, 0.24, 0.26, 0.24, 0.72, 0.56, 0.44);
  }

  return {
    stops: LOOP_STOPS,
    loop,
    setEnabled(on) {
      enabled = !!on;
    },
    isEnabled() {
      return enabled;
    },
    tick(dt, hour) {
      if (!enabled) return;
      if (typeof document !== "undefined" && document.hidden) return;
      const step = Math.min(0.05, Math.max(0, dt));
      simTime += step;
      for (const car of cars) {
        car.s += car.dir * car.speed * step;
        if (car.s > car.lane.len) car.s -= car.lane.len;
        if (car.s < 0) car.s += car.lane.len;
      }
      const activity = pedActivity(hour);
      for (const ped of peds) {
        ped.s += ped.dir * ped.speed * step * (0.35 + activity);
        if (ped.s > ped.walk.len) ped.s -= ped.walk.len;
        if (ped.s < 0) ped.s += ped.walk.len;
      }
      if (shuttleRunning(hour)) {
        for (const bus of buses) {
          if (bus.dwell > 0) {
            bus.dwell -= step;
            continue;
          }
          bus.s += 8.5 * step;
          if (bus.s > loopLen) bus.s -= loopLen;
          for (let i = 0; i < stopS.length; i++) {
            const d = Math.abs(bus.s - stopS[i]);
            if (d < 2.2 && bus.stop !== i) {
              bus.dwell = 4.5;
              bus.stop = i;
              bus.s = stopS[i];
              break;
            }
            if (d > 8) bus.stop = bus.stop === i ? -1 : bus.stop;
          }
        }
      }
    },
    instances(hour) {
      const out = [];
      for (const b of props.benches || []) {
        pushBox(out, b[0], 0, b[1], 0, 1.6, 0.45, 0.45, 0.35, 0.24, 0.16);
      }
      for (const L of props.lights || []) {
        pushBox(out, L[0], 0, L[1], 0, 0.12, 4.6, 0.12, 0.25, 0.26, 0.28);
        pushBox(out, L[0], 4.4, L[1], 0, 0.45, 0.18, 0.45, 0.95, 0.9, 0.7);
      }
      for (const car of parked) {
        pushCar(out, car.x, car.z, car.yaw, car.c);
      }
      for (const stop of stopMarks) {
        pushBox(out, stop.x, 0, stop.z, 0, 0.22, 3.1, 0.22, 0.05, 0.16, 0.42);
        pushBox(out, stop.x, 2.7, stop.z, 0, 1.15, 0.7, 0.1, 0.95, 0.78, 0.28);
      }
      // Pitch markings for mapped fields other than the stadium bowl.
      for (const pitch of props.pitches || []) {
        const xs = pitch.ring.map((p) => p[0]);
        const zs = pitch.ring.map((p) => p[1]);
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
        const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
        const sx = Math.max(...xs) - Math.min(...xs);
        const sz = Math.max(...zs) - Math.min(...zs);
        if (sx < 8 || sz < 8) continue;
        pushBox(out, cx, 0.12, cz, 0, Math.min(sx, 70) * 0.7, 0.03, 0.25, 0.9, 0.9, 0.86);
        pushBox(out, cx, 0.12, cz, 0, 0.25, 0.03, Math.min(sz, 70) * 0.7, 0.9, 0.9, 0.86);
      }
      if (!enabled) {
        drawnPeds = 0;
        return new Float32Array(out);
      }

      const activity = pedActivity(hour);
      const pedN = Math.max(2, Math.round(peds.length * activity));
      drawnPeds = pedN;
      for (let i = 0; i < pedN; i++) {
        const ped = peds[i];
        const p = samplePoly(ped.walk.pts, ped.s);
        const yaw = ped.dir > 0 ? p.yaw : p.yaw + Math.PI;
        pushPed(out, p.x, p.z, yaw, [0.18 + (i % 3) * 0.2, 0.28, 0.55]);
      }
      for (const car of cars) {
        const p = samplePoly(car.lane.pts, car.s);
        const yaw = car.dir > 0 ? p.yaw : p.yaw + Math.PI;
        // Right-hand lane: +Z south, clockwise offset of travel direction.
        const dx = Math.sin(yaw);
        const dz = Math.cos(yaw);
        const rx = -dz;
        const rz = dx;
        const c = colors[Math.abs(Math.round(car.s)) % colors.length];
        const laneOff = car.lane.named ? 2.6 : 1.6;
        pushCar(out, p.x + rx * laneOff, p.z + rz * laneOff, yaw, c);
      }
      if (shuttleRunning(hour)) {
        for (const bus of buses) {
          const p = samplePoly(loop, bus.s);
          pushBus(out, p.x, p.z, p.yaw);
        }
      }
      return new Float32Array(out);
    },
    debugActors() {
      const busPose = buses[0] ? samplePoly(loop, buses[0].s) : null;
      let stopName = "";
      let stopD = Infinity;
      let stopMark = null;
      if (busPose) {
        for (let i = 0; i < LOOP_STOPS.length; i++) {
          const mark = stopMarks[i];
          const d = Math.hypot(busPose.x - mark.x, busPose.z - mark.z);
          if (d < stopD) {
            stopD = d;
            stopName = LOOP_STOPS[i].name;
            stopMark = mark;
          }
        }
      }
      let car = null;
      let carD = Infinity;
      for (const src of cars) {
        if (src.lane.name !== "East Lancaster Avenue") continue;
        const sample = samplePoly(src.lane.pts, src.s);
        const d = Math.hypot(sample.x - 0, sample.z - 116);
        if (d < carD) {
          carD = d;
          car = { x: sample.x, z: sample.z, yaw: src.dir > 0 ? sample.yaw : sample.yaw + Math.PI, d };
        }
      }
      let ped = null;
      let pedD = Infinity;
      let quadPeds = 0;
      const visible = drawnPeds;
      for (let i = 0; i < visible && i < peds.length; i++) {
        const p = peds[i];
        const s = samplePoly(p.walk.pts, p.s);
        const d = Math.hypot(s.x - 79.7, s.z - 79.0);
        if (d < 70) quadPeds += 1;
        if (d < pedD) {
          pedD = d;
          ped = s;
        }
      }
      return {
        bus: busPose,
        car,
        ped,
        dwell: buses[0]?.dwell || 0,
        stopName,
        stopD,
        stopMark,
        quadPeds,
        loopLen,
      };
    },
    movers(hour) {
      if (!enabled) return [];
      const out = [];
      for (const car of cars) {
        const p = samplePoly(car.lane.pts, car.s);
        const yaw = car.dir > 0 ? p.yaw : p.yaw + Math.PI;
        out.push({ x: p.x, z: p.z, yaw, kind: "car" });
      }
      if (shuttleRunning(hour)) {
        for (const bus of buses) {
          const p = samplePoly(loop, bus.s);
          out.push({ x: p.x, z: p.z, yaw: p.yaw, kind: "bus" });
        }
      }
      return out;
    },
    movingCount(hour) {
      if (!enabled) return 0;
      return cars.length + Math.max(2, Math.round(peds.length * pedActivity(hour))) + (shuttleRunning(hour) ? buses.length : 0);
    },
  };
}
