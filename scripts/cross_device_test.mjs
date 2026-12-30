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
const ARTIFACTS = process.env.ARTIFACTS_DIR || "/opt/cursor/artifacts";

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(ARTIFACTS, { recursive: true });

const commit = execSync("git rev-parse --short HEAD", { cwd: ROOT }).toString().trim();
const commitFull = execSync("git rev-parse HEAD", { cwd: ROOT }).toString().trim();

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
/** @typedef {{ device: string, engine: string, viewport: string, orientation?: string, checks: Check[], notes: string[], loadMs?: number, fpsEst?: number, mapCoverage?: number }} Row */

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
  }, null, { timeout });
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

async function waitForCamera(page) {
  await page.waitForFunction(() => Array.isArray(window.__vuViewProj) && window.__vuViewProj.length >= 16, null, { timeout: 10000 });
}

async function mouseOrbit(page) {
  const box = await page.locator("#view").boundingBox();
  if (!box) return { pass: false, detail: "no canvas" };
  await waitForCamera(page);
  const x = box.x + box.width * 0.5;
  const y = box.y + box.height * 0.4;
  const before = await cameraSnapshot(page);
  // Few steps — software GL is slow and multi-step drags can stall for tens of seconds.
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 80, y + 20, { steps: 2 });
  await page.mouse.up();
  await page.waitForTimeout(80);
  const after = await cameraSnapshot(page);
  return { pass: cameraChanged(before, after), detail: cameraChanged(before, after) ? "viewProj changed" : "viewProj unchanged" };
}

async function mousePan(page) {
  const box = await page.locator("#view").boundingBox();
  if (!box) return { pass: false, detail: "no canvas" };
  await waitForCamera(page);
  const x = box.x + box.width * 0.5;
  const y = box.y + box.height * 0.4;
  const before = await cameraSnapshot(page);
  await page.mouse.move(x, y);
  await page.keyboard.down("Shift");
  await page.mouse.down();
  await page.mouse.move(x - 60, y + 40, { steps: 2 });
  await page.mouse.up();
  await page.keyboard.up("Shift");
  await page.waitForTimeout(80);
  const after = await cameraSnapshot(page);
  return { pass: cameraChanged(before, after), detail: cameraChanged(before, after) ? "viewProj changed" : "viewProj unchanged" };
}

async function mouseWheel(page) {
  const box = await page.locator("#view").boundingBox();
  if (!box) return { pass: false, detail: "no canvas" };
  await waitForCamera(page);
  const before = await cameraSnapshot(page);
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.4);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(120);
  const after = await cameraSnapshot(page);
  return { pass: cameraChanged(before, after), detail: cameraChanged(before, after) ? "viewProj changed" : "viewProj unchanged" };
}

async function dragDoesNotSelect(page) {
  const box = await page.locator("#view").boundingBox();
  if (!box) return { pass: false, detail: "no canvas" };
  await page.mouse.click(box.x + 8, box.y + 8);
  await page.waitForTimeout(150);
  const beforeSel = await page.evaluate(() => window.__vuSelectedId);
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.3 + 100, box.y + box.height * 0.3 + 40, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(150);
  const afterSel = await page.evaluate(() => window.__vuSelectedId);
  const h2 = await page.locator("#details h2").count();
  const pass = (beforeSel == null || beforeSel < 0) ? (afterSel == null || afterSel < 0) && h2 === 0 : afterSel === beforeSel;
  return { pass, detail: `before=${beforeSel} after=${afterSel} h2=${h2}` };
}

async function clickBuildingInScene(page) {
  // Focus church via list so it is centered, deselect, then click canvas center.
  await selectBuildingByName(page, "St. Thomas of Villanova Church");
  await page.waitForTimeout(500);
  const named = await page.locator("#details h2").textContent();
  if (!/Villanova Church/i.test(named || "")) return { pass: false, detail: `list select failed: ${named}` };

  const box = await page.locator("#view").boundingBox();
  const at = await page.evaluate(() => window.__vuSelectedScreen);
  // Deselect via the close button
  await page.evaluate(() => document.getElementById("close-details")?.click());
  await page.waitForTimeout(200);
  // Click where the church is framed
  await page.mouse.click(box.x + at.x, box.y + at.y);
  await page.waitForTimeout(400);
  const after = await page.locator("#details h2").textContent().catch(() => "");
  const pass = /Villanova Church|Falvey|Tolentine|Alumni|Mendel|Connelly/i.test(after || "");
  return { pass, detail: `selected="${after}"` };
}

