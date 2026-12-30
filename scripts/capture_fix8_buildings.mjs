#!/usr/bin/env node
/** Review shots for the fix8 building rebuilds: <slug>_<view>.png.
 *  Cameras come from `views` in data/fix8_buildings/<slug>.json, in the
 *  building frame as [u, v, y]; y "g" is eye height above the terrain.
 *  ONLY=sac,white VIEWS=front,top node scripts/capture_fix8_buildings.mjs */
import fs from "node:fs";
import path from "node:path";
import { launch, open, shot, frame, OUT } from "./capture_lib.mjs";

const dir = new URL("../data/fix8_buildings/", import.meta.url).pathname;
const only = process.env.ONLY ? process.env.ONLY.split(",") : null;
const want = process.env.VIEWS ? process.env.VIEWS.split(",") : null;
const opts = { still: true, noDof: true, noActors: true, noFog: true };
const specs = fs.readdirSync(dir).filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")))
  .filter((s) => s.views && (!only || only.includes(s.slug)));

const browser = await launch();
const page = await open(browser, { w: 1200, h: 800, time: "12:30", quality: process.env.QUALITY || "full" });

for (const s of specs) {
  const F = frame(s.frame.ox, s.frame.oz, s.frame.deg);
  const name = s.shot || s.slug;
  for (const [view, v] of Object.entries(s.views)) {
    if (want && !want.includes(view)) continue;
    const pt = ([u, w, y]) => { const [x, , z] = F(u, w, 0); return [x, y === "g" ? null : s.base + y, z]; };
    await page.evaluate(([e, t, fov]) => {
      const fix = (p) => [p[0], p[1] ?? window.__vuHeightAt(p[0], p[2]) + 1.7, p[2]];
      window.__vuTopCamera = null;
      window.__vuFreeCamera = [fix(e), fix(t), fov];
    }, [pt(v.eye), pt(v.at), v.fov || 0.9]);
    await shot(page, path.join(OUT, `${name}_${view}.png`), opts);
  }
  if (!want || want.includes("top")) {
    const [cx, cz, r] = s.top || [s.frame.ox, s.frame.oz, 50];
    await page.evaluate((q) => { window.__vuTopCamera = q; }, [cx - r * 1.5, cz - r, cx + r * 1.5, cz + r]);
    await shot(page, path.join(OUT, `${name}_top.png`), opts);
  }
}
await browser.close();
