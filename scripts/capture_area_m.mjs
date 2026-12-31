/** Area M before/after cameras matching Tone framing (refs 19/20).
 *
 * Top-down aerial over the academic core (Lancaster→rail, church→Bartley),
 * plus street-level near the Oreo / Riley Ellipse.
 */
import { launch, open, shot, OUT } from "./capture_lib.mjs";
import fs from "node:fs";
import path from "node:path";

fs.mkdirSync(OUT, { recursive: true });
const tag = process.argv[2] || "after";
const browser = await launch();
const page = await open(browser, { w: 1600, h: 900, quality: "full" });
const P = (n) => path.join(OUT, `${n}.png`);

async function pose(tx, tz, yaw, pitch, dist) {
  await page.evaluate(
    ([tx, tz, yaw, pitch, dist]) => {
      window.__vuFreeCamera = null;
      window.__vuFov = 0;
      window.__vuCameraPose(tx, tz, yaw, pitch, dist);
    },
    [tx, tz, yaw, pitch, dist],
  );
}

async function freeLook(eyeXZ, eyeH, atXZ, atH, fovDeg = 48) {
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

// Tone 19 framing: high aerial looking northish over Oreo / Maggitti / Connelly / church.
// Core centroid ~ (180, 20); pitch steep for top-down.
await pose(180, 10, Math.atan2(-10, 40), 0.92, 320);
await shot(page, P(`area_m_${tag}_aerial_core`));

// Slightly lower oblique matching Google aerial 20 orientation (looking west-northwest).
await pose(220, 40, Math.atan2(-80, -40), 0.72, 280);
await shot(page, P(`area_m_${tag}_aerial_oblique`));

// Street level on the west side of the Oreo ring (cx≈199, cz≈−20).
await freeLook([172, 0], 1.75, [210, -30], 0.2, 55);
await shot(page, P(`area_m_${tag}_oreo_street`));

// Church plaza / Tolentine brick loops from street height.
await freeLook([-40, 20], 1.8, [-20, -40], 0.3, 50);
await shot(page, P(`area_m_${tag}_church_street`));

await browser.close();
console.log(`Area M captures written under ${OUT} (tag=${tag})`);
