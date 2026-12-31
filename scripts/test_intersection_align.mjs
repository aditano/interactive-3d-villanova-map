#!/usr/bin/env node
/** Intersection-prop approach alignment.
 *
 * For every signalised site, each approach leg's prop asphalt centreline must
 * meet the OSM road that carries that approach: lateral ≤ 0.3 m and heading
 * within 3°. Lancaster Avenue at lancaster_ithan is an exception — the prop was
 * traced from the DVRPC 2025 orthophoto and sits ~0.4–1.4 m off the OSM
 * centreline by design — so those legs only check heading (≤ 5°) and that the
 * prop asphalt is continuous. North Ithan (Tone's reported shift) is checked
 * strictly against OSM on IA.
 */
import fs from "node:fs";

const load = (n) => JSON.parse(fs.readFileSync(new URL(`../data/${n}`, import.meta.url), "utf8"));
const campus = load("campus.min.json");
const sites = load("sites.json");
const errors = [];
const check = (ok, msg) => { console.log(`${ok ? "ok  " : "FAIL"} ${msg}`); if (!ok) errors.push(msg); };
const f2 = (v) => v.toFixed(2);
const hypot = (x, z) => Math.hypot(x, z);
const norm = (x, z) => { const L = hypot(x, z) || 1; return [x / L, z / L]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];

const frame = ([ox, oz, c, s]) => ({
  w: (u, v) => [ox + u * c + v * s, oz + u * s - v * c],
  l: (x, z) => [(x - ox) * c + (z - oz) * s, (x - ox) * s - (z - oz) * c],
});

function roadAt(roads, x, z, maxD = 40) {
  let best = null;
  for (const r of roads) {
    const P = r.pts;
    for (let i = 1; i < P.length; i++) {
      const ax = P[i - 1].x, az = P[i - 1].z, bx = P[i].x, bz = P[i].z;
      const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
      let t = ((x - ax) * dx + (z - az) * dz) / L2;
      t = Math.max(0, Math.min(1, t));
      const px = ax + t * dx, pz = az + t * dz;
      const d = hypot(x - px, z - pz);
      if (d < maxD && (!best || d < best.d)) best = { d, p: [px, pz], t: norm(dx, dz), name: r.name || r.cls, id: r.id };
    }
  }
  return best;
}

function approaches(site) {
  const F = frame(site.frame);
  const origin = F.w(0, 0);
  const out = [];
  for (const m of site.signals || []) {
    const [fx, fz] = m.f;
    const a = F.w(0, 0), b = F.w(fx, fz);
    const face = norm(b[0] - a[0], b[1] - a[1]);
    const dir = [-face[0], -face[1]];
    // Blade name is the cross street; the approach road is the other axis.
    const alongLancaster = Math.abs(fx) >= Math.abs(fz);
    out.push({
      name: alongLancaster ? "Lancaster approach" : "Ithan approach",
      face, dir,
      sample: [origin[0] + face[0] * 32, origin[1] + face[1] * 32],
      alongLancaster,
    });
  }
  return out;
}

const props = (sites.sites || []).filter((s) => (s.signals || []).length >= 2);
check(props.length >= 1, `found ${props.length} signalised intersection prop(s)`);

