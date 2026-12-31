#!/usr/bin/env node
/** Full-screen layout, simulation and site checks. */
import fs from "node:fs";
import { chromium } from "../.tools/node_modules/playwright/index.mjs";
import {
  createCampusLife, ACTOR_STRIDE, KIND, WALK_HALF,
  pedActivity, carActivity, trafficFactor, classChange, mealActivity,
  diningHubs, walkGraphDistance, onWalkGraph, roadClearance, onDrivable, roadMask,
} from "../web/sim.js";
import { prepareTerrain, prepareMesh, sampleTerrain } from "../web/terrain.js";
import { addSites, createSiteLevels, gradeSites, inRing } from "../web/site.js";
import { createTapTracker, formatRoute, geoToWorld, isOnCampus } from "../web/nav.js";

const BASE = process.env.MAP_BASE || "http://127.0.0.1:8790/interactive-3d-villanova-map/";

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function open(page) {
  await page.goto(`${BASE}?date=2024-06-21&time=13:03&weather=rain`, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForFunction(
    () => window.__vuViewProj && typeof window.__vuSimEnabled === "boolean",
    null,
    { timeout: 90000 },
  );
  await page.waitForTimeout(500);
}

function hittable(page, id) {
  return page.evaluate((elId) => {
    const el = document.getElementById(elId);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return top === el || el.contains(top);
  }, id);
}

async function phoneMapCoverage(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rects = [];
    const add = (el) => {
      if (!el) return;
      const s = getComputedStyle(el);
      if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      rects.push({
        left: Math.max(0, r.left),
        top: Math.max(0, r.top),
        right: Math.min(vw, r.right),
        bottom: Math.min(vh, r.bottom),
      });
    };
    add(document.getElementById("panel"));
    add(document.querySelector(".brand"));
    add(document.querySelector(".top-actions"));
    add(document.getElementById("about-toggle"));
    const step = 2;
    let covered = 0;
    let total = 0;
    for (let y = 0; y < vh; y += step) {
      for (let x = 0; x < vw; x += step) {
        total++;
        if (rects.some((r) => x >= r.left && x < r.right && y >= r.top && y < r.bottom)) covered++;
      }
    }
    return { uncovered: 1 - covered / Math.max(1, total), vw, vh };
  });
}

async function layout(page, label) {
  const info = await page.evaluate(() => {
    const canvas = document.getElementById("view");
    const stage = document.querySelector(".stage");
    const cs = getComputedStyle(stage);
    const cr = canvas.getBoundingClientRect();
    return {
      vw: window.innerWidth,
      vh: window.innerHeight,
      left: cr.left,
      top: cr.top,
      width: cr.width,
      height: cr.height,
      border: cs.borderTopWidth,
      radius: cs.borderTopLeftRadius,
      margin: cs.marginTop,
    };
  });
  assert(Math.abs(info.left) <= 1, `${label} canvas left ${info.left}`);
  assert(Math.abs(info.top) <= 1, `${label} canvas top ${info.top}`);
  assert(Math.abs(info.width - info.vw) <= 2, `${label} canvas width ${info.width} vs ${info.vw}`);
  assert(Math.abs(info.height - info.vh) <= 2, `${label} canvas height ${info.height} vs ${info.vh}`);
  assert(info.border === "0px", `${label} stage border ${info.border}`);
  assert(info.radius === "0px", `${label} stage radius ${info.radius}`);
  assert(await hittable(page, "about-toggle"), `${label} About button is covered`);
  assert(await hittable(page, label === "phone" ? "sheet-toggle" : "drawer-tab"), `${label} panel control is covered`);
  console.log("layout ok", label, info);
}

