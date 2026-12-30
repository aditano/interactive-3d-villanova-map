/**
 * Campus areas and named places (paths): map labels, search entries, an
 * animated dashed outline draped on the terrain, camera framing and an info
 * sheet. Data comes from data/areas.json. The core below has no DOM access.
 */

export const FOV = 0.78;
export const MAX_DIST = 1400; // camera.blood max_distance
const MIN_DIST = 140;
const NEAR = 2;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ramp = (v, a, b) => clamp((v - a) / (b - a), 0, 1);
const pt = (p) => (Array.isArray(p) ? [Number(p[0]), Number(p[1])] : [Number(p?.x), Number(p?.z)]);
const pts = (seq) => (Array.isArray(seq) ? seq.map(pt).filter((p) => p.every(Number.isFinite)) : []);
const list = (v) => (Array.isArray(v) ? v : typeof v === "string" && v ? v.split(/;\s*/) : []);
const norm = (s) => String(s || "").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();

export function inRing(x, z, ring) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}

export function pathLength(seq) {
  let n = 0;
  for (let i = 1; i < seq.length; i++) n += Math.hypot(seq[i][0] - seq[i - 1][0], seq[i][1] - seq[i - 1][1]);
  return n;
}

function midpoint(seq) {
  let left = pathLength(seq) / 2;
  for (let i = 1; i < seq.length; i++) {
    const [a, b] = [seq[i - 1], seq[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d && left <= d) return [a[0] + ((b[0] - a[0]) * left) / d, a[1] + ((b[1] - a[1]) * left) / d];
    left -= d;
  }
  return seq[0];
}

export function findBuilding(buildings, name) {
  const q = norm(name);
  if (!q) return -1;
  const i = buildings.findIndex((b) => norm(b.name) === q);
  if (i >= 0) return i;
  return buildings.findIndex((b) => b.name && (norm(b.name).includes(q) || norm(b.aliases).includes(q)));
}

function source(s) {
  const url = typeof s === "string" ? s : s?.url;
  if (!/^https?:\/\//i.test(url || "")) return null;
  let label = typeof s === "string" ? "" : s.label;
  if (!label) {
    try { label = new URL(url).hostname.replace(/^www\./, ""); } catch { return null; }
  }
  return { label, url };
}

/** Normalise areas.json into one list of selectable entries. */
export function buildEntries(doc, buildings = []) {
  const byId = new Map(buildings.map((b, i) => [b.id, i]));
  const out = [];
  const common = (e) => ({
    id: String(e.id || norm(e.name).replace(/ /g, "-")),
    name: String(e.name),
    aliases: list(e.aliases).map(String),
    summary: String(e.summary || ""),
    details: list(e.details).filter((d) => Array.isArray(d) && d.length >= 2).map((d) => [String(d[0]), String(d[1])]),
    sources: list(e.sources).map(source).filter(Boolean),
  });
  for (const a of doc?.areas || []) {
    const ring = pts(a?.polygon);
    if (!a?.name || ring.length < 3) continue;
    const [f, l] = [ring[0], ring[ring.length - 1]];
    if (f[0] !== l[0] || f[1] !== l[1]) ring.push([f[0], f[1]]);
    const members = Array.isArray(a.buildings)
      ? a.buildings.map((m) => byId.get(m?.id ?? m) ?? findBuilding(buildings, m?.name ?? m)).filter((i) => i >= 0)
      : buildings.map((b, i) => (b.name && inRing(b.cx, b.cz, ring) ? i : -1)).filter((i) => i >= 0);
    const label = pts([a.label])[0] || [
      ring.slice(1).reduce((s, p) => s + p[0], 0) / (ring.length - 1),
      ring.slice(1).reduce((s, p) => s + p[1], 0) / (ring.length - 1),
    ];
    out.push({ ...common(a), type: "area", kind: a.kind || "Campus area", closed: true, path: ring, label, members, routeTo: -1 });
  }
  for (const p of doc?.places || []) {
    if (!p?.name) continue;
    const line = pts(p.line);
    const label = pts([p.label])[0] || (line.length ? midpoint(line) : null);
    if (!label) continue;
    out.push({ ...common(p), type: "place", kind: p.kind || "Place", closed: false, path: line.length ? line : [label], label, members: [], routeTo: findBuilding(buildings, p.route_to) });
  }
  return out;
}

/** Entries matching a query on name or alias, best first. Empty query lists all. */
export function searchEntries(entries, query) {
  const q = norm(query);
  if (!q) return String(query || "").trim() ? [] : entries.slice();
  const score = (text) => {
    const t = norm(text), bare = t.replace(/^the /, "");
    if (t === q || bare === q) return 0;
    if (t.startsWith(q) || bare.startsWith(q)) return 1;
    if (` ${t}`.includes(` ${q}`)) return 2;
    return q.length >= 3 && t.includes(q) ? 3 : 9;
  };
  return entries
    .map((e, i) => ({ e, i, s: Math.min(score(e.name), ...e.aliases.map((a) => score(a) + 0.5)) }))
    .filter((r) => r.s < 9)
    .sort((a, b) => a.s - b.s || a.i - b.i)
    .map((r) => r.e);
}

/** Resample a path and lift it onto the terrain: [[x, y, z], ...]. */
export function drape(seq, heightAt = () => 0, step = 12, lift = 1.5) {
  const at = ([x, z]) => [x, heightAt(x, z) + lift, z];
  if (!seq.length) return [];
  const out = [at(seq[0])];
  for (let i = 1; i < seq.length; i++) {
    const [a, b] = [seq[i - 1], seq[i]];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 1; k <= n; k++) out.push(at([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]));
  }
  return out;
}

const clip = (m, [x, y, z]) => [
  m[0] * x + m[4] * y + m[8] * z + m[12],
  m[1] * x + m[5] * y + m[9] * z + m[13],
  m[3] * x + m[7] * y + m[11] * z + m[15],
];
const toScreen = (c, w, h) => [(c[0] / c[2] * 0.5 + 0.5) * w, (0.5 - (c[1] / c[2]) * 0.5) * h];

export function project(m, p, w, h) {
  const c = clip(m, p);
  return c[2] < NEAR ? null : toScreen(c, w, h);
}

/** Project a 3D path, cutting it at the near plane. Returns screen polylines. */
export function projectPath(m, path, w, h) {
  const runs = [];
  let run = null, prev = null;
  const cut = (a, b) => {
    const t = (NEAR - a[2]) / (b[2] - a[2]);
    return toScreen([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR], w, h);
  };
  for (const p of path) {
    const c = clip(m, p);
    if (c[2] >= NEAR) {
      if (!run) runs.push((run = prev ? [cut(prev, c)] : []));
      run.push(toScreen(c, w, h));
    } else if (run) {
      run.push(cut(prev, c));
      run = null;
    }
    prev = c;
  }
  return runs.filter((r) => r.length > 1);
}

export function svgPath(runs) {
  return runs.map((r) => r.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("")).join("");
}

/** View-projection of the app's orbit camera (camera.blood), column-major. */
export function poseMatrix({ tx, tz, yaw, pitch, distance }, aspect, ty = 0, fov = FOV) {
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
  const back = [cp * sy, sp, cp * cy], right = [cy, 0, -sy], up = [-sp * sy, cp, -sp * cy];
  const eye = [tx + back[0] * distance, ty + back[1] * distance, tz + back[2] * distance];
  const dot = (a) => a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2];
  const f = 1 / Math.tan(fov / 2), fx = f / aspect;
  const m = new Array(16).fill(0);
  for (let i = 0; i < 3; i++) {
    m[i * 4] = right[i] * fx;
    m[i * 4 + 1] = up[i] * f;
    m[i * 4 + 3] = -back[i];
  }
  m[12] = -dot(right) * fx;
  m[13] = -dot(up) * f;
  m[15] = dot(back);
  return m;
}

