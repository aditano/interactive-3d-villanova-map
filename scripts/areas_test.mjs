#!/usr/bin/env node
/**
 * Campus areas and places: search, selection, outline, framing and clear.
 *   node scripts/areas_test.mjs            core logic, no browser
 *   node scripts/areas_test.mjs --browser  also drives the UI at MAP_BASE
 *                                          (SHOT_DIR saves screenshots)
 */
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  MAX_DIST, areaLens, buildEntries, createAreaController, drape, framePose, freeRect, inRing,
  labelOpacity, lensScale, pathLength, poseMatrix, project, projectPath, searchEntries, svgPath, wideFov,
} from "../web/areas.js";
import { sampleTerrain } from "../web/terrain.js";
import { chromium } from "../.tools/node_modules/playwright/index.mjs";

const load = (n) => JSON.parse(fs.readFileSync(new URL(`../data/${n}`, import.meta.url), "utf8"));
const campus = load("campus.min.json"), doc = load("areas.json"), grid = load("terrain.json");
const B = campus.buildings;
const heightAt = (x, z) => sampleTerrain(grid, x, z);

const failures = [];
function check(cond, msg) {
  console.log(`${cond ? "ok  " : "FAIL"} ${msg}`);
  if (!cond) failures.push(msg);
}

const PLACE = {
  id: "test-path", name: "Fixture Walk", kind: "Path", aliases: ["Old Fixture Path"], summary: "A test path.",
  details: [["Length", "About 185 m"]], sources: [{ label: "OpenStreetMap", url: "https://www.openstreetmap.org/way/23113541" }],
  line: [[-23.46, 248.25], [-9.53, 275.94], [10.53, 316.23], [28.32, 352.05], [43.49, 383.61], [58.52, 414.11]],
  label: [17.5, 330.3], route_to: "Good Counsel Hall",
};
const testDoc = { ...doc, places: [PLACE, { id: "no-go", name: "Quiet Corner", kind: "Spot", line: [[0, 0], [20, 0]] }] };
const entries = buildEntries(testDoc, B);
const byId = (id) => entries.find((e) => e.id === id);
const names = (e) => e.members.map((i) => B[i].name);

// Data
const areas = entries.filter((e) => e.type === "area");
check(["Main Campus", "South Campus", "West Campus", "The Commons"].every((n) => areas.some((a) => a.name === n)), "four campus areas");
for (const a of areas) {
  const [f, l] = [a.path[0], a.path.at(-1)];
  check(f[0] === l[0] && f[1] === l[1] && a.path.length > 4, `${a.name}: closed boundary`);
  check(inRing(...a.label, a.path), `${a.name}: label inside boundary`);
  check(a.summary && a.sources.length && a.members.length, `${a.name}: summary, sources and ${a.members.length} buildings`);
  check(a.members.every((i) => inRing(B[i].cx, B[i].cz, a.path)), `${a.name}: listed buildings lie inside`);
}
check(names(byId("commons")).join() === "McGuinn Hall,Trinity Hall,Canon Hall,Dobbin Hall,Hovnanian Hall,Friar Hall", "The Commons lists its six halls");
check(names(byId("south")).includes("Stanford Hall") && names(byId("west")).includes("Farley Hall") && names(byId("main")).includes("Tolentine Hall"), "membership spot checks");

// Baker keeps places written by other groups.
try {
  const out = execFileSync("python3", ["-B", "-c", `
import json, sys
sys.path.insert(0, "scripts")
from fix8_sites import areas
D = {"campus.min": json.load(open("data/campus.min.json")), "areas": {"places": [{"id": "p"}], "extra": 1}}
areas.bake(D); once = json.dumps(D["areas"]); areas.bake(D)
print(json.dumps([once == json.dumps(D["areas"]), D["areas"]["places"], D["areas"]["extra"], len(D["areas"]["areas"]) >= 4]))
`], { cwd: fileURLToPath(new URL("..", import.meta.url)), encoding: "utf8" });
  check(out.trim() === '[true, [{"id": "p"}], 1, true]', `baker is idempotent and preserves places ${out.trim()}`);
} catch (e) {
  if (e.code === "ENOENT") console.log("skip baker check (no python3)");
  else check(false, `baker check: ${e.message}`);
}

