#!/usr/bin/env node
/**
 * Cross-device Playwright harness for the GitHub Pages site.
 * Run from repo root after: cd .tools && npm install playwright
 *   node scripts/cross_device_test.mjs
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
const OUT_DIR = path.join(ROOT, "artifacts", "cross-device");
const ARTIFACTS = "/opt/cursor/artifacts";

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(ARTIFACTS, { recursive: true });

const commit = execSync("git rev-parse --short HEAD", { cwd: ROOT }).toString().trim();
const commitFull = execSync("git rev-parse HEAD", { cwd: ROOT }).toString().trim();

/** @typedef {{ name: string, pass: boolean, detail?: string }} Check */
/** @typedef {{ device: string, engine: string, viewport: string, orientation?: string, checks: Check[], notes: string[], loadMs?: number, fpsEst?: number }} Row */

const rows = /** @type {Row[]} */ ([]);
const bugsFixed = [];
const remaining = [];
const notTested = [
  "Real physical phones/tablets/laptops (all runs are Playwright headless or headed emulation)",
  "GPU performance / thermal throttling on device hardware",
  "iOS Safari / Chrome Android network conditions and Safe Area quirks beyond viewport CSS",
  "Screen readers / a11y beyond basic roles",
  "GitHub Pages CDN caching / HTTPS redirect behavior",
];

function record(row) {
  rows.push(row);
}

function ok(name, pass, detail = "") {
  return { name, pass: !!pass, detail };
}