function screenBox(m, path, w, h) {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const p of path) {
    const c = clip(m, p);
    if (c[2] < NEAR) return null;
    const [x, y] = toScreen(c, w, h);
    b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x);
    b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y);
  }
  return b;
}

/** The part of the viewport left open by the panel and the top bar. */
export function freeRect(w, h, panel) {
  const r = { x0: 0, y0: Math.min(64, h * 0.1), x1: w, y1: h };
  if (panel && panel.width > 0 && panel.height > 0) {
    if (panel.width > w * 0.6) r.y1 = Math.min(h, panel.top);
    else r.x1 = Math.min(w, panel.left);
  }
  const px = Math.max(16, (r.x1 - r.x0) * 0.06), py = Math.max(16, (r.y1 - r.y0) * 0.07);
  return { x0: r.x0 + px, y0: r.y0 + py, x1: r.x1 - px, y1: r.y1 - py };
}

export const MAX_WIDE = 2.6;
export const wideFov = (k) => 2 * Math.atan(Math.tan(FOV / 2) * k);

/**
 * Beyond the camera's 1400 m limit the view widens its lens by `wide`.
 * The widening fades out as the user zooms back in.
 */
export function lensScale(wide, dist) {
  return wide > 1 ? 1 + (wide - 1) * ramp(dist, 700, MAX_DIST) : 1;
}

