#!/usr/bin/env node
/**
 * Cross-device Playwright harness for the GitHub Pages site.
 * Run from repo root after: cd .tools && npm install playwright
 *   node scripts/cross_device_test.mjs
 *
 * Env:
 *   MAP_BASE        site URL
 *   ARTIFACTS_DIR   screenshots and report copy (results.json too when set)
 *   QUICK=1         one desktop size per engine + every touch config
 *   ONLY=<regex>    run only matching configs, e.g. "chromium 1440x900|Pixel 7 chromium portrait"
 *   QUALITY=<tier>  render tier (default "low"; "auto" leaves the app's choice)
 *   CONFIG_TIMEOUT_MS  per-configuration watchdog (default 360000)
 *
 * Does not install browsers into the repo; uses .tools/ (gitignored).
 * No CI workflow — local/agent use only.
 */
import { chromium, firefox, webkit, devices } from "../.tools/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const BASE = process.env.MAP_BASE || "http://127.0.0.1:8790/interactive-3d-villanova-map/";
const ARTIFACTS = process.env.ARTIFACTS_DIR || "/opt/cursor/artifacts";
const OUT_DIR = process.env.ARTIFACTS_DIR || path.join(ROOT, "artifacts", "cross-device");
const QUICK = process.env.QUICK === "1";
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY, "i") : null;
const CONFIG_TIMEOUT_MS = Number(process.env.CONFIG_TIMEOUT_MS) || 360000;
const STEP_TIMEOUT_MS = 120000;
const ACTION_TIMEOUT_MS = 20000;

// Headless browsers rasterise on the CPU. WebKit reports "Apple GPU" and touch
// layouts force the phone tier, so neither picks the app's software-GL tier on
// its own. A fixed midday clock keeps the brightness-based pixel check stable.
const QUALITY = process.env.QUALITY || "low";
const MAP_URL = (() => {
  const u = new URL(BASE);
  if (QUALITY !== "auto" && !u.searchParams.has("quality")) u.searchParams.set("quality", QUALITY);
  if (!u.searchParams.has("date")) u.searchParams.set("date", "2026-06-17");
  if (!u.searchParams.has("time")) u.searchParams.set("time", "13:00");
  return u.toString().replace(/%3A/g, ":");
})();

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(ARTIFACTS, { recursive: true });

const commit = execSync("git rev-parse --short HEAD", { cwd: ROOT }).toString().trim();
const commitFull = execSync("git rev-parse HEAD", { cwd: ROOT }).toString().trim();

const readData = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, "data", name), "utf8"));
const BUILDING_INFO = Object.values(readData("building_info.json"));
const ALIASES = new Map(readData("campus.min.json").buildings.filter((b) => b.name).map((b) => [b.name, b.aliases || ""]));

const CHURCH = "St. Thomas of Villanova Church";
const TOLENTINE = "Tolentine Hall";
const FALVEY = "Falvey Memorial Library";
const LIST_ITEM = "#building-list .b-item";
const GO_ITEM = "#go-results .b-item";

/** iPhone Duo estimates from published pixel specs (point sizes derived). DPR 3, mobile Safari UA. */
const DUO_DEVICES = {
  "iPhone Duo Outer": {
    viewport: { width: 466, height: 678 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    defaultBrowserType: "webkit",
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1",
  },
  "iPhone Duo Outer Short": {
    viewport: { width: 466, height: 590 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    defaultBrowserType: "webkit",
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1",
  },
  "iPhone Duo Inner": {
    viewport: { width: 669, height: 951 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    defaultBrowserType: "webkit",
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1",
  },
};

/** @typedef {{ name: string, pass: boolean, detail?: string }} Check */
/** @typedef {{ device: string, engine: string, viewport: string, orientation?: string, checks: Check[], notes: string[], loadMs?: number, fpsEst?: number, mapCoverage?: number, durationMs?: number }} Row */

const rows = /** @type {Row[]} */ ([]);
const harnessUpdates = [];
const remaining = [];
const notTested = [
  "Real physical phones/tablets/laptops (all runs are Playwright headless or headed emulation)",
  "GPU performance / thermal throttling on device hardware",
  "iOS Safari / Chrome Android network conditions and Safe Area quirks beyond viewport CSS",
  "Screen readers / a11y beyond basic roles",
  "GitHub Pages CDN caching / HTTPS redirect behavior",
  "Live Open-Meteo / NWS responses (stubbed with a fixed clear reading; fallbacks are covered by `scripts/drawer_test.mjs`)",
];
if (QUALITY !== "auto") notTested.push(`Render tiers other than \`${QUALITY}\` (set \`QUALITY=auto\` to use the app's own choice)`);

/** Per-page input mode: { engine, touch, cdp, clock }. */
const inputs = new WeakMap();

function ok(name, pass, detail = "") {
  return { name, pass: !!pass, detail };
}

const errText = (e, n = 160) => String(e?.message || e).replace(/\s+/g, " ").trim().slice(0, n);
const oneLine = (s, n = 80) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);

class HarnessTimeout extends Error {}

async function withTimeout(promise, ms, message) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => { timer = setTimeout(() => reject(new HarnessTimeout(message)), ms); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

const isFatal = (e) => e instanceof HarnessTimeout ||
  /Target (page, context or browser )?(has been )?(closed|crashed)|Page closed|browser has been closed|Browser closed|crash/i.test(String(e?.message || e));

async function waitForMap(page, timeout = 60000) {
  await page.waitForSelector("#view", { timeout });
  await page.waitForFunction((sel) => {
    const status = document.getElementById("status")?.textContent || "";
    if (status && status !== "Starting…") return true;
    return document.querySelectorAll(sel).length > 20 && Array.isArray(window.__vuViewProj);
  }, LIST_ITEM, { timeout });
  const status = await page.evaluate(() => document.getElementById("status")?.textContent || "");
  if (status) throw new Error(`app failed to start: ${status}`);
  await settlePanel(page);
}

/** Wait for two frames and for the drawer's slide transition / intro animation. */
async function settlePanel(page) {
  await page.evaluate(async () => {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const anims = [document.getElementById("panel"), document.querySelector(".top")]
      .flatMap((el) => (el ? el.getAnimations() : []))
      .filter((a) => a.playState === "running");
    await Promise.race([
      Promise.all(anims.map((a) => a.finished.catch(() => {}))),
      new Promise((r) => setTimeout(r, 2000)),
    ]);
  });
}

async function canvasPixels(page) {
  return page.evaluate(() => new Promise((resolve) => {
    const c = document.getElementById("view");
    if (!c) return resolve({ ok: false, reason: "no canvas" });
    const measure = (data, n) => {
      let nonzero = 0;
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) {
        const v = data[i] + data[i + 1] + data[i + 2];
        sum += v;
        if (v > 30) nonzero++;
      }
      return { ok: nonzero > n * 0.02, nonzero, avg: Math.round((sum / (n * 3)) * 10) / 10 };
    };
    requestAnimationFrame(() => {
      // The low tier redraws only when dirty and may not preserve the buffer.
      // A resize notification marks the next frame dirty without moving the camera,
      // and this callback runs after the app's frame callback in that same frame.
      window.dispatchEvent(new Event("resize"));
      requestAnimationFrame(() => {
        try {
          const gl = c.getContext("webgl2") || c.getContext("webgl");
          if (gl) {
            const w = Math.min(c.width, 64);
            const h = Math.min(c.height, 64);
            const x = Math.floor((c.width - w) / 2);
            const y = Math.floor((c.height - h) / 2);
            const data = new Uint8Array(w * h * 4);
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
            const m = measure(data, w * h);
            if (m.ok) return resolve({ ...m, via: "readPixels", w, h });
          }
          // Fallback: 2D resample of toDataURL (works when buffer was preserved).
          const url = c.toDataURL("image/png");
          const img = new Image();
          img.onload = () => {
            const off = document.createElement("canvas");
            off.width = 48;
            off.height = 48;
            const ctx = off.getContext("2d");
            ctx.drawImage(img, 0, 0, 48, 48);
            resolve({ ...measure(ctx.getImageData(0, 0, 48, 48).data, 48 * 48), via: "toDataURL" });
          };
          img.onerror = () => resolve({ ok: false, reason: "image decode failed" });
          img.src = url;
        } catch (e) {
          resolve({ ok: false, reason: String(e) });
        }
      });
    });
  }));
}

async function cameraSnapshot(page) {
  return page.evaluate(() => {
    const vp = window.__vuViewProj;
    if (!Array.isArray(vp) || vp.length < 16) return null;
    return vp.slice(0, 16);
  });
}

function cameraChanged(a, b, eps = 1e-4) {
  if (!a || !b || a.length !== b.length) return false;
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
  return sum > eps;
}

const cameraResult = (a, b) => {
  const pass = cameraChanged(a, b);
  return { pass, detail: pass ? "viewProj changed" : "viewProj unchanged" };
};

async function waitForCamera(page) {
  await page.waitForFunction(() => Array.isArray(window.__vuViewProj) && window.__vuViewProj.length >= 16, null, { timeout: 10000 });
}

/** Finish tap-focus easing and orbit inertia so they cannot leak into the next gesture. */
async function settleCamera(page) {
  await page.evaluate(() => {
    if (typeof window.__vuTickCameraMotion !== "function") return;
    const later = performance.now() + 5000;
    for (let i = 0; i < 200 && window.__vuTickCameraMotion(later, 0.05); i++);
  });
}

async function mouseDrag(page, from, to, { button = "left", shift = false, steps = 3 } = {}) {
  await page.mouse.move(from.x, from.y);
  if (shift) await page.keyboard.down("Shift");
  await page.mouse.down({ button });
  await page.mouse.move(to.x, to.y, { steps });
  await page.mouse.up({ button });
  if (shift) await page.keyboard.up("Shift");
  await page.waitForTimeout(80);
}

async function mouseGesture(page, dx, dy, opts) {
  const box = await page.locator("#view").boundingBox();
  if (!box) return { pass: false, detail: "no canvas" };
  await waitForCamera(page);
  const from = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.4 };
  const before = await cameraSnapshot(page);
  // Few steps — software GL is slow and multi-step drags can stall for tens of seconds.
  await mouseDrag(page, from, { x: from.x + dx, y: from.y + dy }, opts);
  return cameraResult(before, await cameraSnapshot(page));
}

// Mouse mapping in the app: right-drag orbits, left-drag (or Shift-drag) pans.
const mouseOrbit = (page) => mouseGesture(page, 80, 20, { button: "right" });
const mousePan = (page) => mouseGesture(page, -60, 40, { shift: true });

async function mouseWheel(page) {
  const box = await page.locator("#view").boundingBox();
  if (!box) return { pass: false, detail: "no canvas" };
  await waitForCamera(page);
  const before = await cameraSnapshot(page);
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.4);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(120);
  return cameraResult(before, await cameraSnapshot(page));
}

