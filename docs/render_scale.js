/**
 * Backing-store scale for the WebGL canvas.
 *
 * iPhone Safari (and iPad-as-Mac with touch): 0.9 × devicePixelRatio, with an
 * optional frame-time step-down (0.9 → 0.8 → 0.7) that never climbs back above 0.9.
 * Desktop / PC (fine pointer): 1.0 × DPR, uncapped.
 * Android and other phones: keep the historical phone/low caps.
 */

export const IPHONE_SCALE_STEPS = Object.freeze([0.9, 0.8, 0.7]);

/** @typedef {"ios-safari" | "desktop" | "phone"} RenderProfile */

/**
 * @param {{
 *   ua?: string,
 *   platform?: string,
 *   maxTouchPoints?: number,
 *   pointerCoarse?: boolean,
 * }} env
 * @returns {RenderProfile}
 */
export function detectRenderProfile(env = {}) {
  const nav = typeof navigator !== "undefined" ? navigator : undefined;
  const ua = String(env.ua ?? nav?.userAgent ?? "");
  const platform = String(env.platform ?? nav?.platform ?? "");
  const maxTouchPoints = Number(env.maxTouchPoints ?? nav?.maxTouchPoints ?? 0);
  const pointerCoarse = env.pointerCoarse != null
    ? !!env.pointerCoarse
    : typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;

  const webkit = /AppleWebKit/i.test(ua);
  const iphone = /iPhone|iPod/i.test(ua);
  const ipad = /iPad/i.test(ua) || (platform === "MacIntel" && maxTouchPoints > 1);
  if (webkit && (iphone || ipad)) return "ios-safari";

  // Desktop / laptop: Win, Mac, or Linux with a non-touch-primary pointer.
  const desktopOs = /Win|Mac|Linux|X11/i.test(platform) || /Windows NT|Macintosh|X11|Linux/i.test(ua);
  if (desktopOs && !pointerCoarse && !/Android/i.test(ua)) return "desktop";

  return "phone";
}

/**
 * Effective CSS→backing scale (multiply by clientWidth/Height for canvas pixels).
 *
 * @param {{
 *   quality: "full" | "phone" | "low",
 *   dpr: number,
 *   profile: RenderProfile,
 *   iosScaleFactor?: number,
 *   overrideScale?: number | null,
 * }} opts
 */
export function pickRenderScale({
  quality,
  dpr,
  profile,
  iosScaleFactor = 0.9,
  overrideScale = null,
}) {
  const pixelRatio = Math.max(0.01, Number(dpr) || 1);
  if (overrideScale != null && Number.isFinite(overrideScale) && overrideScale > 0) {
    return overrideScale;
  }
  if (quality === "low") return 0.3;

  if (profile === "ios-safari") {
    const factor = IPHONE_SCALE_STEPS.includes(iosScaleFactor) ? iosScaleFactor : 0.9;
    return pixelRatio * factor;
  }

  if (profile === "desktop") {
    // Native resolution for full tier. Explicit ?quality=phone keeps the old phone cap.
    if (quality === "full") return pixelRatio;
    return Math.min(pixelRatio, 1.6);
  }

  // Android / other phones — historical phone-tier behaviour (DPR capped at 1.6).
  if (quality === "phone" || quality === "full") return Math.min(pixelRatio, 1.6);
  return 0.3;
}

/**
 * iPhone-only frame-time step-down. Starts at 0.9; after sustained slow frames
 * steps to 0.8 then 0.7; never recovers above the current step.
 *
 * @param {{ thresholdMs?: number, holdMs?: number, now?: () => number }} [opts]
 */
export function createIosScaleController({
  thresholdMs = 40,
  holdMs = 3000,
  now = () => (typeof performance !== "undefined" ? performance.now() : Date.now()),
} = {}) {
  let step = 0;
  let slowSince = 0;
  let avgMs = 16;

  return {
    factor() {
      return IPHONE_SCALE_STEPS[step];
    },
    stepIndex() {
      return step;
    },
    /**
     * @param {number} frameMs
     * @returns {boolean} true when the scale factor changed
     */
    observe(frameMs) {
      if (step >= IPHONE_SCALE_STEPS.length - 1) return false;
      const ms = Math.min(100, Math.max(1, Number(frameMs) || 16));
      avgMs = avgMs * 0.9 + ms * 0.1;
      const t = now();
      if (avgMs > thresholdMs) {
        if (!slowSince) slowSince = t;
        if (t - slowSince >= holdMs) {
          step += 1;
          slowSince = 0;
          avgMs = Math.min(avgMs, thresholdMs);
          return true;
        }
      } else {
        slowSince = 0;
      }
      return false;
    },
  };
}
