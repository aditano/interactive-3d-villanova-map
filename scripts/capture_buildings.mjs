#!/usr/bin/env node
/** Before/after building accuracy shots: bldg_<slug>_{before,after}.png */
import fs from "node:fs";
import path from "node:path";
import { launch, open, setTime, setToggle, shot, OUT } from "./capture_lib.mjs";

const TAG = process.env.TAG || "after";
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY, "i") : null;
const QUALITY = process.env.QUALITY || "phone";

const VIEWS = [
  ["falvey", "Falvey Memorial Library", [111, 40, -90], [111, 8, -142], 0.9],
  ["old_falvey", "Old Falvey Library", [40, 35, -130], [78, 8, -155], 0.95],
  ["connelly", "Connelly Center", [275, 35, 70], [275, 6, 26], 0.95],
  ["bartley", "Bartley Hall", [360, 40, 180], [408, 8, 156], 1.0],
  ["mendel", "Mendel Science Center", [40, 28, -160], [40, 8, -222], 0.95],
  ["tolentine", "Tolentine Hall", [-100, 35, -40], [-135, 8, -77], 0.95],
  ["corr", "Corr Hall", [130, 30, -20], [162, 7, -53], 0.95],
  ["vasey", "Vasey Hall", [250, 30, 110], [270, 7, 85], 0.95],
  ["dougherty", "Dougherty Hall", [160, 30, 100], [180, 7, 67], 0.95],
  ["alumni", "Alumni Hall", [30, 28, -20], [54, 7, -46], 0.9],
  ["farley", "Farley Hall", [-40, 25, -430], [-11, 6, -465], 0.95],
  ["commons_n", "The Commons (McGuinn", [50, 40, 250], [49, 7, 200], 1.0],
  ["commons_s", "The Commons (Dobbin", [186, 40, 300], [186, 7, 254], 1.0],
  ["maggitti", "Vic Maggitti Hall", [220, 35, -20], [252, 11, -59], 0.95],
  ["davis", "Davis Center", [520, 40, 180], [564, 8, 162], 1.05],
  ["finneran", "Finneran Pavilion", [500, 45, 250], [555, 11, 226], 1.05],
  ["scarpa", "John F. Scarpa Hall", [300, 35, -280], [340, 8, -316], 1.0],
  ["garey", "Garey Hall", [270, 30, -370], [298, 8, -401], 0.95],
  ["mullen", "Mullen Center", [320, 40, 360], [355, 9, 319], 1.0],
  ["oreo", "Connelly Center", [200, 22, 50], [200, 2, 17], 0.85],
];

const browser = await launch();
const page = await open(browser, { w: 960, h: 640, time: "13:10", quality: QUALITY });
await setToggle(page, "sim-toggle", false);
await setTime(page, "13:10");
fs.mkdirSync(OUT, { recursive: true });

for (const [slug, name, eye, at, fov] of VIEWS) {
  if (ONLY && !ONLY.test(slug) && !ONLY.test(name)) continue;
  await page.evaluate(([eye, at, fov]) => {
    const g = window.__vuHeightAt;
    window.__vuFreeCamera = [[eye[0], g(eye[0], eye[2]) + eye[1], eye[2]], [at[0], g(at[0], at[2]) + at[1], at[2]], fov];
  }, [eye, at, fov]);
  if (name && !/oreo/i.test(slug)) {
    await page.evaluate((n) => window.__vuSelectByName?.(n), name).catch(() => {});
  }
  await page.waitForTimeout(200);
  const file = path.join(OUT, `bldg_${slug}_${TAG}.png`);
  await shot(page, file, { still: true, noDof: true });
  console.log(path.basename(file));
}
await browser.close();
