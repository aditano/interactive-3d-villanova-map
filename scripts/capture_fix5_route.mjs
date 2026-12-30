#!/usr/bin/env node
/**
 * fix5 captures: the Finneran -> Church route from the fix4 viewpoint and a
 * close-up of a signalized crosswalk. Honors MAP_BASE, SHOT_DIR and QUALITY.
 * Pass "route" or "signal" to take only one shot.
 */
import { launch, open, shot } from "./capture_lib.mjs";

// Same camera as fix4_route_finneran_church.png. Its fov of 55 is read as
// radians, which turns the image upside down; kept so the views match.
const CX = 430.72105332424763, CZ = 174.2610528845536;
const only = process.argv[2];
const browser = await launch();
const page = await open(browser, { quality: process.env.QUALITY || "full", time: "13:00", w: 1440, h: 900, query: "&weather=clear" });
await page.addStyleTag({ content: "#about-toggle,#drawer-tab,#weather-chip,#tod-clock,.tod-tz,.weather-chip{display:none!important}" });

if (!only || only === "signal") {
  // Signalized crosswalk over Lancaster Avenue west of the pedestrian bridge.
  await page.evaluate(() => {
    const H = window.__vuHeightAt;
    const eye = [-56, 0, 107], at = [-64.5, 0, 99.5];
    eye[1] = H(eye[0], eye[2]) + 3.6;
    at[1] = H(at[0], at[2]) + 2.6;
    window.__vuFreeCamera = [eye, at, 1.0];
  });
  await page.evaluate(() => window.__vuStep(0.033, { still: true, noDof: true }));
  await shot(page, "fix5_crosswalk_signal", { still: true, noDof: true });
}
if (!only || only === "route") {
  await page.evaluate(() => window.__vuRouteByName("Finneran Pavilion", "St. Thomas of Villanova Church"));
  await page.evaluate(([cx, cz]) => { window.__vuFreeCamera = [[cx, 220, cz + 40], [cx, 0, cz], 55]; }, [CX, CZ]);
  await page.evaluate(() => window.__vuStep(0.033, { still: true }));
  await shot(page, "fix5_route_finneran_church");
  console.log("route", await page.evaluate(() => window.__vuRoute && { m: window.__vuRoute.distanceM, n: window.__vuRoute.pts.length }));
}
await browser.close();