// Search
const first = (q) => searchEntries(entries, q)[0]?.id;
check(searchEntries(entries, "").length === entries.length, "empty query lists every entry");
check(first("south") === "south" && first("West Campus") === "west" && first("MAIN") === "main", "search by name");
check(first("commons") === "commons" && first("the commons") === "commons", "search The Commons with or without 'the'");
check(first("villanova central") === "main", "search by alias");
check(first("fixture") === "test-path" && first("old fixture") === "test-path", "search places by name and alias");
check(["zzznomatch999", "Falvey", "Maggitti", "Library", "!!!"].every((q) => !searchEntries(entries, q).length), "unrelated queries match no area");

// Places
const place = byId("test-path");
check(place.type === "place" && !place.closed && place.details[0][0] === "Length" && place.sources.length === 1, "place fields");
check(B[place.routeTo]?.name === "Good Counsel Hall" && byId("no-go").routeTo === -1, "route_to resolves only when set");
check(byId("no-go").label.join() === "10,0", "place label defaults to the midpoint");
check(buildEntries({ places: [null, {}, { name: "x" }] }, B).length === 0 && buildEntries(null).length === 0, "malformed entries are skipped");

// Labels
check(labelOpacity("area", 400) === 0 && labelOpacity("area", 1200) === 1, "area labels show only when zoomed out");
check(labelOpacity("place", 400) === 1 && labelOpacity("place", 1300) === 0 && labelOpacity("place", 30) === 0, "place labels show at mid zoom");

// Outline geometry
const d = drape([[0, 0], [100, 0], [100, 50]], (x) => x / 10, 10, 1);
check(d.length === 16 && d.at(-1).join() === "100,11,50" && d[5].join() === "50,6,0", "outline is resampled and draped");
const pose = { tx: 0, tz: 0, yaw: 0, pitch: 1, distance: 500 };
const m = poseMatrix(pose, 1.6);
const c = project(m, [0, 0, 0], 1600, 1000), east = project(m, [50, 0, 0], 1600, 1000), north = project(m, [0, 0, -50], 1600, 1000);
check(Math.hypot(c[0] - 800, c[1] - 500) < 0.01 && east[0] > 800 && north[1] < 500, "projection matches the orbit camera");
const low = poseMatrix({ tx: 0, tz: 0, yaw: 0, pitch: 0.3, distance: 100 }, 1.6);
const runs = projectPath(low, drape([[0, -100], [0, 400], [30, 400], [30, -100]]), 1600, 1000);
check(runs.length === 2 && runs.flat(2).every(Number.isFinite), "outline is clipped at the near plane");
check(svgPath([[[0, 0], [10, 5.5]]]) === "M0.0 0.0L10.0 5.5", "svg path");

// Framing
const views = {
  desktop: { w: 1280, h: 800, panel: { left: 912, top: 70, width: 368, height: 680 } },
  phone: { w: 390, h: 844, panel: { left: 6, top: 470, width: 378, height: 370 } },
};
for (const [label, v] of Object.entries(views)) {
  const rect = freeRect(v.w, v.h, v.panel);
  for (const e of [...areas, place]) {
    const path = drape(e.path, heightAt);
    const f = framePose(path, { yaw: 0.35, pitch: 0.85 }, v.w, v.h, rect, heightAt);
    const vm = poseMatrix(f, v.w / v.h, heightAt(f.tx, f.tz), wideFov(f.wide));
    const s = path.map((p) => project(vm, p, v.w, v.h));
    const inside = s.every((p) => p && p[0] >= rect.x0 - 3 && p[0] <= rect.x1 + 3 && p[1] >= rect.y0 - 3 && p[1] <= rect.y1 + 3);
    const xs = s.map((p) => p?.[0]), ys = s.map((p) => p?.[1]);
    const fill = Math.max((Math.max(...xs) - Math.min(...xs)) / (rect.x1 - rect.x0), (Math.max(...ys) - Math.min(...ys)) / (rect.y1 - rect.y0));
    check(f.fits && inside && fill > 0.8 && f.distance <= MAX_DIST, `${label}: ${e.name} framed (fill ${fill.toFixed(2)}, ${Math.round(f.distance)} m, lens x${f.wide.toFixed(2)})`);
  }
}
check(lensScale(1.8, 300) === 1 && Math.abs(lensScale(1.8, MAX_DIST) - 1.8) < 1e-9, "widened lens fades when zooming in");
areaLens.wide = 2;
areaLens.fov(MAX_DIST);
const q = areaLens.pick({ x: 100, y: 300 }, { w: 400, h: 800 });
check(Math.abs(q.x) < 1e-6 && Math.abs(q.y - 200) < 1e-6, "picking follows the widened lens");
areaLens.wide = 1;
check(areaLens.fov(MAX_DIST) === 0.78, "default lens untouched");

