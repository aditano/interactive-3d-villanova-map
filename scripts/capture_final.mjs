#!/usr/bin/env node
/**
 * Deterministic capture of the style_, hero_, sim_ and fx_ sets.
 * Usage: node scripts/capture_final.mjs [style|hero|sim|fx|orbit|depart ...]
 * Reference photos for the side-by-side composites are read from REF_DIR.
 */
import fs from "node:fs";
import path from "node:path";
import { launch, open, setTime, setToggle, look, shot, pair, record, CHURCH, DROSDICK, MAGGITTI, REF_CAM, REFS } from "./capture_lib.mjs";

const GOLDEN = "19:55";
const STILL = { still: true, noDof: true };
const RAW = fs.mkdtempSync("/tmp/raw-");
const raw = (n) => path.join(RAW, `${n}.png`);

const pose = (page, cam) => page.evaluate((c) => { window.__vuFov = 0; window.__vuCameraLook(...c); }, cam);
const select = (page, name) => page.evaluate((n) => window.__vuSelectByName(n), name);
const advance = (page, s) => page.evaluate((s) => { for (let t = 0; t < s; t += 0.1) window.__vuAdvance(0.1); }, s);
const debug = (page) => page.evaluate(() => { window.__vuAdvance(0); return window.__vuSimDebug; });
const size = (page, width, height) => page.setViewportSize({ width, height }).then(() => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))));

/** Eye offset from an actor: `ahead` metres along its heading, `right` to its right. */
const rel = (a, ahead, right, y) => [a.x + Math.sin(a.yaw) * ahead - Math.cos(a.yaw) * right, y, a.z + Math.cos(a.yaw) * ahead + Math.sin(a.yaw) * right];

const CAMS = {
  church: [CHURCH(-1.6, -80, 5.5), CHURCH(-1.6, -21, 21.5), 0.84],
  drosFront: [DROSDICK(58, 38, 3.5), DROSDICK(27, 8, 10), 1.0],
  drosSide: [DROSDICK(72, 16, 3), DROSDICK(54, -8, 8), 1.1],
  drosRear: [DROSDICK(10, -76, 12), DROSDICK(10, -43, 8), 1.05],
  maggitti: [MAGGITTI(24, -72, 6), MAGGITTI(26, 0, 15), 0.8],
  oreo: [[200.8, 2.2, 26], [200.09, 2.0, 17], 0.75],
  golden: [[42, 3, 92], [-10, 17, 14], 0.85],
};
const cam = (page, k) => look(page, ...CAMS[k]);

function composite(out, render, ref, label) {
  const file = path.join(REFS, ref);
  if (!fs.existsSync(file)) { console.warn("missing reference", file); return; }
  pair(out, render, file, `3D model: ${label}`, "Reference photo");
}

async function style(b) {
  const p = await open(b, { time: "13:00" });
  await pose(p, REF_CAM);
  await shot(p, "style_midday_reference", STILL);
  await pose(p, [60, 0, 0, 0.2, 0.75, 1400]);
  await shot(p, "style_overview", STILL);
  await pose(p, [130, 0, 480, 0.4, 0.6, 320]);
  await shot(p, "style_south_campus", STILL);
  await pose(p, [-150, 0, -760, 0.3, 0.6, 320]);
  await shot(p, "style_west_campus", STILL);
  await select(p, "Tolentine Hall");
  await pose(p, [-120, 0, -80, 0.3, 0.6, 260]);
  await shot(p, "style_selected_building", STILL);
  await select(p, "");
  await setTime(p, "20:40");
  await pose(p, REF_CAM);
  await shot(p, "style_dusk", STILL);
  await setTime(p, "22:30");
  await select(p, "Mendel Science Center");
  await pose(p, [40, 0, -200, 0.3, 0.6, 300]);
  await shot(p, "style_night", STILL);
  await p.close();
  const m = await open(b, { time: "13:00", w: 390, h: 844, quality: "phone", ui: true, mobile: true });
  await select(m, "Tolentine Hall");
  await shot(m, "style_phone", STILL);
  await m.close();
}

