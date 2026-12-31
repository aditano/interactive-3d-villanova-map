#!/usr/bin/env node
/** Phone touch checks: only real taps select, and every way out deselects. */
import fs from "node:fs";
import { chromium } from "../.tools/node_modules/playwright/index.mjs";

const BASE = process.env.MAP_BASE || "http://127.0.0.1:8790/interactive-3d-villanova-map/";
const campus = JSON.parse(fs.readFileSync(new URL("../data/campus.min.json", import.meta.url), "utf8"));

const failures = [];
function check(cond, msg) {
  console.log(`${cond ? "ok  " : "FAIL"} ${msg}`);
  if (!cond) failures.push(msg);
}

// Mendel Science Center sits on the north edge of the open Mendel Field.
const target = campus.buildings.findIndex((b) => b.name === "Mendel Science Center");
const B = campus.buildings[target];
const FIELD = { x: -10, z: -150 };

const browser = await chromium.launch({ args: ["--ignore-gpu-blocklist", "--enable-webgl", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(60000);
  // manual=1 keeps software rendering out of the way of input timing.
  await page.goto(`${BASE}?date=2024-06-21&time=13:03&quality=low&manual=1`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__vuViewProj && window.__vuHeightAt);
  const cdp = await ctx.newCDPSession(page);

  // Explicit timestamps so a slow host cannot turn a quick gesture into a long press.
  let clock = Date.now() / 1000;
  const touch = (type, pts, dtMs = 16) => {
    clock += dtMs / 1000;
    return cdp.send("Input.dispatchTouchEvent", {
      type, timestamp: clock,
      touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: p.id ?? i })),
    });
  };
  const settle = () => page.waitForTimeout(120);
  const tap = async (p, hold = 60) => {
    clock += 1;
    await touch("touchStart", [p]);
    await touch("touchEnd", [], hold);
    await settle();
  };
  const drag = async (a, b, steps = 5) => {
    clock += 1;
    await touch("touchStart", [a]);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      await touch("touchMove", [{ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }]);
    }
    await touch("touchEnd", []);
    await settle();
  };
  const selected = () => page.evaluate(() => window.__vuSelectedId ?? -1);
  const sheetOpen = () => page.evaluate(() => !document.getElementById("panel").classList.contains("collapsed"));
  const screen = (x, y, z) => page.evaluate(([x, y, z]) => {
    const m = window.__vuViewProj;
    const Y = y ?? window.__vuHeightAt(x, z);
    const w = m[3] * x + m[7] * Y + m[11] * z + m[15];
    const cx = (m[0] * x + m[4] * Y + m[8] * z + m[12]) / w, cy = (m[1] * x + m[5] * Y + m[9] * z + m[13]) / w;
    return { x: (cx * 0.5 + 0.5) * innerWidth, y: (0.5 - cy * 0.5) * innerHeight };
  }, [x, y, z]);
  const onBuilding = () => screen(B.cx, B.ground[0] + B.height * 0.6, B.cz);
  const onField = () => screen(FIELD.x, null, FIELD.z);
  const pose = () => page.evaluate(([x, z]) => window.__vuCameraPose(x, z, 0, 1.0, 220), [B.cx - 20, B.cz + 40]);
  const reset = async () => {
    await page.evaluate(() => {
      window.__vuSelectByName("__none__");
      const p = document.getElementById("panel");
      if (!p.classList.contains("collapsed")) document.getElementById("sheet-toggle").click();
    });
    await pose();
    await settle();
  };
  const selectByTap = async () => {
    await reset();
    await tap(await onBuilding());
    return (await selected()) === target;
  };

  await reset();
  let p = await onBuilding();
  const before = await page.evaluate(() => window.__vuViewProj.join());
  await drag(p, { x: p.x + 30, y: p.y + 6 });
  check(before !== (await page.evaluate(() => window.__vuViewProj.join())), "drag moves the camera");
  check((await selected()) < 0, `drag starting on a building does not select (selected=${await selected()})`);

  await reset();
  p = await onBuilding();
  clock += 1;
  await touch("touchStart", [p]);
  await touch("touchMove", [{ x: p.x + 20, y: p.y }]);
  await touch("touchMove", [p]);
  await touch("touchEnd", []);
  await settle();
  check((await selected()) < 0, "drag out and back does not select");

  await reset();
  await tap(await onBuilding(), 450);
  check((await selected()) < 0, "long press does not select");

  await reset();
  p = await onBuilding();
  clock += 1;
  await touch("touchStart", [{ ...p, id: 0 }]);
  await touch("touchStart", [{ ...p, id: 0 }, { x: p.x + 40, y: p.y, id: 1 }]);
  await touch("touchEnd", [{ ...p, id: 0 }]);
  await touch("touchEnd", []);
  await settle();
  check((await selected()) < 0, "two-finger touch does not select");

  await reset();
  p = await onBuilding();
  clock += 1;
  await touch("touchStart", [{ ...p, id: 0 }, { x: p.x + 40, y: p.y, id: 1 }]);
  await touch("touchMove", [{ x: p.x - 10, y: p.y, id: 0 }, { x: p.x + 50, y: p.y, id: 1 }]);
  await touch("touchEnd", []);
  await settle();
  check((await selected()) < 0, "pinch does not select");

  check(await selectByTap(), "tap on a building selects it");
  check(await sheetOpen(), "tap on a building opens the bottom sheet");

  // One-finger orbit: horizontal drag changes yaw (view matrix).
  await reset();
  const orbitBefore = await page.evaluate(() => window.__vuViewProj.join());
  p = await onField();
  await drag(p, { x: p.x + 80, y: p.y }, 8);
  // Drain a bit of inertia / settle.
  for (let i = 0; i < 8; i++) {
    await page.evaluate(() => window.__vuTickCameraMotion?.(performance.now(), 0.016));
    await page.evaluate(() => window.__vuStep(0.016, { still: true }));
  }
  check(orbitBefore !== (await page.evaluate(() => window.__vuViewProj.join())), "one-finger drag orbits the camera");
  check((await selected()) < 0, "one-finger orbit does not select");

  // Two-finger parallel slide: 1:1 ground pan under the midpoint; ignore pinch/twist noise.
  await reset();
  await page.evaluate(() => window.__vuCameraPose(-10, -120, 0.2, 1.0, 260));
  await settle();
  const midY = 420, left0 = 110, right0 = 160, mid0 = (left0 + right0) / 2, slide = 150;
  const expectedPan = await page.evaluate(([sx0, sy0, sx1, sy1]) => {
    const a = window.__vuGroundHit(sx0, sy0), b = window.__vuGroundHit(sx1, sy1);
    if (!a || !b) return null;
    return Math.hypot(b.x - a.x, b.z - a.z);
  }, [mid0, midY, mid0 + slide, midY]);
  const panBefore = await page.evaluate(() => window.__vuOrbitPose());
  clock += 1;
  await touch("touchStart", [{ x: left0, y: midY, id: 0 }, { x: right0, y: midY, id: 1 }]);
  for (let i = 1; i <= 15; i++) {
    const t = i / 15, dx = slide * t, j = i % 2 === 0 ? 1 : -1;
    // Small opposing spread/twist like real fingers; must not steal the pan.
    await touch("touchMove", [
      { x: left0 + dx - 1.2 * j, y: midY + 0.6 * j, id: 0 },
      { x: right0 + dx + 1.2 * j, y: midY - 0.6 * j, id: 1 },
    ]);
  }
  await touch("touchEnd", []);
  await settle();
  const panAfter = await page.evaluate(() => window.__vuOrbitPose());
  const panMoved = Math.hypot(panAfter.tx - panBefore.tx, panAfter.tz - panBefore.tz);
  const zoomPct = Math.abs(panAfter.distance - panBefore.distance) / panBefore.distance;
  let headDeg = Math.abs(panAfter.yaw - panBefore.yaw) * 180 / Math.PI;
  if (headDeg > 180) headDeg = 360 - headDeg;
  const panRatio = expectedPan ? panMoved / expectedPan : 0;
  console.log(`two-finger pan: moved=${panMoved.toFixed(2)}m expected=${expectedPan?.toFixed?.(2)} ratio=${panRatio.toFixed(3)} zoom%=${(zoomPct * 100).toFixed(3)} head°=${headDeg.toFixed(3)}`);
  check(!!expectedPan && panRatio > 0.85 && panRatio < 1.15,
    `two-finger parallel drag pans 1:1 (ratio=${panRatio.toFixed(3)}, moved=${panMoved.toFixed(1)}m)`);
  check(zoomPct < 0.05, `two-finger parallel drag keeps zoom (Δ=${(zoomPct * 100).toFixed(2)}%)`);
  check(headDeg < 3, `two-finger parallel drag keeps heading (Δ=${headDeg.toFixed(2)}°)`);
  check((await selected()) < 0, "two-finger pan does not select");

  // Tap-to-focus: ground tap moves the look-at toward the tapped spot.
  await reset();
  await page.evaluate(([x, z]) => window.__vuCameraPose(x, z, 0.2, 1.0, 260), [B.cx, B.cz + 80]);
  await settle();
  const focusField = await onField();
  const beforeFocus = await page.evaluate(() => window.__vuOrbitPose());
  await tap(focusField);
  for (let i = 0; i < 30; i++) {
    await page.evaluate(() => {
      const now = performance.now();
      window.__vuTickCameraMotion?.(now, 0.016);
      window.__vuStep(0.016, { still: true });
    });
  }
  const afterFocus = await page.evaluate(() => window.__vuOrbitPose());
  const focusDelta = Math.hypot(afterFocus.tx - beforeFocus.tx, afterFocus.tz - beforeFocus.tz);
  const towardField = Math.hypot(afterFocus.tx - FIELD.x, afterFocus.tz - FIELD.z)
    < Math.hypot(beforeFocus.tx - FIELD.x, beforeFocus.tz - FIELD.z) - 4;
  check(focusDelta > 8 && towardField, `tap on ground moves focus toward tap (Δ=${focusDelta.toFixed(1)})`);

  // Frame the field in the strip of map left above the open sheet.
  await selectByTap();
  await page.evaluate(([x, z]) => window.__vuCameraPose(x, z + 60, 0, 1.0, 220), [FIELD.x, FIELD.z]);
  const field = await onField();
  const onMap = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.id, field);
  check(onMap === "view", `empty ground is visible above the sheet (${onMap})`);
  await tap(field);
  check((await selected()) < 0, "tap on empty ground deselects");
  check(!(await sheetOpen()), "deselecting closes the sheet");

  await selectByTap();
  const close = page.locator("#close-details");
  if (await close.count()) {
    const r = await close.boundingBox();
    await tap({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
  }
  check((await selected()) < 0, "close button deselects");

  await selectByTap();
  await page.keyboard.press("Escape");
  await settle();
  check((await selected()) < 0, "Escape deselects");

  await selectByTap();
  const h = await page.locator("#sheet-toggle").boundingBox();
  const g = { x: h.x + h.width / 2, y: h.y + h.height / 2 };
  await drag(g, { x: g.x, y: g.y + 120 });
  check((await selected()) < 0 && !(await sheetOpen()), "swiping the sheet down deselects");
} finally {
  await browser.close();
}
if (failures.length) {
  console.error(`${failures.length} touch check(s) failed`);
  process.exit(1);
}
console.log("touch tests passed");