// Selection and clear
let flown = null;
const seen = [];
const ctl = createAreaController(entries, {
  heightAt, onChange: (e) => seen.push(e?.id ?? null), fly: (p) => { flown = p; },
  view: () => ({ w: 1280, h: 800, pose, rect: freeRect(1280, 800, views.desktop.panel) }),
});
check(!ctl.select("nowhere") && ctl.selected === null, "unknown area is ignored");
check(ctl.select("commons") && ctl.selected.name === "The Commons" && flown && ctl.outline.length > 20, "selecting an area builds its outline and flies there");
check(Math.abs(pathLength(ctl.outline.map(([x, , z]) => [x, z])) - pathLength(byId("commons").path)) < 0.5, "outline follows the whole boundary");
check(ctl.select("Fixture Walk") && ctl.selected.id === "test-path" && ctl.outline[0][0] === PLACE.line[0][0], "selecting a place by name");
check(ctl.clear() && !ctl.selected && !ctl.outline.length && !ctl.clear(), "clear removes the outline");
ctl.select("south");
check(!ctl.key("Enter") && ctl.key("Escape") && !ctl.selected, "Escape clears");
ctl.select("west");
check(!ctl.syncBuilding(-1) && ctl.syncBuilding(3) && !ctl.selected && !ctl.outline.length, "selecting a building clears");
check(seen.join() === "commons,test-path,,south,,west,", "change notifications");

if (process.argv.includes("--browser")) await browserCheck();