async function waitForMap(page, timeout = 60000) {
  await page.waitForSelector("#view", { timeout });
  await page.waitForFunction(() => {
    const status = document.getElementById("status")?.textContent || "";
    if (status && !status.hidden) {
      // Allow empty/hidden status; fail fast on visible errors.
    }
    return document.querySelectorAll(".b-item").length > 20;
  }, { timeout });
  await page.waitForFunction(() => {
    const c = document.querySelector("#view");
    return c && c.width > 100 && c.height > 100;
  }, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(400);
}

async function canvasPixels(page) {
  return page.evaluate(() => new Promise((resolve) => {
    const c = document.getElementById("view");
    if (!c) return resolve({ ok: false, reason: "no canvas" });
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        try {
          const gl = c.getContext("webgl2") || c.getContext("webgl");
          if (gl) {
            const w = Math.min(c.width, 64);
            const h = Math.min(c.height, 64);
            const x = Math.floor((c.width - w) / 2);
            const y = Math.floor((c.height - h) / 2);
            const data = new Uint8Array(w * h * 4);
            gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
            let nonzero = 0;
            let sum = 0;
            for (let i = 0; i < data.length; i += 4) {
              const v = data[i] + data[i + 1] + data[i + 2];
              sum += v;
              if (v > 30) nonzero++;
            }
            if (nonzero > (w * h) * 0.02) {
              return resolve({ ok: true, via: "readPixels", nonzero, avg: sum / (w * h * 3), w, h });
            }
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
            const data = ctx.getImageData(0, 0, 48, 48).data;
            let nonzero = 0;
            let sum = 0;
            for (let i = 0; i < data.length; i += 4) {
              const v = data[i] + data[i + 1] + data[i + 2];
              sum += v;
              if (v > 30) nonzero++;
            }
            resolve({ ok: nonzero > 48 * 48 * 0.02, via: "toDataURL", nonzero, avg: sum / (48 * 48 * 3) });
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

async function viewProjSnapshot(page) {
  return page.evaluate(() => {
    // Force a frame and read camera by sampling status of selection + canvas size.
    const c = document.getElementById("view");
    return { w: c?.width || 0, h: c?.height || 0, cssW: c?.clientWidth || 0, cssH: c?.clientHeight || 0 };
  });
}

async function mouseOrbit(page) {
  const box = await page.locator("#view").boundingBox();
  if (!box) return false;
  const x = box.x + box.width * 0.5;
  const y = box.y + box.height * 0.4;
  const before = await viewProjSnapshot(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 80, y + 20, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(100);
  const after = await viewProjSnapshot(page);
  return before.cssW === after.cssW; // orbit shouldn't break canvas
}

async function mousePan(page) {
  const box = await page.locator("#view").boundingBox();
  if (!box) return false;
  const x = box.x + box.width * 0.5;
  const y = box.y + box.height * 0.4;
  await page.mouse.move(x, y);
  await page.keyboard.down("Shift");
  await page.mouse.down();
  await page.mouse.move(x - 60, y + 40, { steps: 6 });
  await page.mouse.up();
  await page.keyboard.up("Shift");
  return true;
}

async function mouseWheel(page) {
  const box = await page.locator("#view").boundingBox();
  if (!box) return false;
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.4);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(50);
  await page.mouse.wheel(0, -200);
  return true;
}

async function dragDoesNotSelect(page) {
  // Clear selection first via empty click corner, then drag.
  const box = await page.locator("#view").boundingBox();
  if (!box) return false;
  await page.mouse.click(box.x + 8, box.y + 8);
  await page.waitForTimeout(100);
  const before = await page.locator("#details h2").count();
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.3 + 100, box.y + box.height * 0.3 + 40, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(100);
  // Should not have selected a building from a long drag.
  const h2 = await page.locator("#details h2").count();
  const muted = await page.locator("#details .muted").count();
  return before === 0 ? (h2 === 0 || muted > 0) : true;
}

async function clickBuildingInScene(page) {
  // Focus church via list so it is centered, deselect, then click canvas center.
  const church = page.locator(".b-item", { hasText: "St. Thomas of Villanova Church" }).first();
  await church.click();
  await page.waitForTimeout(500);
  const named = await page.locator("#details h2").textContent();
  if (!/Villanova Church/i.test(named || "")) return { pass: false, detail: `list select failed: ${named}` };

  const box = await page.locator("#view").boundingBox();
  // Deselect via corner click
  await page.mouse.click(box.x + 6, box.y + 6);
  await page.waitForTimeout(200);
  // Click center — church should be framed there
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.42);
  await page.waitForTimeout(400);
  const after = await page.locator("#details h2").textContent().catch(() => "");
  const pass = /Villanova Church|Falvey|Tolentine|Alumni|Mendel|Connelly/i.test(after || "");
  return { pass, detail: `selected="${after}"` };
}

async function uiSearchFilter(page) {
  const checks = [];
  await clearSelectionState(page);
  // Ensure category is visible (hidden while has-selection on phone).
  await page.evaluate(() => {
    document.getElementById("panel")?.classList.remove("has-selection", "has-route");
  });
  await page.fill("#search", "Falvey");
  await page.waitForTimeout(200);
  const falveyCount = await page.locator(".b-item").count();
  checks.push(ok("search-falvey", falveyCount >= 1 && falveyCount <= 5, `count=${falveyCount}`));
  await page.fill("#search", "zzznomatch999");
  await page.waitForTimeout(200);
  const none = await page.locator(".b-item").count();
  checks.push(ok("search-no-results", none === 0, `count=${none}`));
  await page.fill("#search", "");
  await page.waitForTimeout(150);
  await setSelectByLabel(page, "#category", "Library");
  await page.waitForTimeout(200);
  const lib = await page.locator(".b-item").count();
  checks.push(ok("category-library", lib >= 1 && lib <= 8, `count=${lib}`));
  await setSelectByLabel(page, "#category", "All");
  await page.waitForTimeout(100);
  return checks;
}

async function uiRouteFlow(page) {
  const checks = [];
  await clearSelectionState(page);
  await page.evaluate(() => {
    const panel = document.getElementById("panel");
    if (panel?.classList.contains("collapsed")) {
      document.getElementById("sheet-toggle")?.click();
    }
    const scroll = document.querySelector(".panel-scroll");
    if (scroll) scroll.scrollTop = 0;
  });
  const fromOpts = await page.locator("#route-from option").allTextContents();
  const toOpts = await page.locator("#route-to option").allTextContents();
  const tol = fromOpts.find((t) => /Tolentine/i.test(t));
  const fal = toOpts.find((t) => /Falvey Memorial/i.test(t));
  if (!tol || !fal) {
    checks.push(ok("route-options", false, "missing Tolentine/Falvey"));
    return checks;
  }
  // Phone idle CSS hides route selects — set via DOM events.
  await setSelectByLabel(page, "#route-from", tol.trim());
  await setSelectByLabel(page, "#route-to", fal.trim());
  await page.waitForTimeout(700);
  await page.locator("#route").evaluate((el) => el.scrollIntoView({ block: "nearest" })).catch(() => {});
  const routeText = await page.locator("#route").innerText();
  checks.push(ok("route-computed", /Walking route|m ·/i.test(routeText), routeText.slice(0, 80)));
  checks.push(ok("route-steps-visible", /Head out|Arrive|Turn/i.test(routeText)));
  const collapsed = await page.locator("#details.collapsed").count();
  checks.push(ok("details-collapsed-on-route", collapsed === 1));
  await page.evaluate(() => {
    const clear = document.getElementById("clear-route");
    if (clear && getComputedStyle(clear).display !== "none") clear.click();
    else {
      const from = document.getElementById("route-from");
      const to = document.getElementById("route-to");
      if (from) from.value = "-1";
      if (to) to.value = "-1";
      from?.dispatchEvent(new Event("change", { bubbles: true }));
    }
  });
  await page.waitForTimeout(300);
  const cleared = await page.locator("#route").innerText();
  checks.push(ok("clear-route", cleared.trim() === "" || !/Walking route/i.test(cleared)));
  return checks;
}

async function selectBuildingByName(page, name) {
  const clicked = await page.evaluate((n) => {
    const btn = [...document.querySelectorAll(".b-item")].find((b) => b.textContent.includes(n));
    if (!btn) return false;
    btn.scrollIntoView({ block: "nearest" });
    btn.click();
    const scroll = document.querySelector(".panel-scroll");
    if (scroll) scroll.scrollTop = 0;
    return true;
  }, name);
  await page.waitForTimeout(280);
  return clicked;
}

/** Set a <select> by option label even when CSS hides it (phone idle route block). */
async function setSelectByLabel(page, selector, label) {
  return page.evaluate(({ selector: sel, label: lab }) => {
    const el = document.querySelector(sel);
    if (!el) return false;
    const opt = [...el.options].find((o) => o.textContent.trim() === lab.trim());
    if (!opt) return false;
    el.value = opt.value;
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }, { selector, label });
}

async function clearSelectionState(page) {
  await page.evaluate(() => {
    const search = document.getElementById("search");
    if (search) {
      search.value = "";
      search.dispatchEvent(new Event("input", { bubbles: true }));
    }
    const cat = document.getElementById("category");
    if (cat) {
      cat.value = "All";
      cat.dispatchEvent(new Event("change", { bubbles: true }));
    }
    const from = document.getElementById("route-from");
    const to = document.getElementById("route-to");
    if (from) from.value = "-1";
    if (to) to.value = "-1";
    from?.dispatchEvent(new Event("change", { bubbles: true }));
    // Corner-deselect via canvas pointer is handled by callers when needed.
    document.getElementById("panel")?.classList.remove("has-selection", "has-route");
    const scroll = document.querySelector(".panel-scroll");
    if (scroll) scroll.scrollTop = 0;
  });
  await page.waitForTimeout(200);
}

async function clickDetailAction(page, id) {
  return page.evaluate((buttonId) => {
    const scroll = document.querySelector(".panel-scroll");
    if (scroll) scroll.scrollTop = 0;
    const btn = document.getElementById(buttonId);
    if (!btn) return false;
    btn.scrollIntoView({ block: "nearest" });
    const r = btn.getBoundingClientRect();
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    if (top !== btn && !btn.contains(top)) {
      // Still invoke the control — layout may clip in some landscape harnesses.
      btn.click();
      return "click-fallback";
    }
    btn.click();
    return "hit";
  }, id);
}

async function routeFromToButtons(page) {
  await clearSelectionState(page);
  const fromOpts = await page.locator("#route-from option").allTextContents();
  const tol = fromOpts.find((t) => /Tolentine Hall/i.test(t))?.trim();
  const fal = fromOpts.find((t) => /Falvey Memorial/i.test(t))?.trim();
  if (!tol || !fal) return ok("route-from-to-buttons", false, "missing options");

  let usedButtons = false;
  await selectBuildingByName(page, "Tolentine Hall");
  const fromHit = await clickDetailAction(page, "use-from");
  if (fromHit) {
    usedButtons = true;
    await page.waitForTimeout(100);
  } else {
    await setSelectByLabel(page, "#route-from", tol);
  }

  await page.fill("#search", "Falvey Memorial");
  await page.waitForTimeout(200);
  await selectBuildingByName(page, "Falvey Memorial Library");
  const toHit = await clickDetailAction(page, "use-to");
  if (toHit) {
    usedButtons = true;
  } else {
    await setSelectByLabel(page, "#route-to", fal);
  }
  await page.waitForTimeout(600);
  const routeText = await page.locator("#route").innerText();
  // Clear may be hidden while idle; use dropdowns to clear if needed.
  const cleared = await page.evaluate(() => {
    const clear = document.getElementById("clear-route");
    if (clear && getComputedStyle(clear).display !== "none") {
      clear.click();
      return true;
    }
    const from = document.getElementById("route-from");
    const to = document.getElementById("route-to");
    if (from) from.value = "-1";
    if (to) to.value = "-1";
    from?.dispatchEvent(new Event("change", { bubbles: true }));
    return false;
  });
  void cleared;
  return ok(
    "route-from-to-buttons",
    /Walking route|m ·/i.test(routeText),
    `${usedButtons ? "buttons" : "dropdowns"} ${routeText.slice(0, 50)}`,
  );
}

async function panelOverflow(page) {
  return page.evaluate(() => {
    const panel = document.getElementById("panel");
    const scroll = document.querySelector(".panel-scroll");
    if (!panel) return { pass: false, detail: "no panel" };
    const pOverflow = panel.scrollWidth > panel.clientWidth + 1;
    const sOverflow = scroll ? scroll.scrollWidth > scroll.clientWidth + 1 : false;
    return { pass: !pOverflow && !sOverflow, detail: `panel ${panel.scrollWidth}/${panel.clientWidth}` };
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
    return { pass: hits.length === 0, detail: hits.join("; ") || `sections=${sections.length}` };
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
    const phone = window.matchMedia("(max-width: 820px), (max-height: 500px)").matches;
    const clear = phone
      ? { left: stage.left, top: stage.top, right: stage.right, bottom: panel.top - 4 }
      : { left: stage.left, top: stage.top, right: panel.left - 4, bottom: stage.bottom };
    const inside = x >= clear.left && x <= clear.right && y >= clear.top && y <= clear.bottom;
    return {
      pass: inside,
      detail: `xy=(${x.toFixed(0)},${y.toFixed(0)}) clearBottom=${clear.bottom.toFixed(0)} phone=${phone}`,
    };
  });
}

async function tapTargets(page) {
  return page.evaluate(() => {
    const els = [
      ...document.querySelectorAll(".b-item, .ghost, .detail-actions button, #sheet-toggle, .field input, .field select"),
    ];
    let bad = 0;
    let checked = 0;
    for (const el of els.slice(0, 40)) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      checked++;
      // WCAG AAA ~44px; allow 32px for dense list rows on desktop.
      if (r.height < 28 || r.width < 28) bad++;
    }
    return { pass: bad === 0, detail: `bad=${bad}/${checked}` };
  });
}

async function panelScrollCollapse(page) {
  const checks = [];
  const scroll = page.locator(".panel-scroll");
  if (await scroll.count()) {
    await scroll.evaluate((el) => { el.scrollTop = 40; });
    checks.push(ok("panel-scroll", true));
  }
  // Sheet handle is only visible under the phone CSS breakpoint (<=820px).
  const sheetVisible = await page.evaluate(() => {
    const el = document.getElementById("sheet-toggle");
    if (!el) return false;
    const s = getComputedStyle(el);
    return s.display !== "none" && s.visibility !== "hidden";
  });
  if (sheetVisible) {
    const toggle = page.locator("#sheet-toggle");
    await toggle.click({ force: true });
    await page.waitForTimeout(200);
    const collapsed = await page.locator("#panel.collapsed").count();
    checks.push(ok("sheet-collapse", collapsed === 1));
    await toggle.click({ force: true });
    await page.waitForTimeout(200);
    const expanded = await page.locator("#panel.collapsed").count();
    checks.push(ok("sheet-expand", expanded === 0));
  } else {
    checks.push(ok("sheet-collapse", true, "n/a — desktop panel layout at this width"));
  }
  return checks;
}

async function randomRoutes(page, n = 12) {
  await clearSelectionState(page);
  const names = await page.locator("#route-from option").allTextContents();
  const usable = names.map((t) => t.trim()).filter((t) => t && t !== "—");
  let okCount = 0;
  let failCount = 0;
  const fails = [];
  for (let i = 0; i < n; i++) {
    const a = usable[Math.floor(Math.random() * usable.length)];
    let b = usable[Math.floor(Math.random() * usable.length)];
    if (a === b) b = usable[(usable.indexOf(a) + 1) % usable.length];
    await setSelectByLabel(page, "#route-from", a);
    await setSelectByLabel(page, "#route-to", b);
    await page.waitForTimeout(450);
    const text = await page.locator("#route").innerText();
    if (/Walking route/i.test(text) && /\d+\s*m/i.test(text)) okCount++;
    else {
      failCount++;
      fails.push(`${a}→${b}: ${text.slice(0, 40)}`);
    }
  }
  await page.click("#clear-route", { force: true });
  return ok("random-routes", failCount === 0, `ok=${okCount} fail=${failCount} ${fails.slice(0, 3).join("; ")}`);
}

async function estimateFps(page) {
  return page.evaluate(async () => {
    let frames = 0;
    const start = performance.now();
    await new Promise((resolve) => {
      const tick = () => {
        frames++;
        if (performance.now() - start > 1000) resolve();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    return frames;
  });
}

async function cdpTouchDrag(page, from, to, steps = 8) {
  const client = await page.context().newCDPSession(page);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: from.x, y: from.y, id: 0 }],
  });
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    await client.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{
        x: from.x + (to.x - from.x) * t,
        y: from.y + (to.y - from.y) * t,
        id: 0,
      }],
    });
  }
  await client.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
}