export const areaLens = {
  wide: 1,
  k: 1,
  fov(dist) {
    this.k = lensScale(this.wide, dist);
    return this.k > 1 ? wideFov(this.k) : FOV;
  },
  /** Screen point -> the point the unwidened Blood camera picks the same ray at. */
  pick(p, { w, h }) {
    if (this.k === 1) return p;
    return { x: w / 2 + (p.x - w / 2) * this.k, y: h / 2 + (p.y - h / 2) * this.k };
  },
};

function fit(path, yaw, pitch, w, h, rect, heightAt) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, , z] of path) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  let tx = (x0 + x1) / 2, tz = (z0 + z1) / 2;
  let zoom = Math.max(MIN_DIST, Math.hypot(x1 - x0, z1 - z0) * 1.5), need = zoom;
  const rw = rect.x1 - rect.x0, rh = rect.y1 - rect.y0, t = Math.tan(FOV / 2);
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const pose = () => ({ tx, tz, yaw, pitch, distance: Math.min(zoom, MAX_DIST), wide: Math.max(1, zoom / MAX_DIST) });
  for (let k = 0; k < 16; k++) {
    const q = pose();
    const b = screenBox(poseMatrix(q, w / h, heightAt(tx, tz), wideFov(q.wide)), path, w, h);
    if (!b) { zoom = Math.min(zoom * 1.6, MAX_DIST * MAX_WIDE); need = zoom; continue; }
    const mpp = (2 * t * zoom) / h; // metres per pixel at the target
    const dx = ((b.x0 + b.x1) / 2 - (rect.x0 + rect.x1) / 2) * mpp;
    const dy = (((b.y0 + b.y1) / 2 - (rect.y0 + rect.y1) / 2) * mpp) / Math.sin(pitch);
    tx += dx * cy + dy * sy;
    tz += -dx * sy + dy * cy;
    need = zoom * Math.max((b.x1 - b.x0) / rw, (b.y1 - b.y0) / rh);
    zoom = clamp(need * 1.01, MIN_DIST, MAX_DIST * MAX_WIDE);
  }
  return { pose: pose(), need };
}

/**
 * Orbit pose that frames a draped path inside `rect`. Keeps the current
 * heading unless the shape cannot fit within the camera's zoom limit.
 */
export function framePose(path, from, w, h, rect = freeRect(w, h), heightAt = () => 0) {
  const yaw = from?.yaw ?? 0.35;
  const pitch = clamp(from?.pitch ?? 0.95, 0.9, 1.2);
  let best = fit(path, yaw, pitch, w, h, rect, heightAt);
  if (best.need > MAX_DIST) {
    let bestCost = best.need;
    for (let k = 0; k < 12; k++) {
      const turn = ((k > 6 ? k - 12 : k) * Math.PI) / 6;
      const f = fit(path, yaw + turn, 1.1, w, h, rect, heightAt);
      // Prefer small turns, and stop turning once the shape fits unaided.
      const cost = Math.max(f.need, MAX_DIST * 0.95) * (1 + 0.05 * Math.abs(turn));
      if (cost < bestCost) { best = f; bestCost = cost; }
    }
  }
  return { ...best.pose, fits: best.need <= MAX_DIST * MAX_WIDE * 1.01 };
}

