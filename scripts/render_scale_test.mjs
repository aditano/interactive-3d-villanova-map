#!/usr/bin/env node
/**
 * Unit tests for the render-scale picker and iPhone step-down controller.
 */
import assert from "node:assert/strict";
import {
  IPHONE_SCALE_STEPS,
  createIosScaleController,
  detectRenderProfile,
  pickRenderScale,
} from "../web/render_scale.js";

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const IPAD_MAC_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";
const ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";
const DESKTOP_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

assert.equal(
  detectRenderProfile({ ua: IPHONE_UA, platform: "iPhone", maxTouchPoints: 5, pointerCoarse: true }),
  "ios-safari",
  "iPhone Safari profile",
);
assert.equal(
  detectRenderProfile({ ua: IPAD_MAC_UA, platform: "MacIntel", maxTouchPoints: 5, pointerCoarse: true }),
  "ios-safari",
  "iPad-on-Mac with touch is ios-safari",
);
assert.equal(
  detectRenderProfile({ ua: DESKTOP_UA, platform: "Win32", maxTouchPoints: 0, pointerCoarse: false }),
  "desktop",
  "Windows desktop profile",
);
assert.equal(
  detectRenderProfile({
    ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
    platform: "MacIntel",
    maxTouchPoints: 0,
    pointerCoarse: false,
  }),
  "desktop",
  "macOS desktop Safari profile",
);
assert.equal(
  detectRenderProfile({ ua: ANDROID_UA, platform: "Linux armv8l", maxTouchPoints: 5, pointerCoarse: true }),
  "phone",
  "Android stays on phone profile",
);

const approx = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: got ${a}, want ${b}`);

approx(pickRenderScale({ quality: "phone", dpr: 3, profile: "ios-safari", iosScaleFactor: 0.9 }), 2.7, "iPhone DPR 3 → 2.7");
approx(pickRenderScale({ quality: "phone", dpr: 2, profile: "ios-safari", iosScaleFactor: 0.9 }), 1.8, "iPhone DPR 2 → 1.8");

approx(pickRenderScale({ quality: "full", dpr: 1, profile: "desktop" }), 1.0, "desktop DPR 1 → 1.0");
approx(pickRenderScale({ quality: "full", dpr: 1.5, profile: "desktop" }), 1.5, "desktop DPR 1.5 → 1.5");
approx(pickRenderScale({ quality: "full", dpr: 2, profile: "desktop" }), 2.0, "desktop DPR 2 → 2.0");
approx(pickRenderScale({ quality: "full", dpr: 2.5, profile: "desktop" }), 2.5, "desktop DPR 2.5 uncapped");

approx(pickRenderScale({ quality: "phone", dpr: 3, profile: "phone" }), 1.6, "Android phone DPR 3 unchanged (cap 1.6)");
approx(pickRenderScale({ quality: "phone", dpr: 2, profile: "phone" }), 1.6, "Android phone DPR 2 unchanged (cap 1.6)");
approx(pickRenderScale({ quality: "phone", dpr: 1.5, profile: "phone" }), 1.5, "Android phone DPR 1.5 unchanged");
approx(pickRenderScale({ quality: "low", dpr: 2, profile: "desktop" }), 0.3, "low tier stays 0.3");

approx(
  pickRenderScale({ quality: "full", dpr: 2, profile: "desktop", overrideScale: 1.25 }),
  1.25,
  "explicit scale override wins",
);

assert.deepEqual(IPHONE_SCALE_STEPS, [0.9, 0.8, 0.7], "iPhone step ladder");

{
  let t = 0;
  const ctrl = createIosScaleController({ thresholdMs: 40, holdMs: 3000, now: () => t });
  assert.equal(ctrl.factor(), 0.9, "starts at 0.9");
  // Fast frames do nothing.
  for (let i = 0; i < 120; i++) {
    t += 16;
    assert.equal(ctrl.observe(16), false);
  }
  assert.equal(ctrl.factor(), 0.9, "stays at 0.9 while fast");

  // Sustained slow frames for several seconds → 0.8.
  let changed = false;
  for (let i = 0; i < 300 && !changed; i++) {
    t += 50;
    changed = ctrl.observe(50);
  }
  assert.equal(changed, true, "steps down after sustained slow frames");
  assert.equal(ctrl.factor(), 0.8, "second step is 0.8");

  changed = false;
  for (let i = 0; i < 300 && !changed; i++) {
    t += 50;
    changed = ctrl.observe(50);
  }
  assert.equal(ctrl.factor(), 0.7, "third step is 0.7");

  changed = false;
  for (let i = 0; i < 300; i++) {
    t += 50;
    if (ctrl.observe(50)) changed = true;
  }
  assert.equal(changed, false, "never steps below 0.7");
  assert.equal(ctrl.factor(), 0.7, "floor remains 0.7");

  // Recovering frame time must not climb back above the current step.
  for (let i = 0; i < 300; i++) {
    t += 16;
    assert.equal(ctrl.observe(16), false);
  }
  assert.equal(ctrl.factor(), 0.7, "never recovers above the stepped-down factor");
}

approx(pickRenderScale({ quality: "phone", dpr: 3, profile: "ios-safari", iosScaleFactor: 0.8 }), 2.4, "stepped 0.8 at DPR 3");
approx(pickRenderScale({ quality: "phone", dpr: 3, profile: "ios-safari", iosScaleFactor: 0.7 }), 2.1, "stepped 0.7 at DPR 3");

console.log("OK render_scale picker + iPhone step-down");
