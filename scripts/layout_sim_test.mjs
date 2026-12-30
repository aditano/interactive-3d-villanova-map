#!/usr/bin/env node
/** Full-screen layout, simulation and toggle checks. */
import fs from "node:fs";
import { chromium } from "../.tools/node_modules/playwright/index.mjs";
import { createCampusLife, ACTOR_STRIDE, KIND } from "../web/sim.js";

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

function hittable(page, id) {
  return page.evaluate((elId) => {
    const el = document.getElementById(elId);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return top === el || el.contains(top);
  }, id);
}

async function phoneMapCoverage(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rects = [];
    const add = (el) => {
      if (!el) return;
      const s = getComputedStyle(el);
      if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      rects.push({
        left: Math.max(0, r.left),
        top: Math.max(0, r.top),
        right: Math.min(vw, r.right),
        bottom: Math.min(vh, r.bottom),
      });
    };
    add(document.getElementById("panel"));
    add(document.querySelector(".brand"));
    add(document.getElementById("settings-toggle"));
    add(document.getElementById("tod-control"));
    const menu = document.getElementById("settings-menu");
    if (menu && !menu.hidden) add(document.getElementById("sim-control"));
    add(document.querySelector(".foot"));
    const step = 2;
    let covered = 0;
    let total = 0;
    for (let y = 0; y < vh; y += step) {
      for (let x = 0; x < vw; x += step) {
        total++;
        if (rects.some((r) => x >= r.left && x < r.right && y >= r.top && y < r.bottom)) covered++;
      }
    }
    return { uncovered: 1 - covered / Math.max(1, total), vw, vh };
  });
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
  if (label === "phone") {
    const menuClosed = await page.evaluate(() => document.getElementById("settings-menu")?.hidden === true);
    assert(menuClosed, "phone settings menu starts closed");
    assert(await hittable(page, "settings-toggle"), `${label} settings toggle is covered`);
    await page.locator("#settings-toggle").click();
    await page.waitForTimeout(150);
    assert(await hittable(page, "sim-toggle"), `${label} simulation toggle is covered`);
    await page.locator("#settings-toggle").click();
    await page.waitForTimeout(150);
  } else {
    assert(await hittable(page, "sim-toggle"), `${label} simulation toggle is covered`);
  }
  console.log("layout ok", label, info);
}

function simLogic() {
  const load = (n) => JSON.parse(fs.readFileSync(new URL(`../data/${n}`, import.meta.url), "utf8"));
  const campus = load("campus.min.json"), props = load("props.json");
  const count = (life, hour, kind) => {
    const a = life.instances(hour);
    let n = 0;
    for (let i = 7; i < a.length; i += ACTOR_STRIDE) if (a[i] === kind) n++;
    return n;
  };
  const full = createCampusLife(campus, props, false), phone = createCampusLife(campus, props, true);
  assert(full.debugActors().loopLen > 2000, "shuttle loop connects the stops");
  assert(count(full, 12, KIND.bus) === 3 && count(phone, 12, KIND.bus) === 1, "bus counts");
  assert(count(phone, 12, KIND.car) <= 18 && count(phone, 12.35, KIND.ped) <= 30, "phone caps");
  assert(count(full, 12.35, KIND.ped) > count(full, 12.9, KIND.ped), "class change is busier");
  assert(count(full, 2, KIND.ped) < count(full, 12.9, KIND.ped) / 3, "night is quiet");
  assert(count(full, 23, KIND.bus) === 0, "no shuttle after hours");
  full.setWeekday(0);
  assert(count(full, 12, KIND.bus) === 0, "no shuttle on Sunday");
  full.setWeekday(3);
  const start = full.debugActors().bus;
  for (let i = 0; i < 30; i++) full.tick(0.1, 12);
  assert(Math.hypot(full.debugActors().bus.x - start.x, full.debugActors().bus.z - start.z) < 0.01, "bus dwells at stop");
  for (let i = 0; i < 80; i++) full.tick(0.1, 12);
  assert(Math.hypot(full.debugActors().bus.x - start.x, full.debugActors().bus.z - start.z) > 10, "bus departs after dwell");
  console.log("simulation logic ok");
}
simLogic();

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
  await desktop.locator("#rain-toggle").click();
  assert(await desktop.evaluate(() => window.__vuRain === true), "rain toggle");
  await desktop.locator("#sim-toggle").click();
  assert(await desktop.evaluate(() => window.__vuSimMoving > 0), "simulation resumes");
  await desktop.close();

  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  phone.setDefaultTimeout(90000);
  await open(phone);
  const coverage = await phoneMapCoverage(phone);
  assert(coverage.uncovered >= 0.70, `phone map coverage ${coverage.uncovered.toFixed(3)} < 0.70`);
  console.log("phone map coverage", coverage);
  await layout(phone, "phone");
  const overlap = await phone.evaluate(() => {
    const r = ["tod-control", "sim-control", "panel"].map((id) => document.getElementById(id).getBoundingClientRect());
    return r.some((a, i) => r.slice(i + 1).some((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom));
  });
  assert(!overlap, "phone controls overlap");
  await phone.close();
  console.log("layout and simulation tests passed");
} finally {
  await browser.close();
}