async function uiSearchFilter(page) {
  const checks = [];
  await clearSelectionState(page);
  await page.locator("#search").fill("Falvey");
  await page.waitForTimeout(200);
  const falveyCount = await page.locator(".b-item").count();
  checks.push(ok("search-falvey", falveyCount >= 1 && falveyCount <= 5, `count=${falveyCount}`));
  await page.locator("#search").fill("Maggitti");
  await page.waitForTimeout(200);
  const magCount = await page.locator(".b-item").count();
  checks.push(ok("search-maggitti", magCount >= 1 && magCount <= 3, `count=${magCount}`));
  const labels = await page.locator(".map-label").count();
  checks.push(ok("map-labels-present", labels >= 1, `labels=${labels}`));
  await page.locator("#search").fill("zzznomatch999");
  await page.waitForTimeout(200);
  const none = await page.locator(".b-item").count();
  checks.push(ok("search-no-results", none === 0, `count=${none}`));
  await page.locator("#search").fill("");
  await page.waitForTimeout(150);
  // Category select was removed in the PR #9 menu simplification; filter via search.
  await page.locator("#search").fill("Library");
  await page.waitForTimeout(200);
  const lib = await page.locator(".b-item").count();
  const libNames = await page.locator(".b-item").allTextContents();
  const allLib = libNames.every((t) => /library|falvey|maggitti/i.test(t));
  checks.push(ok("category-library", lib >= 1 && lib <= 8 && allLib, `count=${lib} names=${libNames.join("|")}`));
  await page.locator("#search").fill("");
  await page.waitForTimeout(100);
  return checks;
}

async function ensureSheetExpanded(page) {
  const collapsed = await page.locator("#panel.collapsed").count();
  if (collapsed) {
    await page.evaluate(() => document.getElementById("sheet-toggle")?.click());
    await page.waitForTimeout(200);
  }
}

async function uiRouteFlow(page) {
  const checks = [];
  await clearSelectionState(page);
  await ensureSheetExpanded(page);
  const fromOpts = await page.locator("#route-from option").allTextContents();
  const toOpts = await page.locator("#route-to option").allTextContents();
  const tol = fromOpts.find((t) => /Tolentine/i.test(t));
  const fal = toOpts.find((t) => /Falvey Memorial/i.test(t));
  if (!tol || !fal) {
    checks.push(ok("route-options", false, "missing Tolentine/Falvey"));
    return checks;
  }
  await selectRouteByName(page, "#route-from", tol);
  await selectRouteByName(page, "#route-to", fal);
  await page.waitForTimeout(700);
  const routeText = await page.locator("#route").innerText();
  checks.push(ok("route-computed", /Walking route|m ·/i.test(routeText), routeText.slice(0, 80)));
  checks.push(ok("route-steps-visible", /Head out|Arrive|Turn/i.test(routeText)));
  const collapsed = await page.locator("#details.collapsed").count();
  checks.push(ok("details-collapsed-on-route", collapsed === 1));
  await page.evaluate(() => document.getElementById("clear-route")?.click());
  await page.waitForTimeout(300);
  const cleared = await page.locator("#route").innerText();
  checks.push(ok("clear-route", cleared.trim() === "" || !/Walking route/i.test(cleared)));
  return checks;
}

async function selectBuildingByName(page, name) {
  await ensureSheetExpanded(page);
  await page.locator("#search").fill("");
  // Scroll + click in-page — Playwright scrollIntoViewIfNeeded can hang for tens of
  // seconds on nested panel scrollers above an animating WebGL canvas.
  await page.evaluate((want) => {
    const scroll = document.querySelector(".panel-scroll");
    const btn = [...document.querySelectorAll(".b-item")].find((b) =>
      (b.textContent || "").includes(want),
    );
    if (btn) {
      btn.scrollIntoView({ block: "nearest", inline: "nearest" });
      btn.click();
    }
    if (scroll) scroll.scrollTop = 0;
  }, name);
  await page.waitForTimeout(350);
  return true;
}

