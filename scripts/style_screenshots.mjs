/** Capture Textured 3D style screenshots — uses __vuSelectByName (no DOM click hangs). */
import { chromium, devices } from "../.tools/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.MAP_BASE || "http://127.0.0.1:8790/interactive-3d-villanova-map/";
const OUT = "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });
const DATE = "2024-06-21";

async function waitMap(page) {
  await page.waitForFunction(
    () => Array.isArray(window.__vuViewProj) && window.__vuViewProj.length >= 16 && window.__vuSun && typeof window.__vuSelectByName === "function",
    null,
    { timeout: 90000 },
  );
  await page.waitForTimeout(600);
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
    if (panel) panel.style.opacity = "0.1";
    const tod = document.getElementById("tod-control");
    if (tod) tod.style.opacity = "0.4";
  });
  await page.waitForTimeout(300);
}

async function selectNamed(page, name) {
  const ok = await page.evaluate((n) => window.__vuSelectByName(n), name);
  if (!ok) console.warn("select miss", name);
  await page.waitForTimeout(700);
}

async function orbit(page, dx, dy) {
  const box = await page.locator("#view").boundingBox();
  if (!box) return;
  const x = box.x + box.width * 0.42;
  const y = box.y + box.height * 0.42;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(250);
}

async function zoom(page, delta) {
  const box = await page.locator("#view").boundingBox();
  if (!box) return;
  await page.mouse.move(box.x + box.width * 0.42, box.y + box.height * 0.4);
  await page.mouse.wheel(0, delta);
  await page.waitForTimeout(250);
}

async function shot(page, name) {
  const p = path.join(OUT, name);
  await page.screenshot({ path: p, type: "png" });
  const sun = await page.evaluate(() => window.__vuSun);
  console.log("wrote", name, sun?.ny, "elev", Number(sun?.elevation).toFixed(1));
}

const browser = await chromium.launch({
  headless: true,
  args: ["--ignore-gpu-blocklist", "--enable-webgl", "--use-gl=swiftshader"],
});

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  console.log("1 midday");
  await gotoTime(page, "13:03");
  await selectNamed(page, "St. Thomas of Villanova Church");
  await orbit(page, 130, 35);
  await zoom(page, -180);
  await shot(page, "style_midday_reference.png");

  console.log("2 overview");
  await zoom(page, 1600);
  await orbit(page, -70, 25);
  await shot(page, "style_overview.png");

  console.log("3 south");
  await selectNamed(page, "Stanford Hall");
  await orbit(page, 40, 12);
  await shot(page, "style_south_campus.png");

  console.log("4 west");
  await selectNamed(page, "Picotte Hall at Dundale");
  await orbit(page, -30, 8);
  await shot(page, "style_west_campus.png");

  console.log("5 dusk");
  await gotoTime(page, "19:45");
  await selectNamed(page, "St. Thomas of Villanova Church");
  await orbit(page, 110, 28);
  await shot(page, "style_dusk.png");

  console.log("6 night");
  await gotoTime(page, "22:30");
  await selectNamed(page, "Mendel Science Center");
  await orbit(page, 70, 18);
  await shot(page, "style_night.png");

  console.log("7 phone");
  const phone = devices["iPhone 13"] || devices["iPhone 12"] || devices["iPhone SE"];
  const context = await browser.newContext({ ...phone, hasTouch: true });
  const mobile = await context.newPage();
  await gotoTime(mobile, "13:03");
  await selectNamed(mobile, "Tolentine Hall");
  await shot(mobile, "style_phone.png");
  await context.close();
  console.log("done");
} finally {
  await browser.close();
}
