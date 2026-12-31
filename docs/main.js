import {
  loadBlood,
  callLoad,
  callSetSearch,
  callSetCategory,
  copyMesh,
  readRoutePoints,
  readJson,
  readViewProj,
  readCameraEye,
  readRouteInfo,
  readSunPosition,
  asI32,
} from "./glue.js?v=bd0ee55-20261231141924";
import { createRenderer } from "./gl.js?v=bd0ee55-20261231141924";
import { createCampusLife } from "./sim.js?v=bd0ee55-20261231141924";
import { prepareMesh, prepareTerrain, sampleTerrain } from "./terrain.js?v=bd0ee55-20261231141924";
import { addSites, createSiteLevels, gradeSites, settleActors, siteTrees, stationDeckAt } from "./site.js?v=bd0ee55-20261231141924";
import { addCrossings, signalPlan } from "./crossings.js?v=bd0ee55-20261231141924";
import { createTapTracker, formatRoute, geoToWorld, groundHit, isOnCampus, routeRibbon } from "./nav.js?v=bd0ee55-20261231141924";
import { kindFromParam, startWeather, weatherIcon } from "./weather.js?v=bd0ee55-20261231141924";
import { areaLens, initAreas } from "./areas.js?v=bd0ee55-20261231141924";
import { createIosScaleController, detectRenderProfile } from "./render_scale.js?v=bd0ee55-20261231141924";

const NY_TZ = "America/New_York";

function nyParts(date = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: NY_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .filter((p) => p.type !== "literal")
      .map((p) => [p.type, p.value]),
  );
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

/** Convert a civil America/New_York wall time to a UTC Date. */
function nyWallToUtcDate(year, month, day, hour, minute, second = 0) {
  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  const shown = nyParts(utcGuess);
  const asShown = Date.UTC(shown.year, shown.month - 1, shown.day, shown.hour, shown.minute, shown.second);
  const desired = Date.UTC(year, month - 1, day, hour, minute, second);
  return new Date(utcGuess.getTime() + (desired - asShown));
}

function parseTimeParam(raw) {
  if (!raw) return null;
  const m = String(raw).trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

function formatHm(minutes) {
  const m = ((minutes % 1440) + 1440) % 1440;
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

/** 12-hour label for the visible clock only, e.g. "4:39 PM". */
function formatClock12(minutes) {
  const m = ((minutes % 1440) + 1440) % 1440;
  const hh = Math.floor(m / 60);
  return `${hh % 12 || 12}:${String(m % 60).padStart(2, "0")} ${hh < 12 ? "AM" : "PM"}`;
}

function $(id) {
  return document.getElementById(id);
}

function status(msg) {
  const el = $("status");
  if (!el) return;
  // Keep status for errors only; hide idle/debug chatter.
  if (!msg || /ready|loading/i.test(msg)) {
    el.textContent = "";
    el.hidden = true;
    return;
  }
  el.hidden = false;
  el.textContent = msg;
}

function sortBuildings(items) {
  return [...items].sort((a, b) => {
    const la = labelPriority(a.name);
    const lb = labelPriority(b.name);
    if (la !== lb) return la - lb;
    return String(a.name || "").localeCompare(String(b.name || ""), undefined, { sensitivity: "base" });
  });
}

function sourceDomain(url) {
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, "");
  } catch {
    return "source";
  }
}

/** Lower = shown first when zoomed out (collision losers drop). */
function labelPriority(name) {
  const s = String(name || "").toLowerCase();
  if (/st\.?\s*thomas of villanova church/.test(s)) return 0;
  if (/stadium/.test(s)) return 1;
  if (/finneran|pavilion/.test(s)) return 2;
  if (/maggitti|falvey memorial/.test(s)) return 3;
  if (/tolentine/.test(s)) return 4;
  if (/connelly/.test(s)) return 5;
  if (/bartley/.test(s)) return 6;
  if (/mendel/.test(s)) return 7;
  if (/drosdick|scarpa|law/.test(s)) return 8;
  if (/stanford|monastery|mullen/.test(s)) return 9;
  // The Commons halls: labelled up close, kept off the zoomed-out overview.
  if (/^(mcguinn|trinity|canon|dobbin|hovnanian|friar) hall$/.test(s)) return 12;
  return 40;
}

/** Short roof label text for long official names. */
function shortLabel(name) {
  const n = String(name || "").trim();
  if (!n) return "";
  const rules = [
    [/st\.?\s*thomas of villanova church/i, "Church"],
    [/vic maggitti/i, "Maggitti"],
    [/falvey memorial library/i, "Falvey"],
    [/old falvey/i, "Old Falvey"],
    [/finneran pavilion/i, "Pavilion"],
    [/villanova stadium/i, "Stadium"],
    [/john f\.?\s*scarpa hall/i, "Scarpa"],
    [/charles widger/i, "Scarpa"],
    [/andrew j\.?\s*talley/i, "Talley"],
    [/jake nevin/i, "Nevin"],
    [/davis center/i, "Davis"],
    [/mullen center/i, "Mullen"],
    [/mendel science center/i, "Mendel"],
    [/faris structural/i, "Faris Lab"],
    [/health services/i, "HSB"],
    [/technology services/i, "TSB"],
    [/st\.?\s*augustine center/i, "SAC"],
    [/st\.?\s*thomas of villanova monastery/i, "Monastery"],
    [/st\.?\s*katharine/i, "St. Katharine"],
    [/st\.?\s*monica/i, "St. Monica"],
    [/st\.?\s*clare/i, "St. Clare"],
    [/st\.?\s*rita/i, "St. Rita"],
    [/st\.?\s*mary/i, "St. Mary"],
    [/picotte hall/i, "Picotte"],
    [/good counsel/i, "Good Counsel"],
  ];
  for (const [re, short] of rules) {
    if (re.test(n)) return short;
  }
  return n
    .replace(/\s+Hall$/i, "")
    .replace(/\s+Building$/i, "")
    .replace(/\s+Center$/i, "")
    .replace(/\s+Library$/i, "")
    .trim() || n;
}

function projectWorld(vp, x, y, z, cssW, cssH) {
  const clipX = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
  const clipY = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
  const clipW = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
  if (clipW < 1e-3) return null;
  const ndcX = clipX / clipW;
  const ndcY = clipY / clipW;
  if (ndcX < -1.2 || ndcX > 1.2 || ndcY < -1.2 || ndcY > 1.2) return null;
  return {
    x: (ndcX * 0.5 + 0.5) * cssW,
    y: (1 - (ndcY * 0.5 + 0.5)) * cssH,
  };
}

function labelsOverlap(a, b, pad = 6) {
  return Math.abs(a.x - b.x) < (a.w + b.w) * 0.5 + pad &&
    Math.abs(a.y - b.y) < (a.h + b.h) * 0.5 + pad;
}

/** Max labels by camera distance (metres); closer → more labels. */
function labelBudget(camDist) {
  if (camDist <= 220) return 1000; // every named building
  if (camDist <= 360) return 36;
  if (camDist <= 520) return 18;
  if (camDist <= 720) return 10;
  return 6;
}