function simLogic() {
  const load = (n) => JSON.parse(fs.readFileSync(new URL(`../data/${n}`, import.meta.url), "utf8"));
  const campus = load("campus.min.json"), props = load("props.json");
  const count = (life, hour, kind) => {
    const a = life.instances(hour);
    let n = 0;
    for (let i = 7; i < a.length; i += ACTOR_STRIDE) if (a[i] === kind) n++;
    return n;
  };
  const full = createCampusLife(campus, props, false), phone = createCampusLife(campus, props, true);
  assert(full.debugActors().loopLen > 2000, "shuttle loop connects the stops");
  assert(count(full, 12, KIND.bus) === 3 && count(phone, 12, KIND.bus) === 1, "bus counts");
  assert(count(phone, 12, KIND.car) <= 30 && count(phone, 12.35, KIND.ped) <= 120, "phone caps");
  // 12:10 sits between the noon start and :20 ending peaks — quieter than 10:50.
  assert(count(full, 10 + 50 / 60, KIND.ped) > count(full, 12 + 10 / 60, KIND.ped), "class change is busier than mid-lunch");
  assert(count(full, 2, KIND.ped) < count(full, 12 + 10 / 60, KIND.ped) / 3, "night is quiet");
  assert(count(full, 23, KIND.bus) === 0, "no shuttle after hours");
  full.setWeekday(0);
  assert(count(full, 12, KIND.bus) === 0, "no shuttle on Sunday");
  full.setWeekday(3);
  const start = full.debugActors().bus;
  for (let i = 0; i < 30; i++) full.tick(0.1, 12);
  assert(Math.hypot(full.debugActors().bus.x - start.x, full.debugActors().bus.z - start.z) < 0.01, "bus dwells at stop");
  for (let i = 0; i < 80; i++) full.tick(0.1, 12);
  assert(Math.hypot(full.debugActors().bus.x - start.x, full.debugActors().bus.z - start.z) > 10, "bus departs after dwell");

  // Daily density curve.
  const WED = 3, SAT = 6, LANC = "East Lancaster Avenue";
  const at = (life, hour, day = WED) => { life.setWeekday(day); return life.countsByKind(hour); };
  const H1050 = 10 + 50 / 60, HNoon = 12, HDusk = 19.5, H23 = 23, H3 = 3;
  const classP = at(full, H1050), noonP = at(full, HNoon), duskP = at(full, HDusk), lateP = at(full, H23), deepP = at(full, H3);
  assert(
    classP.ped > noonP.ped && noonP.ped > duskP.ped && duskP.ped > lateP.ped && lateP.ped > deepP.ped,
    `class change > noon > dusk > 11pm > 3am peds (${classP.ped}/${noonP.ped}/${duskP.ped}/${lateP.ped}/${deepP.ped})`,
  );
  assert(
    classP.car >= noonP.car && noonP.car > duskP.car && duskP.car > lateP.car && lateP.car > deepP.car,
    `class change ≥ noon > dusk > 11pm > 3am cars (${classP.car}/${noonP.car}/${duskP.car}/${lateP.car}/${deepP.car})`,
  );
  assert(classP.ped >= 280 && classP.car >= 50, `full class change is busy (${classP.ped} peds, ${classP.car} cars)`);
  const phonePeak = at(phone, H1050);
  assert(phonePeak.ped >= 100 && phonePeak.car >= 24, `phone class change is busy (${phonePeak.ped} peds, ${phonePeak.car} cars)`);
  assert(deepP.ped <= 12 && deepP.car <= 8, `3am is near empty (${deepP.ped} peds, ${deepP.car} cars)`);
  for (const day of [WED, SAT]) {
    for (let h = 1; h <= 6; h += 0.5) {
      assert(pedActivity(h, day) <= 0.08, `very few walkers at ${h} on day ${day}`);
      assert(carActivity(h, day) < carActivity(13, day) / 2.5, `light traffic at ${h} on day ${day}`);
    }
  }
  for (let h = 8; h <= 18; h += 0.5) {
    assert(classChange(h, WED) > 0.5, `class change peak at ${h}`);
    assert(classChange(h, SAT) === 0, "no class change on weekends");
  }
  // :10 sits between the :00 start and :20 ending peaks.
  assert(classChange(10 + 10 / 60, WED) < classChange(10, WED) * 0.75, "between class peaks is quieter");
  assert(classChange(10 + 50 / 60, WED) > 0.85, "10:50 is a class-ending peak");
  assert(classChange(7, WED) === 0 && classChange(19, WED) === 0, "class changes run 8am to 6pm");
  assert(count(full, 10.5, KIND.ped) > count(full, 10 + 10 / 60, KIND.ped) * 1.15, "half-hour class change surges");
  assert(pedActivity(21.25, WED) < pedActivity(15.25, WED) && pedActivity(23.25, WED) < pedActivity(21.25, WED), "evening tapers off");
  for (const life of [full, phone]) {
    for (const h of [9.25, 10, 12.25, 14.25, 16]) {
      const wd = at(life, h, WED), we = at(life, h, SAT);
      assert(wd.ped > we.ped && wd.car > we.car, `weekday busier than weekend at ${h}`);
    }
    life.setWeekday(WED);
  }
  assert(pedActivity(8.25, SAT) / pedActivity(14.25, SAT) < pedActivity(8.25, WED) / pedActivity(14.25, WED), "weekends start later");
  for (let h = 0; h < 24; h += 0.1) {
    for (const day of [WED, SAT]) {
      const p = pedActivity(h, day), c = carActivity(h, day);
      assert(p >= 0 && p <= 1 && c >= 0 && c <= 1 && trafficFactor(h, LANC, day) > 0, `curves in range at ${h}`);
    }
  }

  // Traffic: Lancaster carries more at commute than a quiet mid-afternoon slot.
  const quiet = at(full, 14 + 10 / 60); // 14:10 between class peaks
  for (const h of [8.5, 17]) {
    const rush = at(full, h);
    assert(rush.lancaster >= quiet.lancaster, `Lancaster commute at ${h}: ${rush.lancaster} vs ${quiet.lancaster}`);
    assert(trafficFactor(h, LANC, WED) > trafficFactor(14 + 10 / 60, LANC, WED), "Lancaster traffic factor peaks at rush");
    assert(carActivity(h, WED, LANC) > carActivity(h, SAT, LANC), "no weekend rush");
  }

  // Caps hold and the reported counts match what is drawn.
  assert(full.caps.car === 64 && full.caps.ped === 320 && phone.caps.car === 30 && phone.caps.ped === 120, "caps per quality");
  for (const life of [full, phone]) {
    for (const h of [3, 8.5, 12, 17.5, 23]) {
      const n = at(life, h);
      assert(n.car <= life.caps.car && n.ped <= life.caps.ped, "within caps");
      assert(n.ped === count(life, h, KIND.ped) && n.car === count(life, h, KIND.car) && n.bus === count(life, h, KIND.bus), "counts match instances");
      assert(life.movingCount(h) === life.instances(h).length / ACTOR_STRIDE && n.total === life.movingCount(h), "movingCount counts active agents");
    }
  }
  phone.setEnabled(false);
  assert(phone.movingCount(12) === 0 && phone.countsByKind(12).total === 0, "no agents when disabled");
  phone.setEnabled(true);

  // Meals draw walkers to Connelly Center and the dining halls.
  const hubs = diningHubs(campus);
  for (const name of ["Connelly", "Dougherty", "Donahue"]) {
    const i = campus.buildings.findIndex((b) => b.name.includes(name));
    assert(hubs.some((q) => q.name.includes(name) && q.node === campus.graph.building_nodes[i]), `${name} dining hub is its door`);
  }
  assert(mealActivity(12.25) > 0.9 && mealActivity(18.5) > 0.9 && mealActivity(15) === 0 && mealActivity(3) === 0, "lunch and dinner windows");
  const hubNodes = new Set(hubs.map((q) => q.node));
  const nearHubs = (hour) => {
    const a = full.instances(hour);
    let n = 0, all = 0;
    for (let i = 0; i < a.length; i += ACTOR_STRIDE) {
      if (a[i + 7] !== KIND.ped) continue;
      all++;
      if (hubs.some((q) => Math.hypot(q.x - a[i], q.z - a[i + 2]) < 120)) n++;
    }
    return n / all;
  };
  const bound = (hour) => { const t = full.pedTrips(hour); return t.filter((q) => hubNodes.has(q.to)).length / t.length; };
  for (const h of [12.25, 18.5]) {
    assert(bound(h) > 0.3 && bound(h) > bound(15) * 2, `walkers head to dining at ${h}`);
    assert(nearHubs(h) > nearHubs(15) * 2, `walkers gather near dining at ${h}`);
    const used = new Set(full.pedTrips(h).map((q) => q.hub));
    for (const name of ["Connelly", "Dougherty", "Donahue"]) assert([...used].some((u) => u?.includes(name)), `${name} draws walkers at ${h}`);
  }
  assert(at(full, 15).dining === 0, "diners disperse after lunch");

  // Walkers keep to the walk graph and cars to the roads, checked independently of sim.js.
  const G = campus.graph, gnode = (i) => ({ x: G.nodes[i * 2], z: G.nodes[i * 2 + 1] });
  const grid = (segs) => {
    const cells = new Map();
    for (const s of segs) {
      const r = s.half + 2;
      for (let i = Math.floor((Math.min(s.a.x, s.b.x) - r) / 20); i <= Math.floor((Math.max(s.a.x, s.b.x) + r) / 20); i++) {
        for (let j = Math.floor((Math.min(s.a.z, s.b.z) - r) / 20); j <= Math.floor((Math.max(s.a.z, s.b.z) + r) / 20); j++) {
          const k = `${i},${j}`;
          if (!cells.has(k)) cells.set(k, []);
          cells.get(k).push(s);
        }
      }
    }
    return (x, z) => {
      let best = Infinity;
      for (const { a, b, half } of cells.get(`${Math.floor(x / 20)},${Math.floor(z / 20)}`) || []) {
        const dx = b.x - a.x, dz = b.z - a.z;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
        best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t) - half);
      }
      return best;
    };
  };
  const walkGap = grid(G.edges.map((e) => ({ a: gnode(e.a), b: gnode(e.b), half: 0 })));
  const roadGap = grid(campus.roads.flatMap((r) => r.pts.slice(1).map((b, i) => ({ a: r.pts[i], b, half: Math.max(2, Math.min(7, r.w / 2)) }))));
  const door = gnode(hubs[0].node), roadPt = campus.roads.find((r) => r.name === LANC).pts[0];
  assert(onWalkGraph(campus, door.x, door.z) && walkGraphDistance(campus, door.x, door.z) < 1e-6, "door is on the walk graph");
  assert(!onWalkGraph(campus, 5000, 5000) && !onDrivable(campus.roads, 5000, 5000), "far points are off the network");
  assert(onDrivable(campus.roads, roadPt.x, roadPt.z) && roadClearance(campus.roads, roadPt.x, roadPt.z) < -5, "Lancaster centreline is drivable");

  let seenPeds = 0, seenCars = 0;
  const withSignals = createCampusLife(campus, props, false, () => 0, null, load("crossings.json"));
  for (const [life, hours] of [[full, [8.5, 12, 17.5]], [withSignals, [10, 18.5]], [phone, [12, 17]]]) {
    for (const h of hours) {
      for (let k = 0; k < 12; k++) {
        for (let i = 0; i < 25; i++) life.tick(0.1, h);
        const a = life.instances(h);
        for (let i = 0; i < a.length; i += ACTOR_STRIDE) {
          const x = a[i], z = a[i + 2], kind = a[i + 7];
          if (kind === KIND.ped) {
            seenPeds++;
            const d = walkGap(x, z);
            assert(d <= WALK_HALF + 0.01 && life.onWalkGraph(x, z, WALK_HALF + 0.01), `walker left the walk graph at ${x},${z} (${d})`);
          } else if (kind === KIND.car) {
            seenCars++;
            const d = roadGap(x, z);
            assert(d <= -0.5 && life.onDrivable(x, z), `car left the road at ${x},${z} (${d})`);
          }
        }
      }
    }
  }
  assert(seenPeds > 1000 && seenCars > 500, `sampled agents (${seenPeds} walkers, ${seenCars} cars)`);

  // Every moving car is on a road surface on every tick, long enough to cover respawns and turnarounds.
  const drivable = roadMask(campus.roads);
  for (const [life, ticks] of [[full, 1500], [phone, 600]]) {
    let checked = 0;
    for (let k = 0; k <= ticks; k++) {
      const a = life.instances(8.5);
      for (let i = 0; i < a.length; i += ACTOR_STRIDE) {
        if (a[i + 7] !== KIND.car) continue;
        checked++;
        if (!drivable(a[i], a[i + 2])) assert(false, `moving car off road at tick ${k}: ${a[i]},${a[i + 2]}`);
      }
      life.tick(0.1, 8.5);
    }
    assert(checked > ticks * 10, `checked moving cars each tick (${checked})`);
  }

  // A hairpin on a narrow drive and a gap in a stitched arterial still keep cars on the road.
  const line = (...xz) => xz.map(([x, z]) => ({ x, z }));
  const toy = {
    roads: [
      { name: "", w: 4, pts: line([0, 0], [60, 0], [60, 6], [0, 6], [0, 12], [50, 40]) },
      { name: "South Ithan Avenue", w: 8, pts: line([0, 200], [150, 200]) },
      { name: "South Ithan Avenue", w: 6, pts: line([159.5, 200], [300, 200], [300, 320]) },
    ],
    buildings: line([0, 500], [100, 500], [100, 600]).map((p) => ({ name: "", cx: p.x, cz: p.z })),
    graph: { nodes: [0, 500, 100, 500, 100, 600, 5, 505], edges: [{ a: 0, b: 1, cm: 10000 }, { a: 1, b: 2, cm: 10000 }, { a: 2, b: 3, cm: 13000 }], building_nodes: [0, 1, 2] },
  };
  const toyLife = createCampusLife(toy, {}, false);
  assert(count(toyLife, 8.5, KIND.car) > 0 && count(toyLife, 8.5, KIND.ped) > 0, "toy network has agents");
  for (let k = 0; k < 600; k++) {
    toyLife.tick(0.1, 8.5);
    if (k % 10) continue;
    const a = toyLife.instances(8.5);
    for (let i = 0; i < a.length; i += ACTOR_STRIDE) {
      if (a[i + 7] === KIND.car) assert(onDrivable(toy.roads, a[i], a[i + 2]), `toy car left the road at ${a[i]},${a[i + 2]}`);
      if (a[i + 7] === KIND.ped) assert(onWalkGraph(toy, a[i], a[i + 2]), `toy walker left the path at ${a[i]},${a[i + 2]}`);
    }
  }
  console.log("simulation logic ok");
}
simLogic();

