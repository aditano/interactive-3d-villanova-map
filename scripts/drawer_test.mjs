#!/usr/bin/env node
/** Desktop/tablet drawer, phone sheet, weather icon, clock contrast and About placement, driven through the UI. */
import fs from "node:fs";
import { chromium } from "../.tools/node_modules/playwright/index.mjs";
import { codeFromText, iconFromCode, weatherIcon } from "../web/weather.js";

const BASE = process.env.MAP_BASE || "http://127.0.0.1:8790/interactive-3d-villanova-map/";
const SHOTS = process.env.SHOT_DIR;
const campus = JSON.parse(fs.readFileSync(new URL("../data/campus.min.json", import.meta.url), "utf8"));
const target = campus.buildings.findIndex((b) => b.name === "Mendel Science Center");
const B = campus.buildings[target];
const FIELD = { x: -10, z: -150 };

const failures = [];
function check(cond, msg) {
  console.log(`${cond ? "ok  " : "FAIL"} ${msg}`);
  if (!cond) failures.push(msg);
}

for (const [code, icon] of [[0, "clear"], [2, "partly"], [3, "clouds"], [45, "fog"], [63, "rain"], [73, "snow"], [95, "storm"]]) {
  check(iconFromCode(code) === icon && weatherIcon(icon).includes("<svg"), `WMO ${code} -> ${icon} icon`);
}

for (const [text, code] of [["Mostly Cloudy", 3], ["Mostly Clear", 2], ["Fair", 0], ["Light Rain", 63], ["", null]]) {
  check(codeFromText(text) === code, `NWS "${text}" -> WMO ${code}`);
}

const browser = await chromium.launch({ args: ["--ignore-gpu-blocklist", "--enable-webgl", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });

async function open({ w = 1280, h = 800, touch = false, query = "", time = "13:00", weather = 2, nws = null, quality = process.env.QUALITY || "low" } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch });
  const page = await ctx.newPage();
  page.setDefaultTimeout(90000);
  page.on("pageerror", (e) => check(false, `page error: ${e.message}`));
  if (weather !== "live") {
    await page.route("https://api.open-meteo.com/**", (r) => weather == null
      ? r.fulfill({ status: 429, body: "{}" })
      : r.fulfill({ json: { current: { weather_code: weather, precipitation: 0, snowfall: 0, cloud_cover: 40, is_day: 1, temperature_2m: 20 } } }));
    await page.route("https://api.weather.gov/**", (r) => nws == null
      ? r.fulfill({ status: 503, body: "{}" })
      : r.fulfill({ json: { properties: { textDescription: nws, temperature: { value: 6 } } } }));
  }
  await page.goto(`${BASE}?date=2026-06-17&time=${time}&quality=${quality}&manual=1${query}`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__vuViewProj && window.__vuHeightAt && window.__vuWeather);
  return { ctx, page };
}

const box = (page, sel) => page.evaluate((s) => {
  const r = document.querySelector(s).getBoundingClientRect();
  return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
}, sel);
const settle = (page) => page.evaluate(async () => {
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  await Promise.all(document.getElementById("panel").getAnimations().map((a) => a.finished.catch(() => {})));
});
const outside = (b, w, h) => b.width > 0 && b.height > 0 && (b.left >= w || b.right <= 0 || b.top >= h || b.bottom <= 0);
const inside = (b, w, h) => b.width > 0 && b.height > 0 && b.left >= 0 && b.top >= 0 && b.right <= w + 0.5 && b.bottom <= h + 0.5;
const fmt = (b) => `[${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)}]`;
const screen = (page, x, y, z) => page.evaluate(([x, y, z]) => {
  const m = window.__vuViewProj;
  const Y = y ?? window.__vuHeightAt(x, z);
  const w = m[3] * x + m[7] * Y + m[11] * z + m[15];
  const cx = (m[0] * x + m[4] * Y + m[8] * z + m[12]) / w, cy = (m[1] * x + m[5] * Y + m[9] * z + m[13]) / w;
  return { x: (cx * 0.5 + 0.5) * innerWidth, y: (0.5 - cy * 0.5) * innerHeight };
}, [x, y, z]);
const pose = (page, x, z) => page.evaluate(([x, z]) => window.__vuCameraPose(x, z, 0, 1.0, 260), [x, z]);
const snap = async (page, name) => {
  if (!SHOTS) return;
  await page.evaluate(() => window.__vuStep(0.03, { still: true }));
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

const overlaps = (a, b) => a.width > 0 && b.width > 0 && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const hittable = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s), r = el.getBoundingClientRect();
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return hit === el || el.contains(hit);
}, sel);

