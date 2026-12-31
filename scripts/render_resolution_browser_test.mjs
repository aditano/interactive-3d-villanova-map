#!/usr/bin/env node
/**
 * Headless Playwright checks for native / 0.9× render resolution.
 *
 * Profiles:
 *   - WebKit + iPhone 15 Pro (DPR 3) → scale 2.7
 *   - Chromium desktop 1920×1080 DPR 1 → scale 1.0
 *   - Chromium desktop 2560×1440 DPR 1.5 → scale 1.5
 *
 * Expects docs/ to be served (starts a local static server).
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, webkit, devices } from "../.tools/node_modules/playwright/index.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DOCS = path.join(ROOT, "docs");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".wasm": "application/wasm",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".hdr": "application/octet-stream",
  ".webmanifest": "application/manifest+json",
};

function startServer() {
  const server = http.createServer((req, res) => {
    const u = new URL(req.url || "/", "http://127.0.0.1");
    let rel = decodeURIComponent(u.pathname);
    if (rel.startsWith("/interactive-3d-villanova-map/")) {
      rel = rel.slice("/interactive-3d-villanova-map".length);
    }
    if (rel === "/" || rel === "") rel = "/index.html";
    const file = path.join(DOCS, rel.replace(/^\//, "").split("?")[0]);
    if (!file.startsWith(DOCS) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end("missing");
      return;
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

async function waitForMap(page) {
  await page.waitForSelector("#view");
  await page.waitForFunction(() => {
    const status = document.getElementById("status")?.textContent || "";
    if (status && status !== "Starting…") return true;
    return Array.isArray(window.__vuViewProj);
  }, null, { timeout: 120000 });
  const status = await page.evaluate(() => document.getElementById("status")?.textContent || "");
  if (status) throw new Error(`app failed: ${status}`);
  // Let a couple of frames settle the canvas backing store.
  await page.waitForFunction(() => {
    const c = document.getElementById("view");
    return c && c.width > 0 && c.height > 0 && typeof window.__vuRenderScale === "number";
  }, null, { timeout: 30000 });
}

async function measure(page) {
  return page.evaluate(() => {
    const c = document.getElementById("view");
    const rect = c.getBoundingClientRect();
    return {
      cssW: rect.width,
      cssH: rect.height,
      dpr: window.devicePixelRatio,
      width: c.width,
      height: c.height,
      scale: window.__vuRenderScale,
      profile: window.__vuRenderProfile,
      quality: window.__vuQuality,
      errors: window.__vuTestErrors || [],
    };
  });
}

function expectBacking(m, wantScale, label) {
  const expW = Math.max(1, Math.floor(m.cssW * wantScale));
  const expH = Math.max(1, Math.floor(m.cssH * wantScale));
  const ok = m.width === expW && m.height === expH && Math.abs(m.scale - wantScale) < 1e-6;
  console.log(
    `${ok ? "ok  " : "FAIL"} ${label}: canvas ${m.width}x${m.height} (css ${m.cssW.toFixed(1)}x${m.cssH.toFixed(1)} @ dpr ${m.dpr}) scale=${m.scale} want=${wantScale} → ${expW}x${expH} profile=${m.profile} quality=${m.quality}`,
  );
  if (!ok) {
    throw new Error(`${label}: expected ${expW}x${expH} (scale ${wantScale}), got ${m.width}x${m.height} (scale ${m.scale})`);
  }
}

async function runCase({ browserType, name, contextOpts, wantScale, quality }) {
  const browser = await browserType.launch({
    args: browserType === chromium
      ? ["--ignore-gpu-blocklist", "--enable-webgl", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"]
      : [],
  });
  const context = await browser.newContext(contextOpts);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message || e)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await page.addInitScript(() => { window.__vuTestErrors = []; });
  const url = `${BASE}?date=2026-06-17&time=13:00&manual=1${quality ? `&quality=${quality}` : ""}`;
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await waitForMap(page);
  const m = await measure(page);
  // Ignore GPU noise and third-party CDN blips (fonts.googleapis often 429s in agents).
  m.consoleErrors = errors.filter((t) =>
    !/GPU stall|WebGL|lost context|fonts\.googleapis|fonts\.gstatic|429|Too Many Requests/i.test(t));
  console.log(`--- ${name} ---`);
  expectBacking(m, wantScale, name);
  if (m.consoleErrors.length) {
    console.log("FAIL console errors:", m.consoleErrors.slice(0, 5));
    throw new Error(`${name}: ${m.consoleErrors.length} console error(s)`);
  }
  console.log(`ok   ${name}: 0 app console errors`);
  await browser.close();
  return m;
}

const server = await startServer();
const port = server.address().port;
const BASE = `http://127.0.0.1:${port}/interactive-3d-villanova-map/`;
console.log("serving", DOCS, "at", BASE);

// Line-count integrity vs source on main (truncation guard).
const glLines = fs.readFileSync(path.join(ROOT, "web/gl.js"), "utf8").split(/\n/).length;
const mainLines = fs.readFileSync(path.join(ROOT, "web/main.js"), "utf8").split(/\n/).length;
const docsGl = fs.readFileSync(path.join(DOCS, "gl.js"), "utf8").split(/\n/).length;
const docsMain = fs.readFileSync(path.join(DOCS, "main.js"), "utf8").split(/\n/).length;
console.log(`line counts web/gl.js=${glLines} docs/gl.js=${docsGl} web/main.js=${mainLines} docs/main.js=${docsMain}`);
if (docsGl !== glLines || docsMain !== mainLines) {
  throw new Error("docs/ gl.js or main.js line count differs from web/ — rebuild docs/");
}
if (glLines < 1900 || mainLines < 1650) {
  throw new Error(`gl.js/main.js look truncated (${glLines}/${mainLines})`);
}
console.log("ok   gl.js and main.js line counts look intact");

const iphone = devices["iPhone 15 Pro"] || devices["iPhone 14 Pro"] || devices["iPhone 13 Pro"];
if (!iphone) throw new Error("Playwright has no iPhone 15/14/13 Pro device profile");

try {
  await runCase({
    browserType: webkit,
    name: "webkit iPhone 15 Pro",
    contextOpts: { ...iphone, hasTouch: true },
    wantScale: (iphone.deviceScaleFactor || 3) * 0.9,
    quality: "phone",
  });

  await runCase({
    browserType: chromium,
    name: "chromium 1920x1080 DPR 1",
    contextOpts: {
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
      isMobile: false,
      hasTouch: false,
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    },
    wantScale: 1.0,
    quality: "full",
  });

  await runCase({
    browserType: chromium,
    name: "chromium 2560x1440 DPR 1.5",
    contextOpts: {
      viewport: { width: 2560, height: 1440 },
      deviceScaleFactor: 1.5,
      isMobile: false,
      hasTouch: false,
      userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    },
    wantScale: 1.5,
    quality: "full",
  });

  console.log("OK render resolution browser checks");
} finally {
  server.close();
}