for (const site of props) {
  const F = frame(site.frame);
  const origin = F.w(0, 0);
  console.log(`\n${site.name} at (${f2(origin[0])}, ${f2(origin[1])})`);

  const roadLayer = (site.layers || []).find((l) => l.m === 46 || l.m === 7 || l.m === 28);
  const V = roadLayer?.v, Idx = roadLayer?.i;
  const inside = (x, z) => {
    if (!V) return false;
    const [u, v] = F.l(x, z);
    for (let i = 0; i < Idx.length; i += 3) {
      const a = Idx[i] * 2, b = Idx[i + 1] * 2, c = Idx[i + 2] * 2;
      const ax = V[a], az = V[a + 1], bx = V[b], bz = V[b + 1], cx = V[c], cz = V[c + 1];
      const d1 = (u - ax) * (bz - az) - (v - az) * (bx - ax);
      const d2 = (u - bx) * (cz - bz) - (v - bz) * (cx - bx);
      const d3 = (u - cx) * (az - cz) - (v - cz) * (ax - cx);
      if ((d1 >= -1e-6 && d2 >= -1e-6 && d3 >= -1e-6) || (d1 <= 1e-6 && d2 <= 1e-6 && d3 <= 1e-6)) return true;
    }
    return false;
  };
  const propCenter = (face, dist) => {
    const mid = [origin[0] + face[0] * dist, origin[1] + face[1] * dist];
    const perp = [-face[1], face[0]];
    let lo = 0, hi = 0;
    for (let s = 0; s <= 12; s += 0.25) {
      if (inside(mid[0] - perp[0] * s, mid[1] - perp[1] * s)) lo = s;
      if (inside(mid[0] + perp[0] * s, mid[1] + perp[1] * s)) hi = s;
    }
    if (lo + hi < 4) return null;
    return [mid[0] + perp[0] * (hi - lo) / 2, mid[1] + perp[1] * (hi - lo) / 2];
  };

  for (const ap of approaches(site)) {
    // Prefer the approach ray itself when it already lies on the asphalt — that
    // is the painted centreline for Ithan (IA). Fall back to the asphalt
    // midpoint when the ray is only a facing hint (skewed Lancaster).
    const onRay = [origin[0] + ap.face[0] * 32, origin[1] + ap.face[1] * 32];
    const pc = inside(...onRay) ? onRay : propCenter(ap.face, 32);
    if (!pc) {
      check(false, `${ap.name}: prop asphalt not found on approach`);
      continue;
    }
    let hit = null;
    for (const r of campus.roads) {
      const cand = roadAt([r], ...pc, 20);
      if (!cand) continue;
      if (Math.abs(dot(ap.dir, cand.t)) < 0.92) continue;
      if (!hit || cand.d < hit.d) hit = cand;
    }
    if (!hit) {
      check(false, `${ap.name}: no OSM road aligned with prop centreline`);
      continue;
    }
    const ang = Math.acos(Math.min(1, Math.abs(dot(ap.dir, hit.t)))) * (180 / Math.PI);
    const lancException = site.name === "lancaster_ithan" && ap.alongLancaster;
    if (lancException) {
      check(ang <= 5, `${ap.name}: heading Δ ${f2(ang)}° to ${hit.name} (≤ 5°, OSM/DVRPC offset)`);
      check(hit.d < 2.0, `${ap.name}: OSM offset ${f2(hit.d)} m stays within known DVRPC/OSM band`);
    } else {
      check(hit.d <= 0.3, `${ap.name}: lateral ${f2(hit.d)} m to ${hit.name || hit.id} (≤ 0.3 m)`);
      check(ang <= 3, `${ap.name}: heading Δ ${f2(ang)}° (≤ 3°)`);
    }
  }

  if (site.name === "lancaster_ithan") {
    const _n = Math.hypot(0.422, 1.0);
    const IA = [0.422 / _n, 1.0 / _n], IB = [IA[1], -IA[0]];
    const I = (b, a) => [a * IA[0] + b * IB[0], a * IA[1] + b * IB[1]];
    let worstLat = 0, worstAng = 0;
    for (const a of [18, 30, 45, 60]) {
      const [x, z] = F.w(...I(0, a));
      const hit = roadAt(campus.roads.filter((r) => /Ithan/i.test(r.name || "")), x, z, 20);
      check(!!hit, `North Ithan a=${a}: OSM centreline nearby`);
      if (!hit) continue;
      worstLat = Math.max(worstLat, hit.d);
      const o = F.w(0, 0), p = F.w(...I(0, 1));
      const propT = norm(p[0] - o[0], p[1] - o[1]);
      worstAng = Math.max(worstAng, Math.acos(Math.min(1, Math.abs(dot(propT, hit.t)))) * (180 / Math.PI));
    }
    check(worstLat <= 0.3, `North Ithan centreline lateral ≤ 0.3 m (worst ${f2(worstLat)} m)`);
    check(worstAng <= 3, `North Ithan centreline angle ≤ 3° (worst ${f2(worstAng)}°)`);
    check(!!roadLayer, "lancaster_ithan has an asphalt layer");
    if (roadLayer) {
      let miss = 0;
      for (const a of [18, 28, 36, 44]) {
        if (!inside(...F.w(...I(0, a)))) miss++;
      }
      check(miss === 0, `North Ithan IA centreline lies on the prop asphalt (${miss} misses)`);
      let lo = 0, hi = 0;
      for (let b = 0; b <= 8; b += 0.25) {
        if (inside(...F.w(...I(-b, 40)))) lo = b;
        if (inside(...F.w(...I(b, 40)))) hi = b;
      }
      check(Math.abs(lo - hi) < 1.5 && lo > 4 && hi > 4,
        `North Ithan pad centred on IA at a=40 (west ${f2(lo)} m, east ${f2(hi)} m)`);
    }
  }
}

console.log(errors.length ? `\n${errors.length} failure(s)` : "\nall intersection approach checks passed");
process.exit(errors.length ? 1 : 0);
