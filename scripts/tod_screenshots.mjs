/** Capture dawn / noon / golden hour / night + phone lighting screenshots. */
import { chromium, devices } from "../.tools/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.MAP_BASE || "http://127.0.0.1:8790/interactive-3d-villanova-map/";
const OUT = "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });

async function waitMap(page) {
  await page.waitForFunction(
    () => Array.isArray(window.__vuViewProj) && window.__vuViewProj.length >= 16 && window.__vuSun,
    null,
    { timeout: 60000 },
  );
  await page.waitForTimeout(500);
}

// Fixed summer-solstice date so dawn / golden / night phases are unambiguous.
const DATE = "2024-06-21";

async function setTime(page, hm) {
  await page.goto(`${BASE}?date=${DATE}&time=${hm}`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await waitMap(page);
  await page.waitForFunction(
    (want) => window.__vuSun && window.__vuSun.ny === want && window.__vuSun.live === false,
    hm,
    { timeout: 15000 },
  );
  await page.waitForTimeout(400);
}

async function shot(page, name) {
  const p = path.join(OUT, name);
  await page.screenshot({ path: p, type: "png" });
  console.log("wrote", p, "sun=", await page.evaluate(() => window.__vuSun));
}

const browser = await chromium.launch({
  headless: true,
  args: ["--ignore-gpu-blocklist", "--enable-webgl", "--use-gl=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

// Villanova local ET on 2024-06-21: sunrise ~05:35, noon ~13:03, golden ~19:45, night.
for (const [hm, file] of [
  ["05:40", "lighting-dawn.png"],
  ["13:03", "lighting-noon.png"],
  ["19:45", "lighting-golden.png"],
  ["22:30", "lighting-night.png"],
]) {
  await setTime(page, hm);
  // Slight orbit for readable massing + shadows.
  await page.mouse.move(720, 420);
  await page.mouse.down();
  await page.mouse.move(860, 460, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  await shot(page, file);
}

const phone = devices["iPhone 13"] || devices["iPhone 12"] || devices["iPhone SE"];
const context = await browser.newContext({ ...phone, hasTouch: true });
const mobile = await context.newPage();
await setTime(mobile, "13:00");
await shot(mobile, "lighting-phone.png");
await context.close();
await browser.close();
console.log("done");
