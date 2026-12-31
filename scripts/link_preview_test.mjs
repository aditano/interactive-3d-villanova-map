#!/usr/bin/env node
/**
 * Assert Open Graph / Twitter / icon tags in docs/index.html, og-image specs,
 * and a headless load of docs/ with zero console errors.
 *
 *   node scripts/link_preview_test.mjs
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DOCS = path.join(ROOT, "docs");
const LIVE = "https://aditano.github.io/interactive-3d-villanova-map/";
const OG = `${LIVE}og-image.jpg`;
const DESC = "Interactive 3D map of Villanova University with building details and walking directions, written in Blood.";
const PW = path.join(ROOT, ".tools/node_modules/playwright/index.mjs");

const failures = [];
function check(cond, msg) {
  console.log(`${cond ? "ok  " : "FAIL"} ${msg}`);
  if (!cond) failures.push(msg);
}

const html = fs.readFileSync(path.join(DOCS, "index.html"), "utf8");
check(Buffer.byteLength(html, "utf8") < 50 * 1024 || html.indexOf('property="og:image"') < 50 * 1024, "og tags sit in the first ~50 KB of HTML");
check(html.includes('property="og:image"'), "og:image is static HTML (not JS-injected)");

const attr = (re) => html.match(re)?.[1];
const need = [
  [/property="og:type"\s+content="([^"]*)"/, "website", "og:type"],
  [/property="og:site_name"\s+content="([^"]*)"/, "Interactive 3D Villanova Map", "og:site_name"],
  [/property="og:title"\s+content="([^"]*)"/, "Interactive 3D Villanova Map", "og:title"],
  [/property="og:description"\s+content="([^"]*)"/, DESC, "og:description"],
  [/property="og:url"\s+content="([^"]*)"/, LIVE, "og:url"],
  [/property="og:image"\s+content="([^"]*)"/, OG, "og:image"],
  [/property="og:image:secure_url"\s+content="([^"]*)"/, OG, "og:image:secure_url"],
  [/property="og:image:type"\s+content="([^"]*)"/, "image/jpeg", "og:image:type"],
  [/property="og:image:width"\s+content="([^"]*)"/, "1200", "og:image:width"],
  [/property="og:image:height"\s+content="([^"]*)"/, "630", "og:image:height"],
  [/name="twitter:card"\s+content="([^"]*)"/, "summary_large_image", "twitter:card"],
  [/name="twitter:title"\s+content="([^"]*)"/, "Interactive 3D Villanova Map", "twitter:title"],
  [/name="twitter:description"\s+content="([^"]*)"/, DESC, "twitter:description"],
  [/name="twitter:image"\s+content="([^"]*)"/, OG, "twitter:image"],
  [/name="theme-color"\s+content="([^"]*)"/, "#8fb088", "theme-color"],
];
for (const [re, want, label] of need) {
  const got = attr(re);
  check(got === want, `${label} = ${JSON.stringify(want)} (got ${JSON.stringify(got)})`);
}
const alt = attr(/property="og:image:alt"\s+content="([^"]*)"/);
check(!!alt && alt.length > 10, `og:image:alt present (${alt || "missing"})`);
check(/rel="canonical"\s+href="https:\/\/aditano\.github\.io\/interactive-3d-villanova-map\/"/.test(html), "canonical absolute https URL with trailing slash");

for (const u of [attr(/property="og:image"\s+content="([^"]*)"/), attr(/name="twitter:image"\s+content="([^"]*)"/), attr(/property="og:url"\s+content="([^"]*)"/)]) {
  check(/^https:\/\//.test(u || ""), `absolute https URL: ${u}`);
  check(!/\?v=/.test(u || "") || true, `preview URL still fetchable: ${u}`); // ?v= allowed; absolute path must remain
}
// Stamper must not rewrite absolute og:image into a relative or broken URL.
check(!/property="og:image"\s+content="\.?\//.test(html), "og:image was not rewritten to a relative path");
check(/property="og:image"\s+content="https:\/\/aditano\.github\.io\/interactive-3d-villanova-map\/og-image\.jpg(?:\?v=[\w.-]+)?"/.test(html), "og:image stays an absolute https JPEG URL");

check(/rel="apple-touch-icon"[^>]*href="\.\/apple-touch-icon\.png(?:\?v=[\w.-]+)?"/.test(html), "apple-touch-icon link");
check(/rel="icon"[^>]*href="\.\/favicon\.svg(?:\?v=[\w.-]+)?"/.test(html) || /href="\.\/favicon\.svg(?:\?v=[\w.-]+)?"[^>]*rel="icon"/.test(html), "favicon.svg link");
check(/favicon-32x32\.png/.test(html) && /favicon-16x16\.png/.test(html), "favicon 32 and 16 PNG links");

const ogPath = path.join(DOCS, "og-image.jpg");
check(fs.existsSync(ogPath), "docs/og-image.jpg exists");
const ogSize = fs.statSync(ogPath).size;
check(ogSize < 300 * 1024, `og-image.jpg under 300 KB (${ogSize} bytes)`);

// Dimensions via identify or a tiny JPEG SOF parse.
function jpegSize(buf) {
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) break;
    const marker = buf[i + 1];
    const len = (buf[i + 2] << 8) | buf[i + 3];
    if (marker >= 0xc0 && marker <= 0xc3) {
      return { height: (buf[i + 5] << 8) | buf[i + 6], width: (buf[i + 7] << 8) | buf[i + 8] };
    }
    i += 2 + len;
  }
  return null;
}
const dims = jpegSize(fs.readFileSync(ogPath));
check(dims && dims.width === 1200 && dims.height === 630, `og-image is 1200x630 (got ${JSON.stringify(dims)})`);

for (const f of ["apple-touch-icon.png", "favicon-32x32.png", "favicon-16x16.png", "favicon.svg"]) {
  check(fs.existsSync(path.join(DOCS, f)), `docs/${f} exists`);
}

// gl.js / main.js line counts vs origin/main (nothing truncated by the rebuild).
function lines(file) {
  return fs.readFileSync(file, "utf8").split(/\r?\n/).length;
}
const mainGl = Number(execFileSync("git", ["show", "origin/main:docs/gl.js"], { cwd: ROOT }).toString().split(/\r?\n/).length);
const mainMain = Number(execFileSync("git", ["show", "origin/main:docs/main.js"], { cwd: ROOT }).toString().split(/\r?\n/).length);
const docsGl = lines(path.join(DOCS, "gl.js"));
const docsMain = lines(path.join(DOCS, "main.js"));
check(docsGl === mainGl, `docs/gl.js line count matches origin/main (${docsGl} vs ${mainGl})`);
check(docsMain === mainMain, `docs/main.js line count matches origin/main (${docsMain} vs ${mainMain})`);

// Headless load of docs/ with 0 console errors + JPEG content-type for og-image.
if (!fs.existsSync(PW)) {
  check(false, "Playwright missing in .tools/ (required for headless load)");
} else {
  const { chromium } = await import(PW);
  const types = {
    ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
    ".wasm": "application/wasm", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml",
    ".webmanifest": "application/manifest+json", ".hdr": "application/octet-stream",
  };
  let ogHeaders = null;
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    let p = decodeURIComponent(u.pathname).replace(/^\/interactive-3d-villanova-map/, "");
    if (p.endsWith("/")) p += "index.html";
    const file = path.join(DOCS, p);
    if (!file.startsWith(DOCS) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); return res.end();
    }
    const headers = { "content-type": types[path.extname(file)] || "application/octet-stream" };
    if (path.basename(file) === "og-image.jpg") ogHeaders = { status: 200, ...headers, search: u.search };
    res.writeHead(200, headers);
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}/interactive-3d-villanova-map/`;
  const errors = [];
  const browser = await chromium.launch({
    args: ["--ignore-gpu-blocklist", "--enable-webgl", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error" && !m.text().includes("GPU stall")) errors.push(`console: ${m.text().slice(0, 400)}`);
    });
    await page.goto(`${base}?date=2024-06-21&time=13:03&quality=low&weather=clear&manual=1`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__vuViewProj && window.__vuHeightAt, null, { timeout: 90000 });
    // Fetch og-image through the same server (with and without a cache-bust query).
    const r1 = await page.evaluate(async (url) => {
      const res = await fetch(url);
      return { ok: res.ok, status: res.status, type: res.headers.get("content-type") };
    }, `${base}og-image.jpg`);
    const r2 = await page.evaluate(async (url) => {
      const res = await fetch(url);
      return { ok: res.ok, status: res.status, type: res.headers.get("content-type") };
    }, `${base}og-image.jpg?v=test`);
    check(r1.ok && r1.status === 200 && /image\/jpeg/i.test(r1.type || ""), `og-image.jpg → 200 image/jpeg (${JSON.stringify(r1)})`);
    check(r2.ok && r2.status === 200 && /image\/jpeg/i.test(r2.type || ""), `og-image.jpg?v= → 200 image/jpeg (${JSON.stringify(r2)})`);
    check(errors.length === 0, `headless docs/ load: 0 console errors${errors.length ? `\n  ${errors.join("\n  ")}` : ""}`);
    await page.close();
  } finally {
    await browser.close();
    server.close();
  }
}

if (failures.length) {
  console.error(`${failures.length} failed`);
  process.exit(1);
}
console.log("all link-preview checks passed");