const textOf = (page, sel) => page.evaluate((s) => document.querySelector(s)?.textContent?.trim() || "", sel);
const selectedId = (page) => page.evaluate(() => window.__vuSelectedId ?? -1);

/** Frame the church through the list, deselect, and return where it sits on screen. */
async function frameChurch(page) {
  await selectBuildingByName(page, CHURCH);
  await settlePanel(page);
  const named = await textOf(page, "#details h2");
  const at = await page.evaluate(() => {
    const p = window.__vuSelectedScreen;
    const r = document.getElementById("view").getBoundingClientRect();
    return p ? { x: r.left + p.x, y: r.top + p.y } : null;
  });
  await press(page, "#close-details");
  await settlePanel(page);
  return { named, at };
}

async function dragDoesNotSelect(page) {
  const { at } = await frameChurch(page);
  if (!at) return { pass: false, detail: "church not on screen" };
  const beforeSel = await selectedId(page);
  await mouseDrag(page, at, { x: at.x + 100, y: at.y + 40 }, { steps: 6 });
  await page.waitForTimeout(150);
  const afterSel = await selectedId(page);
  const h2 = await page.locator("#details h2").count();
  const pass = beforeSel < 0 ? afterSel < 0 && h2 === 0 : afterSel === beforeSel;
  return { pass, detail: `before=${beforeSel} after=${afterSel} h2=${h2}` };
}

async function waitForSelection(page) {
  await page.waitForFunction(() => (window.__vuSelectedId ?? -1) >= 0, null, { timeout: 3000 }).catch(() => {});
  return textOf(page, "#details h2");
}

async function clickBuildingInScene(page) {
  // Focus church via list so it is framed, deselect, then click where it sits.
  const { named, at } = await frameChurch(page);
  if (!/Villanova Church/i.test(named)) return { pass: false, detail: `list select failed: ${named}` };
  if (!at) return { pass: false, detail: "church not on screen" };
  await page.mouse.click(at.x, at.y);
  const after = await waitForSelection(page);
  await settleCamera(page);
  const pass = /Villanova Church|Falvey|Tolentine|Alumni|Mendel|Connelly/i.test(after);
  return { pass, detail: `selected="${after}"` };
}

// ---- UI helpers -------------------------------------------------------------

const item = (sel, name) => ({ sel, name });

/**
 * Find a point where a real press lands on the control. Scrolls only the panel's
 * own scroller and waits for the drawer transition. Playwright's actionability
 * loop costs many frames per action on a busy software-GL host.
 */
async function hitPoint(page, target) {
  const spec = typeof target === "string" ? { sel: target } : target;
  const res = await page.evaluate(async ({ sel, name }) => {
    const find = () => [...document.querySelectorAll(sel)].find((el) => name == null || el.textContent.trim() === name);
    const panel = document.getElementById("panel");
    const scroll = document.querySelector(".panel-scroll");
    let why = "missing";
    // The app resets panel scroll in the frame after a selection or route change.
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    for (let attempt = 0; attempt < 20; attempt++) {
      await Promise.race([
        Promise.all(panel.getAnimations().map((a) => a.finished.catch(() => {}))),
        new Promise((r) => setTimeout(r, 1500)),
      ]);
      const el = find();
      if (el) {
        let r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1 || getComputedStyle(el).visibility === "hidden") why = "hidden";
        else if (el.closest("[inert]")) why = "inert";
        else {
          if (scroll.contains(el) && /auto|scroll/.test(getComputedStyle(scroll).overflowY)) {
            const s = scroll.getBoundingClientRect();
            if (r.top < s.top || r.bottom > s.bottom) {
              scroll.scrollTop += r.top + r.height / 2 - (s.top + s.height / 2);
              r = el.getBoundingClientRect();
            }
          }
          for (const [fx, fy] of [[0.5, 0.5], [0.75, 0.5], [0.25, 0.5], [0.5, 0.3], [0.5, 0.7]]) {
            const x = r.left + r.width * fx;
            const y = r.top + r.height * fy;
            const top = document.elementFromPoint(x, y);
            if (top && (top === el || el.contains(top))) return { x, y };
            why = top ? `covered by ${top.id || top.className || top.tagName}` : "offscreen";
          }
        }
      } else why = "missing";
      await new Promise((r) => setTimeout(r, 150));
    }
    return { why };
  }, spec);
  if (res.why) throw new Error(`cannot press ${spec.sel}${spec.name ? ` "${spec.name}"` : ""}: ${res.why}`);
  return res;
}