/**
 * Worst-case WCAG contrast of an element's text. Translucent backgrounds are
 * composited over pure black and pure white, which bounds any rendered scene.
 */
const contrast = (page, sel) => page.evaluate((s) => {
  const parse = (c) => {
    const n = c.match(/[\d.]+/g).map(Number);
    return [n[0], n[1], n[2], n[3] ?? 1];
  };
  const over = (f, b) => [0, 1, 2].map((i) => f[i] * f[3] + b[i] * (1 - f[3]));
  const lum = (c) => {
    const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const el = document.querySelector(s);
  const layers = [];
  let opacity = 1;
  for (let n = el; n && !n.classList.contains("shell"); n = n.parentElement) {
    const cs = getComputedStyle(n);
    layers.unshift(parse(cs.backgroundColor));
    // Ignore the header's fade-in; only settled opacity counts.
    if (!n.classList.contains("top")) opacity *= Number(cs.opacity);
  }
  const fg = parse(getComputedStyle(el).color);
  fg[3] *= opacity;
  return Math.min(...[[0, 0, 0], [255, 255, 255]].map((scene) => {
    const bg = layers.reduce((acc, l) => over(l, acc), scene);
    const [hi, lo] = [lum(over(fg, bg)), lum(bg)].sort((a, b) => b - a);
    return (hi + 0.05) / (lo + 0.05);
  }));
}, sel);

async function clockPinned(page, label, w) {
  await page.evaluate(() => Promise.all(document.querySelector(".top").getAnimations().map((a) => a.finished.catch(() => {}))));
  const c = await box(page, ".tod-clock"), brand = await box(page, ".brand");
  const pos = await page.$eval(".tod-clock", (el) => getComputedStyle(el).position);
  check((pos === "absolute" || pos === "fixed") && c.top >= 0 && c.top <= 16 && w - c.right >= 0 && w - c.right <= 16,
    `${label}: clock pinned top-right ${fmt(c)}`);
  check(!overlaps(c, brand), `${label}: clock clear of the title ${fmt(brand)}`);
}

async function clockChecks() {
  const cases = [
    ["13:00", "1:00 PM", "day", "clear"], ["12:00", "12:00 PM", null, "clouds"], ["16:39", "4:39 PM", null, "rain"],
    ["06:30", "6:30 AM", null, "snow"], ["09:05", "9:05 AM", null, "storm"],
    ["23:30", "11:30 PM", "night", "clear"], ["00:05", "12:05 AM", "night", "clouds"], ["22:15", "10:15 PM", null, "rain"],
    ["02:00", "2:00 AM", null, "snow"], ["03:45", "3:45 AM", null, "storm"],
  ];
  for (const [time, text, phase, weather] of cases) {
    const { ctx, page } = await open({ time, query: `&weather=${weather}` });
    const label = `clock ${time} ${weather}`;
    const got = await page.evaluate(() => ({
      text: document.getElementById("tod-clock").textContent,
      iso: document.getElementById("tod-clock").getAttribute("datetime"),
      ny: window.__vuSun?.ny, tod: document.body.dataset.tod, kind: window.__vuWeather.kind,
    }));
    check(got.text === text, `${label}: shows "${got.text}"`);
    check(got.iso === `2026-06-17T${time}:00` && got.ny === time, `${label}: datetime and __vuSun.ny stay 24-hour`);
    check((phase ? got.tod === phase : !!got.tod) && got.kind === weather, `${label}: scene is ${got.tod}/${got.kind}`);
    const ratio = await contrast(page, "#tod-clock");
    check(ratio >= 4.5, `${label}: contrast ${ratio.toFixed(2)}:1 >= 4.5`);
    const chip = await box(page, "#weather-chip"), clock = await box(page, ".tod-clock");
    check(!overlaps(chip, clock) && (await contrast(page, "#weather-chip")) >= 4.5, `${label}: debug chip readable and clear of the clock`);
    await ctx.close();
  }

  const { ctx, page } = await open({ time: "23:30", weather: 0 });
  check((await page.locator(".tod-tz").count()) === 0 && !/\bET\b/.test(await page.textContent(".top")), "clock: no time zone label");
  check((await page.locator(".tod-clock > #weather-icon").isVisible()) && (await page.locator(".tod-clock > #tod-clock").count()) === 1, "clock: weather icon shares the chip");
  const css = await page.evaluate(() => [...document.styleSheets].flatMap((sh) => { try { return [...sh.cssRules]; } catch { return []; } })
    .filter((r) => r.selectorText === ".tod-clock").map((r) => r.cssText).join("\n"));
  check(/safe-area-inset-top/.test(css) && /safe-area-inset-right/.test(css), "clock: respects safe-area insets");
  await clockPinned(page, "desktop 1280x800", 1280);
  for (const phase of ["dawn", "day", "golden", "dusk", "night"]) {
    await page.evaluate((p) => { document.body.dataset.tod = p; }, phase);
    const ratio = await contrast(page, "#tod-clock");
    check(ratio >= 4.5, `clock ${phase}: contrast ${ratio.toFixed(2)}:1 >= 4.5`);
  }
  await snap(page, "clock_night");
  await ctx.close();
}

async function aboutChecks() {
  const sizes = [
    ["phone", 390, 844], ["phone", 430, 932], ["small phone", 320, 568],
    ["Duo outer", 466, 678], ["Duo outer short", 466, 590], ["Duo inner", 669, 951], ["Duo inner", 951, 669],
    ["Duo outer landscape", 678, 466], ["landscape", 844, 390], ["landscape", 932, 430], ["small landscape", 568, 320],
  ];
  const { ctx, page } = await open({ w: 390, h: 844, touch: true });
  const press = (sel) => page.locator(sel).tap();
  for (const [name, w, h] of sizes) {
    const label = `${name} ${w}x${h}`;
    await page.setViewportSize({ width: w, height: h });
    await settle(page);
    await clockPinned(page, label, w);
    const phone = w < 700 || h <= 500;
    const toggle = phone ? "#sheet-toggle" : "#drawer-tab";
    const clear = async (state) => {
      await settle(page);
      const a = await box(page, "#about-toggle"), p = await box(page, "#panel");
      const others = [await box(page, ".brand"), await box(page, ".tod-clock")];
      check(inside(a, w, h) && !overlaps(a, p) && !others.some((o) => overlaps(a, o)) && (await hittable(page, "#about-toggle")),
        `${label} ${state}: About ${fmt(a)} clear of search ${fmt(p)}`);
      await press("#about-toggle");
      const pop = await box(page, "#about-panel");
      check(inside(pop, w, h) && pop.height >= 60 && (await hittable(page, "#about-close")), `${label} ${state}: About panel usable ${fmt(pop)}`);
      if (phone) check(!overlaps(pop, p), `${label} ${state}: About panel clear of search`);
      await press("#about-close");
    };
    await clear("collapsed");
    await press(toggle);
    await clear("expanded");
    await page.evaluate(() => window.__vuSelectByName("Falvey"));
    await clear("selected");
    await page.evaluate(() => window.__vuSelectByName("__none__"));
    if (await page.evaluate(() => !document.getElementById("panel").classList.contains("collapsed"))) await press(toggle);
    await settle(page);
  }
  await ctx.close();
}

async function drawer(label, w, h, touch) {
  const { ctx, page } = await open({ w, h, touch });
  const press = (p) => (touch ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y));
  const caret = async () => { await (touch ? page.locator("#drawer-tab").tap() : page.locator("#drawer-tab").click()); await settle(page); };
  const isClosed = async (why) => { await settle(page); const b = await box(page, "#panel"); check(outside(b, w, h), `${label}: ${why} -> off-screen ${fmt(b)}`); };
  const isOpen = async (why) => { await settle(page); const b = await box(page, "#panel"); check(inside(b, w, h), `${label}: ${why} -> inside viewport ${fmt(b)}`); };
  const glyph = () => page.textContent(".drawer-caret");
  const tapField = async () => { await pose(page, FIELD.x, FIELD.z); await press(await screen(page, FIELD.x, null, FIELD.z)); };
  const tapBuilding = async () => { await pose(page, B.cx, B.cz); await press(await screen(page, B.cx, B.ground[0] + B.height * 0.6, B.cz)); };

  await isClosed("on load");
  const tab0 = await box(page, "#drawer-tab"), g0 = await glyph();
  check(Math.abs(tab0.right - w) < 1, `${label}: caret on the screen edge when closed`);
  await caret();
  await isOpen("caret click");
  const tab1 = await box(page, "#drawer-tab"), g1 = await glyph();
  check(Math.abs(tab1.left - tab0.left) < 1 && Math.abs(tab1.top - tab0.top) < 1, `${label}: caret stays on the screen edge when open`);
  check(g0 !== g1 && (await page.getAttribute("#drawer-tab", "aria-expanded")) === "true", `${label}: caret flips ${g0} -> ${g1}`);
  check((await box(page, "#search")).right <= tab1.left, `${label}: caret does not cover panel content`);
  await caret();
  await isClosed("second caret click");
  await caret();
  await page.keyboard.press("Escape");
  await isClosed("Escape");
  await caret();
  await page.locator("#search").fill("Falvey");
  await page.keyboard.press("Escape");
  await isClosed("Escape from the search field");
  await caret();
  await page.locator("#search").fill("");
  await tapField();
  await isClosed("map click");

  await tapBuilding();
  await isOpen("building tap");
  check((await page.evaluate(() => window.__vuSelectedId)) === target, `${label}: tapped building is selected`);
  check((await page.locator("#use-from").isVisible()) && (await page.locator("#use-to").isVisible()), `${label}: Route from / Route to shown`);
  const routeBtns = await page.evaluate(() => {
    const acts = [...document.querySelectorAll(".detail-actions button")].map((b) => ({
      id: b.id, text: b.textContent.trim(), primary: b.classList.contains("primary"),
    }));
    return acts;
  });
  check(
    routeBtns[0]?.id === "use-to" && routeBtns[0]?.primary && routeBtns[1]?.id === "use-from" && !routeBtns[1]?.primary,
    `${label}: Route to here is primary left, Route from here is secondary right (${JSON.stringify(routeBtns)})`,
  );
  await page.keyboard.press("Escape");
  await isClosed("Escape with a selection");

  await page.evaluate(() => window.__vuRouteByName("Drosdick", "Tolentine"));
  await isOpen("route");
  await tapField();
  await isClosed("map click with a route");
  check(await page.evaluate(() => !!window.__vuRoute), `${label}: route survives closing the drawer`);
  await tapBuilding();
  await isOpen("building tap with a route");
  check(await page.locator("#use-from").isVisible(), `${label}: Route from shown over an active route`);
  await ctx.close();
}