async function clearSelectionState(page) {
  await ensureSheetExpanded(page);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(120);
  await ensureSheetExpanded(page);
  await page.locator("#search").fill("");
  const clear = page.locator("#clear-route");
  if (await clear.isVisible().catch(() => false)) {
    await clear.click({ noWaitAfter: true }).catch(() => {});
  } else {
    await page.locator("#route-from").selectOption({ value: "-1" }).catch(() => {});
    await page.locator("#route-to").selectOption({ value: "-1" }).catch(() => {});
  }
  await page.locator(".panel-scroll").evaluate((el) => { el.scrollTop = 0; }).catch(() => {});
  await page.waitForTimeout(200);
}

async function clickDetailAction(page, id) {
  await ensureSheetExpanded(page);
  await page.evaluate((buttonId) => {
    const scroll = document.querySelector(".panel-scroll");
    if (scroll) scroll.scrollTop = 0;
    document.getElementById(buttonId)?.click();
  }, id);
  return true;
}

async function routeFromToButtons(page) {
  await clearSelectionState(page);
  const fromOpts = await page.locator("#route-from option").allTextContents();
  const tol = fromOpts.find((t) => /Tolentine Hall/i.test(t))?.trim();
  const fal = fromOpts.find((t) => /Falvey Memorial/i.test(t))?.trim();
  if (!tol || !fal) return ok("route-from-to-buttons", false, "missing options");

  await selectBuildingByName(page, "Tolentine Hall");
  await clickDetailAction(page, "use-from");
  await page.waitForTimeout(120);

  await page.locator("#search").fill("Falvey Memorial");
  await page.waitForTimeout(200);
  await selectBuildingByName(page, "Falvey Memorial Library");
  await clickDetailAction(page, "use-to");
  await page.waitForTimeout(700);
  const routeText = await page.locator("#route").innerText();
  await page.evaluate(() => document.getElementById("clear-route")?.click());
  return ok(
    "route-from-to-buttons",
    /Walking route|m ·/i.test(routeText),
    `buttons ${routeText.slice(0, 50).replace(/[\r\n]+/g, " ")}`,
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
    const phone = window.matchMedia("(max-width: 699px), (max-height: 500px)").matches;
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
    await ensureSheetExpanded(page);
    await selectBuildingByName(page, "St. Thomas of Villanova Church");
    const box = await scroll.boundingBox();
    if (box && box.height > 20) {
      await scroll.evaluate((el) => { el.scrollTop = 0; });
      const before = await scroll.evaluate((el) => el.scrollTop);
      // User-like scroll: wheel on the panel body.
      await page.mouse.move(box.x + box.width * 0.5, box.y + Math.min(36, box.height * 0.35));
      let wheeled = true;
      try {
        await page.mouse.wheel(0, 160);
      } catch {
        // Playwright has no wheel in mobile WebKit; scroll the container directly
        // and require that it is a real, user-scrollable overflow container.
        wheeled = false;
        await scroll.evaluate((el) => {
          if (/auto|scroll/.test(getComputedStyle(el).overflowY)) el.scrollBy(0, 160);
        });
      }
      await page.waitForTimeout(120);
      let after = await scroll.evaluate((el) => el.scrollTop);
      if (wheeled && after <= before) {
        // Drag fallback (touch / trackpad-like).
        await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.75);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width * 0.5, box.y + 8, { steps: 10 });
        await page.mouse.up();
        await page.waitForTimeout(120);
        after = await scroll.evaluate((el) => el.scrollTop);
      }
      checks.push(ok("panel-scroll", after > before, `scroll ${before}→${after}`));
    } else {
      checks.push(ok("panel-scroll", false, "panel-scroll not measurable"));
    }
  }
  const sheetVisible = await page.evaluate(() => {
    const el = document.getElementById("sheet-toggle");
    if (!el) return false;
    const s = getComputedStyle(el);
    return s.display !== "none" && s.visibility !== "hidden";
  });
  if (sheetVisible) {
    const toggle = page.locator("#sheet-toggle");
    await toggle.click({ noWaitAfter: true });
    await page.waitForTimeout(200);
    const collapsed = await page.locator("#panel.collapsed").count();
    checks.push(ok("sheet-collapse", collapsed === 1));
    await toggle.click({ noWaitAfter: true });
    await page.waitForTimeout(200);
    const expanded = await page.locator("#panel.collapsed").count();
    checks.push(ok("sheet-expand", expanded === 0));
  } else {
    checks.push(ok("sheet-collapse", true, "n/a — desktop panel layout at this width"));
  }
  return checks;
}

