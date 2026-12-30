#!/usr/bin/env node
/**
 * Cache-busting checks for the staged site in docs/.
 * Static: every local asset reference carries ?v=<version>.
 * Browser (when Playwright is in .tools/): every request is versioned and a
 * stale page reloads exactly once.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DOCS = path.join(ROOT, "docs");
const STAMP = path.join(ROOT, "scripts", "stamp_version.mjs");
const PW = path.join(ROOT, ".tools/node_modules/playwright/index.mjs");

const failures = [];
function check(cond, msg) {
  console.log(`${cond ? "ok  " : "FAIL"} ${msg}`);
  if (!cond) failures.push(msg);
}

const EXT = "m?js|css|wasm|json|webmanifest|hdr|exr|jpe?g|png|webp|avif|gif|svg|ico|ktx2|bin|glb|gltf|woff2?";
const external = (u) => /^(?:[a-z][\w+.-]*:|\/\/|#)/i.test(u);
const read = (dir, f) => fs.readFileSync(path.join(dir, f), "utf8");
const staged = (dir) => fs.readdirSync(dir).filter((f) => /\.(html|css|m?js)$/.test(f));
const htmlVersion = (html) => html.match(/<meta name="vu-version" content="([^"]*)"/)?.[1];

/** Local asset references in one staged file, found independently of the stamper. */
function refs(file, src) {
  const out = [];
  const add = (re) => { for (const m of src.matchAll(re)) if (!external(m[1])) out.push(m[1]); };
  if (file.endsWith(".html")) {
    add(/<(?:script|link|img|source|iframe)\b[^>]*?\s(?:src|href)=["']([^"']+)["']/g);
  } else if (file.endsWith(".css")) {
    add(/url\(\s*["']?([^"')]+)/g);
    add(/@import\s+["']([^"']+)/g);
  } else {
    const code = src.replace(/^\s*\/\*[\s\S]*?\*\//gm, "").replace(/^\s*\/\/.*$/gm, "");
    const grab = (re) => { for (const m of code.matchAll(re)) if (!external(m[1])) out.push(m[1]); };
    grab(/(?:\bfrom|^\s*import|\bimport\s*\()\s*["'`](\.{1,2}\/[^"'`]+)["'`]/gm);
    grab(/new URL\(\s*["'`]([^"'`]+)["'`]\s*,\s*import\.meta\.url/g);
    grab(/(?:\bfetch|\bnew (?:Shared)?Worker|\.src\s*=)\s*\(?\s*["'`]([^"'`]+)["'`]/g);
    // Any other path-like literal naming an asset. Bare names passed to a loader
    // ("terrain.json") are covered by the loader's own template.
    grab(new RegExp(`["'\`]((?:\\$\\{[^}]*\\}|\\.{0,2}/?[\\w.-]+/)(?:\\$\\{[^}]*\\}|[\\w./-])*\\.(?:${EXT})(?:\\?[^"'\`]*)?)["'\`]`, "g"));
    grab(new RegExp(`["']([\\w.-]+\\.(?:wasm|m?js)(?:\\?[^"']*)?)["']`, "g"));
  }
  return [...new Set(out)].filter((u) => !u.endsWith("/"));
}

function audit(dir, version) {
  const all = [];
  for (const f of staged(dir)) for (const u of refs(f, read(dir, f))) all.push({ f, u });
  return { all, bad: all.filter(({ u }) => !u.endsWith(`?v=${version}`)).map(({ f, u }) => `${f}: ${u}`) };
}

// --- staged site ---
const { version } = JSON.parse(read(DOCS, "version.json"));
const html = read(DOCS, "index.html");
check(typeof version === "string" && version && version !== "dev", `version.json has a version (${version})`);
check(htmlVersion(html) === version, "index.html carries the same version");
check(/fetch\("\.\/version\.json", \{ cache: "no-store" \}\)/.test(html), "index.html fetches version.json with no-store");
check(!fs.readdirSync(DOCS).some((f) => f.endsWith(".js") && read(DOCS, f).includes("serviceWorker")) && !html.includes("serviceWorker"), "no service worker");

const { all, bad } = audit(DOCS, version);
check(bad.length === 0, `all ${all.length} local asset references carry ?v=${version}${bad.length ? `\n  ${bad.join("\n  ")}` : ""}`);
for (const want of ["./main.js", "./style.css", "./glue.js", "./gl.js", "./cinematic.js", "villanova_map.wasm", "data/campus.min.json", "data/${name}", "${base}${n}.jpg", "${base}${n}_1k.hdr"]) {
  check(all.some(({ u }) => u === `${want}?v=${version}`), `stamped ${want}`);
}
for (const { f, u } of all) {
  if (!u.includes("${") && !fs.existsSync(path.join(DOCS, u.split("?")[0]))) check(false, `${f}: ${u} is missing`);
}

// --- stamper on fresh sources ---
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vu-stamp-"));
try {
  const web = path.join(ROOT, "web");
  for (const f of staged(web)) fs.copyFileSync(path.join(web, f), path.join(tmp, f));
  const fresh = audit(tmp, "one");
  check(fresh.all.length > 0 && fresh.bad.length === fresh.all.length, "unstamped sources are detected");
  execFileSync("node", [STAMP, tmp, "one"]);
  check(audit(tmp, "one").bad.length === 0, "stamper covers current web/ sources");
  execFileSync("node", [STAMP, tmp, "two"]);
  const again = audit(tmp, "two");
  check(again.bad.length === 0 && again.all.length === fresh.all.length && htmlVersion(read(tmp, "index.html")) === "two", "re-stamping replaces the old version");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

// --- browser ---
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm", ".webmanifest": "application/manifest+json", ".jpg": "image/jpeg" };
if (fs.existsSync(PW)) {
  const { chromium } = await import(PW);
  let live = version, blockApp = false, seen = [];
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    const rel = decodeURIComponent(u.pathname.replace(/^\/site\//, "")) || "index.html";
    seen.push({ rel, v: u.searchParams.get("v"), search: u.search });
    if (rel === "version.json") { res.writeHead(200, { "content-type": TYPES[".json"] }); return res.end(JSON.stringify({ version: live })); }
    if (blockApp && rel === "main.js") { res.writeHead(200, { "content-type": TYPES[".js"] }); return res.end(""); }
    const file = path.join(DOCS, rel);
    if (!file.startsWith(DOCS) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}/site/`;
  const browser = await chromium.launch({ args: ["--ignore-gpu-blocklist", "--enable-webgl", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
  try {
    {
      const page = await browser.newPage({ viewport: { width: 480, height: 320 } });
      page.on("pageerror", (e) => check(false, `page error: ${e.message}`));
      await page.goto(`${base}?quality=low&weather=clear&manual=1`, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => window.__vuViewProj && window.__vuHeightAt, null, { timeout: 60000 });
      const assets = seen.filter((r) => !["index.html", "version.json", "favicon.ico"].includes(r.rel));
      const stale = assets.filter((r) => r.v !== version).map((r) => r.rel);
      check(stale.length === 0, `browser: ${assets.length} asset requests all versioned ${stale.join(" ")}`);
      for (const re of [/\.wasm$/, /^data\/.*\.json$/, /^tex\//, /^cinematic\.js$/]) check(assets.some((r) => re.test(r.rel)), `browser: requested ${re}`);
      check(seen.filter((r) => r.rel === "index.html").length === 1, "browser: matching version does not reload");
      await page.close();
    }
    {
      blockApp = true; live = "newer"; seen = [];
      const page = await browser.newPage();
      await page.goto(`${base}?time=13:03#keep`);
      await page.waitForURL(/v=newer/);
      await page.waitForLoadState("load");
      await page.waitForTimeout(500);
      const u = new URL(page.url());
      check(u.searchParams.get("time") === "13:03" && u.hash === "#keep", "browser: reload keeps query and hash");
      check(seen.filter((r) => r.rel === "index.html").length === 2, "browser: persistent mismatch reloads once");
      check((await page.evaluate(() => sessionStorage.getItem("vu-version-reload"))) === "newer", "browser: reload guard stored in sessionStorage");
      seen = [];
      await page.goto(base);
      await page.waitForTimeout(500);
      check(seen.some((r) => r.rel === "version.json") && seen.filter((r) => r.rel === "index.html").length === 1, "browser: guard holds without the query");
      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
} else {
  console.log("skip browser checks (no Playwright in .tools/)");
}

if (failures.length) {
  console.error(`${failures.length} failed`);
  process.exit(1);
}
console.log("all version checks passed");