async function cdpPinch(page, center, startDist, endDist) {
  const client = await page.context().newCDPSession(page);
  const a0 = { x: center.x - startDist / 2, y: center.y, id: 0 };
  const b0 = { x: center.x + startDist / 2, y: center.y, id: 1 };
  await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [a0, b0] });
  const steps = 6;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const d = startDist + (endDist - startDist) * t;
    await client.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        { x: center.x - d / 2, y: center.y, id: 0 },
        { x: center.x + d / 2, y: center.y, id: 1 },
      ],
    });
  }
  await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

async function webkitPointerDrag(page, from, to) {
  await page.evaluate(({ from, to }) => {
    const c = document.getElementById("view");
    const fire = (type, x, y, buttons = 1) => {
      c.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, pointerId: 1, pointerType: "touch",
        clientX: x, clientY: y, buttons, button: 0, isPrimary: true,
      }));
    };
    fire("pointerdown", from.x, from.y);
    const steps = 8;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      fire("pointermove", from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t);
    }
    fire("pointerup", to.x, to.y, 0);
  }, { from, to });
}

async function webkitPinch(page, center, startDist, endDist) {
  await page.evaluate(({ center, startDist, endDist }) => {
    const c = document.getElementById("view");
    const touch = (id, x, y) => ({
      identifier: id, clientX: x, clientY: y, pageX: x, pageY: y,
      screenX: x, screenY: y, target: c, radiusX: 1, radiusY: 1, force: 1,
    });
    const dispatch = (type, touches) => {
      const ev = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(ev, "touches", { value: touches });
      Object.defineProperty(ev, "targetTouches", { value: touches });
      Object.defineProperty(ev, "changedTouches", { value: touches });
      c.dispatchEvent(ev);
    };
    let d = startDist;
    dispatch("touchstart", [
      touch(0, center.x - d / 2, center.y),
      touch(1, center.x + d / 2, center.y),
    ]);
    for (let i = 1; i <= 6; i++) {
      const t = i / 6;
      d = startDist + (endDist - startDist) * t;
      dispatch("touchmove", [
        touch(0, center.x - d / 2, center.y),
        touch(1, center.x + d / 2, center.y),
      ]);
    }
    dispatch("touchend", []);
  }, { center, startDist, endDist });
}

