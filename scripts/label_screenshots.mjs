#!/usr/bin/env node
/** Capture overview + main/south/west campus label screenshots. */
import { chromium, devices } from "../.tools/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.MAP_BASE || "http://127.0.0.1:8790/interactive-3d-villanova-map/";
const OUT = "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });

async function waitMap(page) {
  await page.waitForFunction(() => Array.isArray(window.__vuViewProj) && window.__vuViewProj.length >= 16, null, { timeout: 60000 });
  await page.waitForTimeout(400);
}

async function selectNamed(page, name) {
  await page.locator("#search").fill("");
  await page.locator("#category").selectOption({ label: "All" }).catch(() => {});
  const item = page.locator(".b-item", { hasText: name }).first();
  await item.scrollIntoViewIfNeeded();
  await item.click({ timeout: 8000, noWaitAfter: true });
  await page.waitForTimeout(700);
}

async function shot(page, name) {
  const p = path.join(OUT, name);
  await page.screenshot({ path: p, type: "png" });
  console.log("wrote", p);
}

const browser = await chromium.launch({
  headless: true,
  args: ["--ignore-gpu-blocklist", "--enable-webgl", "--use-gl=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60000 });
await waitMap(page);

// Overview — zoom out a bit
await page.mouse.move(720, 400);
await page.mouse.wheel(0, 900);
await page.waitForTimeout(500);
await shot(page, "labels-overview.png");

await selectNamed(page, "St. Thomas of Villanova Church");
await shot(page, "labels-main-campus.png");

await selectNamed(page, "Stanford Hall");
await shot(page, "labels-south-campus.png");

await selectNamed(page, "Picotte Hall at Dundale");
await shot(page, "labels-west-campus.png");

// Phone overview
const phone = devices["iPhone 13"] || devices["iPhone 12"] || devices["iPhone SE"];
const context = await browser.newContext({ ...phone, hasTouch: true });
const mobile = await context.newPage();
await mobile.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60000 });
await waitMap(mobile);
await selectNamed(mobile, "Tolentine Hall");
await shot(mobile, "labels-phone.png");
await context.close();
await browser.close();
console.log("done");
