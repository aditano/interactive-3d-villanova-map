/** Shared helpers for deterministic screenshot and video capture. */
import { chromium } from "../.tools/node_modules/playwright/index.mjs";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export const BASE = process.env.MAP_BASE || "http://127.0.0.1:8790/interactive-3d-villanova-map/";
export const OUT = process.env.SHOT_DIR || "/opt/cursor/artifacts/final";
export const REFS = process.env.REF_DIR || "/opt/cursor/artifacts/hero_refs";
fs.mkdirSync(OUT, { recursive: true });

export const launch = () => chromium.launch({ args: ["--ignore-gpu-blocklist", "--enable-webgl", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });

export const HIDE_UI = "#panel,#tod-control,#sim-control,#labels,#about-toggle,#drawer-tab,.top,.foot{display:none!important}";

export async function open(browser, { date = "2026-06-17", time = "13:00", query = "", w = 1280, h = 720, quality = "full", ui = false, mobile = false } = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile });
  page.setDefaultTimeout(600000);
  page.on("pageerror", (e) => console.error("pageerror", e.message));
  page.on("console", (m) => { if ((m.type() === "error" || m.type() === "warning") && !m.text().includes("GPU stall")) console.error(m.type(), m.text().slice(0, 600)); });
  await page.goto(`${BASE}?date=${date}&time=${time}&quality=${quality}&manual=1${query}`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__vuViewProj || !/^(|Starting…)$/.test(document.getElementById("status")?.textContent || ""), null, { timeout: 180000 });
  if (!(await page.evaluate(() => !!window.__vuViewProj))) throw new Error(await page.textContent("#status"));
  if (!ui) await page.addStyleTag({ content: HIDE_UI });
  await page.evaluate(() => window.__vuStep(0.016, { still: true }));
  return page;
}

export async function setTime(page, hm) {
  const [h, m] = hm.split(":").map(Number);
  await page.evaluate(async (v) => {
    const s = document.getElementById("tod-scrub");
    s.value = String(v);
    s.dispatchEvent(new Event("input"));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }, h * 60 + m);
}

export const setToggle = (page, id, on) => page.evaluate(([id, on]) => {
  const el = document.getElementById(id);
  if ((el.getAttribute("aria-pressed") === "true") !== on) el.click();
}, [id, on]);

/** Camera from an eye point and a target point, both [x, height above ground, z]. */
export async function look(page, eye, at, fov = 0) {
  await page.evaluate(([e, t, fov]) => {
    window.__vuFov = fov;
    const ty = t[1] + window.__vuHeightAt(t[0], t[2]);
    const ey = e[1] + window.__vuHeightAt(e[0], e[2]);
    const dx = e[0] - t[0], dy = ey - ty, dz = e[2] - t[2];
    const d = Math.hypot(dx, dy, dz);
    window.__vuCameraLook(t[0], t[1], t[2], Math.atan2(dx, dz), Math.asin(dy / d), d);
  }, [eye, at, fov]);
}

/** Local landmark frame -> world [x, y, z]. */
export function frame(ox, oz, deg) {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return (u, v, y) => [ox + u * c + v * s, y, oz + u * s - v * c];
}
export const CHURCH = frame(0, 0, 13.56);
export const DROSDICK = frame(-204.56, -75.29, 58.34);
export const MAGGITTI = frame(215.9, -57.6, 35.5);
export const REF_CAM = [20, 0, -40, (8 * Math.PI) / 180, (35 * Math.PI) / 180, 330];

export async function shot(page, name, opts = { still: true }) {
  const t0 = Date.now();
  await page.evaluate((o) => window.__vuStep(0.033, o), opts);
  const file = path.isAbsolute(name) ? name : path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, timeout: 600000 });
  console.log(path.basename(file), `${Date.now() - t0}ms`);
  return file;
}

/** Side-by-side composite with captions. */
export function pair(out, a, b, la, lb) {
  const file = path.join(OUT, `${out}.jpg`);
  execFileSync("python3", ["-c", `
import sys
from PIL import Image, ImageDraw, ImageFont
out, a, b, la, lb = sys.argv[1:]
H = 720
ims = [Image.open(p).convert("RGB") for p in (a, b)]
ims = [i.resize((round(i.width * H / i.height), H), Image.LANCZOS) for i in ims]
c = Image.new("RGB", (ims[0].width + ims[1].width + 8, H + 44), (18, 20, 24))
d = ImageDraw.Draw(c)
try: f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
except OSError: f = ImageFont.load_default()
x = 0
for i, l in zip(ims, (la, lb)):
    c.paste(i, (x, 44)); d.text((x + 14, 10), l, fill=(235, 235, 235), font=f); x += i.width + 8
c.save(out, quality=90)`, file, a, b, la, lb]);
  console.log(path.basename(file));
  return file;
}

/** Step the scene frame by frame and encode an mp4. */
export async function record(page, name, frames, fps, perFrame) {
  const dir = fs.mkdtempSync("/tmp/rec-");
  for (let i = 0; i < frames; i++) {
    await perFrame(i / (frames - 1), i);
    const url = await page.evaluate((dt) => { window.__vuStep(dt); return document.getElementById("view").toDataURL("image/jpeg", 0.92); }, 1 / fps);
    fs.writeFileSync(path.join(dir, `${String(i).padStart(4, "0")}.jpg`), Buffer.from(url.split(",")[1], "base64"));
    if (i % 10 === 0) console.log(name, i, "/", frames);
  }
  const file = path.join(OUT, `${name}.mp4`);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(fps), "-i", path.join(dir, "%04d.jpg"), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-movflags", "+faststart", file]);
  console.log(path.basename(file), dir);
  return file;
}
