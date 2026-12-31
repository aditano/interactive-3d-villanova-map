/** Review-reshoot cameras for Tone PR #17 follow-up.
 *
 * Prefer __vuCameraPose over look(): targeting world origin (0,0) or steep
 * look()-derived pitches can flip the WebGL view (sky at bottom). Poses below
 * were binary-searched for upright sky-at-top frames that show the intended subject.
 */
import { launch, open, shot, OUT } from "./capture_lib.mjs";
import fs from "node:fs";
import path from "node:path";

fs.mkdirSync(OUT, { recursive: true });
const tag = process.argv[2] || "after";
const browser = await launch();
const page = await open(browser, { w: 1280, h: 720, quality: "full" });
const P = (n) => path.join(OUT, `${n}.png`);

async function pose(tx, tz, yaw, pitch, dist, fov = 40) {
  await page.evaluate(
    ([tx, tz, yaw, pitch, dist, fov]) => {
      window.__vuFov = fov;
      window.__vuCameraPose(tx, tz, yaw, pitch, dist);
    },
    [tx, tz, yaw, pitch, dist, fov],
  );
}

// --- Church: default SE 3/4 (avoid target 0,0 — flips the view) ---
await pose(15, 5, Math.atan2(25, 50), 0.28, 65, 40);
await shot(page, P(`tone_${tag}_church_se34`));

// --- Joint ~30 m up: church SE / tombstone field meeting ---
await pose(42, 26, Math.atan2(40, 35), 0.48, 42, 38);
await shot(page, P(`tone_${tag}_church_cem_joint`));

// --- Closer wall / hedge readout along cemetery west edge ---
await pose(40, 30, Math.atan2(12, 22), 0.22, 28, 40);
await shot(page, P(`tone_${tag}_church_cem_wall`));

// --- Bartley matched walkup (Villanovan 2025 head-on, closer) ---
const dx = 409.23, dz = 142.12;
const out = [-0.815, -0.58];
const yawB = Math.atan2(out[0], out[1]);
const distB = Math.hypot(out[0] * 16, out[1] * 16);
await pose(dx, dz, yawB, 0.12, distB, 40);
await shot(page, P(`tone_${tag}_bartley_walkup`));

// Slightly off-axis so cheek walls + full stair width read
await pose(dx, dz, yawB + 0.05, 0.06, distB * 1.05, 40);
await shot(page, P(`tone_${tag}_bartley_walkup_oblique`));

// --- Closer aerials: main quad / church walks + Commons ---
await page.evaluate(() => {
  window.__vuTopCamera = [-20, -35, 70, 55];
});
await page.evaluate(() => window.__vuStep(0.016, { still: true }));
await shot(page, P(`tone_${tag}_aerial_quad`));

await page.evaluate(() => {
  window.__vuTopCamera = [60, 155, 180, 220];
});
await page.evaluate(() => window.__vuStep(0.016, { still: true }));
await shot(page, P(`tone_${tag}_aerial_commons`));

await page.evaluate(() => {
  window.__vuTopCamera = [-10, -15, 60, 45];
});
await page.evaluate(() => window.__vuStep(0.016, { still: true }));
await shot(page, P(`tone_${tag}_aerial_church_walk`));
await page.evaluate(() => {
  delete window.__vuTopCamera;
});

await browser.close();
console.log("wrote", tag, "to", OUT);