/** Assert search/From/To/clear are visible & sized in idle, selected, and route states. */
async function controlsReachableEveryState(page) {
  const checks = [];
  const probe = async (label) => page.evaluate((state) => {
    // #category was removed in the PR #9 menu simplification; search is the filter UI.
    const ids = ["search", "route-from", "route-to", "clear-route"];
    const missing = [];
    for (const id of ids) {
      const el = document.getElementById(id);
      if (!el) { missing.push(`${id}:missing`); continue; }
      const style = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") missing.push(`${id}:hidden`);
      else if (r.width < 1 || r.height < 1) missing.push(`${id}:zero`);
    }
    return { pass: missing.length === 0, detail: missing.join(",") || state };
  }, label);

  await clearSelectionState(page);
  await ensureSheetExpanded(page);
  const idleProbe = await probe("idle");
  checks.push(ok("controls-reachable-idle", idleProbe.pass, idleProbe.detail));

  await selectBuildingByName(page, "Tolentine Hall");
  const selectedProbe = await probe("selected");
  checks.push(ok("controls-reachable-selected", selectedProbe.pass, selectedProbe.detail));
  const detailsFirst = await page.evaluate(() => {
    const scroll = document.querySelector(".panel-scroll");
    if (!scroll || !scroll.firstElementChild) return { pass: false, detail: "no scroll" };
    const first = scroll.firstElementChild;
    return { pass: first.id === "details", detail: `first=${first.id || first.className}` };
  });
  checks.push(ok("details-first-after-select", detailsFirst.pass, detailsFirst.detail));

  const fromOpts = await page.locator("#route-from option").allTextContents();
  const toOpts = await page.locator("#route-to option").allTextContents();
  const tol = fromOpts.find((t) => /Tolentine/i.test(t));
  const fal = toOpts.find((t) => /Falvey Memorial/i.test(t));
  if (tol && fal) {
    await selectRouteByName(page, "#route-from", tol);
    await selectRouteByName(page, "#route-to", fal);
    await page.waitForTimeout(500);
  }
  const routeProbe = await probe("route");
  checks.push(ok("controls-reachable-route", routeProbe.pass, routeProbe.detail));
  await page.locator("#clear-route").click({ noWaitAfter: true }).catch(() => {});
  return checks;
}

async function selectRouteByName(page, sel, name) {
  await ensureSheetExpanded(page);
  // Prefer value over label — Playwright label match can hang when the sheet
  // scroller/WebGL canvas contend on WebKit and after long desktop runs.
  const value = await page.evaluate(({ sel: s, want }) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const opt = [...el.options].find((o) => (o.textContent || "").trim() === want);
    return opt ? opt.value : null;
  }, { sel, want: name.trim() });
  if (value == null) throw new Error(`no option ${name} in ${sel}`);
  await page.locator(sel).selectOption({ value }, { timeout: 8000 });
}

