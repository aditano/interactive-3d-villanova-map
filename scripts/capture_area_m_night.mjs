import { launch, open, shot, OUT } from "./capture_lib.mjs";
import path from "node:path";
const browser = await launch();
const page = await open(browser, { w: 1600, h: 900, quality: "full", time: "21:30", date: "2026-10-15" });
const P = (n) => path.join(OUT, `${n}.png`);
async function pose(tx, tz, yaw, pitch, dist) {
  await page.evaluate(([tx,tz,yaw,pitch,dist]) => {
    window.__vuFreeCamera = null; window.__vuFov = 0;
    window.__vuCameraPose(tx, tz, yaw, pitch, dist);
  }, [tx,tz,yaw,pitch,dist]);
}
async function freeLook(eyeXZ, eyeH, atXZ, atH, fovDeg=48) {
  await page.evaluate(([eyeXZ,eyeH,atXZ,atH,fovDeg]) => {
    const hE=window.__vuHeightAt(eyeXZ[0],eyeXZ[1]);
    const hT=window.__vuHeightAt(atXZ[0],atXZ[1]);
    window.__vuFreeCamera=[[eyeXZ[0],hE+eyeH,eyeXZ[1]],[atXZ[0],hT+atH,atXZ[1]],(fovDeg*Math.PI)/180];
  }, [eyeXZ,eyeH,atXZ,atH,fovDeg]);
}
await pose(180, 10, Math.atan2(-10, 40), 0.92, 320);
await shot(page, P("area_m_after_aerial_core_night"));
await freeLook([255, 5], 1.7, [280, -25], 0.4, 52);
await shot(page, P("area_m_after_oreo_street_night"));
await browser.close();
console.log("night shots done");