async function browserCheck() {
  const BASE = process.env.MAP_BASE || "http://127.0.0.1:8790/interactive-3d-villanova-map/";
  const SHOTS = process.env.SHOT_DIR;
  const live = doc.places?.length ? doc.places[0] : PLACE;
  const browser = await chromium.launch({ args: ["--ignore-gpu-blocklist", "--enable-webgl", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  const run = async (label, w, h, touch) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch });
    const page = await ctx.newPage();
    page.setDefaultTimeout(60000);
    page.on("pageerror", (e) => check(false, `${label}: page error ${e.message}`));
    if (!doc.places?.length) await page.route("**/data/areas.json", (r) => r.fulfill({ json: { ...doc, places: [PLACE] } }));
    await page.goto(`${BASE}?date=2026-06-17&time=13:00&quality=low&manual=1&weather=clear`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__vuAreas);
    const press = (sel) => (touch ? page.locator(sel).first().tap() : page.locator(sel).first().click());
    const tick = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const state = () => page.evaluate(() => ({ sel: window.__vuAreas.selected, dash: document.querySelector(".areas-dash")?.getAttribute("d") || "" }));
    const gone = async (why) => { await tick(); const s = await state(); check(!s.sel && !s.dash && !(await page.locator("#area-sheet").isVisible()), `${label}: ${why} clears`); };
    const snap = async (name) => {
      if (!SHOTS) return;
      await page.evaluate(() => window.__vuStep(0.03, { still: true }));
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${SHOTS}/${name}.jpg`, quality: 88 });
    };
    const openPanel = async () => { if (!touch && (await page.locator("#panel.collapsed").count())) await press("#drawer-tab"); };
    const search = async (text, id) => {
      await openPanel();
      await press("#search");
      await page.locator("#search").fill(text);
      await press(`#area-results [data-area="${id}"]`);
      await tick();
    };
    const framed = () => page.evaluate(() => {
      const P = document.getElementById("panel").getBoundingClientRect();
      const s = window.__vuAreas.screenPath();
      return s.length > 2 && s.every(([x, y]) => x >= 0 && x <= innerWidth && y >= 0 && y <= innerHeight && (x < P.left || y < P.top || x > P.right || y > P.bottom));
    });

    await page.evaluate((t) => window.__vuCameraPose(t ? 100 : 60, t ? 0 : 20, t ? 0.1 : 0.25, 1.15, 1400), touch);
    await tick();
    const shown = await page.locator(".area-label:not(.is-place):visible").count();
    check(shown >= 3, `${label}: ${shown} area labels when zoomed out`);
    if (!touch) await snap("fix8_areas_overview_after");

    await search("commons", "commons");
    let s = await state();
    check(s.sel === "commons" && s.dash.length > 50, `${label}: search selects The Commons and draws the outline`);
    check((await page.evaluate(() => getComputedStyle(document.querySelector(".areas-dash")).animationName)) === "areas-march", `${label}: outline is animated`);
    check((await page.locator(".area-bldg").count()) === 6 && !(await page.locator("#building-list").isVisible()), `${label}: sheet lists six halls`);
    await page.waitForTimeout(400);
    check(await framed(), `${label}: The Commons is framed clear of the panel`);
    await snap(touch ? "fix8_areas_phone_after" : "fix8_areas_selected_after");

    await press(".area-bldg >> text=Trinity Hall");
    await gone("choosing a listed hall");
    check((await page.textContent("#title")) === "Trinity Hall", `${label}: listed hall opens its details`);
    await page.keyboard.press("Escape");

    await search("south", "south");
    await press("#area-clear");
    await gone("Clear button");

    await search("main campus", "main");
    await page.waitForTimeout(400);
    check(await framed(), `${label}: Main Campus is framed clear of the panel`);
    await snap(`areas_${label}_main`);
    // Tap a large building through the (possibly widened) lens.
    const target = await page.evaluate((bs) => {
      const m = window.__vuViewProj, P = document.getElementById("panel").getBoundingClientRect();
      for (const b of bs) {
        const x = b.cx, y = b.ground[0] + b.height * 0.5, z = b.cz, k = m[3] * x + m[7] * y + m[11] * z + m[15];
        const sx = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / k * 0.5 + 0.5) * innerWidth, sy = (0.5 - ((m[1] * x + m[5] * y + m[9] * z + m[13]) / k) * 0.5) * innerHeight;
        if (sx > 20 && sy > 90 && sx < innerWidth - 70 && sy < innerHeight - 20 && (sx < P.left - 10 || sy < P.top - 10)) return { x: sx, y: sy, name: b.name };
      }
      return null;
    }, ["Finneran Pavilion", "Bartley Hall", "Drosdick Hall"].map((n) => B.find((b) => b.name === n)));
    if (target) {
      await (touch ? page.touchscreen.tap(target.x, target.y) : page.mouse.click(target.x, target.y));
      await gone(`tapping ${target.name} on the map`);
      check((await page.textContent("#title").catch(() => "")) === target.name, `${label}: tap picks ${target.name}`);
      await page.keyboard.press("Escape");
    }

    await search("west", "west");
    await page.keyboard.press("Escape");
    await gone("Escape");

    if (touch && !(await page.locator("#panel.collapsed").count())) await press("#sheet-toggle");
    await page.evaluate(() => window.__vuTickCameraMotion(performance.now() + 5000, 0.016));
    await page.evaluate(([x, z]) => window.__vuCameraPose(x, z, 0.35, 0.9, 400), live.label || live.line[0]);
    await tick();
    check(await page.locator(`.area-label[data-area="${live.id}"]`).waitFor({ timeout: 5000 }).then(() => true, () => false), `${label}: place label at mid zoom`);
    await search(live.name, live.id);
    s = await state();
    check(s.sel === live.id && s.dash && (await page.textContent("#area-title")) === live.name, `${label}: place selected and highlighted`);
    await page.waitForTimeout(400);
    check(await framed(), `${label}: place framed`);
    await snap(`areas_${label}_place`);
    if (live.route_to) {
      await press("#area-go");
      await gone("Go");
      check((await page.textContent("#title")) === "Where are you?", `${label}: Go starts directions`);
    }
    await ctx.close();
  };
  try {
    await run("desktop", 1280, 800, false);
    await run("phone", 390, 844, true);
  } finally {
    await browser.close();
  }
}

if (failures.length) {
  console.error(`${failures.length} area check(s) failed`);
  process.exit(1);
}
console.log("area tests passed");
