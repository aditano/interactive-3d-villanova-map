#!/usr/bin/env node
import { chromium } from "../.tools/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const BASE = process.env.MAP_BASE || "http://127.0.0.1:8790/interactive-3d-villanova-map/";
const OUT = "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });

async function waitMap(page) {
  await page.waitForFunction(
    () => window.__vuViewProj && typeof window.__vuCameraLook === "function",
    null,
    { timeout: 90000 },
  );
  await page.waitForTimeout(800);
}

async function pose(page, tx, tz, yaw, pitch, distance) {
  await page.evaluate(
    ({ tx, tz, yaw, pitch, distance }) => window.__vuCameraPose(tx, tz, yaw, pitch, distance),
    { tx, tz, yaw, pitch, distance },
  );
  await page.waitForTimeout(450);
}

async function look(page, tx, ty, tz, yaw, pitch, distance) {
  await page.evaluate(
    ({ tx, ty, tz, yaw, pitch, distance }) => window.__vuCameraLook(tx, ty, tz, yaw, pitch, distance),
    { tx, ty, tz, yaw, pitch, distance },
  );
  await page.waitForTimeout(450);
}

function compositeChurch() {
  const ref = "/opt/cursor/artifacts/hero_refs/church_front_wikimedia.jpg";
  const raw = path.join(OUT, "sim_church_front_raw.png");
  const out = path.join(OUT, "sim_church_front.png");
  const py = `
from PIL import Image, ImageDraw, ImageFont
left = Image.open(${JSON.stringify(ref)}).convert("RGB")
right = Image.open(${JSON.stringify(raw)}).convert("RGB")
h = 780
def fit(im, h):
    w = int(im.width * (h / im.height))
    return im.resize((w, h), Image.Resampling.LANCZOS)
L, R = fit(left, h), fit(right, h)
pad, gap, label_h = 16, 12, 36
canvas = Image.new("RGB", (L.width + R.width + gap + pad * 2, h + label_h + pad * 2), (28, 30, 34))
canvas.paste(L, (pad, pad + label_h))
canvas.paste(R, (pad + L.width + gap, pad + label_h))
draw = ImageDraw.Draw(canvas)
try:
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 18)
except Exception:
    font = ImageFont.load_default()
draw.text((pad, 10), "Reference: south front toward Lancaster", fill=(230, 230, 230), font=font)
draw.text((pad + L.width + gap, 10), "Model: street-level south front", fill=(230, 230, 230), font=font)
canvas.save(${JSON.stringify(out)})
print("composite", ${JSON.stringify(out)})
`;
  const r = spawnSync("python3", ["-c", py], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(r.stderr || "church composite failed");
  console.log(r.stdout.trim());
}

async function hideChrome(page) {
  await page.evaluate(() => {
    for (const id of ["panel", "tod-control", "sim-control", "labels"]) {
      const el = document.getElementById(id);
      if (el) el.style.display = "none";
    }
    const top = document.querySelector(".top");
    if (top) top.style.display = "none";
    const foot = document.querySelector(".foot");
    if (foot) foot.style.display = "none";
  });
}

const browser = await chromium.launch({
  args: ["--ignore-gpu-blocklist", "--enable-webgl", "--use-gl=swiftshader"],
});

try {
  const desk = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await desk.goto(`${BASE}?date=2024-06-21&time=13:03`, { waitUntil: "domcontentloaded", timeout: 90000 });
  await waitMap(desk);
  await desk.screenshot({ path: path.join(OUT, "sim_fullscreen_desktop.png") });

  await hideChrome(desk);
  // Street-level south front from the Lancaster approach, looking up so both spires fit.
  await look(desk, -0.3, 16.0, 18.5, 0.02, -0.26, 62);
  await desk.screenshot({ path: path.join(OUT, "sim_church_front_raw.png") });
  compositeChurch();

  // Southwest of Maggitti, looking toward the Riley Ellipse entrance face.
  await look(desk, 236, 12, -42, -0.85, 0.08, 78);
  await desk.screenshot({ path: path.join(OUT, "sim_maggitti.png") });

  // Side three-quarter so the black disk, both openings, and the white sails read.
  await look(desk, 200.1, 2.6, 17.0, Math.PI / 2 - 0.55, 0.04, 10.4);
  await desk.screenshot({ path: path.join(OUT, "sim_oreo_v2.png") });

  await desk.waitForFunction(
    () => window.__vuSimDebug && window.__vuSimDebug.dwell > 0.6 && window.__vuSimDebug.stopD < 6.5,
    null,
    { timeout: 90000 },
  );
  const stopped = await desk.evaluate(() => window.__vuSimDebug);
  console.log("shuttle stop", stopped.stopName, stopped.stopD, stopped.bus, stopped.stopMark);
  const busYaw = stopped.bus.yaw;
  await look(desk, stopped.bus.x, 1.8, stopped.bus.z, busYaw + 0.7, 0.12, 26);
  await desk.screenshot({ path: path.join(OUT, "sim_shuttle_stop.png") });

  await desk.waitForFunction(
    () => window.__vuSimDebug?.car && window.__vuSimDebug.car.d < 40,
    null,
    { timeout: 30000 },
  );
  const car = await desk.evaluate(() => window.__vuSimDebug.car);
  console.log("lancaster car", car);
  await look(desk, car.x, 2.2, car.z, car.yaw + Math.PI, 0.1, 28);
  await desk.waitForTimeout(250);
  await desk.screenshot({ path: path.join(OUT, "sim_lancaster_traffic.png") });

  await desk.waitForFunction(
    () => (window.__vuSimDebug?.quadPeds || 0) >= 3,
    null,
    { timeout: 20000 },
  ).catch(() => {});
  const pedInfo = await desk.evaluate(() => window.__vuSimDebug);
  console.log("quad peds", pedInfo.quadPeds, pedInfo.ped);
  const px = pedInfo.ped?.x ?? 88;
  const pz = pedInfo.ped?.z ?? 50;
  await look(desk, px, 1.2, pz, 0.35, 0.08, 16);
  await desk.waitForTimeout(300);
  await desk.screenshot({ path: path.join(OUT, "sim_pedestrians_quad.png") });
  await desk.close();

  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  await phone.goto(`${BASE}?date=2024-06-21&time=13:03`, { waitUntil: "domcontentloaded", timeout: 90000 });
  await waitMap(phone);
  await phone.screenshot({ path: path.join(OUT, "sim_fullscreen_phone.png") });
  await phone.close();

  const videoDir = "/tmp/sim-video";
  fs.mkdirSync(videoDir, { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: videoDir, size: { width: 1280, height: 720 } },
  });
  const rec = await context.newPage();
  await rec.goto(`${BASE}?date=2024-06-21&time=12:20`, { waitUntil: "domcontentloaded", timeout: 90000 });
  await waitMap(rec);
  await look(rec, 8, 2.4, 120, 1.35, 0.12, 36);
  await rec.waitForTimeout(9000);
  const vid = await rec.video().path();
  await context.close();
  fs.copyFileSync(vid, path.join(OUT, "sim_simulation.webm"));
  console.log("screenshots and recording written");
} finally {
  await browser.close();
}
