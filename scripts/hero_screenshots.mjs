/** Capture hero asset close-ups + side-by-side composites with reference photos. */
import { chromium } from "../.tools/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const BASE = process.env.MAP_BASE || "http://127.0.0.1:8790/interactive-3d-villanova-map/";
const OUT = "/opt/cursor/artifacts";
const REFS = path.join(OUT, "hero_refs");
fs.mkdirSync(OUT, { recursive: true });
const DATE = "2024-06-21";

async function waitMap(page) {
  await page.waitForFunction(
    () =>
      Array.isArray(window.__vuViewProj) &&
      window.__vuViewProj.length >= 16 &&
      window.__vuSun &&
      typeof window.__vuSelectByName === "function" &&
      typeof window.__vuCameraPose === "function",
    null,
    { timeout: 90000 },
  );
  await page.waitForTimeout(700);
}

async function gotoTime(page, hm) {
  await page.goto(`${BASE}?date=${DATE}&time=${hm}`, { waitUntil: "domcontentloaded", timeout: 90000 });
  await waitMap(page);
  await page.waitForFunction(
    (want) => window.__vuSun && window.__vuSun.ny === want && window.__vuSun.live === false,
    hm,
    { timeout: 20000 },
  );
  await page.evaluate(() => {
    const panel = document.getElementById("panel");
    if (panel) panel.style.opacity = "0.08";
    const tod = document.getElementById("tod-control");
    if (tod) tod.style.opacity = "0.35";
    const labels = document.getElementById("labels");
    if (labels) labels.style.opacity = "0.25";
  });
  await page.waitForTimeout(250);
}

async function pose(page, tx, tz, yaw, pitch, distance) {
  const ok = await page.evaluate(
    ({ tx, tz, yaw, pitch, distance }) => window.__vuCameraPose(tx, tz, yaw, pitch, distance),
    { tx, tz, yaw, pitch, distance },
  );
  if (!ok) console.warn("pose failed", tx, tz);
  await page.waitForTimeout(500);
}

async function shot(page, name) {
  const p = path.join(OUT, name);
  await page.screenshot({ path: p, type: "png" });
  console.log("wrote", name);
  return p;
}

function composite(leftPath, rightPath, outName, leftLabel, rightLabel) {
  const out = path.join(OUT, outName);
  const py = `
from PIL import Image, ImageDraw, ImageFont
import os
left=Image.open(${JSON.stringify(leftPath)}).convert("RGB")
right=Image.open(${JSON.stringify(rightPath)}).convert("RGB")
h=720
def fit(im,h):
  w=int(im.width*(h/im.height))
  return im.resize((w,h), Image.Resampling.LANCZOS)
L=fit(left,h); R=fit(right,h)
pad=16; gap=12; label_h=36
W=L.width+R.width+gap+pad*2
H=h+label_h+pad*2
canvas=Image.new("RGB",(W,H),(28,30,34))
canvas.paste(L,(pad,pad+label_h))
canvas.paste(R,(pad+L.width+gap,pad+label_h))
d=ImageDraw.Draw(canvas)
try:
  font=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 18)
except Exception:
  font=ImageFont.load_default()
d.text((pad,10), ${JSON.stringify(leftLabel)}, fill=(230,230,230), font=font)
d.text((pad+L.width+gap,10), ${JSON.stringify(rightLabel)}, fill=(230,230,230), font=font)
canvas.save(${JSON.stringify(out)}, quality=92)
print("composite", ${JSON.stringify(out)}, os.path.getsize(${JSON.stringify(out)}))
`;
  const r = spawnSync("python3", ["-c", py], { encoding: "utf8" });
  if (r.status !== 0) {
    console.error(r.stdout, r.stderr);
    throw new Error("composite failed " + outName);
  }
  console.log(r.stdout.trim());
}