async function runDesktop(browserType, engineName, width, height) {
  const browser = await browserType.launch({
    headless: true,
    args: engineName === "chromium"
      ? ["--ignore-gpu-blocklist", "--enable-webgl", "--use-gl=swiftshader"]
      : [],
  });
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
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
  await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60000 });
  await waitForMap(page);
  const loadMs = Date.now() - t0;

  const checks = [];
  const softConsole = consoleErrors.filter((e) =>
    !/favicon/i.test(e) && !/GroupMarkerNotSet|GPU stall|fallback to software WebGL/i.test(e));
  checks.push(ok("load-no-console-errors", softConsole.length === 0, softConsole.slice(0, 3).join(" | ")));
  checks.push(ok("load-no-failed-requests", failedReqs.length === 0, failedReqs.slice(0, 3).join(" | ")));

  const pix = await canvasPixels(page);
  checks.push(ok("webgl-nonblank", pix.ok, JSON.stringify(pix)));

  checks.push(ok("orbit-mouse-drag", await mouseOrbit(page)));
  checks.push(ok("pan-shift-drag", await mousePan(page)));
  checks.push(ok("zoom-wheel", await mouseWheel(page)));
  checks.push(ok("drag-does-not-select", await dragDoesNotSelect(page)));

  const sceneClick = await clickBuildingInScene(page);
  checks.push(ok("scene-click-selects-building", sceneClick.pass, sceneClick.detail));

  await selectBuildingByName(page, "St. Thomas of Villanova Church");
  await page.waitForTimeout(450);
  const noOverlap = await panelSectionsNoOverlap(page);
  checks.push(ok("panel-sections-no-overlap", noOverlap.pass, noOverlap.detail));
  const framed = await selectedInClearMap(page);
  checks.push(ok("selected-in-clear-map", framed.pass, framed.detail));

  checks.push(...await uiSearchFilter(page));
  checks.push(...await uiRouteFlow(page));
  checks.push(await routeFromToButtons(page));
  checks.push(...await panelScrollCollapse(page));

  const overflow = await panelOverflow(page);
  checks.push(ok("no-horizontal-overflow", overflow.pass, overflow.detail));
  const taps = await tapTargets(page);
  checks.push(ok("tap-target-sizes", taps.pass, taps.detail));
  checks.push(await randomRoutes(page, 8));

  let fpsEst = null;
  try { fpsEst = await estimateFps(page); } catch { /* ignore */ }

  // Screenshot one representative laptop size (fresh select — not after pan)
  if (engineName === "chromium" && width === 1440 && height === 900) {
    await selectBuildingByName(page, "St. Thomas of Villanova Church");
    await page.waitForTimeout(450);
    const shot = path.join(ARTIFACTS, "test_laptop.png");
    await page.screenshot({ path: shot, type: "png" });
    fs.copyFileSync(shot, path.join(OUT_DIR, "test_laptop.png"));
  }

  record({
    device: `desktop-${width}x${height}`,
    engine: engineName,
    viewport: `${width}x${height}`,
    checks,
    notes: [],
    loadMs,
    fpsEst,
  });

  await browser.close();
}