/** Label opacity by camera distance: areas far out, places at mid zoom. */
export function labelOpacity(type, dist) {
  if (type === "area") return ramp(dist, 620, 820);
  return ramp(dist, 70, 120) * (1 - ramp(dist, 700, 850));
}

/** Selection state, independent of the DOM. */
export function createAreaController(entries, { heightAt = () => 0, walkAt = heightAt, onChange = () => {}, fly = () => {}, view } = {}) {
  let current = null, outline = [];
  const api = {
    entries,
    get selected() { return current; },
    get outline() { return outline; },
    search: (q) => searchEntries(entries, q),
    find(key) {
      const q = norm(key);
      return entries.find((e) => e.id === key) || entries.find((e) => norm(e.name) === q) || null;
    },
    select(key) {
      const e = typeof key === "object" && key ? key : api.find(key);
      if (!e) return false;
      current = e;
      outline = drape(e.path, e.closed ? heightAt : walkAt, e.closed ? 14 : 5, e.closed ? 2 : 1);
      onChange(e);
      const v = view?.();
      if (v) {
        const { fits, ...pose } = framePose(outline, v.pose, v.w, v.h, v.rect, heightAt);
        api.framed = { ...pose, fits };
        fly(pose);
      }
      return true;
    },
    clear() {
      if (!current) return false;
      current = null;
      outline = [];
      onChange(null);
      return true;
    },
    /** Called whenever the app's building selection may have changed. */
    syncBuilding(index) { return index >= 0 ? api.clear() : false; },
    key(k) { return k === "Escape" ? api.clear() : false; },
  };
  return api;
}

// ---- DOM ------------------------------------------------------------------

