#!/usr/bin/env node
/** Shots for the Tone areas. Serves docs/ itself and fails on any console error.
 *  node scripts/capture_tone_areas.mjs <views.json> <outdir> [only,these]
 *  views.json: { name: { eye: [x, h, z], at: [x, h, z], fov?: deg, time?: "13:00", w?, h? } | { top: [x0, z0, x1, z1] } }
 *  Heights are metres above the terrain under each point. DOCS=<dir> serves another build. */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const [viewsFile, outDir, only] = process.argv.slice(2);
const root = path.resolve(process.env.DOCS || new URL("../docs", import.meta.url).pathname);
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm",
  ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/interactive-3d-villanova-map/, "");
  if (p.endsWith("/")) p += "index.html";
  const f = path.join(root, p);
  fs.readFile(f, (err, buf) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" });
    res.end(buf);
  });
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
process.env.MAP_BASE = `http://127.0.0.1:${server.address().port}/interactive-3d-villanova-map/`;
process.env.SHOT_DIR = path.resolve(outDir);
const { launch, open, shot, setTime } = await import("./capture_lib.mjs");

const views = Object.entries(JSON.parse(fs.readFileSync(viewsFile, "utf8"))).filter(([n]) => !only || only.split(",").includes(n));
const errors = [];
const browser = await launch();
const newPage = browser.newPage.bind(browser);
browser.newPage = async (o) => {
  const page = await newPage(o);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  return page;
};
const page = await open(browser, { w: 1280, h: 800, query: "&weather=clear", quality: process.env.QUALITY || "full" });
let now = "13:00";
for (const [name, v] of views) {
  await page.setViewportSize({ width: v.w || 1280, height: v.h || 800 });
  const t = v.time || "13:00";
  if (t !== now) { await setTime(page, t); now = t; }
  await page.evaluate((v) => {
    window.__vuTopCamera = v.top || null;
    if (v.top) return;
    const fix = (p) => [p[0], window.__vuHeightAt(p[0], p[2]) + p[1], p[2]];
    window.__vuFreeCamera = [fix(v.eye), fix(v.at), ((v.fov || 50) * Math.PI) / 180];
  }, v);
  await shot(page, path.join(process.env.SHOT_DIR, `${name}.png`), { still: true, noDof: true, noFog: true });
}
await browser.close();
server.close();
if (errors.length) { console.error(`${errors.length} errors:\n${errors.join("\n")}`); process.exit(1); }
console.log(`ok ${views.length} shots, 0 console errors`);