const browser = await chromium.launch({
  headless: true,
  args: ["--ignore-gpu-blocklist", "--enable-webgl", "--use-gl=swiftshader"],
});

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await gotoTime(page, "13:03");

  // Hide chrome so geometry reads clearly (no amber selection wash).
  await page.evaluate(() => {
    const panel = document.getElementById("panel");
    if (panel) panel.style.display = "none";
    const tod = document.getElementById("tod-control");
    if (tod) tod.style.opacity = "0.3";
    const labels = document.getElementById("labels");
    if (labels) labels.style.opacity = "0.2";
  });

  // Keep selection cleared so amber highlight does not wash materials.
  await page.evaluate(() => window.__vuSelectByName("__none__"));

  // Church south front faces Lancaster (+Z). yaw=0 puts the eye on +Z looking −Z.
  console.log("church front");
  await pose(page, -0.3, 22.5, 0, 0.22, 48);
  const churchShot = await shot(page, "hero_church_front_raw.png");

  // Slight oblique for secondary church angle
  await pose(page, -1.6, -16.5, Math.PI - 0.42, 0.38, 98);
  await shot(page, "hero_church_oblique_raw.png");

  // Drosdick shots at dusk to match Lighting Practice gallery reference.
  await gotoTime(page, "19:45");
  await page.evaluate(() => {
    const panel = document.getElementById("panel");
    if (panel) panel.style.display = "none";
    const tod = document.getElementById("tod-control");
    if (tod) tod.style.opacity = "0.3";
    const labels = document.getElementById("labels");
    if (labels) labels.style.opacity = "0.15";
    window.__vuSelectByName("__none__");
  });

  // Local SE frame (~58.34°). Target slightly inside the SE facade so orbit
  // framing shows gallery / gable / chimneys (targeting the shell edge clips walls).
  const ang = (58.34 * Math.PI) / 180;
  const cu = Math.cos(ang);
  const su = Math.sin(ang);
  const cv = su; // SE outward
  const sv = -cu;
  const ox = -204.56;
  const oz = -75.29;
  const world = (u, v) => [ox + cu * u + cv * v, oz + su * u + sv * v];
  const yawSe = Math.atan2(cv, sv); // eye on SE, looking toward building
  const yawNw = Math.atan2(-cv, -sv);

  const [gx, gz] = world(0, 8);
  console.log("drosdick gallery SE", gx, gz, yawSe);
  await pose(page, gx, gz, yawSe, 0.4, 115);
  const drosSe = await shot(page, "hero_drosdick_se_raw.png");

  console.log("drosdick NW glass");
  const [nx, nz] = world(0, -6);
  await pose(page, nx, nz, yawNw, 0.38, 105);
  const drosNw = await shot(page, "hero_drosdick_nw_raw.png");

  console.log("drosdick entrance");
  const [gableX, gableZ] = world(-14, 10);
  await pose(page, gableX, gableZ, yawSe - 0.12, 0.34, 78);
  const drosEnt = await shot(page, "hero_drosdick_entrance_raw.png");

  // Side-by-side composites (3D left, reference right)
  composite(
    churchShot,
    path.join(REFS, "church_front_wikimedia.jpg"),
    "hero_church_front.png",
    "3D — St. Thomas south front",
    "Reference — Wikimedia Commons",
  );
  composite(
    path.join(OUT, "hero_church_oblique_raw.png"),
    path.join(REFS, "church_oblique.jpg"),
    "hero_church_oblique.png",
    "3D — church oblique",
    "Reference — Wikimedia Commons",
  );
  composite(
    drosSe,
    path.join(REFS, "drosdick_tlp_facade.jpg"),
    "hero_drosdick_gallery.png",
    "3D — Drosdick gallery facade",
    "Reference — The Lighting Practice",
  );
  composite(
    drosEnt,
    path.join(REFS, "drosdick_0_college-of-engineering.jpg"),
    "hero_drosdick_entrance.png",
    "3D — Drosdick gabled entrance",
    "Reference — High Concrete",
  );
  composite(
    drosNw,
    path.join(REFS, "drosdick_1_gothic-architecture.jpg.jpg"),
    "hero_drosdick_masonry.png",
    "3D — Drosdick masonry / glass side",
    "Reference — High Concrete",
  );

  console.log("done");
} finally {
  await browser.close();
}