async function hero(b) {
  const p = await open(b, { time: "13:00", w: 720, h: 1080 });
  await cam(p, "church");
  composite("hero_church_front", await shot(p, raw("church"), STILL), "church_front_wikimedia.jpg", "church front");
  await size(p, 1280, 720);
  await setTime(p, "10:00");
  await cam(p, "drosFront");
  composite("hero_drosdick_front", await shot(p, raw("front"), STILL), "drosdick_0_college-of-engineering.jpg", "Drosdick entrance front");
  await setTime(p, "14:30");
  await cam(p, "drosSide");
  composite("hero_drosdick_side", await shot(p, raw("side"), STILL), "drosdick_1_gothic-architecture.jpg.jpg", "Drosdick side wing");
  await size(p, 1440, 640);
  await setTime(p, "16:00");
  await cam(p, "drosRear");
  composite("hero_drosdick_rear", await shot(p, raw("rear"), STILL), "drosdick_5_image.jpg", "Drosdick rear");
  await p.close();
}

async function sim(b) {
  const m = await open(b, { time: "12:21", w: 390, h: 844, quality: "phone", ui: true, mobile: true });
  await shot(m, "sim_fullscreen_phone", STILL);
  await m.close();
  const d = await open(b, { time: "12:21", ui: true });
  await shot(d, "sim_fullscreen_desktop", STILL);
  const { bus } = await debug(d);
  await look(d, rel(bus, 18, 9, 6), rel(bus, 0, -5, 1.5), 0.8);
  await shot(d, "sim_shuttle_stop", STILL);
  await d.close();

  const p = await open(b, { time: "12:21" });
  const { car } = await debug(p);
  await look(p, rel(car, -22, -9, 7), rel(car, 40, 2, 0), 0.6);
  await shot(p, "sim_lancaster_traffic", STILL);
  await look(p, [30, 7, -112], [50, 1, -150], 0.85);
  await shot(p, "sim_pedestrians_quad", STILL);
  await setTime(p, "14:00");
  await cam(p, "maggitti");
  await shot(p, "sim_maggitti", STILL);
  await cam(p, "oreo");
  await shot(p, "sim_oreo", STILL);
  await size(p, 720, 1080);
  await cam(p, "church");
  composite("sim_church_front", await shot(p, raw("church2"), STILL), "church_front_alt.jpg", "church front");
  await p.close();
}

async function fx(b) {
  const p = await open(b, { time: GOLDEN });
  for (const [name, set] of [["reference", () => pose(p, REF_CAM)], ["church", () => cam(p, "golden")]]) {
    await set();
    await setToggle(p, "cine-toggle", false);
    await shot(p, `fx_before_${name}`, STILL);
    await setToggle(p, "cine-toggle", true);
    await shot(p, `fx_after_${name}`, STILL);
  }
  await setToggle(p, "rain-toggle", true);
  await look(p, [24, 4, 62], [8, 8, 18], 0.9);
  await shot(p, "fx_after_rain", STILL);
  await p.close();
}

async function orbitVideo(b) {
  const p = await open(b, { time: GOLDEN, w: 640, h: 360 });
  const orbit = (t) => pose(p, [0, 12, 0, -0.2 + t * 1.2, 0.22, 150]);
  await orbit(0);
  await p.evaluate(() => window.__vuStep(0.05, { still: true }));
  await record(p, "fx_golden_orbit", 48, 12, orbit);
  await p.close();
}

async function simVideo(b) {
  const s = await open(b, { time: "12:21", w: 640, h: 360 });
  const { bus } = await debug(s);
  await advance(s, 5);
  await look(s, rel(bus, 30, 14, 12), rel(bus, 12, 0, 1), 0.9);
  await record(s, "sim_shuttle_departs", 40, 10, () => {});
  await s.close();
}

const sets = { style, hero, sim, fx, orbit: orbitVideo, depart: simVideo };
const want = process.argv.slice(2);
const browser = await launch();
try {
  for (const k of want.length ? want : Object.keys(sets)) await sets[k](browser);
} finally {
  await browser.close();
}