function siteLogic() {
  const load = (n) => JSON.parse(fs.readFileSync(new URL(`../data/${n}`, import.meta.url), "utf8"));
  const campus = load("campus.min.json"), props = load("props.json"), sites = load("sites.json");
  const grid = gradeSites(prepareTerrain(load("terrain.json"), campus.buildings), campus.buildings, sites);
  const heightAt = (x, z) => sampleTerrain(grid, x, z);
  const levels = createSiteLevels(grid, campus.buildings);

  // Independent check that no lamp stands on a road surface.
  const clearance = (x, z) => {
    let best = Infinity;
    for (const r of campus.roads) {
      const half = Math.max(2, Math.min(7, r.w / 2));
      for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1], b = r.pts[i], dx = b.x - a.x, dz = b.z - a.z;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
        best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t) - half);
      }
    }
    return best;
  };
  for (const phone of [false, true]) {
    const life = createCampusLife(campus, props, phone, heightAt, levels.profile);
    const lamps = [];
    for (let i = 0; i < life.fixed.length; i += ACTOR_STRIDE) if (life.fixed[i + 7] === KIND.light) lamps.push([life.fixed[i], life.fixed[i + 2]]);
    assert(lamps.length > 40, `lamps placed (${lamps.length})`);
    let parked = 0, chairs = 0;
    for (let i = 0; i < life.fixed.length; i += ACTOR_STRIDE) {
      if (life.fixed[i + 7] === KIND.car) parked++;
      if (life.fixed[i + 7] === KIND.chair) chairs++;
    }
    assert(parked > 60 && chairs > 0, `lamps leave room for cars (${parked}) and chairs (${chairs})`);
    for (const [x, z] of lamps) {
      assert(clearance(x, z) > 0.3, `lamp at ${x},${z} stands on a road`);
      for (const s of sites.sites) {
        const [ox, oz, c, sn] = s.frame, u = (x - ox) * c + (z - oz) * sn, v = (x - ox) * sn - (z - oz) * c;
        assert(!s.road.some((r) => inRing(u, v, r)), `lamp at ${x},${z} stands on ${s.name} paving`);
      }
    }
  }

  // Walkers along the deck ride it; walkers crossing beneath stay down.
  const a = (13.56 * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const W = (u, v) => ({ x: u * c + v * s, z: u * s - v * c });
  const over = levels.profile([W(0.8, -108), W(0.85, -116), W(0.9, -124)]);
  assert(over[1] - levels.road > 5.5, "deck clears Lancaster Avenue");
  const under = levels.profile([W(-4, -107.5), W(0.8, -107.5), W(4, -107.4)]);
  const p = W(0.8, -107.5);
  assert(Math.abs(under[1] - heightAt(p.x, p.z)) < 0.5, "sidewalk under the bridge stays on the ground");

  const mesh = addSites(prepareMesh(new Float32Array(0), new Uint32Array(0), grid, campus.buildings), sites, grid, levels);
  assert(mesh.ground.length > 0 && mesh.indices.length > 0, "site geometry built");
  assert(mesh.vertices.every(Number.isFinite) && mesh.ground.every(Number.isFinite), "site geometry is finite");

  // Lancaster & Ithan sits on its OSM node with four crosswalks and ten signal heads.
  const ix = sites.sites.find((q) => q.name === "lancaster_ithan");
  const node = geoToWorld(campus.meta, 40.0337069, -75.3393088);
  assert(Math.hypot(ix.frame[0] - node.x, ix.frame[1] - node.z) < 1, "intersection is on OSM node 109770688");
  assert(Object.keys(ix.crosswalks).length === 4 && ix.peds.length === 8, "four crosswalks with ped heads");
  const heads = ix.signals.flatMap((q) => q.fit).filter(([, k]) => ["head", "dog", "back"].includes(k));
  assert(ix.signals.length === 4 && heads.length === 10, `ten signal heads (${heads.length})`);
  for (const q of ix.signals) assert(!ix.road.some((r) => inRing(q.p[0], q.p[1], r)), "signal pole stands off the road");
  assert(ix.layers.some((l) => l.m === 80), "double yellow centreline");
  console.log("site logic ok");
}
siteLogic();