const CSS = `
.areas-layer{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:1}
.areas-layer svg{position:absolute;inset:0;width:100%;height:100%}
.areas-fill{fill:rgba(255,214,102,.13);stroke:none}
.areas-casing{fill:none;stroke:rgba(0,20,58,.55);stroke-width:7;stroke-linejoin:round;stroke-linecap:round}
.areas-dash{fill:none;stroke:#ffd45e;stroke-width:3.5;stroke-dasharray:14 10;stroke-linejoin:round;stroke-linecap:round;animation:areas-march 1.1s linear infinite}
.areas-layer.is-place .areas-casing{stroke-width:10}
.areas-layer.is-place .areas-dash{stroke-width:5}
@keyframes areas-march{to{stroke-dashoffset:-24}}
@media (prefers-reduced-motion:reduce){.areas-dash{animation:none}}
.area-label{position:absolute;left:0;top:0;white-space:nowrap;font:700 1.45rem/1 var(--font,sans-serif);letter-spacing:.22em;text-transform:uppercase;color:rgba(255,255,255,.82);text-shadow:0 1px 2px rgba(0,20,58,.9),0 0 6px rgba(0,20,58,.6),0 0 16px rgba(0,20,58,.4);will-change:transform}
.area-label.is-place{font:italic 700 .78rem/1.1 var(--font,sans-serif);letter-spacing:.04em;text-transform:none;color:#fff;background:rgba(0,32,91,.78);border:1px solid rgba(255,255,255,.5);border-radius:999px;padding:.2rem .55rem;text-shadow:none}
.area-label.is-on{color:#ffe08a;text-shadow:0 0 3px #00143a,0 1px 4px #00143a,0 0 12px rgba(0,20,58,.8)}
.area-member{position:absolute;left:0;top:0;transform:translate(-50%,-50%);white-space:nowrap;font:700 .68rem/1.15 var(--font,sans-serif);color:#00143a;background:rgba(255,244,214,.94);border:1px solid rgba(0,32,91,.3);border-radius:3px;padding:.1rem .35rem}
.area-member[hidden]{display:none}
.area-label.is-place.is-on{color:#00143a;background:#ffd45e}
.area-label[hidden],.area-results[hidden],.area-sheet[hidden],.area-chip[hidden]{display:none!important}
.area-results{display:flex;flex-wrap:wrap;gap:.35rem;order:-1}
.area-results.is-search{flex-direction:column;flex-wrap:nowrap;gap:.2rem}
.area-item{font:inherit;font-size:.8rem;font-weight:600;color:var(--navy,#00205b);background:rgba(0,32,91,.06);border:1px solid var(--line,rgba(0,32,91,.14));border-radius:999px;padding:.35rem .7rem;min-height:2rem;cursor:pointer;text-align:left;overflow-wrap:anywhere}
.area-item:hover,.area-bldg:hover{background:rgba(0,32,91,.12)}
.area-results.is-search .area-item{display:flex;justify-content:space-between;align-items:center;gap:.5rem;border-radius:9px;font-size:.95rem;min-height:2.4rem}
.area-item small{font-size:.72rem;font-weight:600;color:var(--muted,#5c6678);white-space:nowrap}
.area-sheet{order:-2}
.panel.has-area #building-list,.panel.has-area #details,.panel.is-going .area-results{display:none!important}
.area-sheet h3{margin:.7rem 0 .25rem;font-size:.8rem;color:var(--navy,#00205b)}
.area-facts{display:grid;grid-template-columns:auto 1fr;gap:.2rem .8rem;margin:.4rem 0;font-size:.84rem}
.area-facts dt{color:var(--muted,#5c6678);font-weight:600}
.area-facts dd{margin:0}
.area-bldgs{display:grid;gap:.1rem}
.area-bldg{font:inherit;font-size:.9rem;text-align:left;border:0;border-bottom:1px solid var(--line,rgba(0,32,91,.1));border-radius:6px;padding:.4rem .5rem;min-height:2.2rem;background:transparent;color:var(--ink,#152033);cursor:pointer;overflow-wrap:anywhere}
.area-chip{position:absolute;left:50%;bottom:1rem;transform:translateX(-50%);z-index:3;font:600 .82rem var(--font,sans-serif);color:#00143a;background:#ffd45e;border:0;border-radius:999px;padding:.5rem 1rem;min-height:2.4rem;box-shadow:0 6px 20px rgba(0,20,58,.3);cursor:pointer;white-space:nowrap}
@media (max-width:699px),(max-height:500px){
.area-label{font-size:.92rem;letter-spacing:.14em}
.area-label.is-place{font-size:.7rem}
.area-member{font-size:.6rem}
.area-bldg{min-height:2.6rem}
.area-chip{bottom:calc(84px + env(safe-area-inset-bottom))}
.area-results:not(.is-search){flex-wrap:nowrap;overflow-x:auto;padding-bottom:2px}
.area-results:not(.is-search) .area-item{white-space:nowrap;flex:0 0 auto}
}`;

const esc = (s) => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  Object.assign(n, props);
  n.append(...kids);
  return n;
}

/**
 * Mount the areas UI. `app` bridges to main.js:
 * { buildings, select(i), deselect(), open(), close(), fly(pose) }.
 */
export async function initAreas(app) {
  let doc;
  try {
    const res = await fetch(new URL("data/areas.json?v=hotfixgl-20261230223532", import.meta.url).href);
    doc = res.ok ? await res.json() : null;
  } catch { doc = null; }
  const entries = buildEntries(doc, app.buildings);
  if (entries.length) mount(entries, app);
}

