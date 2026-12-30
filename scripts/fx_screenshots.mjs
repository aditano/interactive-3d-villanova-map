#!/usr/bin/env node
/** Golden-hour before/after cinematic captures. */
import { chromium } from "../.tools/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.MAP_BASE || "http://127.0.0.1:8790/interactive-3d-villanova-map/";
const OUT = "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });

async function waitMap(page) {
  await page.waitForFunction(
    () => window.__vuViewProj && typeof window.__vuCameraLook === "function" && typeof window.__vuSelectByName === "function",
    null,
    { timeout: 90000 },
  );
  await page.waitForTimeout(900);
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

async function referenceCamera(page) {
  await page.evaluate(() => window.__vuSelectByName("St. Thomas of Villanova Church"));
  await page.waitForTimeout(500);
  const box = await page.evaluate(() => {
    const r = document.getElementById("view").getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
  const x = box.x + box.width * 0.42;
  const y = box.y + box.height * 0.42;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 130, y + 35, { steps: 8 });
  await page.mouse.up();
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -180);
  await page.waitForTimeout(700);
}

async function settle(page) {
  // SwiftShader frames are slow. Wait until a few frames have actually drawn
  // so the camera move is on screen before the capture.
  await page.evaluate(() => new Promise((resolve) => {
    let n = 0;
    const tick = () => {
      n += 1;
      if (n >= 4) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }));
}

async function churchStreet(page) {
  // Street level on the east side of the church, looking west-northwest into the
  // 19:55 sun so the spires, backlight, and god rays share the frame.
  await page.evaluate(() => window.__vuCameraLook(-0.3, 16, 8, 1.12, -0.10, 68));
  await settle(page);
}

async function shot(page, name) {
  const p = path.join(OUT, name);
  await page.screenshot({ path: p, type: "png", timeout: 120000 });
  console.log("wrote", name);
}

const browser = await chromium.launch({
  headless: true,
  args: ["--ignore-gpu-blocklist", "--enable-webgl", "--use-gl=swiftshader"],
});

try {
  for (const mode of [
    { cine: "0", tag: "before" },
    { cine: "1", tag: "after" },
  ]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.goto(`${BASE}?date=2026-06-21&time=19:55&cine=${mode.cine}`, {
      waitUntil: "domcontentloaded",
      timeout: 90000,
    });
    await waitMap(page);
    await hideChrome(page);
    await referenceCamera(page);
    await settle(page);
    await shot(page, `fx_${mode.tag}_reference_golden_v6.png`);
    await churchStreet(page);
    await shot(page, `fx_${mode.tag}_church_golden_v6.png`);
    await page.close();
  }

  const context = await browser.newContext({
    viewport: { width: 960, height: 540 },
    recordVideo: { dir: OUT, size: { width: 960, height: 540 } },
  });
  const page = await context.newPage();
  const opened = Date.now();
  await page.goto(`${BASE}?date=2026-06-21&time=19:55&cine=1`, {
    waitUntil: "domcontentloaded",
    timeout: 90000,
  });
  await waitMap(page);
  await hideChrome(page);
  // Start on the sun side of the church so the orbit shows golden backlight.
  await page.evaluate(() => window.__vuCameraLook(-0.3, 16, 8, 1.12, -0.10, 68));
  await settle(page);
  const orbitStart = (Date.now() - opened) / 1000;
  const box = await page.evaluate(() => {
    const r = document.getElementById("view").getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
  const x = box.x + box.width * 0.5;
  const y = box.y + box.height * 0.48;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 260, y - 10, { steps: 18 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  const video = page.video();
  await context.close();
  const src = await video.path();
  const raw = path.join(OUT, "fx_golden_orbit_raw_v7.webm");
  fs.renameSync(src, raw);
  const dest = path.join(OUT, "fx_golden_orbit_v7.webm");
  const { spawnSync } = await import("node:child_process");
  // Seek after -i so the cut starts on the framed church, not the loading
  // overview. SwiftShader makes the orbit drag long, so speed the clip up.
  const trim = spawnSync("ffmpeg", [
    "-y", "-i", raw, "-ss", String(Math.max(0, orbitStart - 0.15)),
    "-vf", "setpts=PTS/10", "-an", "-c:v", "libvpx", "-b:v", "1200k", dest,
  ], { encoding: "utf8" });
  if (trim.status !== 0) {
    console.warn(trim.stderr || "ffmpeg trim failed");
    fs.copyFileSync(raw, dest);
  }
  console.log("wrote", dest, "from", orbitStart.toFixed(1), "s");
} finally {
  await browser.close();
}