function navLogic() {
  const campus = JSON.parse(fs.readFileSync(new URL("../data/campus.min.json", import.meta.url), "utf8"));
  const tap = (fn) => { const t = createTapTracker(); t.down(1, 100, 100, 0); return fn(t); };
  assert(tap((t) => t.up(1, 104, 103, 120)), "short still press is a tap");
  assert(!tap((t) => t.up(1, 111, 100, 120)), "11 px of travel is not a tap");
  assert(!tap((t) => { t.move(1, 130, 100); return t.up(1, 100, 100, 120); }), "drag out and back is not a tap");
  assert(!tap((t) => t.up(1, 100, 100, 350)), "long press is not a tap");
  assert(!tap((t) => { t.down(2, 200, 200, 10); return t.up(1, 100, 100, 120); }), "two fingers are not a tap");
  assert(!tap((t) => { t.spoil(); return t.up(1, 100, 100, 120); }), "pinch or pan spoils a tap");
  assert(formatRoute(420).minutes === 5 && formatRoute(420).text.startsWith("420 m"), "walking time at 1.4 m/s");
  const o = geoToWorld(campus.meta, campus.meta.origin_lat, campus.meta.origin_lon);
  assert(Math.hypot(o.x, o.z) < 0.01 && isOnCampus(campus.buildings, o.x, o.z), "origin is on campus");
  const far = geoToWorld(campus.meta, 39.95, -75.16);
  assert(!isOnCampus(campus.buildings, far.x, far.z), "Philadelphia is off campus");
  const info = JSON.parse(fs.readFileSync(new URL("../data/building_info.json", import.meta.url), "utf8"));
  for (const [id, e] of Object.entries(info)) {
    assert(e.kind && e.summary, `building ${id} has kind and summary`);
    assert(!e.year || /^https?:\/\//.test(e.year_source || ""), `building ${id} year has a source`);
  }
  console.log("navigation logic ok");
}
navLogic();

const browser = await chromium.launch({
  args: ["--ignore-gpu-blocklist", "--enable-webgl", "--use-gl=swiftshader"],
});
try {
  const desktop = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  desktop.setDefaultTimeout(90000);
  await open(desktop);
  await layout(desktop, "desktop");
  const on = await desktop.evaluate(() => ({
    enabled: window.__vuSimEnabled,
    moving: window.__vuSimMoving,
    cine: window.__vuCinematic,
    quality: window.__vuQuality,
    rain: window.__vuRain,
    toggles: ["sim-toggle", "cine-toggle", "rain-toggle", "tod-scrub"].filter((id) => document.getElementById(id)),
  }));
  assert(on.enabled === true, "simulation starts on");
  assert(on.moving > 0, `simulation moving count ${on.moving}`);
  assert(on.cine === (on.quality !== "low"), `cinematic follows the quality tier ${JSON.stringify(on)}`);
  assert(on.rain === true, "?weather=rain wets the scene");
  assert(!on.toggles.length, `removed toggles are back: ${on.toggles}`);
  await desktop.close();

  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  phone.setDefaultTimeout(90000);
  await open(phone);
  const coverage = await phoneMapCoverage(phone);
  assert(coverage.uncovered >= 0.70, `phone map coverage ${coverage.uncovered.toFixed(3)} < 0.70`);
  console.log("phone map coverage", coverage);
  await layout(phone, "phone");
  // #about-toggle has sat over the collapsed phone sheet since fix4; the phone layout is unchanged here.
  const overlap = await phone.evaluate(() => {
    const r = [".brand", ".top-actions", "#panel"].map((s) => document.querySelector(s).getBoundingClientRect());
    return r.some((a, i) => r.slice(i + 1).some((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom));
  });
  assert(!overlap, "phone controls overlap");
  await phone.close();
  console.log("layout and simulation tests passed");
} finally {
  await browser.close();
}
