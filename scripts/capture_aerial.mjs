/** Orthographic top-down renders of the tiles in refs/aerial_tiles.json. */
import fs from "node:fs";
import path from "node:path";
import { launch, open, shot, OUT } from "./capture_lib.mjs";

const tiles = JSON.parse(fs.readFileSync(new URL("../refs/aerial_tiles.json", import.meta.url), "utf8"));
const want = process.env.TILES ? process.env.TILES.split(",") : tiles.map((t) => t.id);
const ppm = Number(process.env.PX_PER_M || 2.5);
const size = ([x0, z0, x1, z1]) => ({ width: Math.round((x1 - x0) * ppm), height: Math.round((z1 - z0) * ppm) });
fs.writeFileSync(path.join(OUT, "tiles.json"), JSON.stringify(tiles, null, 1));

const browser = await launch();
const { width: w, height: h } = size(tiles[0].rect);
// Midday in June keeps shadows short.
const page = await open(browser, { w, h, quality: process.env.QUALITY || "phone", date: "2026-06-17", time: "13:00", query: "&weather=clear&trees=all" });
for (const t of tiles) {
  if (!want.includes(t.id)) continue;
  await page.setViewportSize(size(t.rect));
  await page.evaluate((r) => { window.__vuTopCamera = r; }, t.rect);
  await shot(page, path.join(OUT, `${t.id}.png`), { still: true, noDof: true, noActors: true, noFog: true });
}
await browser.close();