function mount(entries, app) {
  const $ = (id) => document.getElementById(id);
  const canvas = $("view"), labelsEl = $("labels"), panel = $("panel"), search = $("search");
  const scroll = panel.querySelector(".panel-scroll");
  const heightAt = (x, z) => window.__vuHeightAt(x, z);
  const walkAt = (x, z) => (window.__vuWalkHeightAt || heightAt)(x, z);
  const isPhone = () => matchMedia("(max-width: 699px), (max-height: 500px)").matches;
  const manual = new URLSearchParams(location.search).get("manual") === "1";

  document.head.append(el("style", { textContent: CSS }));
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("aria-hidden", "true");
  const layer = el("div", { className: "areas-layer", id: "areas-layer" }, svg);
  labelsEl.before(layer);

  const labels = entries.map((e) => {
    const node = el("div", { className: `area-label${e.type === "place" ? " is-place" : ""}`, textContent: e.name, hidden: true });
    node.dataset.area = e.id;
    layer.append(node);
    return { e, node, at: [e.label[0], heightAt(...e.label) + (e.closed ? 20 : 4), e.label[1]], w: 0, h: 0 };
  });

  const results = el("div", { className: "area-results", id: "area-results" });
  results.setAttribute("role", "group");
  results.setAttribute("aria-label", "Campus areas and places");
  const sheet = el("section", { className: "details area-sheet", id: "area-sheet", hidden: true });
  // Appended and ordered with CSS: tests expect #details to stay the first child.
  scroll.append(sheet, results);
  const chip = el("button", { type: "button", className: "area-chip", id: "area-chip", hidden: true });
  layer.parentElement.append(chip);

  let strokes = [], members = [];
  const size = () => { const r = canvas.getBoundingClientRect(); return { w: r.width, h: r.height }; };

  function view() {
    const { w, h } = size();
    // Layout box without the drawer's slide transform.
    const box = { left: panel.offsetLeft, top: panel.offsetTop, width: panel.offsetWidth, height: panel.offsetHeight };
    return { w, h, pose: window.__vuOrbitPose?.(), rect: freeRect(w, h, box) };
  }

  function renderResults() {
    const q = search.value.trim();
    const busy = !!ctl.selected || window.__vuSelectedId >= 0 || $("building-list").hidden;
    const hits = busy ? [] : ctl.search(q);
    results.hidden = !hits.length;
    results.classList.toggle("is-search", !!q);
    results.replaceChildren(...hits.map((e) => {
      const b = el("button", { type: "button", className: "area-item" }, el("span", { textContent: e.name }));
      if (q) b.append(el("small", { textContent: e.kind }));
      b.dataset.area = e.id;
      b.addEventListener("click", () => pick(e));
      return b;
    }));
  }

  function renderSheet(e) {
    const go = e.routeTo >= 0 ? app.buildings[e.routeTo].name : "";
    sheet.innerHTML = `
      <div class="detail-head"><div><h2 id="area-title">${esc(e.name)}</h2>
        <p class="meta">${esc(e.kind)}${e.members.length ? ` · ${e.members.length} building${e.members.length === 1 ? "" : "s"}` : ""}</p></div>
        <button type="button" id="area-clear" class="ghost" aria-label="Clear ${esc(e.name)}">Clear</button></div>
      ${e.summary ? `<p id="area-summary">${esc(e.summary)}</p>` : ""}
      ${e.details.length ? `<dl class="area-facts">${e.details.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>` : ""}
      ${go ? `<div class="detail-actions"><button type="button" id="area-go" class="primary" title="Walking directions to ${esc(go)}">Go</button></div>` : ""}
      ${e.members.length ? `<h3>Buildings</h3><div class="area-bldgs" id="area-buildings">${e.members.map((i) => `<button type="button" class="area-bldg" data-i="${i}">${esc(app.buildings[i].name)}</button>`).join("")}</div>` : ""}
      ${e.sources.length ? `<ul class="sources">${e.sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label)}</a></li>`).join("")}</ul>` : ""}`;
    $("area-clear").addEventListener("click", dismiss);
    $("area-go")?.addEventListener("click", () => {
      ctl.clear();
      app.select(e.routeTo);
      $("use-to")?.click();
    });
    for (const b of sheet.querySelectorAll(".area-bldg")) {
      b.addEventListener("click", () => { ctl.clear(); app.select(Number(b.dataset.i)); });
    }
  }

  const instant = () => manual || matchMedia("(prefers-reduced-motion: reduce)").matches;
  let wideAnim = 0;
  function setWide(to) {
    cancelAnimationFrame(wideAnim);
    const from = areaLens.wide;
    if (from === to) return;
    const apply = (k) => {
      areaLens.wide = k;
      const q = window.__vuOrbitPose?.();
      // Re-applying the pose republishes the camera with the new lens.
      if (q) window.__vuCameraPose(q.tx, q.tz, q.yaw, q.pitch, q.distance);
    };
    if (instant()) { apply(to); return; }
    const t0 = performance.now();
    const step = (now) => {
      const u = clamp((now - t0) / 700, 0, 1);
      apply(u >= 1 ? to : from + (to - from) * (1 - (1 - u) ** 3));
      if (u < 1) wideAnim = requestAnimationFrame(step);
    };
    wideAnim = requestAnimationFrame(step);
  }

  const ctl = createAreaController(entries, {
    heightAt,
    walkAt,
    view,
    fly: ({ wide, ...pose }) => {
      setWide(wide);
      if (instant()) window.__vuCameraPose(pose.tx, pose.tz, pose.yaw, pose.pitch, pose.distance);
      else app.fly(pose);
    },
    onChange(e) {
      panel.classList.toggle("has-area", !!e);
      layer.classList.toggle("is-place", !!e && !e.closed);
      sheet.hidden = !e;
      svg.replaceChildren();
      strokes = [];
      for (const mb of members) mb.node.remove();
      members = [];
      if (e) {
        renderSheet(e);
        strokes = (e.closed ? ["areas-fill", "areas-casing", "areas-dash"] : ["areas-casing", "areas-dash"]).map((c) => {
          const p = document.createElementNS(NS, "path");
          p.setAttribute("class", c);
          svg.append(p);
          return p;
        });
        // Small areas name their buildings even where the map's own labels thin out.
        if (e.members.length <= 20) {
          members = e.members.map((i) => {
            const b = app.buildings[i];
            const node = el("div", { className: "area-member", textContent: b.name.replace(/ Hall$/, ""), hidden: true });
            layer.append(node);
            return { name: b.name, node, at: [b.cx, (b.ground?.[0] ?? heightAt(b.cx, b.cz)) + Math.max(8, b.height || 10) + 3, b.cz] };
          });
        }
        chip.textContent = `${e.name}  ×`;
        chip.setAttribute("aria-label", `Clear ${e.name}`);
        scroll.scrollTop = 0;
      } else { sheet.replaceChildren(); setWide(1); }
      for (const l of labels) l.node.classList.toggle("is-on", l.e === e);
      renderResults();
      draw();
    },
  });

  function pick(key) {
    if (window.__vuSelectedId >= 0) app.deselect();
    if (isPhone()) search.blur();
    app.open();
    return ctl.select(key);
  }
  function dismiss() {
    if (ctl.clear() && !window.__vuRoute) app.close();
  }
  chip.addEventListener("click", dismiss);

  function draw() {
    const m = window.__vuViewProj;
    if (!m) return;
    const { w, h } = size();
    const dist = Number(window.__vuCamDist) || 480;
    const open = !panel.classList.contains("collapsed");
    chip.hidden = !ctl.selected || open;
    if (strokes.length) {
      const runs = projectPath(m, ctl.outline, w, h);
      const d = svgPath(runs);
      const whole = runs.length === 1 && runs[0].length === ctl.outline.length;
      for (const s of strokes) s.setAttribute("d", s.getAttribute("class") === "areas-fill" ? (whole ? `${d}Z` : "") : d);
    }
    const taken = [];
    const hits = (x, y, bw, bh, pad) => taken.find((o) => Math.abs(o.x - x) < (o.w + bw) / 2 + pad && Math.abs(o.y - y) < (o.h + bh) / 2 + pad / 2);
    const anyLabel = ctl.selected || entries.some((e) => labelOpacity(e.type, dist) > 0.02);
    if (anyLabel) {
      for (const n of labelsEl.children) {
        const bw = n.offsetWidth, bh = n.offsetHeight;
        taken.push({ x: parseFloat(n.style.left), y: parseFloat(n.style.top) - bh * 0.7, w: bw, h: bh, name: n.title });
      }
    }
    const named = new Set(taken.map((o) => o.name));
    for (const mb of members) {
      const p = named.has(mb.name) ? null : project(m, mb.at, w, h);
      mb.node.hidden = !p;
      if (!p) continue;
      if (!mb.w) { mb.w = mb.node.offsetWidth; mb.h = mb.node.offsetHeight; }
      if (hits(p[0], p[1], mb.w, mb.h, 4)) { mb.node.hidden = true; continue; }
      taken.push({ x: p[0], y: p[1], w: mb.w, h: mb.h });
      mb.node.style.left = `${p[0].toFixed(1)}px`;
      mb.node.style.top = `${p[1].toFixed(1)}px`;
    }
    const order = ctl.selected ? [...labels].sort((a, b) => (b.e === ctl.selected) - (a.e === ctl.selected)) : labels;
    for (const l of order) {
      const on = l.e === ctl.selected;
      const alpha = on ? 1 : labelOpacity(l.e.type, dist) * (ctl.selected ? 0.6 : 1);
      const p = alpha > 0.02 ? project(m, l.at, w, h) : null;
      if (!p || p[0] < 0 || p[0] > w || p[1] < 0 || p[1] > h) { l.node.hidden = true; continue; }
      l.node.hidden = false;
      if (!l.w) { l.w = l.node.offsetWidth; l.h = l.node.offsetHeight; }
      const x = clamp(p[0], l.w / 2 + 6, Math.max(l.w / 2 + 6, w - l.w / 2 - 6));
      const y0 = p[1] - (l.e.closed ? 0 : l.h), step = l.h + 8;
      // Slide off nearby building labels; stay put when no slot is free.
      const y = [0, 1, -1, 2, -2, 3, -3].map((k) => y0 + k * step).find((v) => !hits(x, v, l.w, l.h, 8)) ?? y0;
      taken.push({ x, y, w: l.w, h: l.h });
      l.node.style.opacity = alpha.toFixed(2);
      l.node.style.transform = `translate(${(x - l.w / 2).toFixed(1)}px,${(y - l.h / 2).toFixed(1)}px)`;
    }
  }

  // main.js rewrites #labels whenever the camera or the selection changes.
  let lastSel = window.__vuSelectedId;
  const sync = () => {
    const sel = window.__vuSelectedId;
    if (sel !== lastSel) {
      lastSel = sel;
      ctl.syncBuilding(sel);
      renderResults();
    }
  };
  new MutationObserver(() => { sync(); draw(); }).observe(labelsEl, { childList: true });
  new MutationObserver(() => { sync(); renderResults(); }).observe($("building-list"), { childList: true, attributes: true, attributeFilter: ["hidden"] });
  new MutationObserver(draw).observe(panel, { attributes: true, attributeFilter: ["class"] });
  search.addEventListener("input", () => {
    // Typing a new query leaves the area sheet and shows results again.
    if (ctl.selected && search.value.trim()) ctl.clear();
    renderResults();
  });
  search.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && search.value.trim() && !results.hidden) results.querySelector("button")?.click();
  });
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" && $("about-panel")?.hidden !== false) dismiss(); });
  window.addEventListener("resize", () => { for (const l of [...labels, ...members]) l.w = 0; draw(); });
  document.fonts?.ready.then(() => { for (const l of labels) l.w = 0; draw(); });

  window.__vuAreas = {
    list: () => entries.map((e) => ({ id: e.id, name: e.name, type: e.type })),
    select: pick,
    clear: dismiss,
    get selected() { return ctl.selected?.id ?? null; },
    get framed() { return ctl.framed ?? null; },
    screenPath: () => { const { w, h } = size(); return projectPath(window.__vuViewProj, ctl.outline, w, h).flat(); },
  };
  renderResults();
  draw();
}
