#!/usr/bin/env node
/** Capture walk_drosdick side-by-side and props_* campus furniture shots. */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { launch, open, setTime, look, shot, DROSDICK, CHURCH, REFS } from "./capture_lib.mjs";

const ART = "/opt/cursor/artifacts";
fs.mkdirSync(ART, { recursive: true });
const RAW = fs.mkdtempSync("/tmp/walk-raw-");

function composite(outBase, a, b, la, lb) {
  const file = `${outBase}.jpg`;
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

async function main() {
  const browser = await launch();
  const page = await open(browser, { w: 1280, h: 720, time: "13:10", quality: "full" });
  await page.evaluate(() => {
    window.__vuSelectByName?.("__none__");
  });

  // Match owner hero_drosdick_front angle: eye out on the apron, looking at gallery/gable.
  console.log("walk_drosdick");
  await setTime(page, "13:10");
  await look(page, DROSDICK(58, 38, 3.5), DROSDICK(30, 8, 10), 1.0);
  await page.waitForTimeout(500);
  const raw = await shot(page, path.join(RAW, "drosdick.png"), { still: true, noDof: true });

  const refCandidates = [
    path.join(ART, "hero_drosdick_front_owner.jpg"),
    path.join(REFS, "drosdick_0_college-of-engineering.jpg"),
    path.join(ART, "refs", "drosdick_entrance.jpg"),
    path.join(ART, "hero_refs", "drosdick_0_college-of-engineering.jpg"),
  ];
  const ref = refCandidates.find((p) => fs.existsSync(p));
  if (!ref) throw new Error("No Drosdick reference photo found");
  // Owner attachment is already a side-by-side; prefer the right half photo when available.
  let refPhoto = ref;
  if (ref.includes("owner")) {
    const half = path.join(RAW, "owner_right.jpg");
    execFileSync("python3", ["-c", `
from PIL import Image
im = Image.open(${JSON.stringify(ref)}).convert("RGB")
w, h = im.size
# Owner attachment is already a comparison — take the right panel.
right = im.crop((w // 2, 0, w, h))
right.save(${JSON.stringify(half)}, quality=92)
`]);
    refPhoto = half;
  }
  composite(path.join(ART, "walk_drosdick"), raw, refPhoto, "3D model: Drosdick front", "Reference photo");
  composite(path.join(ART, "final", "walk_drosdick"), raw, refPhoto, "3D model: Drosdick front", "Reference photo");

  const propsShots = [
    // Mendel Field / main quad — Adirondacks + lamps on the lawn
    ["props_main_quad", () => look(page, [40, 22, -70], [5, 1, -150], 0.9)],
    ["props_church_walk", () => look(page, CHURCH(-1.6, -72, 3), CHURCH(-1.6, -18, 12), 0.9)],
    // Oreo pad + Maggitti / Connelly patio furniture
    ["props_connelly_oreo", () => look(page, [175, 6, 48], [200, 2, 17], 0.95)],
    // South campus Commons green — picnic tables + chairs
    ["props_commons", () => look(page, [300, 14, -220], [328, 1, -255], 0.95)],
  ];
  for (const [name, pose] of propsShots) {
    console.log(name);
    await pose();
    await page.waitForTimeout(400);
    const f = await shot(page, path.join(ART, `${name}.png`), { still: true, noDof: true });
    fs.copyFileSync(f, path.join(ART, "final", `${name}.png`));
  }

  await browser.close();
  console.log("done", ART);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