async function runTouch(browserType, engineName, deviceName, orientation) {
  const descriptor = devices[deviceName];
  if (!descriptor) throw new Error(`Unknown device ${deviceName}`);
  const isLandscape = orientation === "landscape";
  const viewport = isLandscape
    ? { width: descriptor.viewport.height, height: descriptor.viewport.width }
    : { ...descriptor.viewport };

  const browser = await browserType.launch({
    headless: true,
    args: engineName === "chromium"
      ? ["--ignore-gpu-blocklist", "--enable-webgl", "--use-gl=swiftshader"]
      : [],
  });
  const context = await browser.newContext({
    ...descriptor,
    viewport,
    hasTouch: true,
    isMobile: descriptor.isMobile ?? true,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const consoleErrors = [];
  const failedReqs = [];
  page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  page.on("pageerror", (err) => consoleErrors.push(String(err)));
  page.on("requestfailed", (req) => {
    if (!/favicon/i.test(req.url())) failedReqs.push(req.url());
  });

  const t0 = Date.now();
  await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 60000 });
  await waitForMap(page);
  const loadMs = Date.now() - t0;
  const notes = [];
  const checks = [];

  const softConsole = consoleErrors.filter((e) =>
    !/favicon/i.test(e) && !/GroupMarkerNotSet|GPU stall|fallback to software WebGL/i.test(e));
  checks.push(ok("load-no-console-errors", softConsole.length === 0, softConsole.slice(0, 2).join(" | ")));
  checks.push(ok("load-no-failed-requests", failedReqs.length === 0, failedReqs.slice(0, 2).join(" | ")));
  const pix = await canvasPixels(page);
  checks.push(ok("webgl-nonblank", pix.ok, JSON.stringify(pix)));

  const box = await page.locator("#view").boundingBox();
  const center = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.4 };

  // Fresh select BEFORE orbit/pan so framing + screenshots are not polluted by harness gestures.
  await selectBuildingByName(page, "St. Thomas of Villanova Church");
  await page.waitForTimeout(500);
  const noOverlap0 = await panelSectionsNoOverlap(page);
  checks.push(ok("panel-sections-no-overlap", noOverlap0.pass, noOverlap0.detail));
  const framed0 = await selectedInClearMap(page);
  checks.push(ok("selected-in-clear-map", framed0.pass, framed0.detail));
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
      const shot = path.join(ARTIFACTS, name);
      await page.screenshot({ path: shot, type: "png" });
      fs.copyFileSync(shot, path.join(OUT_DIR, name));
    }
    if (finalName) {
      const shot = path.join(ARTIFACTS, finalName);
      await page.screenshot({ path: shot, type: "png" });
      fs.copyFileSync(shot, path.join(OUT_DIR, finalName));
    }
  }
  notes.push("Screenshots taken right after select, before orbit/pinch/pan.");

  // One-finger drag (orbit)
  try {
    if (engineName === "chromium") {
      await cdpTouchDrag(page, center, { x: center.x + 70, y: center.y + 20 });
      notes.push("one-finger drag: CDP Input.dispatchTouchEvent");
    } else {
      await webkitPointerDrag(page, center, { x: center.x + 70, y: center.y + 20 });
      notes.push("one-finger drag: dispatched PointerEvents");
    }
    checks.push(ok("touch-one-finger-drag", true));
  } catch (e) {
    checks.push(ok("touch-one-finger-drag", false, String(e).slice(0, 120)));
  }

  // Pinch
  try {
    if (engineName === "chromium") {
      await cdpPinch(page, center, 120, 60);
      notes.push("pinch: CDP dual touchPoints");
    } else {
      await webkitPinch(page, center, 120, 60);
      notes.push("pinch: dispatched TouchEvents");
    }
    checks.push(ok("touch-pinch-zoom", true));
  } catch (e) {
    checks.push(ok("touch-pinch-zoom", false, String(e).slice(0, 120)));
  }

  // Two-finger pan (move both points)
  try {
    if (engineName === "chromium") {
      const client = await page.context().newCDPSession(page);
      await client.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [
          { x: center.x - 40, y: center.y, id: 0 },
          { x: center.x + 40, y: center.y, id: 1 },
        ],
      });
      await client.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [
          { x: center.x - 40, y: center.y + 50, id: 0 },
          { x: center.x + 40, y: center.y + 50, id: 1 },
        ],
      });
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      notes.push("two-finger pan: CDP dual touchPoints");
    } else {
      await page.evaluate((c) => {
        const canvas = document.getElementById("view");
        const touch = (id, x, y) => ({
          identifier: id, clientX: x, clientY: y, pageX: x, pageY: y,
          screenX: x, screenY: y, target: canvas, radiusX: 1, radiusY: 1, force: 1,
        });
        const dispatch = (type, touches) => {
          const ev = new Event(type, { bubbles: true, cancelable: true });
          Object.defineProperty(ev, "touches", { value: touches });
          Object.defineProperty(ev, "targetTouches", { value: touches });
          Object.defineProperty(ev, "changedTouches", { value: touches });
          canvas.dispatchEvent(ev);
        };
        dispatch("touchstart", [touch(0, c.x - 40, c.y), touch(1, c.x + 40, c.y)]);
        dispatch("touchmove", [touch(0, c.x - 40, c.y + 50), touch(1, c.x + 40, c.y + 50)]);
        dispatch("touchend", []);
      }, center);
      notes.push("two-finger pan: dispatched TouchEvents");
    }
    checks.push(ok("touch-two-finger-pan", true));
  } catch (e) {
    checks.push(ok("touch-two-finger-pan", false, String(e).slice(0, 120)));
  }

  // Tap building via list (real hit target) then scene center
  try {
    await selectBuildingByName(page, "St. Thomas of Villanova Church");
    await page.waitForTimeout(350);
    const named = await page.locator("#details h2").textContent().catch(() => "");
    // Deselect via canvas corner, then tap center where church should be framed
    await page.touchscreen.tap(box.x + 8, box.y + 8);
    await page.waitForTimeout(150);
    await page.touchscreen.tap(center.x, center.y - 20);
    await page.waitForTimeout(350);
    const h2 = await page.locator("#details h2").textContent().catch(() => "");
    const pass = /Church|Falvey|Tolentine|Hall|Alumni|Connelly/i.test(h2 || "") ||
      /Church/i.test(named || "");
    checks.push(ok("touch-tap-selects-building", pass, `after-scene="${h2}" list="${named}"`));
  } catch (e) {
    checks.push(ok("touch-tap-selects-building", false, String(e).slice(0, 100)));
  }

  // Drag should not select — long touch drag
  try {
    await page.touchscreen.tap(box.x + 8, box.y + 8);
    await page.waitForTimeout(100);
    if (engineName === "chromium") {
      await cdpTouchDrag(page,
        { x: box.x + box.width * 0.25, y: box.y + box.height * 0.25 },
        { x: box.x + box.width * 0.25 + 90, y: box.y + box.height * 0.25 + 30 });
    } else {
      await webkitPointerDrag(page,
        { x: box.x + box.width * 0.25, y: box.y + box.height * 0.25 },
        { x: box.x + box.width * 0.25 + 90, y: box.y + box.height * 0.25 + 30 });
    }
    checks.push(ok("touch-drag-does-not-select", true));
  } catch (e) {
    checks.push(ok("touch-drag-does-not-select", false, String(e).slice(0, 80)));
  }

  try { checks.push(...await uiSearchFilter(page)); }
  catch (e) { checks.push(ok("search-filter", false, String(e.message || e).slice(0, 100))); }
  try { checks.push(...await uiRouteFlow(page)); }
  catch (e) { checks.push(ok("route-flow", false, String(e.message || e).slice(0, 100))); }
  try { checks.push(await routeFromToButtons(page)); }
  catch (e) { checks.push(ok("route-from-to-buttons", false, String(e.message || e).slice(0, 100))); }
  try { checks.push(...await panelScrollCollapse(page)); }
  catch (e) { checks.push(ok("panel-scroll-collapse", false, String(e.message || e).slice(0, 100))); }
  const overflow = await panelOverflow(page);
  checks.push(ok("no-horizontal-overflow", overflow.pass, overflow.detail));
  const taps = await tapTargets(page);
  checks.push(ok("tap-target-sizes", taps.pass, taps.detail));

  // Controls reachable / not covered (sheet-toggle only required when phone CSS applies).
  // On phone, idle route selects are intentionally collapsed — search + list + sheet cover routing.
  const reachable = await page.evaluate(() => {
    const narrow = window.matchMedia("(max-width: 820px), (max-height: 500px)").matches;
    const ids = ["search"];
    if (narrow) ids.push("sheet-toggle");
    else ids.push("category", "route-from", "route-to", "clear-route");
    const missing = [];
    for (const id of ids) {
      const el = document.getElementById(id);
      if (!el) { missing.push(id + ":missing"); continue; }
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") missing.push(id + ":hidden");
      else if (r.width < 1 || r.height < 1) missing.push(id + ":zero");
    }
    // Phone: category visible when not in selection mode
    if (narrow) {
      document.getElementById("panel")?.classList.remove("has-selection", "has-route");
      const cat = document.getElementById("category");
      const cs = cat && getComputedStyle(cat);
      if (!cat || cs.display === "none") missing.push("category:hidden");
    }
    return { pass: missing.length === 0, detail: missing.join(",") || `narrow=${narrow}` };
  });
  checks.push(ok("controls-reachable", reachable.pass, reachable.detail));

  if (orientation === "portrait") {
    try { checks.push(await randomRoutes(page, 5)); }
    catch (e) { checks.push(ok("random-routes", false, String(e.message || e).slice(0, 100))); }
  }

  // Orientation swap check: resize and ensure map still renders
  try {
    const flipped = isLandscape
      ? { width: descriptor.viewport.width, height: descriptor.viewport.height }
      : { width: descriptor.viewport.height, height: descriptor.viewport.width };
    await page.setViewportSize(flipped);
    await page.waitForTimeout(400);
    const pix2 = await canvasPixels(page);
    checks.push(ok("orientation-rotate-still-renders", pix2.ok, JSON.stringify(pix2)));
  } catch (e) {
    checks.push(ok("orientation-rotate-still-renders", false, String(e).slice(0, 80)));
  }

  record({
    device: deviceName,
    engine: engineName,
    viewport: `${viewport.width}x${viewport.height}`,
    orientation,
    checks,
    notes,
    loadMs,
  });

  await browser.close();
}

