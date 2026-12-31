/** Review-reshoot cameras for Tone PR #17 follow-up.
 *
 * Bartley plaza walkup uses __vuFreeCamera (absolute eye/target, FOV in radians).
 * CameraPose clamps distance ≥16 m / pitch ≥0.12 and always targets y=0; setting
 * __vuFov to degrees-as-radians (e.g. 40) also breaks close facade framing.
 * Church / aerial shots keep CameraPose (longer range, upright).
 */
import { launch, open, shot, OUT } from "./capture_lib.mjs";
import fs from "node:fs";
import path from "node:path";

fs.mkdirSync(OUT, { recursive: true });
const tag = process.argv[2] || "after";
const browser = await launch();
const page = await open(browser, { w: 1280, h: 720, quality: "full" });
const P = (n) => path.join(OUT, `${n}.png`);

async function pose(tx, tz, yaw, pitch, dist, fovDeg = 40) {
  await page.evaluate(
    ([tx, tz, yaw, pitch, dist, fovDeg]) => {
      window.__vuFreeCamera = null;
      // Blood orbit path uses areaLens FOV when __vuFov is 0/falsy; don't pass degrees.
      window.__vuFov = 0;
      window.__vuCameraPose(tx, tz, yaw, pitch, dist);
    },
    [tx, tz, yaw, pitch, dist, fovDeg],
  );
}

/** Absolute eye/target; FOV in radians. Heights are metres above terrain. */
async function freeLook(eyeXZ, eyeH, atXZ, atH, fovDeg = 42) {
  await page.evaluate(
    ([eyeXZ, eyeH, atXZ, atH, fovDeg]) => {
      const hE = window.__vuHeightAt(eyeXZ[0], eyeXZ[1]);
      const hT = window.__vuHeightAt(atXZ[0], atXZ[1]);
      const eye = [eyeXZ[0], hE + eyeH, eyeXZ[1]];
      const at = [atXZ[0], hT + atH, atXZ[1]];
      window.__vuFreeCamera = [eye, at, (fovDeg * Math.PI) / 180];
    },
    [eyeXZ, eyeH, atXZ, atH, fovDeg],
  );
}

// --- Church: default SE 3/4 ---
await pose(15, 5, Math.atan2(25, 50), 0.28, 65);
await shot(page, P(`tone_${tag}_church_se34`));

// --- Joint ~30 m up: church SE / tombstone field meeting ---
await pose(42, 26, Math.atan2(40, 35), 0.48, 42);
await shot(page, P(`tone_${tag}_church_cem_joint`));

// --- Closer fence readout along cemetery west edge (eye-height along walk) ---
await freeLook([36.5, 34.0], 1.7, [48.0, 24.0], 1.1, 40);
await shot(page, P(`tone_${tag}_church_cem_wall`));

// --- Bartley matched walkup (Villanovan 2025: on plaza, facing door) ---
const dx = 409.23, dz = 142.12;
const out = [-0.799, -0.601]; // matches bake bartley_frame out
const eyeDist = 13.0;
await freeLook(
  [dx + out[0] * eyeDist, dz + out[1] * eyeDist],
  1.7,
  [dx, dz],
  3.4,
  42,
);
await shot(page, P(`tone_${tag}_bartley_walkup`));

// Slightly off-axis so cheek walls + stair width read
await freeLook(
  [dx + out[0] * 12.5 + 3.0, dz + out[1] * 12.5 + 2.0],
  1.75,
  [dx, dz],
  3.1,
  42,
);
await shot(page, P(`tone_${tag}_bartley_walkup_oblique`));

// Visibility check from ~25 m
await freeLook(
  [dx + out[0] * 25, dz + out[1] * 25],
  1.7,
  [dx, dz],
  2.8,
  40,
);
await shot(page, P(`tone_${tag}_bartley_walkup_25m`));

// --- Bartley SW facade 3/4 aerial (windows beside entry must read) ---
await freeLook(
  [dx + out[0] * 28 + 18, dz + out[1] * 28 - 8],
  22,
  [dx, dz + 6],
  6,
  48,
);
await shot(page, P(`tone_${tag}_bartley_facade_34`));

// --- Bartley NE long wall + SW curve together (outside-wall window guard) ---
await freeLook([470, 190], 32, [410, 145], 5, 50);
await shot(page, P(`tone_${tag}_bartley_ne_curve_34`));

// Clear free camera before top aerials
await page.evaluate(() => {
  window.__vuFreeCamera = null;
});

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
