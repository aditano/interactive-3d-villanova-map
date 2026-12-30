#!/usr/bin/env node
/** Full-screen layout and simulation toggle checks. */
import { chromium } from "../.tools/node_modules/playwright/index.mjs";

const BASE = process.env.MAP_BASE || "http://127.0.0.1:8790/interactive-3d-villanova-map/";

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function open(page) {
  await page.goto(`${BASE}?date=2024-06-21&time=13:03`, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForFunction(
    () => window.__vuViewProj && typeof window.__vuSimEnabled === "boolean",
    null,
    { timeout: 90000 },
  );
  await page.waitForTimeout(500);
}

async function layout(page, label) {
  const info = await page.evaluate(() => {
    const canvas = document.getElementById("view");
    const stage = document.querySelector(".stage");
    const cs = getComputedStyle(stage);
    const cr = canvas.getBoundingClientRect();
    return {
      vw: window.innerWidth,
      vh: window.innerHeight,
      left: cr.left,
      top: cr.top,
      width: cr.width,
      height: cr.height,
      border: cs.borderTopWidth,
      radius: cs.borderTopLeftRadius,
      margin: cs.marginTop,
    };
  });
  assert(Math.abs(info.left) <= 1, `${label} canvas left ${info.left}`);
  assert(Math.abs(info.top) <= 1, `${label} canvas top ${info.top}`);
  assert(Math.abs(info.width - info.vw) <= 2, `${label} canvas width ${info.width} vs ${info.vw}`);
  assert(Math.abs(info.height - info.vh) <= 2, `${label} canvas height ${info.height} vs ${info.vh}`);
  assert(info.border === "0px", `${label} stage border ${info.border}`);
  assert(info.radius === "0px", `${label} stage radius ${info.radius}`);
  const hit = await page.evaluate(() => {
    const el = document.getElementById("sim-toggle");
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return top === el || el.contains(top);
  });
  assert(hit, `${label} simulation toggle is covered`);
  console.log("layout ok", label, info);
}

const browser = await chromium.launch({
  args: ["--ignore-gpu-blocklist", "--enable-webgl", "--use-gl=swiftshader"],
});
try {
  const desktop = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  desktop.setDefaultTimeout(90000);
  await open(desktop);
  await layout(desktop, "desktop");
  const on = await desktop.evaluate(() => ({
    enabled: window.__vuSimEnabled,
    moving: window.__vuSimMoving,
    pressed: document.getElementById("sim-toggle")?.getAttribute("aria-pressed"),
    label: document.getElementById("sim-label")?.textContent || "",
  }));
  assert(on.enabled === true && on.pressed === "true", "simulation starts on");
  assert(on.moving > 0, `simulation moving count ${on.moving}`);
  assert(/Wildcat Shuttle/.test(on.label), "shuttle labeled");
  await desktop.locator("#sim-toggle").click();
  await desktop.waitForTimeout(200);
  const off = await desktop.evaluate(() => ({
    enabled: window.__vuSimEnabled,
    moving: window.__vuSimMoving,
    pressed: document.getElementById("sim-toggle")?.getAttribute("aria-pressed"),
  }));
  assert(off.enabled === false && off.pressed === "false" && off.moving === 0, `toggle off failed ${JSON.stringify(off)}`);
  const cine = await desktop.evaluate(() => ({
    on: window.__vuCinematic,
    pressed: document.getElementById("cine-toggle")?.getAttribute("aria-pressed"),
    label: document.getElementById("cine-toggle")?.textContent || "",
  }));
  assert(cine.on === true && cine.pressed === "true" && /Cinematic on/.test(cine.label), `cinematic default ${JSON.stringify(cine)}`);
  await desktop.locator("#cine-toggle").click();
  await desktop.waitForTimeout(200);
  const cineOff = await desktop.evaluate(() => ({
    on: window.__vuCinematic,
    pressed: document.getElementById("cine-toggle")?.getAttribute("aria-pressed"),
  }));
  assert(cineOff.on === false && cineOff.pressed === "false", `cinematic toggle ${JSON.stringify(cineOff)}`);
  await desktop.close();

  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  phone.setDefaultTimeout(90000);
  await open(phone);
  await layout(phone, "phone");
  await phone.close();
  console.log("layout and simulation tests passed");
} finally {
  await browser.close();
}