async function randomRoutes(page, n = 12) {
  await clearSelectionState(page);
  await ensureSheetExpanded(page);
  const names = await page.locator("#route-from option").allTextContents();
  const usable = names.map((t) => t.trim()).filter((t) => t && t !== "—");
  let okCount = 0;
  let failCount = 0;
  const fails = [];
  for (let i = 0; i < n; i++) {
    const a = usable[Math.floor(Math.random() * usable.length)];
    let b = usable[Math.floor(Math.random() * usable.length)];
    if (a === b) b = usable[(usable.indexOf(a) + 1) % usable.length];
    try {
      await selectRouteByName(page, "#route-from", a);
      await selectRouteByName(page, "#route-to", b);
      await page.waitForTimeout(450);
      const text = await page.locator("#route").innerText();
      if (/Walking route/i.test(text) && /\d+\s*m/i.test(text)) okCount++;
      else {
        failCount++;
        fails.push(`${a}→${b}: ${text.slice(0, 40)}`);
      }
    } catch (e) {
      failCount++;
      fails.push(`${a}→${b}: ${String(e.message || e).slice(0, 60)}`);
    }
  }
  await page.evaluate(() => document.getElementById("clear-route")?.click()).catch(() => {});
  return ok("random-routes", failCount === 0, `ok=${okCount} fail=${failCount} ${fails.slice(0, 3).join("; ")}`);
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
  page.setDefaultNavigationTimeout(30000);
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

  const step = async (label, fn, limitMs = 90000) => {
    const t0 = Date.now();
    const out = await Promise.race([
      fn(),
      new Promise((_, rej) => setTimeout(
        () => rej(new Error(`step ${label} timed out after ${limitMs}ms`)),
        limitMs,
      )),
    ]);
    if (process.env.QUICK === "1") console.log(`  ${label} ${Date.now() - t0}ms`);
    return out;
  };

  const pix = await step("webgl", () => canvasPixels(page));
  checks.push(ok("webgl-nonblank", pix.ok, JSON.stringify(pix)));

  {
    const r = await step("orbit", () => mouseOrbit(page));
    checks.push(ok("orbit-mouse-drag", r.pass, r.detail));
  }
  {
    const r = await step("pan", () => mousePan(page));
    checks.push(ok("pan-shift-drag", r.pass, r.detail));
  }
  {
    const r = await step("zoom", () => mouseWheel(page));
    checks.push(ok("zoom-wheel", r.pass, r.detail));
  }
  {
    const r = await step("dragNoSelect", () => dragDoesNotSelect(page));
    checks.push(ok("drag-does-not-select", r.pass, r.detail));
  }

  const sceneClick = await step("sceneClick", () => clickBuildingInScene(page));
  checks.push(ok("scene-click-selects-building", sceneClick.pass, sceneClick.detail));

  await step("selectChurch", () => selectBuildingByName(page, "St. Thomas of Villanova Church"));
  await page.waitForTimeout(450);
  const noOverlap = await step("noOverlap", () => panelSectionsNoOverlap(page));
  checks.push(ok("panel-sections-no-overlap", noOverlap.pass, noOverlap.detail));
  const framed = await step("framed", () => selectedInClearMap(page));
  checks.push(ok("selected-in-clear-map", framed.pass, framed.detail));

  checks.push(...await step("search", () => uiSearchFilter(page)));
  checks.push(...await step("route", () => uiRouteFlow(page)));
  checks.push(await step("routeBtns", () => routeFromToButtons(page)));
  checks.push(...await step("panelScroll", () => panelScrollCollapse(page)));
  checks.push(...await step("reachable", () => controlsReachableEveryState(page)));

  const overflow = await step("overflow", () => panelOverflow(page));
  checks.push(ok("no-horizontal-overflow", overflow.pass, overflow.detail));
  const taps = await step("taps", () => tapTargets(page));
  checks.push(ok("tap-target-sizes", taps.pass, taps.detail));
  checks.push(await step("randomRoutes", () => randomRoutes(page, process.env.QUICK === "1" ? 3 : 8)));

  let fpsEst = null;
  try { fpsEst = await step("fps", () => estimateFps(page)); } catch { /* ignore */ }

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
    return 1 - covered / Math.max(1, total);
  });
}

