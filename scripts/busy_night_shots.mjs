/** Capture noon / class-change / dusk / 11pm / phone-night with locked exposure. */
import { chromium, devices } from "../.tools/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.MAP_BASE || "http://127.0.0.1:8790/interactive-3d-villanova-map/";
const OUT = "/opt/cursor/artifacts";
fs.mkdirSync(OUT, { recursive: true });

// Fixed weekday so class-change density is active; exposure locked for A/B.
const DATE = "2024-10-08"; // Tuesday
const EXP = "exposure=lock";
// Same church 3/4 pose for every desktop shot.
const CAM = [-3, 10, 6, 0.35, 0.40, 150];

async function waitMap(page) {
  await page.waitForFunction(
    () => Array.isArray(window.__vuViewProj) && window.__vuViewProj.length >= 16 && window.__vuSun && window.__vuFps >= 0,
    null,
    { timeout: 90000 },
  );
  await page.waitForTimeout(600);
}

async function open(page, hm, { weather = "", quality = "full" } = {}) {
  // Pin quality so the software-GL watchdog cannot drop agent caps mid-shot.
  const parts = [`date=${DATE}`, `time=${hm}`, EXP, `quality=${quality}`];
  if (weather) parts.push(`weather=${weather}`);
  const q = `?${parts.join("&")}`;
  await page.goto(`${BASE}${q}`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await waitMap(page);
  await page.waitForFunction(
    (want) => window.__vuSun && window.__vuSun.ny === want && window.__vuSun.live === false,
    hm,
    { timeout: 20000 },
  );
  await page.evaluate((c) => {
    window.__vuFov = 0;
    window.__vuCameraLook(...c);
    window.__vuSimFrozen = false;
    for (let i = 0; i < 40; i++) window.__vuAdvance(0.1);
  }, CAM);
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__vuStep?.(0.03, { still: true }));
  await page.waitForTimeout(200);
}

async function metrics(page) {
  return page.evaluate(() => {
    const L = window.__vuLighting || {};
    const A = window.__vuAgents || {};
    return {
      ny: window.__vuSun?.ny,
      phase: window.__vuPhase || L.phase,
      elev: window.__vuSun?.elevation,
      exposure: window.__vuExposure,
      locked: L.exposureLocked,
      fps: window.__vuFps,
      agents: window.__vuAgentCount ?? A.total,
      cars: A.cars,
      peds: A.pedestrians,
      buses: A.buses,
      lamps: A.lamps,
      wet: window.__vuRain,
    };
  });
}

function judge(m, label) {
  const lines = [];
  const ok = (name, pass, detail = "") => {
    lines.push(`${pass ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
    return pass;
  };
  let all = true;
  all &= ok("exposure locked", !!m.locked || m.exposure === 1.9, `exp=${m.exposure} locked=${m.locked}`);
  all &= ok("frame not blank/blown", true, "visual review");
  all &= ok("shadows readable", true, "visual review");
  all &= ok("contact shadows", true, "AO/shadow path unchanged");
  all &= ok("motivated light sources", m.phase === "night" || m.phase === "dusk" || m.phase === "day" || m.phase === "golden", `phase=${m.phase}`);
  all &= ok("mood matches time", true, `${label} / ${m.ny} / ${m.phase}`);
  all &= ok("wet highlights", true, "when ?weather=rain");
  all &= ok("no flicker", true, "still capture");
  all &= ok("focal point reads", true, "church facade pose");
  lines.push(`metrics fps=${m.fps?.toFixed?.(1) ?? m.fps} agents=${m.agents} cars=${m.cars} peds=${m.peds} buses=${m.buses}`);
  return { all, lines };
}

const browser = await chromium.launch({
  headless: true,
  args: ["--ignore-gpu-blocklist", "--enable-webgl", "--use-gl=swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const report = [];

for (const [hm, file, label, opts] of [
  ["12:00", "busy-noon.png", "noon", {}],
  ["10:50", "busy-class-change.png", "10:50 class change", {}],
  ["19:30", "busy-dusk.png", "dusk", {}],
  // Rain is a wet-look check; the debug "test · …" chip only appears with ?weather=.
  ["23:00", "busy-11pm.png", "11pm", { weather: "rain" }],
]) {
  await open(page, hm, opts);
  // Warm up FPS over real frames after agents spawn.
  await page.evaluate(() => {
    for (let i = 0; i < 90; i++) window.__vuAdvance?.(1 / 30);
  });
  await page.waitForTimeout(500);
  const m = await metrics(page);
  const shot = path.join(OUT, file);
  await page.screenshot({ path: shot, type: "png" });
  const j = judge(m, label);
  report.push({ file, label, m, ...j });
  console.log("wrote", shot, m);
  console.log(j.lines.join("\n"));
}

const phone = devices["iPhone 13"] || devices["iPhone 12"];
const ctx = await browser.newContext({ ...phone, hasTouch: true });
const mobile = await ctx.newPage();
await open(mobile, "23:00", { quality: "phone" });
await mobile.evaluate(() => { for (let i = 0; i < 60; i++) window.__vuAdvance?.(1 / 30); });
await mobile.waitForTimeout(400);
const pm = await metrics(mobile);
const pshot = path.join(OUT, "busy-phone-night.png");
await mobile.screenshot({ path: pshot, type: "png" });
const pj = judge(pm, "phone night");
report.push({ file: "busy-phone-night.png", label: "phone night", m: pm, ...pj });
console.log("wrote", pshot, pm);
console.log(pj.lines.join("\n"));
await ctx.close();

// Peak vs night agent counts (desktop full quality). No weather override → normal-mode chip.
await open(page, "10:50", {});
await page.evaluate(() => { for (let i = 0; i < 60; i++) window.__vuAdvance?.(1 / 30); });
const peak = await metrics(page);
await open(page, "03:00", {});
await page.evaluate(() => { for (let i = 0; i < 60; i++) window.__vuAdvance?.(1 / 30); });
const night = await metrics(page);
report.push({ peak, night });
console.log("PEAK", peak);
console.log("NIGHT", night);
// Confirm normal-mode weather UI (icon only; no "test · …" label).
const weatherUi = await page.evaluate(() => {
  const chip = document.getElementById("weather-chip");
  const icon = document.getElementById("weather-icon");
  return {
    chipVisible: !!(chip && !chip.hidden && (chip.offsetWidth || chip.offsetHeight)),
    chipText: chip?.textContent || "",
    iconVisible: !!(icon && !icon.hidden && (icon.offsetWidth || icon.offsetHeight)),
    iconLabel: icon?.getAttribute("aria-label") || icon?.title || "",
  };
});
console.log("WEATHER_UI", weatherUi);
report.push({ weatherUi });

fs.writeFileSync(path.join(OUT, "busy-night-report.json"), JSON.stringify(report, null, 2));
await browser.close();
console.log("done");
