import { launch, open, shot, OUT } from "./capture_lib.mjs";
import path from "node:path";
const browser = await launch();
const page = await open(browser, { w: 1600, h: 900, quality: "full", time: "21:30", date: "2026-10-15" });
const P = (n) => path.join(OUT, `${n}.png`);
async function freeLook(eyeXZ, eyeH, atXZ, atH, fovDeg=48) {
  await page.evaluate(([eyeXZ,eyeH,atXZ,atH,fovDeg]) => {
    const hE=window.__vuHeightAt(eyeXZ[0],eyeXZ[1]);
    const hT=window.__vuHeightAt(atXZ[0],atXZ[1]);
    window.__vuFreeCamera=[[eyeXZ[0],hE+eyeH,eyeXZ[1]],[atXZ[0],hT+atH,atXZ[1]],(fovDeg*Math.PI)/180];
  }, [eyeXZ,eyeH,atXZ,atH,fovDeg]);
}
async function pose(tx, tz, yaw, pitch, dist) {
  await page.evaluate(([tx,tz,yaw,pitch,dist]) => {
    window.__vuFreeCamera = null; window.__vuFov = 0;
    window.__vuCameraPose(tx, tz, yaw, pitch, dist);
  }, [tx,tz,yaw,pitch,dist]);
}
// Street-level on the west side of the Oreo ring looking SE along brick.
await freeLook([172, 0], 1.75, [210, -30], 0.2, 55);
await shot(page, P("area_m_after_oreo_street_night"));
// Slightly elevated walkup of Oreo + Maggitti
await pose(199, -20, Math.atan2(40, 30), 0.22, 55);
await shot(page, P("area_m_after_oreo_walkup_night"));
await browser.close();
console.log("oreo shots done");
