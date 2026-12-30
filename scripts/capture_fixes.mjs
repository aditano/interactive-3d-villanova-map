#!/usr/bin/env node
/** fix_ comparisons: Drosdick and church fronts, Mendel Field, Lancaster bridge. */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { launch, open, setTime, setToggle, shot, pair, OUT } from "./capture_lib.mjs";

const REFS = process.env.SITE_REFS || "/opt/cursor/artifacts/refs";
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
const SCALE = Number(process.env.SCALE || 1);
const RAW = process.env.RAW_DIR || fs.mkdtempSync("/tmp/fix-raw-");
fs.mkdirSync(RAW, { recursive: true });
const META = new URL("../refs/", import.meta.url).pathname;

const FRAMES = { drosdick: [-204.56, -75.29, 58.34], church: [0, 0, 13.56] };
const world = (site, u, v) => {
  const [ox, oz, d] = FRAMES[site], a = (d * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [ox + u * c + v * s, oz + u * s - v * c];
};

// [name, site, ref, eye [u, v, h], target [u, v, h], vertical fov, time, aspect]
const VIEWS = [
  ["drosdick_1", "drosdick", "drosdick/photo_1.jpg", [69.8, 55, 1.5], [34.2, 6.9, 8.4], 0.64, "10:30", 1.83],
  ["drosdick_2", "drosdick", "drosdick/photo_2.jpg", [61, 66, 1.6], [38, 8, 13], 0.8, "10:30", 1.47],
  ["drosdick_3", "drosdick", "drosdick/photo_3.jpg", [30, 41, 1.6], [27.5, 10, 8.5], 1.2, "10:30", 1.5],
  ["drosdick_4", "drosdick", "drosdick/photo_4.jpg", [68, -49, 1.6], [50, -27, 10], 1.0, "15:30", 1.5],
  ["drosdick_5", "drosdick", "drosdick/photo_5.jpg", [65.5, 1, 1.6], [51, 4, 7], 1.15, "14:30", 1.5],
  ["drosdick_6", "drosdick", "drosdick/photo_6.jpg", [53, 25, 1.6], [39, 13, 10.5], 1.2, "10:30", 1.5],
  ["church_1", "church", "church/photo_1.jpg", [-1.6, -64, 1.6], [-1.6, -21, 20], 1.05, "14:00", 1.5],
  ["church_2", "church", "church/photo_2.jpg", [0.2, -86, 1.7], [8, -21, 14], 0.95, "19:50", 1.5],
  ["church_3", "church", "church/photo_3.jpg", [29, -52, 1.6], [2, -14, 20], 1.15, "14:00", 1.13],
  ["church_5", "church", "church/photo_5.jpg", [-34, -64, 1.6], [-14, -21, 28], 1.2, "15:30", 0.75],
  ["church_7", "church", "church/photo_7.jpg", [10, -113, 1.6], [-4, -21, 17], 0.85, "14:00", 1.33],
  ["verify_bridge_from_road", "church", "bridge/bridge_bowman_04.jpg", [30, -122, 1.8], [0, -111, 6.5], 0.68, "13:00", 2.2],
  ["bridge_south", "church", "bridge/bridge_bowman_06.jpg", [12.5, -196, 1.6], [4, -160, 8], 0.95, "15:00", 1.52],
];

async function cam(page, site, eye, at, fov, walk = false) {
  const e = world(site, eye[0], eye[1]), t = world(site, at[0], at[1]);
  await page.evaluate(([e, t, eh, th, fov, walk]) => {
    const g = walk ? window.__vuWalkHeightAt : window.__vuHeightAt;
    window.__vuFreeCamera = [[e[0], g(...e) + eh, e[1]], [t[0], window.__vuHeightAt(...t) + th, t[1]], fov];
  }, [e, t, eye[2], at[2], fov, walk]);
}

const size = (page, aspect, h = 640) => page.setViewportSize({ width: Math.round(h * aspect * SCALE), height: Math.round(h * SCALE) });
const want = (n) => !ONLY || ONLY.test(n);
const grab = (page, n) => shot(page, path.join(RAW, `${n}.png`), { still: true, noDof: true });

const browser = await launch();
const page = await open(browser, { w: 960, h: 640, time: "13:00", quality: process.env.QUALITY || "full" });
await setToggle(page, "sim-toggle", false);

for (const [name, site, ref, eye, at, fov, time, aspect] of VIEWS) {
  if (!want(name)) continue;
  await size(page, aspect);
  await setTime(page, time);
  await cam(page, site, eye, at, fov, name === "church_2");
  const raw = await grab(page, name);
  if (!process.env.RAW_ONLY) pair(`fix_${name === "drosdick_1" ? "walk_drosdick" : name}`, path.join(REFS, ref), raw, "Reference photo", "3D model");
}

if (want("main_quad")) {
  await size(page, 16 / 9, 720);
  await setTime(page, "13:10");
  await page.evaluate(() => {
    const g = window.__vuHeightAt;
    window.__vuFreeCamera = [[40, g(40, -70) + 22, -70], [5, g(5, -150) + 1, -150], 0.9];
  });
  fs.copyFileSync(await grab(page, "main_quad"), path.join(OUT, "fix_props_main_quad.png"));
  await page.evaluate(() => {
    const g = window.__vuHeightAt;
    window.__vuFreeCamera = [[-2, g(-2, -144) + 1.6, -144], [0, g(0, -152) + 0.5, -152], 0.8];
  });
  fs.copyFileSync(await grab(page, "chairs"), path.join(OUT, "fix_mendel_chairs.png"));
}

for (const site of ["drosdick", "church"]) {
  if (!want(`${site}_top`)) continue;
  const m = JSON.parse(fs.readFileSync(path.join(META, site, "aerial.json"), "utf8"));
  const W = m.u1 - m.u0, H = m.v1 - m.v0, cu = (m.u0 + m.u1) / 2, cv = (m.v0 + m.v1) / 2;
  await page.setViewportSize({ width: W * 5, height: H * 5 });
  await setTime(page, "13:00");
  // High, narrow view so the render lines up with the aerial.
  const c = world(site, cu, cv), e = world(site, cu, cv - 0.5), D = 700;
  await page.evaluate(([c, e, D, fov]) => {
    const y = window.__vuHeightAt(...c);
    window.__vuFreeCamera = [[e[0], y + D, e[1]], [c[0], y, c[1]], fov];
  }, [c, e, D, 2 * Math.atan(H / 2 / D)]);
  const raw = await shot(page, path.join(RAW, `${site}_top.png`), { still: true, noDof: true, noFog: true });
  execFileSync("python3", [new URL("./overlay_site.py", import.meta.url).pathname, site, path.join(REFS, site, "aerial.jpg"), raw, path.join(OUT, `fix_${site}_overlay.jpg`)]);
  console.log(`fix_${site}_overlay.jpg`);
}
await browser.close();