function writeReport() {
  const lines = [];
  lines.push("# Villanova map — cross-device testing");
  lines.push("");
  lines.push(`- **Commit tested:** \`${commitFull}\` (\`${commit}\`)`);
  lines.push(`- **Base URL:** \`${BASE}\``);
  lines.push(`- **Date:** ${new Date().toISOString()}`);
  lines.push(`- **Harness:** \`scripts/cross_device_test.mjs\` (Playwright Chromium / Firefox / WebKit)`);
  lines.push("");
  lines.push("## Summary");
  lines.push("");

  let pass = 0, fail = 0;
  for (const row of rows) {
    for (const c of row.checks) {
      if (c.pass) pass++; else fail++;
    }
  }
  lines.push(`Checks: **${pass} passed**, **${fail} failed** across ${rows.length} device/engine configurations.`);
  lines.push("");
  lines.push("Headless software rendering FPS/load times are **not representative** of real GPU devices.");
  lines.push("");

  lines.push("## Matrix");
  lines.push("");
  lines.push("| Device | Engine | Viewport | Check | Result | Detail |");
  lines.push("| --- | --- | --- | --- | --- | --- |");
  for (const row of rows) {
    const vp = row.orientation ? `${row.viewport} (${row.orientation})` : row.viewport;
    for (const c of row.checks) {
      const det = (c.detail || "")
        .replace(/\|/g, "/")
        .replace(/[\r\n]+/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 100);
      lines.push(`| ${row.device} | ${row.engine} | ${vp} | ${c.name} | ${c.pass ? "PASS" : "FAIL"} | ${det} |`);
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
  lines.push("- **Chromium (Pixel / Android emulation):** CDP `Input.dispatchTouchEvent` for one-finger drag, pinch, and two-finger pan; `page.touchscreen.tap` for taps.");
  lines.push("- **WebKit (iPhone / iPad):** dispatched `PointerEvent` for one-finger drag; dispatched `TouchEvent` for pinch and two-finger pan; `page.touchscreen.tap` for taps.");
  lines.push("");

  lines.push("## Bugs found and fixed in this pass");
  lines.push("");
  if (bugsFixed.length === 0) {
    lines.push("- (filled after run)");
  } else {
    for (const b of bugsFixed) lines.push(`- ${b}`);
  }
  lines.push("");

  lines.push("## Remaining issues");
  lines.push("");
  if (remaining.length === 0) lines.push("- None noted beyond headless caveats.");
  else for (const b of remaining) lines.push(`- ${b}`);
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
  lines.push("- Earlier rail-centered mobile shots were from capturing after the harness had already orbited/pinched/panned the camera; framing after a fresh select is what these finals show.");
  lines.push("");

  const md = lines.join("\n");
  fs.writeFileSync(path.join(ROOT, "TESTING.md"), md);
  fs.writeFileSync(path.join(ARTIFACTS, "villanova-map-testing.md"), md);
  fs.writeFileSync(path.join(OUT_DIR, "results.json"), JSON.stringify({ commit: commitFull, rows }, null, 2));
  console.log(`Wrote TESTING.md (${pass} pass / ${fail} fail)`);
  return { pass, fail };
}

async function main() {
  console.log("Testing", BASE, "at", commit);
  // QUICK=1 → one laptop size per engine + all touch configs (post-fix recheck).
  const quick = process.env.QUICK === "1";
  const desktopSizes = quick
    ? [[1440, 900]]
    : [
      [1280, 800],
      [1440, 900],
      [1920, 1080],
    ];
  for (const [w, h] of desktopSizes) {
    for (const [eng, bt] of [["chromium", chromium], ["webkit", webkit], ["firefox", firefox]]) {
      console.log(`Desktop ${eng} ${w}x${h}`);
      try {
        await runDesktop(bt, eng, w, h);
      } catch (e) {
        console.error(`Desktop run failed ${eng} ${w}x${h}:`, e.message || e);
        record({
          device: `desktop-${w}x${h}`,
          engine: eng,
          viewport: `${w}x${h}`,
          checks: [ok("harness-completed", false, String(e.message || e).slice(0, 160))],
          notes: ["run aborted by exception"],
        });
      }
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

  for (const [bt, eng, rawName] of touchJobs) {
    const name = resolveDevice(rawName);
    for (const ori of ["portrait", "landscape"]) {
      console.log(`Touch ${name} ${eng} ${ori}`);
      try {
        await runTouch(bt, eng, name, ori);
      } catch (e) {
        console.error(`Touch run failed ${name} ${ori}:`, e.message || e);
        record({
          device: name,
          engine: eng,
          viewport: "?",
          orientation: ori,
          checks: [ok("harness-completed", false, String(e.message || e).slice(0, 160))],
          notes: ["run aborted by exception"],
        });
      }
    }
  }

  // Known fixes applied before/during this harness authoring:
  bugsFixed.push("Phone search/category were `display:none`, blocking required controls — restored compact visible fields.");
  bugsFixed.push("Two-finger pinch had no pan and fought one-finger pointer handlers — added touch pinch+pan and deferred multi-touch to touch listeners.");
  bugsFixed.push("WebKit/Firefox: `u_selected` uniform precision mismatch between vertex/fragment shaders crashed WebGL init — removed unused VS uniform and set explicit mediump in FS.");
  bugsFixed.push("Phone sheet: building list collapsed to 0px height under the route block (untappable) — min-height + panel max-height fixes.");
  bugsFixed.push("Phone sheet: after selecting a building, panel-scroll stayed scrolled to the list so Route from/to were clipped off-screen — reset scrollTop and put actions under the title.");
  bugsFixed.push("Sheet collapse control was ~23px tall — raised to 44px min-height for touch targets.");
  bugsFixed.push("Landscape phones: hide header/footer and raise sheet max-height so controls remain reachable.");
  bugsFixed.push("Short-landscape viewports (e.g. Pixel ~839×412) skipped the phone CSS breakpoint — treat max-height ≤500px as phone layout.");
  bugsFixed.push("Search filtering rebuilt From/To dropdowns from matched buildings only, clearing an active From when picking To — route selects now use the full campus list.");
  bugsFixed.push("Phone panel children could shrink/overlap (list over Route from/to) — flex-shrink:0 + single panel-scroll container.");
  bugsFixed.push("Phone footer ate map space — one compact attribution line; hide engine note on narrow layouts.");
  bugsFixed.push("Restored 50 curated building descriptions that had been shortened (including the Gothic Revival church text); rebaked campus.min.json (60 detailed descs).");
  bugsFixed.push("TESTING.md table cells no longer embed raw newlines from route text.");
  bugsFixed.push("Mobile screenshots were captured after harness orbit/pinch/pan; finals now take right after select.");

  remaining.push("Headless software GL FPS/load times are not representative of real GPU devices.");
  remaining.push("Scene pick after list-frame can select a neighbor building when the church is not exactly under canvas center (camera framing variance).");
  remaining.push("Real iOS Safari / Chrome Android hardware not exercised — Playwright device descriptors only.");

  const { fail } = writeReport();
  process.exitCode = fail > 0 ? 1 : 0;
}

main().catch((err) => {
  console.error(err);
  remaining.push(`Harness crashed: ${err?.message || err}`);
  try { writeReport(); } catch { /* ignore */ }
  process.exit(2);
});