/** Real user input on a control: a tap on touch configs, a click on desktop. */
async function press(page, target) {
  const { x, y } = await hitPoint(page, target);
  if (inputs.get(page)?.touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

async function fill(page, sel, value) {
  await page.locator(sel).fill(value, { timeout: ACTION_TIMEOUT_MS });
}

const isPhoneLayout = (page) => page.evaluate(() => window.matchMedia("(max-width: 699px), (max-height: 500px)").matches);
const panelToggle = async (page) => ((await isPhoneLayout(page)) ? "#sheet-toggle" : "#drawer-tab");
const panelCollapsed = (page) => page.evaluate(() => document.getElementById("panel").classList.contains("collapsed"));

async function ensureSheetExpanded(page) {
  if (await panelCollapsed(page)) {
    await press(page, await panelToggle(page));
    await settlePanel(page);
  }
}

const listNames = (page, sel = LIST_ITEM) => page.evaluate((s) => [...document.querySelectorAll(s)].map((b) => b.textContent.trim()), sel);

/**
 * Back to the idle list: no route, no picker, no selection, empty search, panel open.
 * Reset only — the checks themselves drive these controls with real input.
 */
async function clearSelectionState(page) {
  await page.evaluate(() => {
    const $ = (id) => document.getElementById(id);
    if ($("route-clear")) $("route-clear").click();
    else if ([...document.querySelectorAll("body > select")].some((s) => Number(s.value) >= 0)) {
      // An abandoned picker leaves an endpoint behind; reset it for the next check.
      $("clear-route")?.click();
    }
    $("go-back")?.click();
    $("close-details")?.click();
    const search = $("search");
    if (search.value) {
      search.value = "";
      search.dispatchEvent(new Event("input", { bubbles: true }));
    }
    document.activeElement?.blur?.();
    document.querySelector(".panel-scroll").scrollTop = 0;
  });
  await ensureSheetExpanded(page);
}

async function selectBuildingByName(page, name) {
  await clearSelectionState(page);
  await fill(page, "#search", name);
  await press(page, item(LIST_ITEM, name));
  await page.waitForFunction((want) => document.querySelector("#details h2")?.textContent === want, name, { timeout: 5000 });
  return true;
}

async function uiSearchFilter(page) {
  const checks = [];
  await clearSelectionState(page);
  await fill(page, "#search", "Falvey");
  const falveyCount = (await listNames(page)).length;
  checks.push(ok("search-falvey", falveyCount >= 1 && falveyCount <= 5, `count=${falveyCount}`));
  await fill(page, "#search", "Maggitti");
  const magCount = (await listNames(page)).length;
  checks.push(ok("search-maggitti", magCount >= 1 && magCount <= 3, `count=${magCount}`));
  // Count labels from the opening view; earlier drags may have turned away from campus.
  const labels = await page.evaluate(async (home) => {
    if (home) window.__vuCameraPose(home.tx, home.tz, home.yaw, home.pitch, home.distance);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return document.querySelectorAll(".map-label").length;
  }, inputs.get(page).home);
  checks.push(ok("map-labels-present", labels >= 1, `labels=${labels}`));
  await fill(page, "#search", "zzznomatch999");
  const none = (await listNames(page)).length;
  checks.push(ok("search-no-results", none === 0, `count=${none}`));
  checks.push(await categoryCheck(page));
  await clearSelectionState(page);
  return checks;
}

/** There is no category filter: search by name, open a result, read its category in the sheet. */
async function categoryCheck(page) {
  const expected = BUILDING_INFO.find((b) => b.name === FALVEY)?.kind;
  if (!expected) return ok("category-library", false, `no kind for ${FALVEY} in data/building_info.json`);
  await fill(page, "#search", "Library");
  const names = await listNames(page);
  const stray = names.filter((n) => !`${n}; ${ALIASES.get(n) || ""}`.toLowerCase().includes("library"));
  if (names.length < 1 || names.length > 8 || stray.length || !names.includes(FALVEY)) {
    return ok("category-library", false, `count=${names.length} names=${names.join("|")}`);
  }
  await press(page, item(LIST_ITEM, FALVEY));
  await settlePanel(page);
  const title = await textOf(page, "#details h2");
  const kind = await textOf(page, "#detail-kind");
  const shown = await page.locator("#detail-kind").isVisible();
  return ok(
    "category-library",
    title === FALVEY && kind === expected && shown,
    `kind="${kind}" expected="${expected}" shown=${shown} count=${names.length}`,
  );
}

// ---- Routes -----------------------------------------------------------------

/** Open the destination/start picker from the selected building's sheet. */
async function openPicker(page, action) {
  await press(page, action);
  const heading = await textOf(page, "#details h2");
  const want = action === "#use-from" ? "Where to?" : "Where are you?";
  if (heading !== want) throw new Error(`${action} opened "${heading}", expected "${want}"`);
  await press(page, "#go-pick");
  await page.locator("#go-search").waitFor({ state: "visible", timeout: ACTION_TIMEOUT_MS });
}

async function pickOtherEnd(page, name) {
  await fill(page, "#go-search", name);
  await press(page, item(GO_ITEM, name));
  await page.waitForFunction(() => !!document.getElementById("route").textContent.trim(), null, { timeout: 5000 }).catch(() => {});
  return routeState(page);
}

/** Current route flow: select a building, Route from/to here, pick the other end. */
async function routeVia(page, action, from, to) {
  await selectBuildingByName(page, action === "#use-from" ? from : to);
  await openPicker(page, action);
  return pickOtherEnd(page, action === "#use-from" ? to : from);
}

const routeState = (page) => page.evaluate(() => {
  const box = document.getElementById("route");
  const r = window.__vuRoute;
  return {
    active: !!r,
    from: r?.from || "",
    to: r?.to || "",
    text: (box.innerText || box.textContent || "").trim(),
    summary: document.getElementById("route-summary")?.textContent || "",
    steps: [...box.querySelectorAll("li")].map((li) => li.textContent),
    visible: box.getBoundingClientRect().height > 0,
  };
});

const routeOk = (r, from, to) => r.active && r.visible && r.from === from && r.to === to &&
  /Walking route/i.test(r.text) && /\d\s*k?m ·/i.test(r.summary);

async function clearRoute(page) {
  await press(page, "#route-clear");
  await page.waitForFunction(() => !window.__vuRoute, null, { timeout: 3000 }).catch(() => {});
  return routeState(page);
}

async function uiRouteFlow(page) {
  const checks = [];
  await selectBuildingByName(page, TOLENTINE);
  // #route-section stays hidden until a route exists.
  const idleRoute = await page.evaluate(() => {
    const el = document.getElementById("route-section");
    const shown = getComputedStyle(el).display !== "none" && el.getBoundingClientRect().height > 0;
    return { shown, text: shown ? el.innerText : "" };
  });
  checks.push(ok("route-section-hidden-without-route", !idleRoute.shown, idleRoute.shown ? `shown: ${oneLine(idleRoute.text)}` : "hidden"));
  await openPicker(page, "#use-from");
  const r = await pickOtherEnd(page, FALVEY);
  checks.push(ok("route-computed", routeOk(r, TOLENTINE, FALVEY), oneLine(r.text)));
  checks.push(ok("route-steps-visible", r.visible && /Head out|Arrive|Turn/i.test(r.steps.join(" ")), `steps=${r.steps.length}`));
  const collapsed = await page.locator("#details.collapsed").count();
  checks.push(ok("details-collapsed-on-route", collapsed === 1));
  if (!r.active) {
    checks.push(ok("clear-route", false, "no route to clear"));
    return checks;
  }
  const cleared = await clearRoute(page);
  checks.push(ok("clear-route", !cleared.active && cleared.text === "", oneLine(cleared.text)));
  return checks;
}

async function routeFromToButtons(page) {
  const r = await routeVia(page, "#use-to", TOLENTINE, FALVEY);
  const pass = routeOk(r, TOLENTINE, FALVEY);
  if (r.active) await clearRoute(page);
  return ok("route-from-to-buttons", pass, `Route to here: ${oneLine(r.text, 70)}`);
}

/**
 * The same route flow driven with DOM events, for the bulk random sample. The
 * fixed routes above already prove these controls take real input.
 */
const routeInPage = (page, action, from, to) => page.evaluate(async ({ action, from, to, listSel, goSel }) => {
  const $ = (id) => document.getElementById(id);
  const click = (el, what) => {
    if (!el || el.getBoundingClientRect().height < 1) throw new Error(`${what} not shown`);
    el.click();
  };
  const type = (id, v) => { $(id).value = v; $(id).dispatchEvent(new Event("input", { bubbles: true })); };
  const find = (sel, name) => [...document.querySelectorAll(sel)].find((b) => b.textContent.trim() === name);
  const [first, second] = action === "use-from" ? [from, to] : [to, from];
  ($("route-clear") || $("clear-route")).click();
  $("go-back")?.click();
  $("close-details")?.click();
  if ($("panel").classList.contains("collapsed")) {
    const phone = matchMedia("(max-width: 699px), (max-height: 500px)").matches;
    $(phone ? "sheet-toggle" : "drawer-tab").click();
  }
  type("search", first);
  click(find(listSel, first), `list item ${first}`);
  click($(action), action);
  click($("go-pick"), "go-pick");
  type("go-search", second);
  click(find(goSel, second), `picker item ${second}`);
  await new Promise((r) => requestAnimationFrame(r));
}, { action, from, to, listSel: LIST_ITEM, goSel: GO_ITEM });

async function randomRoutes(page, n = 12) {
  await clearSelectionState(page);
  const usable = (await listNames(page)).filter(Boolean);
  if (usable.length < 2) return ok("random-routes", false, `only ${usable.length} buildings listed`);
  let okCount = 0;
  let failCount = 0;
  const fails = [];
  for (let i = 0; i < n; i++) {
    const ai = Math.floor(Math.random() * usable.length);
    const bi = (ai + 1 + Math.floor(Math.random() * (usable.length - 1))) % usable.length;
    const a = usable[ai];
    const b = usable[bi];
    try {
      await routeInPage(page, i % 2 ? "use-to" : "use-from", a, b);
      const r = await routeState(page);
      if (routeOk(r, a, b)) okCount++;
      else {
        failCount++;
        fails.push(`${a}→${b}: ${oneLine(r.text, 50) || "no route"}`);
      }
    } catch (e) {
      if (isFatal(e)) throw e;
      failCount++;
      fails.push(`${a}→${b}: ${errText(e, 90)}`);
    }
  }
  await clearSelectionState(page);
  return ok("random-routes", failCount === 0, `ok=${okCount} fail=${failCount} ${fails.slice(0, 3).join("; ")}`);
}

// ---- Layout -----------------------------------------------------------------

async function panelOverflow(page) {
  return page.evaluate(() => {
    const panel = document.getElementById("panel");
    const scroll = document.querySelector(".panel-scroll");
    if (!panel) return { pass: false, detail: "no panel" };
    const pOverflow = panel.scrollWidth > panel.clientWidth + 1;
    const sOverflow = scroll ? scroll.scrollWidth > scroll.clientWidth + 1 : false;
    return {
      pass: !pOverflow && !sOverflow && panel.clientWidth > 0,
      detail: `panel ${panel.scrollWidth}/${panel.clientWidth} scroll ${scroll?.scrollWidth}/${scroll?.clientWidth}`,
    };
  });
}

/** Visible panel sections must not intersect (overlap) each other. */
async function panelSectionsNoOverlap(page) {
  return page.evaluate(() => {
    const scroll = document.querySelector(".panel-scroll");
    if (!scroll) return { pass: false, detail: "no panel-scroll" };
    const sections = [...scroll.children].filter((el) => {
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return s.display !== "none" && s.visibility !== "hidden" && r.height > 1 && r.width > 1;
    });
    const hits = [];
    for (let i = 0; i < sections.length; i++) {
      for (let j = i + 1; j < sections.length; j++) {
        const a = sections[i].getBoundingClientRect();
        const b = sections[j].getBoundingClientRect();
        const overlap = !(a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5 || a.right <= b.left + 0.5 || b.right <= a.left + 0.5);
        if (overlap) {
          hits.push(`${sections[i].id || sections[i].className}∩${sections[j].id || sections[j].className}`);
        }
      }
    }
    return { pass: hits.length === 0 && sections.length > 0, detail: hits.join("; ") || `sections=${sections.length}` };
  });
}

/** Selected building screen projection must sit in the map area not covered by the panel. */
async function selectedInClearMap(page) {
  return page.evaluate(() => {
    const stage = document.querySelector(".stage")?.getBoundingClientRect();
    const panel = document.getElementById("panel")?.getBoundingClientRect();
    const p = window.__vuSelectedScreen;
    if (!stage || !panel || !p) return { pass: false, detail: `missing stage/panel/proj p=${JSON.stringify(p)}` };
    const x = stage.left + p.x;
    const y = stage.top + p.y;
    // A narrow panel is docked at the side (desktop drawer, wide phone landscape).
    const side = panel.width < stage.width * 0.6;
    const clear = side
      ? { left: stage.left, top: stage.top, right: panel.left - 4, bottom: stage.bottom }
      : { left: stage.left, top: stage.top, right: stage.right, bottom: panel.top - 4 };
    const inside = x >= clear.left && x <= clear.right && y >= clear.top && y <= clear.bottom;
    return {
      pass: inside,
      detail: `xy=(${x.toFixed(0)},${y.toFixed(0)}) ${side ? `clearRight=${clear.right.toFixed(0)}` : `clearBottom=${clear.bottom.toFixed(0)}`}`,
    };
  });
}

async function measureTapTargets(page) {
  return page.evaluate(() => {
    const els = [...document.querySelectorAll(
      "#building-list .b-item, #go-results .b-item, .ghost, .detail-actions button, .icon-btn, #sheet-toggle, #drawer-tab, .field input",
    )].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
    });
    let checked = 0;
    const bad = [];
    for (const el of els.slice(0, 40)) {
      const r = el.getBoundingClientRect();
      checked++;
      // WCAG AAA ~44px; allow 32px for dense list rows on desktop.
      if (r.height < 28 || r.width < 28) bad.push(`${el.id || el.className} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    return { checked, bad };
  });
}

/** Measure controls in both the idle list and the selected sheet. */
async function tapTargets(page) {
  await clearSelectionState(page);
  const idle = await measureTapTargets(page);
  await selectBuildingByName(page, CHURCH);
  await settlePanel(page);
  const sel = await measureTapTargets(page);
  const bad = [...idle.bad, ...sel.bad];
  const checked = idle.checked + sel.checked;
  return { pass: bad.length === 0 && checked > 0, detail: `bad=${bad.length}/${checked} ${bad.slice(0, 2).join(", ")}` };
}

async function panelScrollCollapse(page) {
  const checks = [];
  // Selecting hides the list on most layouts, so scroll the full building list.
  await clearSelectionState(page);
  await settlePanel(page);
  const scroll = page.locator(".panel-scroll");
  const box = await scroll.boundingBox();
  if (box && box.height > 20) {
    const read = () => scroll.evaluate((el) => el.scrollTop);
    await scroll.evaluate((el) => { el.scrollTop = 0; });
    const before = await read();
    const input = inputs.get(page);
    let how = "wheel";
    if (input.touch && input.engine !== "chromium") {
      // Playwright has no wheel in mobile WebKit; scroll the container directly
      // and require that it is a real, user-scrollable overflow container.
      how = "scrollBy";
      await scroll.evaluate((el) => {
        if (/auto|scroll/.test(getComputedStyle(el).overflowY)) el.scrollBy(0, 160);
      });
    } else if (input.touch) {
      how = "swipe";
      const x = box.x + box.width * 0.6;
      // Rest before lifting: a fling would swallow the next tap.
      await touchGesture(page, touchFrames([{ x, y: box.y + box.height * 0.8 }], [{ x, y: box.y + box.height * 0.2 }], 6), { restMs: 120 });
    } else {
      await page.mouse.move(box.x + box.width * 0.5, box.y + Math.min(36, box.height * 0.35));
      await page.mouse.wheel(0, 160);
    }
    await page.waitForFunction((b) => document.querySelector(".panel-scroll").scrollTop > b, before, { timeout: 3000 }).catch(() => {});
    const after = await read();
    checks.push(ok("panel-scroll", after > before, `${how} ${before}→${Math.round(after)}`));
    await scroll.evaluate((el) => { el.scrollTop = 0; });
  } else {
    checks.push(ok("panel-scroll", false, "panel-scroll not measurable"));
  }

  const toggle = await panelToggle(page);
  await press(page, toggle);
  await settlePanel(page);
  checks.push(ok("sheet-collapse", await panelCollapsed(page), toggle));
  await press(page, toggle);
  await settlePanel(page);
  checks.push(ok("sheet-expand", !(await panelCollapsed(page)), toggle));
  return checks;
}

/** Each control must exist, be visible, sized, enabled for input and inside the viewport. */
async function probeControls(page, state, selectors) {
  await settlePanel(page);
  return page.evaluate(({ state, selectors }) => {
    const scroll = document.querySelector(".panel-scroll");
    const missing = [];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      const id = sel.replace(/^#/, "");
      if (!el) { missing.push(`${id}:missing`); continue; }
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") { missing.push(`${id}:hidden`); continue; }
      if (el.closest("[inert]")) { missing.push(`${id}:inert`); continue; }
      let r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) { missing.push(`${id}:zero`); continue; }
      if (scroll.contains(el)) {
        // Controls below the fold count when the panel can scroll them into view.
        const s = scroll.getBoundingClientRect();
        if (r.top < s.top || r.top + Math.min(r.height, 20) > s.bottom) {
          if (/auto|scroll/.test(getComputedStyle(scroll).overflowY)) scroll.scrollTop += r.top - s.top;
          r = el.getBoundingClientRect();
          if (r.bottom <= s.top || r.top >= s.bottom) { missing.push(`${id}:clipped`); continue; }
        }
      }
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.top >= innerHeight) missing.push(`${id}:offscreen`);
    }
    scroll.scrollTop = 0;
    return { pass: missing.length === 0, detail: missing.join(",") || `${state}: ${selectors.length} controls` };
  }, { state, selectors });
}

/** Assert the controls each state offers are reachable: closed, idle, selected, picking, route. */
async function controlsReachableEveryState(page) {
  const checks = [];
  const probe = async (state, selectors) => {
    const r = await probeControls(page, state, selectors);
    checks.push(ok(`controls-reachable-${state}`, r.pass, r.detail));
  };
  const phone = await isPhoneLayout(page);
  const toggle = await panelToggle(page);

  await clearSelectionState(page);
  await press(page, toggle);
  await probe("closed", phone ? [toggle, "#search"] : [toggle]);

  await ensureSheetExpanded(page);
  await probe("idle", [toggle, "#search", LIST_ITEM]);

  await selectBuildingByName(page, TOLENTINE);
  await probe("selected", [toggle, "#search", "#close-details", "#use-from", "#use-to"]);
  const detailsFirst = await page.evaluate(() => {
    const scroll = document.querySelector(".panel-scroll");
    if (!scroll || !scroll.firstElementChild) return { pass: false, detail: "no scroll" };
    const first = scroll.firstElementChild;
    return { pass: first.id === "details", detail: `first=${first.id || first.className}` };
  });
  checks.push(ok("details-first-after-select", detailsFirst.pass, detailsFirst.detail));

  // The phone sheet swaps the campus search for the picker's own search.
  const goSearch = phone ? [] : ["#search"];
  await press(page, "#use-from");
  const ask = await probeControls(page, "ask", [toggle, ...goSearch, "#go-back", "#go-locate", "#go-pick"]);
  await press(page, "#go-pick");
  const pick = await probeControls(page, "pick", [toggle, ...goSearch, "#go-back", "#go-search", GO_ITEM]);
  checks.push(ok("controls-reachable-picker", ask.pass && pick.pass, `${ask.detail}; ${pick.detail}`));

  const r = await pickOtherEnd(page, FALVEY);
  await probe("route", [toggle, "#search", "#route-summary", "#route-clear"]);
  if (r.active) await clearRoute(page);
  return checks;
}

async function estimateFps(page) {
  // Cap wait — software GL with shadows can be a few FPS; don't block the suite.
  return page.evaluate(async () => {
    let frames = 0;
    const start = performance.now();
    await new Promise((resolve) => {
      const tick = () => {
        frames++;
        if (performance.now() - start > 600 || frames >= 30) resolve();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    const elapsed = Math.max(0.001, (performance.now() - start) / 1000);
    return Math.round(frames / elapsed);
  });
}

// ---- Touch input ------------------------------------------------------------

const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** CDP touch with explicit timestamps so a slow host cannot turn a tap into a long press. */
function cdpTouch(input, type, pts, dtMs = 16) {
  input.clock += dtMs / 1000;
  return input.cdp.send("Input.dispatchTouchEvent", {
    type,
    timestamp: input.clock,
    touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i })),
  });
}

/**
 * One gesture as a list of frames, each holding the position of every finger.
 * Chromium gets native CDP touches. WebKit has no multi-touch driver, so it gets
 * the events a browser would emit: PointerEvents (one-finger orbit and taps) and,
 * for two fingers, the TouchEvents the app's pinch/pan handler listens to.
 */
async function touchGesture(page, frames, { holdMs = 16, restMs = 16 } = {}) {
  const input = inputs.get(page);
  if (input.cdp) {
    // Stay slightly behind wall time so later native taps are not out of order.
    input.clock = Math.max(input.clock + 0.05, Date.now() / 1000 - 0.6);
    await cdpTouch(input, "touchStart", frames[0]);
    for (const f of frames.slice(1)) await cdpTouch(input, "touchMove", f, holdMs);
    if (restMs > 100) {
      for (let i = 0; i < 3; i++) await cdpTouch(input, "touchMove", frames[frames.length - 1], 60);
    }
    await cdpTouch(input, "touchEnd", [], restMs);
    return;
  }
  await page.evaluate(({ frames, holdMs, restMs }) => {
    const first = frames[0];
    const last = frames[frames.length - 1];
    const target = document.elementFromPoint(first[0].x, first[0].y) || document.getElementById("view");
    let clock = performance.now();
    const stamp = (ev) => { Object.defineProperty(ev, "timeStamp", { value: clock }); return ev; };
    const pointer = (type, p, i) => target.dispatchEvent(stamp(new PointerEvent(type, {
      bubbles: true, cancelable: true, composed: true, pointerId: 10 + i, pointerType: "touch",
      clientX: p.x, clientY: p.y, buttons: type === "pointerup" ? 0 : 1,
      button: type === "pointermove" ? -1 : 0, isPrimary: i === 0,
    })));
    const touch = (type, pts, changed) => {
      const mk = (list) => list.map((p, i) => ({
        identifier: i, clientX: p.x, clientY: p.y, pageX: p.x, pageY: p.y,
        screenX: p.x, screenY: p.y, target, radiusX: 1, radiusY: 1, force: 1,
      }));
      const ev = stamp(new Event(type, { bubbles: true, cancelable: true }));
      Object.defineProperty(ev, "touches", { value: mk(pts) });
      Object.defineProperty(ev, "targetTouches", { value: mk(pts) });
      Object.defineProperty(ev, "changedTouches", { value: mk(changed) });
      target.dispatchEvent(ev);
    };
    const multi = first.length > 1;
    first.forEach((p, i) => pointer("pointerdown", p, i));
    if (multi) touch("touchstart", first, first);
    for (const f of frames.slice(1)) {
      clock += holdMs;
      f.forEach((p, i) => pointer("pointermove", p, i));
      if (multi) touch("touchmove", f, f);
    }
    clock += restMs;
    last.forEach((p, i) => pointer("pointerup", p, i));
    if (multi) touch("touchend", [], last);
  }, { frames, holdMs, restMs });
}

const touchFrames = (from, to, steps) =>
  Array.from({ length: steps + 1 }, (_, i) => from.map((p, k) => lerp(p, to[k], i / steps)));

// A few still frames at the end bleed off release velocity, limiting orbit inertia.
const dragFrames = (from, to, steps = 6) => [...touchFrames([from], [to], steps), ...Array(4).fill([to])];
const touchDrag = (page, from, to) => touchGesture(page, dragFrames(from, to));
const touchTap = (page, p) => touchGesture(page, [[p]], { restMs: 60 });

/** A point in the open map, clear of the panel and top chrome. */
async function openMapPoint(page) {
  return page.evaluate(() => {
    const c = document.getElementById("view").getBoundingClientRect();
    const p = document.getElementById("panel").getBoundingClientRect();
    const side = p.width < c.width * 0.6;
    const right = side ? Math.min(c.right, p.left) : c.right;
    const bottom = side ? c.bottom : Math.min(c.bottom, p.top);
    const top = c.top + 50;
    return { x: (c.left + right) / 2, y: Math.max(top + 20, (top + bottom) / 2 - 20) };
  });
}

async function touchCameraCheck(page, name, frames) {
  await waitForCamera(page);
  const before = await cameraSnapshot(page);
  await touchGesture(page, frames);
  await page.waitForTimeout(150);
  const r = cameraResult(before, await cameraSnapshot(page));
  await settleCamera(page);
  return ok(name, r.pass, r.detail);
}

// ---- Config runner ----------------------------------------------------------

async function screenshot(page, name, alias) {
  const shot = path.join(ARTIFACTS, name);
  await page.screenshot({ path: shot, type: "png", scale: "css", timeout: 45000 });
  const copies = [];
  if (path.resolve(OUT_DIR) !== path.resolve(ARTIFACTS)) copies.push(path.join(OUT_DIR, name));
  if (alias) {
    copies.push(path.join(ARTIFACTS, alias));
    if (path.resolve(OUT_DIR) !== path.resolve(ARTIFACTS)) copies.push(path.join(OUT_DIR, alias));
  }
  for (const c of copies) fs.copyFileSync(shot, c);
}

function makeStepper(run) {
  const step = async (label, fn, limitMs = STEP_TIMEOUT_MS) => {
    if (run.aborted) throw new HarnessTimeout("configuration aborted");
    run.step = label;
    const t0 = Date.now();
    const out = await withTimeout(Promise.resolve().then(fn), limitMs, `step ${label} timed out after ${limitMs}ms`);
    console.log(`  ${label} ${Date.now() - t0}ms`);
    return out;
  };
  /** Run a check group; an ordinary error fails that group, a hang or crash ends the config. */
  const check = async (label, name, fn, limitMs) => {
    try {
      const out = await step(label, fn, limitMs);
      for (const c of [out].flat()) run.row.checks.push(c.name ? c : ok(name, c.pass, c.detail));
    } catch (e) {
      if (isFatal(e) || run.aborted) throw e;
      run.row.checks.push(ok(name, false, errText(e)));
    }
  };
  return { step, check };
}

async function openMap(run, contextOptions, touch) {
  const { row } = run;
  const context = await run.browser.newContext(contextOptions);
  // Fixed live-weather reading: third-party rate limits are not app errors.
  await context.route("https://api.open-meteo.com/**", (r) => r.fulfill({
    json: { current: { weather_code: 0, precipitation: 0, snowfall: 0, cloud_cover: 10, is_day: 1, temperature_2m: 20 } },
  }));
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.setDefaultNavigationTimeout(60000);
  page.on("crash", () => { run.crashed = true; });
  inputs.set(page, {
    engine: row.engine,
    touch,
    cdp: touch && row.engine === "chromium" ? await context.newCDPSession(page) : null,
    clock: Date.now() / 1000,
  });
  const consoleErrors = [];
  const failedReqs = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(String(err)));
  page.on("requestfailed", (req) => {
    // favicon 404 is noise
    if (!/favicon/i.test(req.url())) failedReqs.push(`${req.url()} ${req.failure()?.errorText || ""}`);
  });

  const t0 = Date.now();
  await page.goto(MAP_URL, { waitUntil: "domcontentloaded", timeout: 60000 });
  await waitForMap(page);
  row.loadMs = Date.now() - t0;
  inputs.get(page).home = await page.evaluate(() => window.__vuOrbitPose?.() || null);
  row.notes.push(`quality=${await page.evaluate(() => window.__vuQuality)}`);

  const softConsole = consoleErrors.filter((e) =>
    !/favicon/i.test(e) && !/GroupMarkerNotSet|GPU stall|fallback to software WebGL/i.test(e));
  row.checks.push(ok("load-no-console-errors", softConsole.length === 0, softConsole.slice(0, 3).join(" | ")));
  row.checks.push(ok("load-no-failed-requests", failedReqs.length === 0, failedReqs.slice(0, 3).join(" | ")));
  return page;
}

const pixelCheck = (name) => async (page) => {
  const pix = await canvasPixels(page);
  return ok(name, pix.ok, JSON.stringify(pix));
};

async function selectionLayoutChecks(page, check) {
  await check("selectChurch", "panel-sections-no-overlap", async () => {
    await selectBuildingByName(page, CHURCH);
    await settlePanel(page);
    return panelSectionsNoOverlap(page);
  });
  await check("framed", "selected-in-clear-map", () => selectedInClearMap(page));
}

async function uiChecks(page, check) {
  await check("search", "search-filter", () => uiSearchFilter(page));
  await check("route", "route-flow", () => uiRouteFlow(page));
  await check("routeBtns", "route-from-to-buttons", () => routeFromToButtons(page));
  await check("panelScroll", "panel-scroll-collapse", () => panelScrollCollapse(page));
  await check("reachable", "controls-reachable", () => controlsReachableEveryState(page));
  await check("taps", "tap-target-sizes", () => tapTargets(page));
  await check("overflow", "no-horizontal-overflow", () => panelOverflow(page));
}

async function runDesktop(run, width, height) {
  const { step, check } = makeStepper(run);
  const page = await step("load", () => openMap(run, { viewport: { width, height }, deviceScaleFactor: 1 }, false));

  await check("webgl", "webgl-nonblank", () => pixelCheck("webgl-nonblank")(page));
  await check("orbit", "orbit-mouse-drag", () => mouseOrbit(page));
  await check("pan", "pan-shift-drag", () => mousePan(page));
  await check("zoom", "zoom-wheel", () => mouseWheel(page));
  await check("dragNoSelect", "drag-does-not-select", () => dragDoesNotSelect(page));
  await check("sceneClick", "scene-click-selects-building", () => clickBuildingInScene(page));
  await selectionLayoutChecks(page, check);
  await uiChecks(page, check);
  await check("randomRoutes", "random-routes", () => randomRoutes(page, QUICK ? 3 : 8), 150000);

  try { run.row.fpsEst = await step("fps", () => estimateFps(page), 20000); } catch (e) {
    if (run.aborted || run.crashed) throw e;
  }

  // Screenshot one representative laptop size (fresh select — not after pan)
  if (run.row.engine === "chromium" && width === 1440 && height === 900) {
    await step("screenshot", async () => {
      await selectBuildingByName(page, CHURCH);
      await settlePanel(page);
      await screenshot(page, "test_laptop.png");
    });
  }
}

async function mapCoverage(page) {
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
    for (const sel of ["#panel", ".brand", ".top-actions", "#drawer-tab", "#about-toggle"]) add(document.querySelector(sel));
    const step = 2;
    let covered = 0;
    let total = 0;
    for (let y = 0; y < vh; y += step) {
      for (let x = 0; x < vw; x += step) {
        total++;
        if (rects.some((r) => x >= r.left && x < r.right && y >= r.top && y < r.bottom)) covered++;
      }
    }
    return 1 - covered / Math.max(1, total);
  });
}

function touchViewport(descriptor, orientation, opts) {
  return opts.viewport || (orientation === "landscape"
    ? { width: descriptor.viewport.height, height: descriptor.viewport.width }
    : { ...descriptor.viewport });
}

async function runTouch(run, deviceName, orientation, opts = {}) {
  const { row } = run;
  const { step, check } = makeStepper(run);
  const descriptor = DUO_DEVICES[deviceName] || devices[deviceName];
  const isLandscape = orientation === "landscape";
  const viewport = touchViewport(descriptor, orientation, opts);
  const page = await step("load", () => openMap(run, {
    ...descriptor,
    viewport,
    hasTouch: true,
    isMobile: descriptor.isMobile ?? true,
  }, true));

  await check("webgl", "webgl-nonblank", () => pixelCheck("webgl-nonblank")(page));

  // Map coverage at first load (nothing selected, sheet peeked or drawer closed).
  await check("coverage", "map-coverage-70", async () => {
    const coverage = await mapCoverage(page);
    row.mapCoverage = coverage;
    row.notes.push(`map coverage ${(coverage * 100).toFixed(1)}%`);
    return { pass: coverage >= 0.70, detail: `uncovered=${coverage.toFixed(3)}` };
  });

  // Duo / polish screenshots before select so the peek sheet stays collapsed.
  if (opts.shotPrefix) {
    await step("screenshot", () => screenshot(page, `${opts.shotPrefix}.png`));
    row.notes.push(`screenshot ${opts.shotPrefix}.png`);
  }

  // Fresh select BEFORE orbit/pan so framing + screenshots are not polluted by harness gestures.
  await selectionLayoutChecks(page, check);
  if (orientation === "portrait") {
    let name = null;
    let finalName = null;
    if (/iPhone SE/i.test(deviceName)) {
      name = "test_iphone.png";
      finalName = "final_iphone.png";
    } else if (/iPad/i.test(deviceName)) name = "test_ipad.png";
    else if (/Pixel/i.test(deviceName)) {
      name = "test_android.png";
      finalName = "final_android.png";
    }
    if (name) {
      await step("screenshot", () => screenshot(page, name, finalName));
      row.notes.push("Screenshots taken right after select, before orbit/pinch/pan.");
    }
  }
  row.notes.push(row.engine === "chromium"
    ? "gestures: CDP Input.dispatchTouchEvent"
    : "gestures: dispatched PointerEvents, plus TouchEvents for two fingers");

  // Keep touch gestures in the open map band, clear of the top chrome and the panel.
  const c = await step("mapPoint", () => openMapPoint(page));
  const pair = (half, dy = 0) => [{ x: c.x - half, y: c.y + dy }, { x: c.x + half, y: c.y + dy }];
  await check("drag", "touch-one-finger-drag", () =>
    touchCameraCheck(page, "touch-one-finger-drag", dragFrames(c, { x: c.x + 70, y: c.y + 20 })));
  await check("pinch", "touch-pinch-zoom", () =>
    touchCameraCheck(page, "touch-pinch-zoom", touchFrames(pair(60), pair(30), 6)));
  // Several moves: the app arms two-finger panning on the first move past its dead zone.
  await check("pan", "touch-two-finger-pan", () =>
    touchCameraCheck(page, "touch-two-finger-pan", touchFrames(pair(40), pair(40, 50), 6)));

  // Tap building via list, then tap the framed church in the scene.
  await check("tap", "touch-tap-selects-building", async () => {
    const { named, at } = await frameChurch(page);
    if (!at) return { pass: false, detail: `church not on screen list="${named}"` };
    await touchTap(page, at);
    const h2 = await waitForSelection(page);
    await settleCamera(page);
    const pass = /Church/i.test(named) && /Church|Falvey|Tolentine|Hall|Alumni|Connelly/i.test(h2);
    return { pass, detail: `after-scene="${h2}" list="${named}"` };
  });

  // A drag that starts on a building must not select it.
  await check("dragNoSelect", "touch-drag-does-not-select", async () => {
    const { at } = await frameChurch(page);
    if (!at) return { pass: false, detail: "church not on screen" };
    const beforeSel = await selectedId(page);
    await touchDrag(page, at, { x: at.x + 90, y: at.y + 30 });
    await page.waitForTimeout(150);
    const afterSel = await selectedId(page);
    await settleCamera(page);
    const pass = beforeSel < 0 ? afterSel < 0 : afterSel === beforeSel;
    return { pass, detail: `before=${beforeSel} after=${afterSel}` };
  });

  await uiChecks(page, check);

  if (orientation === "portrait") {
    await check("randomRoutes", "random-routes", () => randomRoutes(page, 5), 150000);
  }

  // Orientation swap check: resize and ensure map still renders
  await check("rotate", "orientation-rotate-still-renders", async () => {
    const flipped = isLandscape
      ? { width: descriptor.viewport.width, height: descriptor.viewport.height }
      : { width: descriptor.viewport.height, height: descriptor.viewport.width };
    await page.setViewportSize(flipped);
    await page.waitForTimeout(400);
    return pixelCheck("orientation-rotate-still-renders")(page);
  });
}

/** Run one configuration in its own browser under a watchdog; always closes the browser. */
async function runConfig(label, browserType, row, body) {
  if (ONLY && !ONLY.test(label)) return;
  console.log(`[${new Date().toISOString().slice(11, 19)}] ${label}`);
  const run = { row: { checks: [], notes: [], ...row }, step: "launch", aborted: false, crashed: false, browser: null };
  const t0 = Date.now();
  let server = null;
  let work = null;
  try {
    work = (async () => {
      server = await browserType.launchServer({
        headless: true,
        timeout: 60000,
        args: row.engine === "chromium"
          ? ["--ignore-gpu-blocklist", "--enable-webgl", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"]
          : [],
      });
      if (run.aborted) { await server.kill(); return; }
      run.browser = await browserType.connect(server.wsEndpoint(), { timeout: 30000 });
      if (run.aborted) return;
      await body(run);
    })();
    work.catch(() => {});
    await withTimeout(work, CONFIG_TIMEOUT_MS, `watchdog: configuration exceeded ${CONFIG_TIMEOUT_MS}ms`);
  } catch (e) {
    run.aborted = true;
    const why = `${run.crashed ? "page crashed: " : ""}${errText(e)} (step ${run.step})`;
    console.error(`  aborted: ${why}`);
    run.row.checks = [...run.row.checks, ok("harness-completed", false, why)];
    run.row.notes = [...run.row.notes, e instanceof HarnessTimeout ? "run aborted by watchdog" : "run aborted by exception"];
  } finally {
    if (run.browser && !run.aborted) {
      await withTimeout(run.browser.close(), 15000, "close timed out").catch(() => {});
    }
    if (server) {
      const done = run.aborted ? server.kill() : server.close();
      await withTimeout(done, 15000, "close timed out").catch(() =>
        withTimeout(server.kill(), 10000, "kill timed out").catch(() => {}));
    }
  }
  run.row.durationMs = Date.now() - t0;
  rows.push(run.row);
  const failed = run.row.checks.filter((c) => !c.pass);
  for (const c of failed) console.log(`  FAIL ${c.name}: ${oneLine(c.detail, 300)}`);
  console.log(`=> ${failed.length ? "FAIL" : "PASS"} ${label}: ${run.row.checks.length - failed.length} pass / ${failed.length} fail in ${(run.row.durationMs / 1000).toFixed(0)}s`);
  fs.writeFileSync(path.join(OUT_DIR, "results.json"), JSON.stringify({ commit: commitFull, rows }, null, 2));
}

// ---- Report -----------------------------------------------------------------

const cell = (s, n = 140) => oneLine(s, n).replace(/\|/g, "/");

function writeReport() {
  const lines = [];
  lines.push("# Villanova map — cross-device testing");
  lines.push("");
  lines.push(`- **Commit tested:** \`${commitFull}\` (\`${commit}\`)`);
  lines.push(`- **Base URL:** \`${BASE}\``);
  lines.push(`- **Tested URL:** \`${MAP_URL}\``);
  lines.push(`- **Mode:** ${ONLY ? `subset matching \`${process.env.ONLY}\`` : QUICK ? "QUICK=1 (one desktop size per engine, every touch config)" : "full"}`);
  lines.push(`- **Date:** ${new Date().toISOString()}`);
  lines.push(`- **Harness:** \`scripts/cross_device_test.mjs\` (Playwright Chromium / Firefox / WebKit)`);
  lines.push("");
  lines.push("## Summary");
  lines.push("");

  let pass = 0, fail = 0;
  const failures = new Map();
  for (const row of rows) {
    for (const c of row.checks) {
      if (c.pass) pass++;
      else {
        fail++;
        if (!failures.has(c.name)) failures.set(c.name, []);
        failures.get(c.name).push({ row, c });
      }
    }
  }
  const vpOf = (row) => (row.orientation ? `${row.viewport} (${row.orientation})` : row.viewport);
  lines.push(`Checks: **${pass} passed**, **${fail} failed** across ${rows.length} device/engine configurations.`);
  lines.push("");
  lines.push("Headless software rendering FPS/load times are **not representative** of real GPU devices.");
  lines.push("");

  lines.push("## Configurations");
  lines.push("");
  lines.push("| Device | Engine | Viewport | Pass | Fail | Duration s |");
  lines.push("| --- | --- | --- | ---: | ---: | ---: |");
  for (const row of rows) {
    const f = row.checks.filter((c) => !c.pass).length;
    lines.push(`| ${row.device} | ${row.engine} | ${vpOf(row)} | ${row.checks.length - f} | ${f} | ${Math.round((row.durationMs || 0) / 1000)} |`);
  }
  lines.push("");

  if (failures.size) {
    lines.push("## Failures");
    lines.push("");
    for (const [name, list] of failures) {
      lines.push(`- **${name}** (${list.length})`);
      for (const { row, c } of list) lines.push(`  - ${row.engine} ${row.device} ${vpOf(row)}: ${cell(c.detail, 300)}`);
    }
    lines.push("");
  }

  lines.push("## Matrix");
  lines.push("");
  lines.push("| Device | Engine | Viewport | Check | Result | Detail |");
  lines.push("| --- | --- | --- | --- | --- | --- |");
  for (const row of rows) {
    for (const c of row.checks) {
      lines.push(`| ${row.device} | ${row.engine} | ${vpOf(row)} | ${c.name} | ${c.pass ? "PASS" : "FAIL"} | ${cell(c.detail)} |`);
    }
  }
  lines.push("");

  lines.push("## Load time & FPS (headless caveat)");
  lines.push("");
  lines.push("| Config | Load ms | FPS est (1s rAF) |");
  lines.push("| --- | ---: | ---: |");
  for (const row of rows) {
    if (row.loadMs != null) {
      lines.push(`| ${row.engine} ${row.device} ${row.viewport} | ${row.loadMs} | ${row.fpsEst ?? "—"} |`);
    }
  }
  lines.push("");

  lines.push("## Touch input method");
  lines.push("");
  lines.push("- **Chromium (Pixel / Android emulation):** CDP `Input.dispatchTouchEvent` with explicit timestamps for taps, one-finger drag, pinch, two-finger pan and panel scrolling.");
  lines.push("- **WebKit (iPhone / iPad / Duo):** dispatched `PointerEvent`s for scene taps and one-finger drag; dispatched `PointerEvent`s plus `TouchEvent`s for pinch and two-finger pan, which the app reads from touch events. Panel scrolling sets `scrollTop` on a user-scrollable container.");
  lines.push("- **UI controls:** `page.touchscreen.tap` on touch configs and `page.mouse.click` on desktop, at a point where the control is the topmost element. The random-route sample drives the same controls with DOM events.");
  lines.push("");

  lines.push("## Harness updates in this pass");
  lines.push("");
  for (const b of harnessUpdates) lines.push(`- ${b}`);
  lines.push("");

  lines.push("## Remaining issues");
  lines.push("");
  for (const [name, list] of failures) lines.push(`- \`${name}\` failed in ${list.length} configuration(s); see Failures.`);
  for (const b of remaining) lines.push(`- ${b}`);
  lines.push("");

  lines.push("## Not tested");
  lines.push("");
  for (const b of notTested) lines.push(`- ${b}`);
  lines.push("");

  lines.push("## Screenshots");
  lines.push("");
  lines.push("- `test_laptop.png` — Chromium 1440×900");
  lines.push("- `test_iphone.png` / `final_iphone.png` — iPhone SE portrait right after selecting the church (before orbit/pan)");
  lines.push("- `test_ipad.png` — iPad portrait (WebKit)");
  lines.push("- `test_android.png` / `final_android.png` — Pixel portrait right after selecting the church");
  lines.push("- `polish_duo_*.png` — iPhone Duo profiles at first load");
  lines.push("");

  const md = lines.join("\n");
  // A subset run is for debugging and must not replace the committed report.
  if (!ONLY) fs.writeFileSync(path.join(ROOT, "TESTING.md"), md);
  fs.writeFileSync(path.join(ARTIFACTS, "villanova-map-testing.md"), md);
  fs.writeFileSync(path.join(OUT_DIR, "results.json"), JSON.stringify({ commit: commitFull, rows }, null, 2));
  console.log(`Wrote ${ONLY ? "subset report" : "TESTING.md"} (${pass} pass / ${fail} fail)`);
  return { pass, fail };
}

async function main() {
  console.log("Testing", MAP_URL, "at", commit, ONLY ? `(only ${process.env.ONLY})` : QUICK ? "(QUICK=1)" : "(full)");
  // QUICK=1 → one laptop size per engine + all touch configs (post-fix recheck).
  const desktopSizes = QUICK
    ? [[1440, 900]]
    : [
      [1280, 800],
      [1440, 900],
      [1920, 1080],
    ];
  for (const [w, h] of desktopSizes) {
    for (const [eng, bt] of [["chromium", chromium], ["webkit", webkit], ["firefox", firefox]]) {
      await runConfig(`Desktop ${eng} ${w}x${h}`, bt, { device: `desktop-${w}x${h}`, engine: eng, viewport: `${w}x${h}` },
        (run) => runDesktop(run, w, h));
    }
  }

  const touchJobs = [
    [webkit, "webkit", "iPhone SE"],
    [webkit, "webkit", "iPhone 15"],
    [webkit, "webkit", "iPad (gen 7)"],
    [chromium, "chromium", "Pixel 7"],
  ];
  // Device name fallbacks for Playwright version differences
  const resolveDevice = (name) => {
    if (devices[name]) return name;
    const alts = {
      "iPhone 15": ["iPhone 15", "iPhone 14", "iPhone 13"],
      "iPad (gen 7)": ["iPad (gen 7)", "iPad Pro 11", "iPad Mini"],
      "Pixel 7": ["Pixel 7", "Pixel 5", "Pixel 4"],
      "iPhone SE": ["iPhone SE", "iPhone SE (3rd generation)", "iPhone 8"],
    };
    for (const a of alts[name] || [name]) if (devices[a]) return a;
    // last resort: first matching key
    const key = Object.keys(devices).find((k) => k.toLowerCase().includes(name.split(" ")[0].toLowerCase()));
    if (!key) throw new Error(`No device descriptor for ${name}. Have: ${Object.keys(devices).slice(0, 20)}`);
    return key;
  };

  const touchConfig = (label, bt, eng, name, ori, opts = {}) => {
    const vp = touchViewport(DUO_DEVICES[name] || devices[name], ori, opts);
    return runConfig(label, bt, { device: name, engine: eng, viewport: `${vp.width}x${vp.height}`, orientation: ori },
      (run) => runTouch(run, name, ori, opts));
  };

  for (const [bt, eng, rawName] of touchJobs) {
    const name = resolveDevice(rawName);
    for (const ori of ["portrait", "landscape"]) {
      await touchConfig(`Touch ${name} ${eng} ${ori}`, bt, eng, name, ori);
    }
  }

  // iPhone Duo profiles (WebKit, DPR 3) — estimated CSS viewports from published pixel specs.
  const duoJobs = [
    ["iPhone Duo Outer", "portrait", "polish_duo_outer", null],
    ["iPhone Duo Outer Short", "portrait", "polish_duo_outer_short", { width: 466, height: 590 }],
    ["iPhone Duo Inner", "landscape", "polish_duo_inner_landscape", { width: 951, height: 669 }],
    ["iPhone Duo Inner", "portrait", "polish_duo_inner_portrait", { width: 669, height: 951 }],
  ];
  for (const [name, ori, shotPrefix, viewport] of duoJobs) {
    await touchConfig(`Duo ${name} ${ori}`, webkit, "webkit", name, ori, { shotPrefix, viewport });
  }

  harnessUpdates.push("Category check searches \"Library\", opens Falvey Memorial Library and compares `#detail-kind` with `data/building_info.json`.");
  harnessUpdates.push("Route checks use Route from here / Route to here → Pick a building → search → result, and clear with `#route-clear`.");
  harnessUpdates.push("The panel is opened through `#drawer-tab` or `#sheet-toggle`; reachability covers the controls of each state.");
  harnessUpdates.push("Mouse orbit uses right-drag; two-finger pan uses several moves; scene taps must select a building.");
  harnessUpdates.push("Each configuration runs under a watchdog and always closes its browser.");

  remaining.push("Headless software GL FPS/load times are not representative of real GPU devices.");
  remaining.push("Real iOS Safari / Chrome Android hardware not exercised — Playwright device descriptors only.");
  remaining.push("iPhone Duo viewports are derived estimates from published pixel sizes, not Apple-published CSS points.");

  const { fail } = writeReport();
  process.exit(fail > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  remaining.push(`Harness crashed: ${err?.message || err}`);
  try { writeReport(); } catch { /* ignore */ }
  process.exit(2);
});
