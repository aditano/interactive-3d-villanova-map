/** Ground-level views matching refs/intersection/photos.json, plus a top-down render. */
import fs from "node:fs";
import path from "node:path";
import { launch, open, shot, OUT } from "./capture_lib.mjs";

const photos = JSON.parse(fs.readFileSync(new URL("../refs/intersection/photos.json", import.meta.url), "utf8"));
const want = (process.env.VIEWS || "p1,p3,p4,p8,p14").split(",");
const quality = process.env.QUALITY || "full";
const LAT0 = 40.03598, LON0 = -75.34329, rad = Math.PI / 180;
const KX = 111320 * Math.cos(LAT0 * rad);
const [CX, CZ, HALF] = [339.32, 253.04, 60];

const browser = await launch();
const page = await open(browser, { w: 1120, h: 700, quality, date: "2026-09-20", time: process.env.TIME || "14:00", query: "&weather=clear" });
const opts = { still: true, noDof: true, noActors: true };

for (const p of photos) {
  const id = p.file.replace(".jpg", "");
  if (!want.includes(id)) continue;
  const x = (p.lon - LON0) * KX, z = -(p.lat - LAT0) * 111320;
  const h = p.heading_deg * rad, t = p.pitch_deg * rad;
  await page.evaluate(([x, z, h, t, fov]) => {
    const y = window.__vuHeightAt(x, z) + 2.5; // Street View camera height
    const d = 40;
    window.__vuFreeCamera = [[x, y, z], [x + Math.sin(h) * Math.cos(t) * d, y + Math.sin(t) * d, z - Math.cos(h) * Math.cos(t) * d], fov];
  }, [x, z, h, t, p.fov_deg * rad]);
  await shot(page, path.join(OUT, `model_${id}.png`), opts);
}

if (want.includes("top") || !process.env.VIEWS) {
  await page.setViewportSize({ width: 1200, height: 1200 });
  await page.evaluate((r) => { window.__vuTopCamera = r; }, [CX - HALF, CZ - HALF, CX + HALF, CZ + HALF]);
  await page.waitForTimeout(500);
  await shot(page, path.join(OUT, "model_top.png"), { ...opts, noFog: true });
}
await browser.close();