async function main() {
  status("");
  const exp = await loadBlood(new URL("villanova_map.wasm?v=bd0ee55-20261231141924", import.meta.url).href);
  const campusRes = await fetch(new URL("data/campus.min.json?v=bd0ee55-20261231141924", import.meta.url).href);
  const campusText = await campusRes.text();
  const handle = callLoad(exp, campusText);
  if (!handle || handle === 0n) {
    status("Failed to load campus into Blood.");
    return;
  }

  const canvas = $("view");
  const phone =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(max-width: 700px), (pointer: coarse)").matches;
  const params = new URLSearchParams(location.search);
  const renderProfile = detectRenderProfile({
    ua: navigator.userAgent,
    platform: navigator.platform,
    maxTouchPoints: navigator.maxTouchPoints || 0,
    pointerCoarse: window.matchMedia?.("(pointer: coarse)").matches,
  });
  // Quality: explicit ?quality= wins; else phone → "phone", software GL → "low", else "full".
  // Frame-time watchdog may later drop full → phone if the GPU cannot sustain it.
  let qualityChoice = params.get("quality") || (phone ? "phone" : undefined);
  const scaleParam = params.get("scale");
  const scaleOverride = scaleParam != null && Number.isFinite(Number(scaleParam)) ? Number(scaleParam) : null;
  // ?trees=all keeps every tree on the phone tier (aerial capture only).
  const renderer = createRenderer(canvas, {
    phone,
    quality: qualityChoice,
    allTrees: params.get("trees") === "all",
    renderProfile,
    scaleOverride,
  });
  window.__vuQuality = renderer.quality;
  window.__vuRenderProfile = renderProfile;
  let avgFrameMs = 16;
  let qualityPinned = !!params.get("quality");
  const scalePinned = scaleOverride != null;
  const iosScale = renderProfile === "ios-safari" && !scalePinned ? createIosScaleController() : null;
  const texReady = renderer.loadTextures(new URL("tex/", import.meta.url).href);
  let campusData = null;
  try {
    campusData = JSON.parse(campusText);
  } catch {
    campusData = { roads: [], paths: [] };
  }
  const footprints = campusData.buildings || [];
  const loadJson = async (name) => {
    try {
      const res = await fetch(new URL(`data/${name}?v=bd0ee55-20261231141924`, import.meta.url).href);
      return res.ok ? await res.json() : null;
    } catch (err) {
      console.warn(`${name} skipped`, err);
      return null;
    }
  };
  const [rawTerrain, rawProps, treeData, buildingInfo, sites, crossings] = await Promise.all(
    ["terrain.json", "props.json", "trees.min.json", "building_info.json", "sites.json", "crossings.json"].map(loadJson),
  );
  const terrain = gradeSites(prepareTerrain(rawTerrain, footprints), footprints, sites);
  const levels = createSiteLevels(terrain, footprints, sites);
  const heightAt = (x, z) => {
    const g = sampleTerrain(terrain, x, z);
    const deck = stationDeckAt(terrain, x, z, sites?.station);
    return deck == null ? g : Math.max(g, deck);
  };
  const baseOf = (b) => footprints[b.i]?.ground?.[0] ?? heightAt(b.cx_cm / 100, b.cz_cm / 100);
  const copied = copyMesh(exp, handle);
  renderer.setTerrain(terrain);
  const mesh = prepareMesh(copied.vertices, copied.indices, terrain, footprints, renderer.quality === "full" ? 14 : renderer.quality === "low" ? 200 : 28);
  const detail = renderer.quality === "full" && !phone;
  renderer.setMesh(addCrossings(addSites(mesh, sites, terrain, levels, detail, signalPlan(crossings)), crossings, terrain, { roads: campusData.roads, station: sites?.station, detail }));
  await texReady;
  let dirty = true;
  let camKey = "";
  // Declared early so __vuCameraPose / __vuCameraLook can cancel in-flight motion.
  let orbitInertia = { vx: 0, vy: 0, active: false }; // px per 1/60s frame
  let camAnim = null; // { t0, dur, from, to }
  const invalidate = () => { dirty = true; };
  if (renderer.quality !== "low") {
    const skies = renderer.loadSkies(new URL("hdri/", import.meta.url).href).then(invalidate);
    if (params.get("quality")) await skies;
  }
  // Simulation + cinematic always on when the quality tier can take them (never user toggles).
  const cineEnabled = renderer.quality !== "low";
  renderer.setCinematic(cineEnabled);
  window.__vuCinematic = cineEnabled;

  // ?exposure=NUMBER pins exposure for comparisons; ?exposure=lock pins the night value.
  const exposureParam = String(params.get("exposure") || "").trim().toLowerCase();
  if (exposureParam) renderer.setExposureLock(exposureParam);
  renderer.setResidenceMask(Uint8Array.from(footprints, (b) =>
    b.category === "Residence" || /residence|apartment/i.test(buildingInfo?.[String(b.id)]?.kind || "") ? 1 : 0));
  // Live lighting and frame debug values for capture scripts.
  const debugGetters = {
    __vuLighting: () => renderer.lighting(),
    __vuExposure: () => renderer.lighting().exposure,
    __vuPhase: () => renderer.lighting().phase,
    __vuFps: () => renderer.fps(),
    __vuAgentCount: () => renderer.actorCounts().total,
    __vuAgents: () => renderer.actorCounts(),
  };
  for (const [k, get] of Object.entries(debugGetters)) {
    // An outside assignment replaces the live value instead of throwing.
    const set = (value) => Object.defineProperty(window, k, { value, writable: true, configurable: true, enumerable: true });
    Object.defineProperty(window, k, { get, set, configurable: true, enumerable: true });
  }
  window.__vuSetExposureLock = (v) => { invalidate(); return renderer.setExposureLock(v); };

  let weatherState = { kind: "clear", wet: 0, snow: 0, storm: 0, clouds: 0, label: "…", source: "init" };
  renderer.setWet(0);
  if (typeof renderer.setSnow === "function") renderer.setSnow(0);
  if (typeof renderer.setStorm === "function") renderer.setStorm(0);
  const weatherChip = $("weather-chip");
  const weatherIconEl = $("weather-icon");
  const weatherDebug = kindFromParam(params.get("weather"));
  let weatherIconKey = "";
  /** Debug text only under ?weather=; otherwise an icon for real readings only. */
  function showWeather() {
    const debug = !!weatherDebug && weatherState.source === "param";
    if (weatherChip) {
      weatherChip.hidden = !debug;
      weatherChip.textContent = debug ? weatherState.label : "";
    }
    if (!weatherIconEl) return;
    const live = weatherState.source === "open-meteo" || weatherState.source === "nws";
    weatherIconEl.hidden = !live;
    if (!live) return;
    const night = window.__vuSun ? window.__vuSun.elevation < 0 : !!weatherState.night;
    const key = `${weatherState.icon}|${night}|${weatherState.label}`;
    if (key === weatherIconKey) return;
    weatherIconKey = key;
    weatherIconEl.innerHTML = weatherIcon(weatherState.icon, night);
    weatherIconEl.dataset.icon = weatherState.icon;
    weatherIconEl.title = weatherState.label;
    weatherIconEl.setAttribute("aria-label", weatherState.label);
  }
  const weatherFlash = $("weather-flash");
  let thunderUnlocked = false;
  let thunderAudio = null;
  function applyWeather(state) {
    weatherState = state;
    renderer.setWet(state.wet);
    if (typeof renderer.setSnow === "function") renderer.setSnow(state.snow);
    if (typeof renderer.setStorm === "function") renderer.setStorm(state.storm);
    showWeather();
    window.__vuWeather = state;
    window.__vuRain = state.wet > 0.2;
    invalidate();
  }
  startWeather(
    applyWeather,
    params.get("weather") || (params.get("rain") === "1" ? "rain" : null),
  );
  // Thunder only after a user gesture; muted by default.
  const unlockThunder = () => {
    thunderUnlocked = true;
    if (!thunderAudio) {
      try {
        thunderAudio = new Audio("data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA=");
        thunderAudio.volume = 0.35;
      } catch { /* no audio */ }
    }
  };
  window.addEventListener("pointerdown", unlockThunder, { once: true });
  window.__vuFlashStorm = () => {
    if (!weatherFlash || weatherState.storm < 0.5) return;
    weatherFlash.hidden = false;
    requestAnimationFrame(() => { weatherFlash.classList.add("is-on"); });
    setTimeout(() => {
      weatherFlash.classList.remove("is-on");
      weatherFlash.hidden = true;
    }, 120);
    if (thunderUnlocked && thunderAudio) {
      try { thunderAudio.currentTime = 0; thunderAudio.play().catch(() => {}); } catch { /* ignore */ }
    }
  };

  const life = createCampusLife(campusData, rawProps || {}, phone || renderer.quality === "low", heightAt, levels.profile, crossings);
  renderer.setProps(life.fixed);
  let hourNow = 12;
  const simEnabled = true;
  life.setEnabled(true);
  window.__vuSimEnabled = true;
  window.__vuSimMoving = life.movingCount(hourNow);
  let lastSimNow = 0;

  // Instanced trees (non-pickable; routes draw over them).
  if (treeData?.trees) renderer.setTrees(siteTrees(treeData.trees, sites));

  let buildings = readJson(exp, handle, exp.vm_buildings_json) || [];
  let selected = -1;
  let routeFrom = -1;
  let routeTo = -1;
  let hasRoute = false;
  // Go flow: null, or { to, step: "ask" | "locating" | "pick", note }.
  let go = null;
  let routeStart = null;
  let sheetCollapsed = true;

  const search = $("search");
  const list = $("building-list");
  const details = $("details");
  const routeBox = $("route");
  const routeSection = $("route-section");
  const routeEnds = $("route-ends");
  const panel = $("panel");
  const labelsEl = $("labels");
  const sheetToggle = $("sheet-toggle");
  const drawerTab = $("drawer-tab");
  const aboutToggle = $("about-toggle");
  const aboutPanel = $("about-panel");
  // Hidden From/To holders (UI no longer exposes dropdowns).
  const fromSel = document.createElement("select");
  const toSel = document.createElement("select");
  fromSel.hidden = true;
  toSel.hidden = true;
  document.body.append(fromSel, toSel);

  function isPhone() {
    return window.matchMedia("(max-width: 699px), (max-height: 500px)").matches;
  }

  function syncPanelMode() {
    let mode = 1;
    if (isPhone()) mode = sheetCollapsed ? 0 : 2;
    else mode = sheetCollapsed ? 0 : 1;
    if (typeof exp.vm_set_panel_mode === "function") {
      exp.vm_set_panel_mode(handle, mode >>> 0);
    }
    const parked = sheetCollapsed && !isPhone();
    if (parked && panel?.contains(document.activeElement)) drawerTab?.focus({ preventScroll: true });
    panel?.classList.toggle("collapsed", sheetCollapsed);
    if (panel) panel.inert = parked;
    document.body.classList.toggle("drawer-open", !sheetCollapsed);
    camKey = "";
    if (sheetToggle) {
      sheetToggle.setAttribute("aria-expanded", String(!sheetCollapsed));
      const lab = sheetToggle.querySelector(".sheet-label");
      if (lab) lab.textContent = sheetCollapsed ? "Search campus" : "Campus";
    }
    if (drawerTab) {
      drawerTab.setAttribute("aria-expanded", String(!sheetCollapsed));
      drawerTab.title = sheetCollapsed ? "Open campus search and directions" : "Close campus search and directions";
      const caret = drawerTab.querySelector(".drawer-caret");
      if (caret) caret.textContent = sheetCollapsed ? "‹" : "›";
    }
  }

  let wasPhoneLayout = isPhone();
  let meta = null;
  let aboutOpen = false;

  function syncAttrib() {
    const attrib = $("attrib");
    if (!attrib || !meta) return;
    attrib.textContent =
      `${meta.copyright || "© OpenStreetMap contributors"} · ${meta.license || "ODbL"}. ` +
      `Geometry from OpenStreetMap; textures Poly Haven CC0; weather Open-Meteo and the National Weather Service; map logic in Blood.`;
  }

  function syncAbout() {
    if (!aboutPanel || !aboutToggle) return;
    aboutPanel.hidden = !aboutOpen;
    aboutToggle.setAttribute("aria-expanded", String(aboutOpen));
  }

  function syncChrome() {
    wasPhoneLayout = isPhone();
    syncAbout();
  }

  aboutToggle?.addEventListener("click", () => {
    aboutOpen = !aboutOpen;
    syncAbout();
  });
  $("about-close")?.addEventListener("click", () => {
    aboutOpen = false;
    syncAbout();
  });
  drawerTab?.addEventListener("click", () => {
    sheetCollapsed = !sheetCollapsed;
    syncPanelMode();
  });

  function refreshBuildings() {
    buildings = readJson(exp, handle, exp.vm_buildings_json) || [];
    // Route dropdowns keep the full campus list so search filtering cannot clear From/To.
    fillSelect(fromSel, buildings, true);
    fillSelect(toSel, buildings, true);
    renderList();
  }

  function fillSelect(sel, items, allBuildings = false) {
    const prev = sel.value;
    const visible = sortBuildings(
      allBuildings ? items : items.filter((b) => b.match !== false),
    );
    sel.innerHTML = `<option value="-1">—</option>` +
      visible.map((b) =>
        `<option value="${b.i}">${escapeHtml(b.name)}</option>`
      ).join("");
    if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
    else if (prev && prev !== "-1") {
      // Preserve an active endpoint even if the option set briefly changed.
      const keep = items.find((b) => String(b.i) === String(prev));
      if (keep) {
        const opt = document.createElement("option");
        opt.value = String(keep.i);
        opt.textContent = keep.name;
        sel.appendChild(opt);
        sel.value = prev;
      }
    }
  }

  function renderList() {
    list.innerHTML = "";
    for (const b of sortBuildings(buildings)) {
      if (b.match === false) continue;
      const li = document.createElement("button");
      li.type = "button";
      li.className = "b-item" + (b.i === selected ? " active" : "");
      li.textContent = b.name;
      li.addEventListener("click", () => selectBuilding(b.i));
      list.appendChild(li);
    }
  }

  function publishSelectedScreen(vp) {
    if (selected < 0) {
      window.__vuSelectedScreen = null;
      return;
    }
    const b = buildings.find((x) => Number(x.i) === Number(selected));
    const matrix = vp || currentCamera()?.vp;
    const { w, h } = cssSize();
    if (!b || !matrix || b.cx_cm == null || b.cz_cm == null) {
      window.__vuSelectedScreen = null;
      return;
    }
    const y = baseOf(b) + Math.max(8, (b.h_cm || 1000) / 100) * 0.45;
    window.__vuSelectedScreen = projectWorld(
      matrix,
      b.cx_cm / 100,
      y,
      b.cz_cm / 100,
      w,
      h,
    );
  }

  function openSheet() {
    if (sheetCollapsed) {
      sheetCollapsed = false;
      syncPanelMode();
    }
  }

  function closeDrawer() {
    if (sheetCollapsed) return;
    sheetCollapsed = true;
    syncPanelMode();
  }

  // Desktop: a building tapped while a route is active shows its own actions.
  let detailsOverRoute = false;

  function selectBuilding(i) {
    go = null;
    detailsOverRoute = hasRoute && !isPhone();
    openSheet();
    exp.vm_select(handle, i | 0);
    selected = asI32(exp.vm_selected(handle));
    publishCamera();
    updateDetails();
    renderList();
  }

  function deselect() {
    go = null;
    exp.vm_select(handle, -1);
    selected = -1;
    if (list) list.hidden = false;
    if (!hasRoute) {
      sheetCollapsed = true;
      syncPanelMode();
    }
    publishCamera();
    updateDetails();
    renderList();
  }

  /** Test/debug: focus a building by name substring without DOM clicks. */
  window.__vuSelectByName = (name) => {
    const n = String(name || "").toLowerCase();
    if (!n || n === "__none__" || n === "___none___") {
      // Clear selection (hero screenshots need materials without amber wash).
      if (typeof exp.vm_select === "function") exp.vm_select(handle, -1);
      selected = -1;
      go = null;
      publishCamera();
      renderList();
      syncPanelOrder();
      return true;
    }
    const b = buildings.find((x) => String(x.name || "").toLowerCase().includes(n));
    if (!b) return false;
    selectBuilding(b.i);
    return true;
  };

  /** Test/debug: set a walking route by building-name substrings. */
  window.__vuRouteByName = (fromName, toName) => {
    const match = (q) => {
      const n = String(q || "").toLowerCase();
      return buildings.find((x) => String(x.name || "").toLowerCase().includes(n));
    };
    const a = match(fromName);
    const b = match(toName);
    if (!a || !b) return false;
    go = null;
    routeStart = null;
    fromSel.value = String(a.i);
    toSel.value = String(b.i);
    maybeRoute();
    return !!(window.__vuRoute && window.__vuRoute.pts && window.__vuRoute.pts.length);
  };

  /** Test/debug: set orbit camera pose (target xz, yaw, pitch, distance). */
  window.__vuCameraPose = (tx, tz, yaw, pitch, distance) => {
    if (typeof exp.vm_camera_pose !== "function") return false;
    // Cancel inertia / focus tweens so the pose sticks for the next pick/deselect.
    camAnim = null;
    orbitInertia.active = false;
    const ok = !!exp.vm_camera_pose(handle, tx, tz, yaw, pitch, distance);
    publishCamera();
    return ok;
  };
  window.__vuCameraLook = (tx, ty, tz, yaw, pitch, distance) => {
    if (typeof exp.vm_camera_look !== "function") return false;
    camAnim = null;
    orbitInertia.active = false;
    const ok = !!exp.vm_camera_look(handle, tx, ty, tz, yaw, pitch, distance);
    publishCamera();
    return ok;
  };

  function syncPanelOrder() {
    const scroll = document.querySelector(".panel-scroll");
    const routeSection = $("route-section");
    const listEl = $("building-list");
    const panel = $("panel");
    if (!scroll || !routeSection || !details || !listEl) return;
    panel?.classList.toggle("has-selection", selected >= 0 && !hasRoute);
    panel?.classList.toggle("has-route", hasRoute);
    // No route + selection: details first so phone sheet shows them above the fold.
    // Active route: directions first; details stay collapsed.
    // Prepending keeps nodes added by areas.js last; CSS orders those.
    if (hasRoute && detailsOverRoute && selected >= 0) {
      scroll.prepend(details, routeSection, listEl);
      details.classList.remove("collapsed");
    } else if (hasRoute) {
      scroll.prepend(routeSection, listEl, details);
      details.classList.add("collapsed");
    } else if (selected >= 0) {
      scroll.prepend(details, routeSection, listEl);
      details.classList.remove("collapsed");
    } else {
      scroll.prepend(listEl, routeSection, details);
      details.classList.remove("collapsed");
    }
  }

  function sourceLink(url, label) {
    return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label || sourceDomain(url))}</a>`;
  }

  function updateDetails() {
    const info = readJson(exp, handle, exp.vm_selected_json);
    panel?.classList.toggle("is-going", !!go);
    if (!info) {
      details.innerHTML = `<p class="muted">Tap a building for details.</p>`;
      syncPanelOrder();
      return;
    }
    if (go) {
      renderGo(info);
      syncPanelOrder();
      return;
    }
    const extra = buildingInfo?.[String(info.id)] || {};
    const seen = new Set();
    const sources = [...(extra.sources || []), ...(info.sources || [])]
      .filter((s) => s && !/^OpenStreetMap\b/i.test(s) && !/^way\//i.test(s))
      .filter((s) => {
        const key = /^https?:\/\//i.test(s) ? sourceDomain(s) : s;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((s) => `<li>${/^https?:\/\//i.test(s) ? sourceLink(s) : escapeHtml(s)}</li>`)
      .join("");
    const kind = extra.kind || info.category || "";
    const summary = extra.summary || info.desc || info.inside || "";
    // Only sourced years are shown.
    const year = extra.year && /^https?:\/\//i.test(extra.year_source || "")
      ? `<p class="detail-year" id="detail-year">${escapeHtml(extra.year_label || "Built")} ${escapeHtml(extra.year)} · ${sourceLink(extra.year_source)}</p>`
      : "";
    details.innerHTML = `
      <div class="detail-head">
        <div>
          <h2 id="title">${escapeHtml(info.name)}</h2>
          ${kind ? `<p class="meta" id="detail-kind">${escapeHtml(kind)}</p>` : ""}
        </div>
        <button type="button" id="close-details" class="icon-btn" aria-label="Close building details" title="Close">×</button>
      </div>
      ${summary ? `<p id="detail-summary">${escapeHtml(summary)}</p>` : ""}
      ${year}
      <div class="detail-actions">
        <button type="button" id="use-to" class="primary">Route to here</button>
        <button type="button" id="use-from">Route from here</button>
      </div>
      ${sources ? `<ul class="sources">${sources}</ul>` : ""}`;
    syncPanelOrder();
    // Selection replaces the building list with details + route actions.
    if (list) list.hidden = true;
    $("close-details").addEventListener("click", () => {
      if (list) list.hidden = false;
      deselect();
    });
    $("use-from")?.addEventListener("click", () => {
      routeStart = null;
      fromSel.value = String(info.i);
      // If destination already chosen, route immediately; else ask for the other end.
      if (Number(toSel.value) >= 0 && Number(toSel.value) !== info.i) {
        go = null;
        maybeRoute();
      } else {
        go = { to: -1, step: "ask", note: "", fromFixed: info.i };
        updateDetails();
      }
    });
    $("use-to")?.addEventListener("click", () => {
      toSel.value = String(info.i);
      if (Number(fromSel.value) >= 0 && Number(fromSel.value) !== info.i) {
        go = null;
        routeStart = null;
        maybeRoute();
      } else if (routeStart) {
        go = null;
        maybeRoute();
      } else {
        go = { to: info.i, step: "ask", note: "" };
        updateDetails();
      }
    });
    if (!hasRoute || detailsOverRoute) {
      requestAnimationFrame(() => {
        const scroll = document.querySelector(".panel-scroll");
        if (scroll) scroll.scrollTop = 0;
        if (isPhone()) details.scrollIntoView({ block: "start", behavior: "auto" });
      });
    }
  }

  // --- Go: choose a start, then route to the selected building ---
  function renderGo(info) {
    const picking = go.step === "pick";
    const fromFixed = go.fromFixed != null && go.fromFixed >= 0;
    const heading = fromFixed ? "Where to?" : "Where are you?";
    const meta = fromFixed
      ? `Walking from ${escapeHtml(footprints[go.fromFixed]?.name || "here")}`
      : `Walking to ${escapeHtml(info.name)}`;
    details.innerHTML = `
      <div class="detail-head">
        <div>
          <h2 id="title">${heading}</h2>
          <p class="meta">${meta}</p>
        </div>
        <button type="button" id="go-back" class="icon-btn" aria-label="Cancel directions" title="Cancel">×</button>
      </div>
      ${go.note ? `<p class="go-note" id="go-note" role="status">${escapeHtml(go.note)}</p>` : ""}
      ${picking ? `
        <label class="field"><span>Search for a building, or tap one or any spot on the map</span>
          <input id="go-search" type="search" placeholder="${fromFixed ? "Destination" : "Start building"}" autocomplete="off" /></label>
        <div id="go-results" class="go-results"></div>` : `
        <div class="detail-actions go-choices">
          <button type="button" id="go-locate" class="primary" ${go.step === "locating" ? "disabled" : ""}>${go.step === "locating" ? "Finding you…" : "Use my location"}</button>
          <button type="button" id="go-pick">Pick a building or spot</button>
        </div>`}`;
    $("go-back").addEventListener("click", cancelGo);
    $("go-locate")?.addEventListener("click", locateStart);
    $("go-pick")?.addEventListener("click", () => startPicking(""));
    const input = $("go-search");
    if (input) {
      const fill = () => {
        const q = input.value.trim().toLowerCase();
        const box = $("go-results");
        box.innerHTML = "";
        const exclude = fromFixed ? go.fromFixed : go.to;
        const hits = sortBuildings(buildings)
          .filter((b) => b.i !== exclude && `${b.name}; ${footprints[b.i]?.aliases || ""}`.toLowerCase().includes(q))
          .slice(0, 6);
        if (!hits.length) box.innerHTML = `<p class="muted">No building matches. Tap a spot on the map.</p>`;
        for (const b of hits) {
          const el = document.createElement("button");
          el.type = "button";
          el.className = "b-item";
          el.textContent = b.name;
          el.addEventListener("click", () => goFromBuilding(b.i));
          box.appendChild(el);
        }
      };
      input.addEventListener("input", fill);
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") $("go-results").querySelector("button")?.click();
      });
      fill();
      if (!isPhone()) input.focus({ preventScroll: true });
    }
    const scroll = document.querySelector(".panel-scroll");
    if (scroll) scroll.scrollTop = 0;
  }

  function cancelGo() {
    go = null;
    updateDetails();
  }

  function startPicking(note) {
    go = { ...go, step: "pick", note };
    updateDetails();
  }

  function locateStart() {
    const ask = (go = { ...go, step: "locating", note: "" });
    updateDetails();
    const fail = (note) => { if (go === ask) startPicking(note); };
    if (!navigator.geolocation) {
      fail("Location isn't available here. Pick where you're starting.");
      return;
    }
    navigator.geolocation.getCurrentPosition((pos) => {
      if (go !== ask) return;
      const { x, z } = geoToWorld(campusData.meta, pos.coords.latitude, pos.coords.longitude);
      if (!isOnCampus(footprints, x, z)) {
        fail("You seem to be off campus. Pick where you're starting.");
        return;
      }
      goFromPoint(x, z, "My location");
    }, (err) => {
      fail(err?.code === 1
        ? "Location permission was denied. Pick where you're starting."
        : "Couldn't get your location. Pick where you're starting.");
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 });
  }

  function goFromBuilding(i) {
    if (go.fromFixed != null && go.fromFixed >= 0) {
      if (i === go.fromFixed) {
        startPicking("That's your start. Pick a different destination.");
        return;
      }
      const from = go.fromFixed;
      go = null;
      routeStart = null;
      fromSel.value = String(from);
      toSel.value = String(i);
      maybeRoute();
      return;
    }
    if (i === go.to) {
      startPicking("That's your destination. Pick a different start.");
      return;
    }
    const to = go.to;
    go = null;
    routeStart = null;
    fromSel.value = String(i);
    toSel.value = String(to);
    maybeRoute();
  }

  function goFromPoint(x, z, label) {
    if (go.fromFixed != null && go.fromFixed >= 0) {
      // Point as destination: route from the fixed building to a snap near the point
      // by temporarily selecting a nearby building is not available — use building pick.
      startPicking("Tap a building for the destination, or search by name.");
      return;
    }
    const to = go.to;
    openSheet();
    const rc = asI32(exp.vm_route_from_point(handle, x, z, to));
    if (rc <= 0) {
      startPicking("No path near that spot. Pick somewhere closer to campus.");
      return;
    }
    go = null;
    routeStart = { x, z, label };
    fromSel.value = "-1";
    toSel.value = String(to);
    maybeRoute();
  }

  function syncRouteIdle() {
    const section = $("route-section");
    if (!section) return;
    section.classList.toggle("idle", !hasRoute);
  }

  function scrollRouteIntoView() {
    const scroll = document.querySelector(".panel-scroll");
    if (scroll) scroll.scrollTop = 0;
  }

  function clearRoute() {
    routeStart = null;
    fromSel.value = "-1";
    toSel.value = "-1";
    maybeRoute();
  }

  function maybeRoute() {
    detailsOverRoute = false;
    routeFrom = Number(fromSel.value);
    routeTo = Number(toSel.value);
    if (routeFrom >= 0) routeStart = null;
    if ((routeFrom < 0 && !routeStart) || routeTo < 0 || routeFrom === routeTo) {
      exp.vm_clear_route(handle);
      renderer.setRoute(new Float32Array());
      invalidate();
      routeBox.innerHTML = "";
      hasRoute = false;
      window.__vuRoute = null;
      if (routeSection) routeSection.hidden = true;
      if (routeEnds) routeEnds.textContent = "";
      syncRouteIdle();
      updateDetails();
      return;
    }
    go = null;
    openSheet();
    const rc = asI32(routeStart
      ? exp.vm_route_from_point(handle, routeStart.x, routeStart.z, routeTo)
      : exp.vm_route(handle, routeFrom, routeTo));
    const pts = rc > 0 ? readRoutePoints(exp, handle) : [];
    renderer.setRoute(routeRibbon(pts, heightAt, levels.profile));
    invalidate();
    const info = readRouteInfo(exp, handle);
    const steps = readJson(exp, handle, exp.vm_route_steps_json) || [];
    if (rc > 0 && info?.active) {
      // Destination stays selected; do not re-call vm_select (that would undo route fit).
      selected = asI32(exp.vm_selected(handle));
      if (selected < 0) selected = routeTo;
      hasRoute = true;
      if (list) list.hidden = true;
      if (routeSection) routeSection.hidden = false;
      syncRouteIdle();
      renderList();
      const fromName = routeStart ? routeStart.label : footprints[routeFrom]?.name || "";
      if (routeEnds) {
        routeEnds.textContent = `${fromName} → ${footprints[routeTo]?.name || ""}`;
      }      const toName = footprints[routeTo]?.name || "";
      window.__vuRoute = { from: fromName, to: toName, distanceM: info.distanceM, minutes: info.minutes, pts };
      routeBox.innerHTML = `
        <div class="detail-head">
          <div>
            <h3>Walking route</h3>
            <p class="route-summary" id="route-summary">${formatRoute(info.distanceM).text}</p>
            <p class="muted">${escapeHtml(fromName)} → ${escapeHtml(toName)}</p>
          </div>
          <button type="button" id="route-clear" class="ghost">Clear</button>
        </div>
        <ol>${steps.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ol>`;
      $("route-clear").addEventListener("click", clearRoute);
      updateDetails();
      requestAnimationFrame(() => scrollRouteIntoView());
      publishCamera();
    } else {
      hasRoute = false;
      window.__vuRoute = null;
      syncRouteIdle();
      routeBox.innerHTML = `<p class="muted">No walking path found between those buildings.</p>`;
      updateDetails();
    }
  }

  function updateLabels(vp) {
    if (!labelsEl || !vp) return;
    const { w, h } = cssSize();
    const camDist = Number(window.__vuCamDist) || 480;
    const budget = labelBudget(camDist);
    const selectedId = window.__vuSelectedId;
    const candidates = [];
    const origin = canvas.getBoundingClientRect();
    const sheet = isPhone() && !panel?.classList.contains("collapsed") ? panel.getBoundingClientRect() : null;
    const blocked = [$("tod-control"), $("sim-control"), document.querySelector(".brand")]
      .filter(Boolean).map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0);
    for (const b of buildings) {
      if (!b?.name || b.cx_cm == null || b.cz_cm == null) continue;
      const x = b.cx_cm / 100;
      const z = b.cz_cm / 100;
      const y = baseOf(b) + Math.max(8, (b.h_cm || 1000) / 100) + 3.5;
      const p = projectWorld(vp, x, y, z, w, h);
      if (!p) continue;
      // Cull labels that sit under the phone sheet, which docks at the side in landscape.
      if (sheet) {
        if (sheet.width > w * 0.6 ? p.y + origin.top > sheet.top - 8 : p.x + origin.left > sheet.left - 8) continue;
      }
      const text = shortLabel(b.name);
      const isSelected = selectedId != null && selectedId >= 0 && b.i === selectedId;
      const sx = p.x + origin.left, sy = p.y + origin.top;
      if (!isSelected && blocked.some((r) => sx > r.left - 40 && sx < r.right + 40 && sy > r.top - 4 && sy < r.bottom + 20)) continue;
      candidates.push({
        text,
        full: b.name,
        x: p.x,
        y: p.y,
        w: Math.min(text.length * 6.6 + 14, isPhone() ? 110 : 140),
        h: isPhone() ? 15 : 17,
        priority: isSelected ? -1 : labelPriority(b.name),
        selected: isSelected,
      });
    }
    candidates.sort((a, b) => a.priority - b.priority || a.full.localeCompare(b.full));
    const kept = [];
    for (const c of candidates) {
      if (!c.selected && kept.length >= budget) continue;
      if (!c.selected && kept.some((k) => labelsOverlap(c, k))) continue;
      kept.push(c);
    }
    // Selected always wins: if dropped by sheet cull, still try to keep a marker.
    labelsEl.innerHTML = kept.map((c) =>
      `<span class="map-label${c.selected ? " is-selected" : ""}" title="${escapeHtml(c.full)}" style="left:${c.x.toFixed(1)}px;top:${c.y.toFixed(1)}px">${escapeHtml(c.text)}</span>`
    ).join("");
  }

  search.addEventListener("input", () => {
    callSetSearch(exp, handle, search.value.trim());
    callSetCategory(exp, handle, "All");
    refreshBuildings();
  });
  fromSel.addEventListener("change", maybeRoute);
  toSel.addEventListener("change", maybeRoute);
  $("clear-route")?.addEventListener("click", clearRoute);
  let swipedAt = -1e9;
  sheetToggle?.addEventListener("click", () => {
    if (performance.now() - swipedAt < 400) return;
    sheetCollapsed = !sheetCollapsed;
    syncPanelMode();
  });
  search.addEventListener("focus", () => { sheetCollapsed = false; syncPanelMode(); });

  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!isPhone()) {
      if (aboutOpen) { aboutOpen = false; syncAbout(); return; }
      if (selected >= 0 || go) deselect();
      closeDrawer();
      return;
    }
    if (go) cancelGo();
    else if (selected >= 0) deselect();
  });

  // Swipe the sheet down by its handle, or by its body when scrolled to the top.
  let swipe = null;
  const sheetScroll = document.querySelector(".panel-scroll");
  function swipeStart(x, y, target) {
    swipe = null;
    if (!isPhone() || target.closest?.("input, select")) return;
    const onHandle = !!target.closest?.("#sheet-toggle");
    if (!onHandle && (sheetCollapsed || sheetScroll.scrollTop > 0)) return;
    swipe = { x, y, onHandle, dy: 0 };
  }
  function swipeMove(x, y) {
    if (!swipe) return false;
    swipe.dy = y - swipe.y;
    if (Math.abs(x - swipe.x) > Math.max(30, Math.abs(swipe.dy))) { swipeEnd(true); return false; }
    if (swipe.dy < -10 && !swipe.onHandle) { swipeEnd(true); return false; }
    if (!sheetCollapsed) panel.style.translate = swipe.dy > 0 ? `0 ${swipe.dy}px` : "";
    return swipe.dy > 6;
  }
  function swipeEnd(cancelled) {
    if (!swipe) return;
    const { dy } = swipe;
    swipe = null;
    panel.style.translate = "";
    if (cancelled || Math.abs(dy) < 50) return;
    swipedAt = performance.now();
    if (dy > 0 && !sheetCollapsed) {
      sheetCollapsed = true;
      syncPanelMode();
      if (selected >= 0) deselect();
    } else if (dy < 0) {
      openSheet();
    }
  }
  panel.addEventListener("touchstart", (e) => {
    if (e.touches.length === 1) swipeStart(e.touches[0].clientX, e.touches[0].clientY, e.target);
    else swipeEnd(true);
  }, { passive: true });
  panel.addEventListener("touchmove", (e) => {
    if (swipeMove(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault();
  }, { passive: false });
  panel.addEventListener("touchend", () => swipeEnd(false));
  panel.addEventListener("touchcancel", () => swipeEnd(true));
  sheetToggle?.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse") return;
    swipeStart(e.clientX, e.clientY, e.target);
    try { sheetToggle.setPointerCapture(e.pointerId); } catch { /* synthetic event */ }
  });
  sheetToggle?.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") swipeMove(e.clientX, e.clientY); });
  sheetToggle?.addEventListener("pointerup", (e) => { if (e.pointerType === "mouse") swipeEnd(false); });

  function cssSize() {
    // Canvas CSS size tracks the layout viewport (stage is full-bleed). Prefer the
    // element's box so labels/picking stay aligned; raw DPR is uncapped so HiDPI
    // and 4K desktops get a native backing store.
    const rect = canvas.getBoundingClientRect();
    const vv = window.visualViewport;
    const w = rect.width || vv?.width || window.innerWidth || 1;
    const h = rect.height || vv?.height || window.innerHeight || 1;
    return { w, h, dpr: window.devicePixelRatio || 1 };
  }

  let lastSize = {};
  function syncViewport() {
    const { w, h, dpr } = cssSize();
    if (iosScale) renderer.setRenderScale({ iosScaleFactor: iosScale.factor() });
    if (w !== lastSize.w || h !== lastSize.h || dpr !== lastSize.dpr) {
      lastSize = { w, h, dpr };
      invalidate();
    }
    renderer.resize(w, h, dpr);
    window.__vuRenderScale = renderer.renderScale;
    window.__vuCanvasSize = { cssW: w, cssH: h, dpr, width: canvas.width, height: canvas.height };
    exp.vm_set_viewport(handle, w, h);
  }

  function pointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  // Mouse: left-drag pans, right-drag orbits.
  // Touch: one-finger orbits (with inertia); tap focuses; two-finger pinch/twist/pan.
  const taps = createTapTracker();
  const fingers = new Set();
  let twoFinger = null; // active two-finger gesture state
  // Root cause of weak two-finger pan (fix7): pinch/twist ran on every tiny
  // finger jitter (|dDist|>0.4, |dAng|>0.002) and the pan gate required both a
  // 12 px dead zone and !(pinching||twisting), so parallel slides rarely pan.
  // Also pan used Blood's approximate camera_pan scale, not 1:1 ground lock.
  const ORBIT_MIN_PITCH = 0.12;
  const ORBIT_MAX_PITCH = 1.45;
  let orbitVel = { x: 0, y: 0, t: 0 }; // px/ms EMA while one-finger dragging

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  function getOrbitPose() {
    const cam = currentCamera();
    if (!cam?.eye || !cam?.target) return null;
    const dx = cam.eye[0] - cam.target[0];
    const dy = cam.eye[1] - cam.target[1];
    const dz = cam.eye[2] - cam.target[2];
    const distance = Math.hypot(dx, dy, dz) || Number(exp.vm_camera_distance(handle)) || 480;
    const pitch = Math.asin(Math.min(1, Math.max(-1, dy / distance)));
    const yaw = Math.atan2(dx, dz);
    return { tx: cam.target[0], tz: cam.target[2], yaw, pitch, distance };
  }

  function setOrbitPose(p) {
    if (!p || typeof exp.vm_camera_pose !== "function") return;
    const pitch = Math.min(ORBIT_MAX_PITCH, Math.max(ORBIT_MIN_PITCH, p.pitch));
    exp.vm_camera_pose(handle, p.tx, p.tz, p.yaw, pitch, p.distance);
  }

  function easeOutCubic(t) {
    const u = 1 - Math.min(1, Math.max(0, t));
    return 1 - u * u * u;
  }

  function lerpPose(a, b, t) {
    let dyaw = b.yaw - a.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    return {
      tx: a.tx + (b.tx - a.tx) * t,
      tz: a.tz + (b.tz - a.tz) * t,
      yaw: a.yaw + dyaw * t,
      pitch: a.pitch + (b.pitch - a.pitch) * t,
      distance: a.distance + (b.distance - a.distance) * t,
    };
  }

  function startCamAnim(from, to, dur = 400) {
    if (!from || !to) return;
    camAnim = { t0: performance.now(), dur, from, to };
    orbitInertia.active = false;
    dirty = true;
  }

  function applyOrbitPixels(dx, dy) {
    const p = getOrbitPose();
    if (!p) return;
    p.yaw -= dx * 0.005;
    p.pitch += dy * 0.004;
    setOrbitPose(p);
  }

  function tickCameraMotion(now, dt) {
    let moving = false;
    if (camAnim) {
      const u = easeOutCubic((now - camAnim.t0) / camAnim.dur);
      setOrbitPose(lerpPose(camAnim.from, camAnim.to, u));
      if (u >= 1) camAnim = null;
      else moving = true;
    }
    if (orbitInertia.active) {
      const step = Math.min(0.05, Math.max(0.001, dt));
      const frames = step * 60;
      applyOrbitPixels(orbitInertia.vx * frames, orbitInertia.vy * frames);
      const damp = Math.pow(0.90, frames);
      orbitInertia.vx *= damp;
      orbitInertia.vy *= damp;
      if (Math.hypot(orbitInertia.vx, orbitInertia.vy) < 0.15) orbitInertia.active = false;
      else moving = true;
    }
    if (moving) {
      dirty = true;
      publishCamera();
    }
    return moving;
  }
  window.__vuTickCameraMotion = tickCameraMotion;
  window.__vuOrbitPose = getOrbitPose;
  window.__vuGroundHit = (sx, sy) => {
    const { w, h } = cssSize();
    return groundHit(currentCamera(), sx, sy, w, h, heightAt);
  };

  function focusGroundAnimated(gx, gz) {
    const from = getOrbitPose();
    if (!from) return;
    startCamAnim(from, { ...from, tx: gx, tz: gz }, 400);
  }

  function selectBuildingAnimated(i) {
    const from = getOrbitPose();
    go = null;
    detailsOverRoute = hasRoute && !isPhone();
    openSheet();
    exp.vm_select(handle, i | 0);
    selected = asI32(exp.vm_selected(handle));
    const to = getOrbitPose();
    if (from && to) {
      setOrbitPose(from);
      startCamAnim(from, to, 400);
    }
    publishCamera();
    updateDetails();
    renderList();
  }

  function handleTap(p) {
    const q = areaLens.pick(p, cssSize()), hit = asI32(exp.vm_pick(handle, q.x, q.y));
    if (go?.step === "pick") {
      if (hit >= 0) { goFromBuilding(hit); return; }
      const { w, h } = cssSize();
      const g = groundHit(currentCamera(), p.x, p.y, w, h, heightAt);
      if (g) goFromPoint(g.x, g.z, "Chosen spot");
      return;
    }
    if (hit >= 0) { selectBuildingAnimated(hit); return; }
    const { w, h } = cssSize();
    const g = groundHit(currentCamera(), p.x, p.y, w, h, heightAt);
    if (selected >= 0) deselect();
    if (!isPhone()) closeDrawer();
    if (g) focusGroundAnimated(g.x, g.z);
  }

  canvas.addEventListener("pointerdown", (e) => {
    const touch = e.pointerType !== "mouse";
    const p = pointerPos(e);
    orbitInertia.active = false;
    camAnim = null;
    if (touch) {
      if (e.isPrimary && !twoFinger) { fingers.clear(); taps.cancel(); }
      fingers.add(e.pointerId);
    } else {
      taps.cancel();
    }
    if (twoFinger || fingers.size > 1) { taps.spoil(); return; }
    taps.down(e.pointerId, p.x, p.y, e.timeStamp, { touch });
    if ((e.buttons & 2) !== 0 || (e.buttons & 4) !== 0) taps.spoil();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic event */ }
    orbitVel = { x: 0, y: 0, t: e.timeStamp || performance.now() };
    // mods: bit0 = pan (pinch), bit1 = force orbit (touch one-finger).
    let mods = 0;
    if (touch) mods = 2;
    else if (e.shiftKey) mods = 1;
    exp.vm_pointer(handle, 0, p.x, p.y, e.buttons >>> 0, mods);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!taps.owns(e.pointerId) || twoFinger) return;
    const p = pointerPos(e);
    taps.move(e.pointerId, p.x, p.y);
    const touch = e.pointerType !== "mouse";
    const now = e.timeStamp || performance.now();
    const dt = Math.max(1, now - (orbitVel.t || now));
    if (touch && orbitVel.t) {
      // Blood last_x/y track deltas; recover approx dx/dy from velocity EMA seed.
      const dx = (p.x - (orbitVel._x ?? p.x));
      const dy = (p.y - (orbitVel._y ?? p.y));
      const alpha = 0.4;
      orbitVel.x = alpha * (dx / dt) + (1 - alpha) * orbitVel.x;
      orbitVel.y = alpha * (dy / dt) + (1 - alpha) * orbitVel.y;
    }
    orbitVel.t = now;
    orbitVel._x = p.x;
    orbitVel._y = p.y;
    let mods = 0;
    if (touch) mods = 2;
    else if (e.shiftKey) mods = 1;
    exp.vm_pointer(handle, 1, p.x, p.y, e.buttons >>> 0, mods);
    publishCamera();
  });
  canvas.addEventListener("pointerup", (e) => {
    fingers.delete(e.pointerId);
    if (!taps.owns(e.pointerId)) return;
    const p = pointerPos(e);
    const touch = e.pointerType !== "mouse";
    const isTap = taps.up(e.pointerId, p.x, p.y, e.timeStamp);
    if (!twoFinger) exp.vm_pointer(handle, 5, p.x, p.y, 0, 0);
    if (isTap && !twoFinger && fingers.size === 0) {
      handleTap(p);
    } else if (touch && !twoFinger && fingers.size === 0) {
      // One-finger drag release → smooth orbit inertia.
      const speed = Math.hypot(orbitVel.x, orbitVel.y);
      if (speed > 0.05) {
        orbitInertia.vx = orbitVel.x * 16;
        orbitInertia.vy = orbitVel.y * 16;
        orbitInertia.active = true;
        dirty = true;
      }
    }
    publishCamera();
  });
  canvas.addEventListener("pointercancel", (e) => {
    fingers.delete(e.pointerId);
    if (!taps.owns(e.pointerId)) return;
    taps.cancel();
    if (!twoFinger) exp.vm_pointer(handle, 5, 0, 0, 0, 0);
    orbitInertia.active = false;
  });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    taps.spoil();
    camAnim = null;
    orbitInertia.active = false;
    exp.vm_pointer(handle, 3, 0, e.deltaY, 0, 0);
    publishCamera();
  }, { passive: false });

  function touchPair(touches) {
    const rect = canvas.getBoundingClientRect();
    const a = touches[0];
    const b = touches[1];
    const ax = a.clientX - rect.left, ay = a.clientY - rect.top;
    const bx = b.clientX - rect.left, by = b.clientY - rect.top;
    return {
      ax, ay, bx, by,
      x: (ax + bx) * 0.5,
      y: (ay + by) * 0.5,
      dist: Math.hypot(ax - bx, ay - by),
      angle: Math.atan2(by - ay, bx - ax),
    };
  }

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  /** Keep the world point under the two-finger midpoint fixed under the midpoint. */
  function panTwoFingerGround(m) {
    const { w, h } = cssSize();
    const cam = currentCamera();
    if (!cam) return;
    const hit = groundHit(cam, m.x, m.y, w, h, heightAt);
    if (!hit) return;
    if (!twoFinger.grab) {
      twoFinger.grab = hit;
      return;
    }
    const p = getOrbitPose();
    if (!p) return;
    p.tx += twoFinger.grab.x - hit.x;
    p.tz += twoFinger.grab.z - hit.z;
    setOrbitPose(p);
  }

  canvas.addEventListener("touchstart", (e) => {
    if (e.touches.length > 1) taps.spoil();
    if (e.touches.length === 2) {
      camAnim = null;
      orbitInertia.active = false;
      // Cancel any one-finger Blood drag before starting the two-finger gesture.
      exp.vm_pointer(handle, 5, 0, 0, 0, 0);
      const m = touchPair(e.touches);
      twoFinger = {
        start: m,
        last: m,
        mode: null, // "pan" | "pinch" | "twist" once locked
        grab: null,
      };
    }
  }, { passive: true });

  canvas.addEventListener("touchmove", (e) => {
    if (e.touches.length !== 2 || !twoFinger) return;
    taps.spoil();
    const m = touchPair(e.touches);
    const last = twoFinger.last;
    const start = twoFinger.start;
    const dDist = m.dist - last.dist;
    const dAng = wrapAngle(m.angle - last.angle);
    const midFromStart = Math.hypot(m.x - start.x, m.y - start.y);
    const scaleFromStart = Math.abs(m.dist - start.dist) / Math.max(start.dist, 1);
    const angFromStart = Math.abs(wrapAngle(m.angle - start.angle));

    // Finger deltas: parallel slide has a high positive dot product.
    const da = { x: m.ax - last.ax, y: m.ay - last.ay };
    const db = { x: m.bx - last.bx, y: m.by - last.by };
    const la = Math.hypot(da.x, da.y), lb = Math.hypot(db.x, db.y);
    const dot = (la > 0.5 && lb > 0.5) ? (da.x * db.x + da.y * db.y) / (la * lb) : 0;
    const midStep = Math.hypot(m.x - last.x, m.y - last.y);
    const scaleStep = Math.abs(dDist) / Math.max(last.dist, 1);

    if (!twoFinger.mode) {
      // Lock the first clear intent. Prefer pan for mostly-parallel slides so
      // micro jitter cannot steal the gesture into pinch/twist.
      const wantPan = (midFromStart >= 6 && (dot > 0.55 || (midStep > 2 && scaleStep < 0.012 && Math.abs(dAng) < 0.02)))
        || (midFromStart >= 14 && scaleFromStart < 0.03 && angFromStart < 0.05);
      if (wantPan) {
        twoFinger.mode = "pan";
        // Seed grab at the original midpoint so the whole slide stays 1:1.
        const { w, h } = cssSize();
        twoFinger.grab = groundHit(currentCamera(), start.x, start.y, w, h, heightAt);
        panTwoFingerGround(m);
      } else if (scaleFromStart > 0.045 && Math.abs(m.dist - start.dist) > midFromStart * 0.4) {
        twoFinger.mode = "pinch";
      } else if (angFromStart > 0.07 && angFromStart * 70 > midFromStart) {
        twoFinger.mode = "twist";
      }
    }

    if (twoFinger.mode === "pan") {
      panTwoFingerGround(m);
    } else if (twoFinger.mode === "pinch") {
      if (Math.abs(dDist) > 0.2) exp.vm_pointer(handle, 3, 0, -dDist * 2.2, 0, 0);
    } else if (twoFinger.mode === "twist") {
      if (Math.abs(dAng) > 0.001) {
        const p = getOrbitPose();
        if (p) {
          p.yaw -= dAng;
          setOrbitPose(p);
        }
      }
    } else {
      // Unlocked: allow a clear pinch to start zooming without waiting forever,
      // but do not twist or pan from noise.
      if (scaleFromStart > 0.03 && Math.abs(dDist) > 0.8) {
        exp.vm_pointer(handle, 3, 0, -dDist * 2.2, 0, 0);
      }
    }

    twoFinger.last = m;
    publishCamera();
  }, { passive: true });

  function endTwoFinger(e) {
    if (!twoFinger) return;
    if (e.touches.length >= 2) return;
    twoFinger = null;
    publishCamera();
  }
  canvas.addEventListener("touchend", endTwoFinger);
  canvas.addEventListener("touchcancel", endTwoFinger);

  function onLayoutChange() {
    syncViewport();
    syncPanelMode();
    syncChrome();
    syncAttrib();
  }
  window.addEventListener("resize", onLayoutChange);
  window.addEventListener("orientationchange", onLayoutChange);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", onLayoutChange);
    window.visualViewport.addEventListener("scroll", () => syncViewport());
  }
  // Catch moving a window onto a monitor with a different DPR.
  let dprMql = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
  const onDprChange = () => {
    dprMql.removeEventListener("change", onDprChange);
    dprMql = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    dprMql.addEventListener("change", onDprChange);
    onLayoutChange();
  };
  dprMql.addEventListener("change", onDprChange);
  syncViewport();
  syncPanelMode();
  syncChrome();
  syncRouteIdle();
  refreshBuildings();
  updateDetails();

  meta = readJson(exp, handle, exp.vm_meta_json);
  syncAttrib();
  status("");

  // --- Villanova time-of-day (America/New_York). Always live unless ?time= test param. ---
  const todClock = $("tod-clock");
  let liveTime = true;
  let scrubMinutes = nyParts().hour * 60 + nyParts().minute;
  let dateOverride = null;
  const urlParams = new URL(location.href).searchParams;
  const urlTime = parseTimeParam(urlParams.get("time"));
  const urlDate = String(urlParams.get("date") || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(urlDate)) {
    const [yy, mm, dd] = urlDate.split("-").map(Number);
    dateOverride = { year: yy, month: mm, day: dd };
  }
  if (urlTime != null) {
    liveTime = false;
    scrubMinutes = urlTime;
  }
  let lastScrubSynced = scrubMinutes;

  function currentNyCivil() {
    if (liveTime) return nyParts();
    const today = dateOverride || nyParts();
    return {
      year: today.year,
      month: today.month,
      day: today.day,
      hour: Math.floor(scrubMinutes / 60),
      minute: scrubMinutes % 60,
      second: 0,
    };
  }

  let lastMinuteKey = "";
  function syncSunLighting() {
    const civil = currentNyCivil();
    const utc = nyWallToUtcDate(
      civil.year, civil.month, civil.day, civil.hour, civil.minute, civil.second,
    );
    const sun = readSunPosition(
      exp, handle,
      utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate(),
      utc.getUTCHours(), utc.getUTCMinutes(), utc.getUTCSeconds(),
    );
    hourNow = civil.hour + civil.minute / 60;
    life.setWeekday(new Date(Date.UTC(civil.year, civil.month - 1, civil.day)).getUTCDay());
    const minuteKey = `${civil.day}|${scrubMinutes}|${civil.hour}|${civil.minute}`;
    if (minuteKey !== lastMinuteKey) {
      lastMinuteKey = minuteKey;
      window.__vuSimMoving = life.movingCount(hourNow);
    }
    let lighting = null;
    if (sun) {
      lighting = renderer.setSun({ dir: sun.dir, elevation: sun.elevation });
      window.__vuSun = {
        azimuth: sun.azimuth, elevation: sun.elevation, dir: sun.dir,
        ny: `${formatHm(civil.hour * 60 + civil.minute)}`, live: liveTime,
      };
    }
    if (todClock) {
      const label = formatHm(civil.hour * 60 + civil.minute);
      todClock.textContent = formatClock12(civil.hour * 60 + civil.minute);
      todClock.dateTime = `${civil.year}-${String(civil.month).padStart(2, "0")}-${String(civil.day).padStart(2, "0")}T${label}:00`;
    }
    if (liveTime) scrubMinutes = civil.hour * 60 + civil.minute;
    if (lighting?.phase) document.body.dataset.tod = lighting.phase;
    showWeather();
    // Occasional lightning during storms.
    if (weatherState.storm > 0.5 && Math.random() < 0.002) window.__vuFlashStorm?.();
    return lighting;
  }

  syncSunLighting();

  /** Camera from Blood, raised onto the terrain under its target. */
  function currentCamera() {
    if (window.__vuTopCamera) {
      const [x0, z0, x1, z1] = window.__vuTopCamera;
      return renderer.topCamera(x0, z0, x1, z1, heightAt((x0 + x1) / 2, (z0 + z1) / 2));
    }
    if (window.__vuFreeCamera) {
      const { w, h } = cssSize();
      return renderer.camera(...window.__vuFreeCamera, w / Math.max(1, h));
    }
    const vp = readViewProj(exp, handle);
    const eye = readCameraEye(exp, handle);
    if (!vp || !eye) return null;
    const dist = Number(exp.vm_camera_distance(handle)) || 480;
    const target = [eye[0] + vp[3] * dist, eye[1] + vp[7] * dist, eye[2] + vp[11] * dist];
    const lift = heightAt(target[0], target[2]);
    exp.vm_set_camera_lift(handle, lift);
    const { w, h } = cssSize();
    return renderer.camera([eye[0], eye[1] + lift, eye[2]], [target[0], target[1] + lift, target[2]], window.__vuFov || areaLens.fov(dist), w / Math.max(1, h));
  }

  /** Publish camera state immediately so it never lags a slow frame. */
  function publishCamera() {
    const cam = currentCamera();
    if (!cam) return null;
    const key = `${Array.from(cam.vp).join()}|${selected}`;
    if (key !== camKey) {
      camKey = key;
      dirty = true;
      window.__vuCamEye = cam.eye;
      window.__vuCamDist = cam.dist;
      // Test/debug hooks: camera matrix + selection for Playwright assertions.
      window.__vuViewProj = Array.from(cam.vp);
      window.__vuSelectedId = selected;
      updateLabels(cam.vp);
      publishSelectedScreen(cam.vp);
    }
    return cam;
  }

  function renderFrame(cam, dt, opts) {
    if (!window.__vuSimFrozen) life.tick(dt, hourNow);
    renderer.setActors(opts?.noActors ? new Float32Array(0) : settleActors(terrain, life.instances(hourNow)));
    renderer.setSignalTime(life.signalTime());
    window.__vuSimMoving = life.movingCount(hourNow);
    window.__vuSimDebug = life.debugActors(hourNow);
    const dof = cam.dist < 40 && !opts?.noDof ? cam.dist : 0;
    renderer.draw(cam, selected >= 0 ? selected + 1 : 0, { dt, dof, ...opts });
    dirty = false;
  }

  // Capture hook: take over the frame loop and step it deterministically.
  let manual = params.get("manual") === "1";
  window.__vuStep = (dt = 1 / 30, opts = {}) => {
    manual = true;
    renderFrame(publishCamera(), dt, opts);
    renderer.gl.finish();
  };
  window.__vuAdvance = (dt) => { life.tick(dt, hourNow); window.__vuSimDebug = life.debugActors(hourNow); };
  window.__vuHeightAt = heightAt;
  window.__vuWalkHeightAt = levels.walkAt;
  // Capture hook: free camera [eye, target, fov] in absolute coordinates.
  window.__vuFreeCamera = null;
  // Capture hook: orthographic top-down view of [x0, z0, x1, z1], north up.
  window.__vuTopCamera = null;

  let lastSunSync = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) {
      lastSimNow = 0;
      return;
    }
    syncViewport();
    // Live clock: refresh sun/clock about once a second.
    // Scrub: only when the slider value changes (avoid per-frame WASM/DOM work).
    if (liveTime && now - lastSunSync > 1000) {
      syncSunLighting();
      lastSunSync = now;
    } else if (!liveTime && scrubMinutes !== lastScrubSynced) {
      syncSunLighting();
      lastScrubSynced = scrubMinutes;
      lastSunSync = now;
    }
    const dtMotion = lastSimNow ? (now - lastSimNow) / 1000 : 0.016;
    const camMoving = tickCameraMotion(now, dtMotion);
    const cam = publishCamera();
    if (!cam || manual) return;
    const dt = dtMotion;
    const animated = simEnabled || (cineEnabled && renderer.quality === "full") || camMoving;
    if (!animated && !dirty) return;
    // Software rasterisers only redraw on demand or a few times a second.
    if (renderer.quality === "low" && !dirty && dt < 2) return;
    lastSimNow = now;
    const frameMs = Math.min(100, Math.max(1, dt * 1000));
    // Frame-time watchdog: mark a soft drop when full cannot sustain ~30 fps.
    // Mesh/shadow tier is fixed at load; this gates sim density / cine intensity.
    // Desktop render scale stays native — this never shrinks the backing store.
    if (!qualityPinned && window.__vuQuality === "full") {
      avgFrameMs = avgFrameMs * 0.9 + frameMs * 0.1;
      if (avgFrameMs > 38) {
        window.__vuQuality = "phone";
        qualityPinned = true;
        renderer.setCinematic(false);
        console.info("quality auto-drop to phone (avg frame ms", avgFrameMs.toFixed(1), ")");
      }
    }
    // iPhone Safari only: sustained slow frames step the render scale 0.9 → 0.8 → 0.7.
    if (iosScale && iosScale.observe(frameMs)) {
      renderer.setRenderScale({ iosScaleFactor: iosScale.factor() });
      syncViewport();
      console.info("ios render scale step-down to", iosScale.factor());
    }
    renderFrame(cam, Math.min(0.1, dt));
  }
  requestAnimationFrame(frame);
  initAreas({ buildings: footprints, select: selectBuilding, deselect, open: openSheet, close: closeDrawer, fly: (to) => startCamAnim(getOrbitPose(), to, 900) });
}

function escapeHtml(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

main().catch((err) => {
  console.error(err);
  status(String(err?.message || err));
});
