import { launch, open, look, shot, pair, CHURCH, OUT } from "./capture_lib.mjs";
import fs from "node:fs";
import path from "node:path";
fs.mkdirSync(OUT, { recursive: true });
const tag = process.argv[2] || "before";
const browser = await launch();
const page = await open(browser, { w: 1280, h: 720, quality: "full" });
// Default church view (front)
await look(page, CHURCH(0, -70, 1.7), CHURCH(0, -22, 8));
await shot(page, `tone_${tag}_church_default`);
// Closer church-cemetery patch (SE of facade / down-right)
await look(page, CHURCH(28, -35, 2.0), CHURCH(35, -5, 1.0));
await shot(page, `tone_${tag}_church_cem_close`);
// Slightly wider SE
await look(page, CHURCH(40, -45, 8), CHURCH(40, 10, 0));
await shot(page, `tone_${tag}_church_cem_oblique`);
// Bartley front stairs: door at (409.23, 142.12), outward (−0.815, −0.580).
const bartleyDoor = [409.23, 1.7, 142.12];
const bartleyOut = [-0.815, -0.58];
await look(
  page,
  [bartleyDoor[0] + bartleyOut[0] * 16, 2.4, bartleyDoor[2] + bartleyOut[1] * 16],
  bartleyDoor,
  50,
);
await shot(page, `tone_${tag}_bartley_front`);
await look(
  page,
  [bartleyDoor[0] + bartleyOut[0] * 12 + 6, 3.5, bartleyDoor[2] + bartleyOut[1] * 12 + 4],
  [409.23, 1.0, 142.12],
  45,
);
await shot(page, `tone_${tag}_bartley_steps_close`);
// Aerial main campus paths
await page.evaluate(() => { window.__vuTopCamera = [-80, -220, 480, 280]; });
await page.evaluate(() => window.__vuStep(0.016,{still:true}));
await shot(page, `tone_${tag}_aerial_paths`);
await page.evaluate(() => { delete window.__vuTopCamera; });
await browser.close();
console.log("wrote", tag, "to", OUT);