try {
  await clockChecks();
  await aboutChecks();

  await drawer("desktop 1280x800", 1280, 800, false);
  await drawer("laptop 1024x700", 1024, 700, false);
  await drawer("tablet 768x1024", 768, 1024, true);

  {
    const { ctx, page } = await open({ w: 390, h: 844, touch: true });
    const b = await box(page, "#panel");
    check(inside(b, 390, 844) && b.top > 700, `phone: bottom sheet peeks on load ${fmt(b)}`);
    check(!(await page.locator("#drawer-tab").isVisible()), "phone: no side caret");
    await page.locator("#sheet-toggle").tap();
    check((await box(page, "#panel")).height > b.height + 100, "phone: sheet expands");
    await ctx.close();
  }

  {
    const { ctx, page } = await open({ weather: 63 });
    check(!(await page.locator("#weather-chip").isVisible()), "weather: no debug label without ?weather=");
    check(!/test\s*·/.test(await page.locator(".top-actions").innerText()), "weather: normal mode never shows test · marker");
    check((await page.locator("#weather-icon").isVisible()) && (await page.getAttribute("#weather-icon", "data-icon")) === "rain", "weather: live icon shown");
    const label = (await page.getAttribute("#weather-icon", "aria-label")) || "";
    check(/villanova/i.test(label) && !/^test\s*·/i.test(label), `weather: normal-mode label is live reading (${label})`);
    const i = await box(page, "#weather-icon"), c = await box(page, "#tod-clock");
    check(Math.abs(c.left - i.right) < 12 && Math.abs((i.top + i.bottom) / 2 - (c.top + c.bottom) / 2) < 6, "weather: icon sits next to the time");
    await ctx.close();
  }
  {
    const { ctx, page } = await open({ query: "&weather=clear" });
    check((await page.locator("#weather-chip").isVisible()) && (await page.textContent("#weather-chip")) === "test · clear", "weather: ?weather=clear shows the debug label");
    check(!(await page.locator("#weather-icon").isVisible()), "weather: no live icon under ?weather=");
    await snap(page, "fix5_weather_debug");
    await ctx.close();
  }
  {
    const { ctx, page } = await open({ weather: null });
    check(!(await page.locator("#weather-chip").isVisible()) && !(await page.locator("#weather-icon").isVisible()), "weather: nothing shown when no live reading exists");
    await ctx.close();
  }

  {
    const { ctx, page } = await open({ weather: null, nws: "Mostly Cloudy" });
    check((await page.getAttribute("#weather-icon", "data-icon")) === "clouds", "weather: NWS backup icon when Open-Meteo fails");
    await ctx.close();
  }

  if (SHOTS) {
    const { ctx, page } = await open({ weather: "live", quality: process.env.SHOT_QUALITY || "phone" });
    console.log("live weather", JSON.stringify(await page.evaluate(() => window.__vuWeather)));
    await snap(page, "fix5_drawer_closed");
    await page.locator("#drawer-tab").click();
    await settle(page);
    await snap(page, "fix5_drawer_open");
    await ctx.close();
  }
} finally {
  await browser.close();
}
if (failures.length) {
  console.error(`${failures.length} failed`);
  process.exit(1);
}
console.log("all drawer and weather checks passed");