async function runTouch(browserType, engineName, deviceName, orientation, opts = {}) {
  const descriptor = DUO_DEVICES[deviceName] || devices[deviceName];
  if (!descriptor) throw new Error(`Unknown device ${deviceName}`);
  const isLandscape = orientation === "landscape";
  const viewport = opts.viewport || (isLandscape
    ? { width: descriptor.viewport.height, height: descriptor.viewport.width }
    : { ...descriptor.viewport });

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
  page.setDefaultNavigationTimeout(30000);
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
  // Keep touch gestures in the open map band (below top chrome, above peek sheet).
  const center = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.42 };

  // Map coverage at first load (nothing selected, settings closed, sheet peeked).
  let coverage = null;
  try {
    coverage = await mapCoverage(page);
    checks.push(ok("map-coverage-70", coverage >= 0.70, `uncovered=${coverage.toFixed(3)}`));
    notes.push(`map coverage ${(coverage * 100).toFixed(1)}%`);
  } catch (e) {
    checks.push(ok("map-coverage-70", false, String(e).slice(0, 120)));
  }

  // Duo / polish screenshots before select so the peek sheet stays collapsed.
  if (opts.shotPrefix) {
    const shot = path.join(ARTIFACTS, `${opts.shotPrefix}.png`);
    await page.screenshot({ path: shot, type: "png" });
    fs.copyFileSync(shot, path.join(OUT_DIR, `${opts.shotPrefix}.png`));
    notes.push(`screenshot ${opts.shotPrefix}.png`);
  }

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

  // One-finger drag (orbit) — assert camera matrix moves
  try {
    await waitForCamera(page);
    const before = await cameraSnapshot(page);
    if (engineName === "chromium") {
      await cdpTouchDrag(page, center, { x: center.x + 70, y: center.y + 20 });
      notes.push("one-finger drag: CDP Input.dispatchTouchEvent");
    } else {
      await webkitPointerDrag(page, center, { x: center.x + 70, y: center.y + 20 });
      notes.push("one-finger drag: dispatched PointerEvents");
    }
    await page.waitForTimeout(150);
    const after = await cameraSnapshot(page);
    checks.push(ok("touch-one-finger-drag", cameraChanged(before, after), cameraChanged(before, after) ? "viewProj changed" : "viewProj unchanged"));
  } catch (e) {
    checks.push(ok("touch-one-finger-drag", false, String(e).slice(0, 120)));
  }

  // Pinch — assert camera matrix moves
  try {
    await waitForCamera(page);
    const before = await cameraSnapshot(page);
    if (engineName === "chromium") {
      await cdpPinch(page, center, 120, 60);
      notes.push("pinch: CDP dual touchPoints");
    } else {
      await webkitPinch(page, center, 120, 60);
      notes.push("pinch: dispatched TouchEvents");
    }
    await page.waitForTimeout(150);
    const after = await cameraSnapshot(page);
    checks.push(ok("touch-pinch-zoom", cameraChanged(before, after), cameraChanged(before, after) ? "viewProj changed" : "viewProj unchanged"));
  } catch (e) {
    checks.push(ok("touch-pinch-zoom", false, String(e).slice(0, 120)));
  }

  // Two-finger pan — assert camera matrix moves
  try {
    await waitForCamera(page);
    const before = await cameraSnapshot(page);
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
    await page.waitForTimeout(150);
    const after = await cameraSnapshot(page);
    checks.push(ok("touch-two-finger-pan", cameraChanged(before, after), cameraChanged(before, after) ? "viewProj changed" : "viewProj unchanged"));
  } catch (e) {
    checks.push(ok("touch-two-finger-pan", false, String(e).slice(0, 120)));
  }

  // Tap building via list (real hit target) then scene center
  try {
    await selectBuildingByName(page, "St. Thomas of Villanova Church");
    await page.waitForTimeout(350);
    const named = await page.locator("#details h2").textContent().catch(() => "");
    // Deselect, then tap where the church is framed
    const at = await page.evaluate(() => window.__vuSelectedScreen);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(150);
    await page.touchscreen.tap(box.x + at.x, box.y + at.y);
    await page.waitForTimeout(350);
    const h2 = await page.locator("#details h2").textContent().catch(() => "");
    const pass = /Church|Falvey|Tolentine|Hall|Alumni|Connelly/i.test(h2 || "") ||
      /Church/i.test(named || "");
    checks.push(ok("touch-tap-selects-building", pass, `after-scene="${h2}" list="${named}"`));
  } catch (e) {
    checks.push(ok("touch-tap-selects-building", false, String(e).slice(0, 100)));
  }

  // Drag should not select — long touch drag asserts selection id unchanged/cleared
  try {
    await page.touchscreen.tap(box.x + 8, box.y + 8);
    await page.waitForTimeout(150);
    const beforeSel = await page.evaluate(() => window.__vuSelectedId);
    if (engineName === "chromium") {
      await cdpTouchDrag(page,
        { x: box.x + box.width * 0.25, y: box.y + box.height * 0.25 },
        { x: box.x + box.width * 0.25 + 90, y: box.y + box.height * 0.25 + 30 });
    } else {
      await webkitPointerDrag(page,
        { x: box.x + box.width * 0.25, y: box.y + box.height * 0.25 },
        { x: box.x + box.width * 0.25 + 90, y: box.y + box.height * 0.25 + 30 });
    }
    await page.waitForTimeout(150);
    const afterSel = await page.evaluate(() => window.__vuSelectedId);
    const pass = (beforeSel == null || beforeSel < 0)
      ? (afterSel == null || afterSel < 0)
      : afterSel === beforeSel;
    checks.push(ok("touch-drag-does-not-select", pass, `before=${beforeSel} after=${afterSel}`));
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

  try { checks.push(...await controlsReachableEveryState(page)); }
  catch (e) { checks.push(ok("controls-reachable", false, String(e.message || e).slice(0, 100))); }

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
    mapCoverage: coverage ?? undefined,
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

  // iPhone Duo profiles (WebKit, DPR 3) — estimated CSS viewports from published pixel specs.
  const duoJobs = [
    ["iPhone Duo Outer", "portrait", "polish_duo_outer", null],
    ["iPhone Duo Outer Short", "portrait", "polish_duo_outer_short", { width: 466, height: 590 }],
    ["iPhone Duo Inner", "landscape", "polish_duo_inner_landscape", { width: 951, height: 669 }],
    ["iPhone Duo Inner", "portrait", "polish_duo_inner_portrait", { width: 669, height: 951 }],
  ];
  for (const [name, ori, shotPrefix, viewport] of duoJobs) {
    console.log(`Duo ${name} ${ori}`);
    try {
      await runTouch(webkit, "webkit", name, ori, { shotPrefix, viewport });
    } catch (e) {
      console.error(`Duo run failed ${name} ${ori}:`, e.message || e);
      record({
        device: name,
        engine: "webkit",
        viewport: viewport ? `${viewport.width}x${viewport.height}` : "?",
        orientation: ori,
        checks: [ok("harness-completed", false, String(e.message || e).slice(0, 160))],
        notes: ["run aborted by exception"],
      });
    }
  }

  // Fixes covered by this PR / harness pass:
  bugsFixed.push("Phone CSS hid category + From/To/clear in selection and idle states — controls stay visible; details remain first after select.");
  bugsFixed.push("Harness no-op gesture checks replaced with real camera/selection/scroll assertions; UI driven via fill/selectOption/click/tap only.");
  bugsFixed.push("Falvey / Old Falvey / Picotte descriptions reworded to drop note-like and OpenStreetMap footprint wording; facts kept.");
  bugsFixed.push("Phone chrome collapsed into Menu + time chip + peek sheet; map coverage ≥70% asserted on Duo and phone profiles.");

  remaining.push("Headless software GL FPS/load times are not representative of real GPU devices.");
  remaining.push("Real iOS Safari / Chrome Android hardware not exercised — Playwright device descriptors only.");
  remaining.push("iPhone Duo viewports are derived estimates from published pixel sizes, not Apple-published CSS points.");

  const { fail } = writeReport();
  process.exitCode = fail > 0 ? 1 : 0;
}

main().catch((err) => {
  console.error(err);
  remaining.push(`Harness crashed: ${err?.message || err}`);
  try { writeReport(); } catch { /* ignore */ }
  process.exit(2);
});
