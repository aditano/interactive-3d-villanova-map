#!/usr/bin/env node
/** Building sheet and Route from / Route to navigation, driven through the UI. */
import fs from "node:fs";
import { chromium } from "../.tools/node_modules/playwright/index.mjs";

const BASE = process.env.MAP_BASE || "http://127.0.0.1:8790/interactive-3d-villanova-map/";
const SHOTS = process.env.SHOT_DIR;
const campus = JSON.parse(fs.readFileSync(new URL("../data/campus.min.json", import.meta.url), "utf8"));
const { origin_lat: lat0, origin_lon: lon0 } = campus.meta;
const geo = (x, z) => ({ latitude: lat0 - z / 111320, longitude: lon0 + x / (111320 * Math.cos((lat0 * Math.PI) / 180)) });

const failures = [];
function check(cond, msg) {
  console.log(`${cond ? "ok  " : "FAIL"} ${msg}`);
  if (!cond) failures.push(msg);
}

const browser = await chromium.launch({ args: ["--ignore-gpu-blocklist", "--enable-webgl", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
async function open(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, ...opts });
  const page = await ctx.newPage();
  page.setDefaultTimeout(60000);
  page.on("pageerror", (e) => check(false, `page error: ${e.message}`));
  await page.goto(`${BASE}?date=2024-06-21&time=13:03&quality=${process.env.QUALITY || "low"}&manual=1`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__vuViewProj && window.__vuHeightAt);
  return { ctx, page };
}
const select = (page, name) => page.evaluate((n) => window.__vuSelectByName(n), name);
const route = async (page) => (await page.waitForFunction(() => window.__vuRoute)).jsonValue();
const snap = async (page, name) => {
  if (!SHOTS) return;
  await page.evaluate(() => window.__vuStep(0.03, { still: true }));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/fix_${name}.png` });
};
// Every route point lands on screen and clear of the panel.
const framed = (page) => page.evaluate(async () => {
  await new Promise((r) => requestAnimationFrame(r));
  await Promise.all(document.getElementById("panel").getAnimations().map((a) => a.finished.catch(() => {})));
  const m = window.__vuViewProj, P = document.getElementById("panel").getBoundingClientRect();
  return window.__vuRoute.pts.every(({ x, z }) => {
    const y = window.__vuWalkHeightAt(x, z), w = m[3] * x + m[7] * y + m[11] * z + m[15];
    const sx = (((m[0] * x + m[4] * y + m[8] * z + m[12]) / w) * 0.5 + 0.5) * innerWidth;
    const sy = (0.5 - ((m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5) * innerHeight;
    return sx > 0 && sx < innerWidth && sy > 0 && sy < innerHeight && (sx < P.left || sx > P.right || sy < P.top || sy > P.bottom);
  });
});
const pick = async (page, q) => {
  await page.locator("#use-to").click();
  await page.locator("#go-pick").click();
  await page.locator("#go-search").fill(q);
  await page.locator("#go-results button").first().click();
  return route(page);
};

try {
  const { ctx, page } = await open();
  await select(page, "Drosdick");
  check((await page.textContent("#title")) === "Drosdick Hall", "sheet shows the name");
  check(/Engineering/.test(await page.textContent("#detail-kind")), "sheet shows what the building is");
  check((await page.textContent("#detail-summary")).length > 20, "sheet shows a description");
  check(/1998/.test(await page.textContent("#detail-year")) && (await page.locator("#detail-year a").count()) === 1, "sheet shows a sourced year");
  const routeBtns = await page.evaluate(() => [...document.querySelectorAll(".detail-actions button")].map((b) => ({
    id: b.id, primary: b.classList.contains("primary"), left: b.getBoundingClientRect().left,
  })));
  check(
    routeBtns[0]?.id === "use-to" && routeBtns[0]?.primary && routeBtns[1]?.id === "use-from" && !routeBtns[1]?.primary
      && routeBtns[0].left < routeBtns[1].left,
    `Route to here is primary left, Route from here is secondary right (${JSON.stringify(routeBtns)})`,
  );
  await snap(page, "sheet");

  await page.locator("#use-to").click();
  await snap(page, "go_ask");
  await page.locator("#go-locate").click();
  await page.locator("#go-search").waitFor();
  check(/location/i.test(await page.textContent("#go-note")), `denied location falls back to picking (${await page.textContent("#go-note")})`);
  await page.locator("#go-back").click();

  const before = await page.evaluate(() => window.__vuViewProj.join());
  let r = await pick(page, "Villanova Church");
  check(r.distanceM > 150 && r.distanceM < 340, `Church to Drosdick is ${Math.round(r.distanceM)} m`);
  check(/\d+ m · ~\d+ min walk/.test(await page.textContent("#route-summary")), `summary: ${await page.textContent("#route-summary")}`);
  check(before !== (await page.evaluate(() => window.__vuViewProj.join())), "camera moves to the route");
  check(await framed(page), "Church to Drosdick route is framed above the sheet");
  await snap(page, "go_route_drosdick");
  await page.locator("#route-clear").click();
  check(await page.evaluate(() => !window.__vuRoute), "Clear removes the route");

  await select(page, "Connelly Center");
  r = await pick(page, "Arch Hall");
  const nearBridge = r.pts.slice(1).some((b, i) => {
    const a = r.pts[i], ex = b.x - a.x, ez = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((-26.6 - a.x) * ex + (113.9 - a.z) * ez) / (ex * ex + ez * ez || 1)));
    return Math.hypot(a.x + ex * t + 26.6, a.z + ez * t - 113.9) < 4;
  });
  check(r.from === "McGuinn Hall" && r.distanceM > 420 && r.distanceM < 700, `Commons to Connelly is ${Math.round(r.distanceM)} m`);
  check(nearBridge, "Commons route crosses the Lancaster bridge");
  check(await framed(page), "Commons route is framed above the sheet");
  await snap(page, "go_route_commons");
  await page.locator("#route-clear").click();

  // Pick a spot on the map.
  await select(page, "Drosdick");
  await page.locator("#use-to").click();
  await page.locator("#go-pick").click();
  await page.evaluate(() => window.__vuCameraPose(-10, -90, 0, 1.0, 220));
  const spot = await page.evaluate(() => {
    const m = window.__vuViewProj, x = -10, z = -150, y = window.__vuHeightAt(x, z);
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    return { x: (((m[0] * x + m[4] * y + m[8] * z + m[12]) / w) * 0.5 + 0.5) * innerWidth, y: (0.5 - (((m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5)) * innerHeight };
  });
  await page.touchscreen.tap(spot.x, spot.y);
  r = await route(page);
  check(Math.hypot(r.pts[0].x + 10, r.pts[0].z + 150) < 80, `tapping a spot starts the route there (${r.from})`);
  await ctx.close();

  const here = await open({ permissions: ["geolocation"], geolocation: geo(-10, -150) });
  await select(here.page, "Drosdick");
  await here.page.locator("#use-to").click();
  await here.page.locator("#go-locate").click();
  r = await route(here.page);
  check(r.from === "My location" && Math.hypot(r.pts[0].x + 10, r.pts[0].z + 150) < 80, "location snaps to a nearby path");
  await here.ctx.close();

  const away = await open({ permissions: ["geolocation"], geolocation: { latitude: 39.95, longitude: -75.16 } });
  await select(away.page, "Drosdick");
  await away.page.locator("#use-to").click();
  await away.page.locator("#go-locate").click();
  await away.page.locator("#go-search").waitFor();
  check(/off campus/.test(await away.page.textContent("#go-note")), "off-campus location falls back to picking");
  await away.ctx.close();

  const desk = await open({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });
  await select(desk.page, "Connelly Center");
  r = await pick(desk.page, "McGuinn");
  check(await framed(desk.page), "desktop route is framed clear of the panel");
  await desk.page.locator("#route-clear").click();
  await desk.page.keyboard.press("Escape");
  check(await desk.page.evaluate(() => !window.__vuRoute && window.__vuSelectedId < 0), "desktop clear and Escape work");
  await select(desk.page, "Drosdick");
  await desk.page.locator("#use-from").click();
  check((await desk.page.textContent("#title")) === "Where to?", "Route from here asks for a destination");
  await desk.page.locator("#go-pick").click();
  await desk.page.locator("#go-search").fill("Villanova Church");
  await desk.page.locator("#go-results button").first().click();
  r = await route(desk.page);
  check(r.from === "Drosdick Hall" && /Church/.test(r.to), `Route from here keeps the start (${r.from} to ${r.to})`);
  await desk.ctx.close();
} finally {
  await browser.close();
}
if (failures.length) {
  console.error(`${failures.length} navigation check(s) failed`);
  process.exit(1);
}
console.log("go tests passed");
