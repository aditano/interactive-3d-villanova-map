import {
  loadBlood,
  callLoad,
  callSetSearch,
  callSetCategory,
  copyMesh,
  copyRouteMesh,
  readJson,
  readViewProj,
  readCameraEye,
  readRouteInfo,
  readSunPosition,
  asI32,
} from "./glue.js";
import { createRenderer } from "./gl.js";
import { createCampusLife } from "./sim.js";
import { liftMeshToTerrain, subdivideGroundMesh } from "./terrain.js";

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
  if (Math.abs(clipW) < 1e-5) return null;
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
  const exp = await loadBlood(new URL("villanova_map.wasm", import.meta.url).href);
  const campusRes = await fetch(new URL("data/campus.min.json", import.meta.url).href);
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
  const renderer = createRenderer(canvas, {
    phone,
    texBase: new URL("tex/", import.meta.url).href,
  });
  const copied = copyMesh(exp, handle);
  const mesh = subdivideGroundMesh(copied.vertices, copied.indices, 12);
  let terrain = null;
  try {
    const terrainRes = await fetch(new URL("data/terrain.json", import.meta.url).href);
    if (terrainRes.ok) terrain = await terrainRes.json();
  } catch (err) {
    console.warn("terrain skipped", err);
  }
  if (terrain) {
    liftMeshToTerrain(mesh.vertices, terrain);
    renderer.setTerrain(terrain);
  }
  renderer.setMesh(mesh.vertices, mesh.indices);
  await renderer.loadSkies(new URL("hdri/", import.meta.url).href);
  const params = new URLSearchParams(location.search);
  let cineEnabled = params.get("cine") !== "0";
  let rainOn = params.get("rain") === "1";
  renderer.setCinematic(cineEnabled);
  renderer.setWet(rainOn ? 1 : 0);
  const cineToggle = $("cine-toggle");
  const rainToggle = $("rain-toggle");
  function syncFxUi() {
    renderer.setCinematic(cineEnabled);
    renderer.setWet(rainOn ? 1 : 0);
    if (cineToggle) {
      cineToggle.setAttribute("aria-pressed", cineEnabled ? "true" : "false");
      cineToggle.textContent = cineEnabled ? "Cinematic on" : "Cinematic off";
    }
    if (rainToggle) {
      rainToggle.setAttribute("aria-pressed", rainOn ? "true" : "false");
      rainToggle.textContent = rainOn ? "After rain" : "Dry";
    }
    window.__vuCinematic = cineEnabled;
    window.__vuRain = rainOn;
  }
  cineToggle?.addEventListener("click", () => {
    cineEnabled = !cineEnabled;
    syncFxUi();
  });
  rainToggle?.addEventListener("click", () => {
    rainOn = !rainOn;
    syncFxUi();
  });
  syncFxUi();

  let campusData = null;
  try {
    campusData = JSON.parse(campusText);
  } catch {
    campusData = { roads: [], paths: [] };
  }
  let propsData = { benches: [], parking: [], pitches: [], lights: [] };
  try {
    const propsRes = await fetch(new URL("data/props.json", import.meta.url).href);
    if (propsRes.ok) propsData = await propsRes.json();
  } catch {
    propsData = { benches: [], parking: [], pitches: [], lights: [] };
  }
  const life = createCampusLife(campusData, propsData, phone);
  let simEnabled = true;
  const simToggle = $("sim-toggle");
  const simLabel = $("sim-label");
  function syncSimUi() {
    life.setEnabled(simEnabled);
    if (simToggle) {
      simToggle.setAttribute("aria-pressed", simEnabled ? "true" : "false");
      simToggle.textContent = simEnabled ? "Simulation on" : "Simulation off";
    }
    if (simLabel) {
      simLabel.textContent = simEnabled
        ? "Wildcat Shuttle · Villanova Campus Loop"
        : "Simulation paused";
    }
    window.__vuSimEnabled = simEnabled;
  }
  simToggle?.addEventListener("click", () => {
    simEnabled = !simEnabled;
    syncSimUi();
  });
  syncSimUi();
  let lastSimNow = 0;

  // Instanced trees (non-pickable; drawn under routes).
  try {
    const treeRes = await fetch(new URL("data/trees.min.json", import.meta.url).href);
    if (treeRes.ok) {
      const treeData = await treeRes.json();
      renderer.setTrees(treeData.trees || []);
    }
  } catch (err) {
    console.warn("trees skipped", err);
  }

  let buildings = readJson(exp, handle, exp.vm_buildings_json) || [];
  let selected = -1;
  let routeFrom = -1;
  let routeTo = -1;
  let hasRoute = false;
  let pointers = new Map();
  let sheetCollapsed = false;

  const search = $("search");
  const category = $("category");
  const list = $("building-list");
  const details = $("details");
  const routeBox = $("route");
  const fromSel = $("route-from");
  const toSel = $("route-to");
  const panel = $("panel");
  const labelsEl = $("labels");
  const sheetToggle = $("sheet-toggle");

  const cats = new Set(["All"]);
  for (const b of buildings) cats.add(b.category || "Other");
  category.innerHTML = [...cats].map((c) => `<option value="${c}">${c}</option>`).join("");

  function isPhone() {
    return window.matchMedia("(max-width: 820px), (max-height: 500px)").matches;
  }

  function syncPanelMode() {
    let mode = 1;
    if (isPhone()) {
      mode = sheetCollapsed ? 0 : 2;
    }
    if (typeof exp.vm_set_panel_mode === "function") {
      exp.vm_set_panel_mode(handle, mode >>> 0);
    }
    panel?.classList.toggle("collapsed", isPhone() && sheetCollapsed);
    if (sheetToggle) {
      sheetToggle.setAttribute("aria-expanded", String(!(isPhone() && sheetCollapsed)));
      sheetToggle.querySelector(".sheet-label").textContent =
        isPhone() && sheetCollapsed ? "Expand" : "Panel";
    }
  }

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
    const matrix = vp || readViewProj(exp, handle);
    const { w, h } = cssSize();
    if (!b || !matrix || b.cx_cm == null || b.cz_cm == null) {
      window.__vuSelectedScreen = null;
      return;
    }
    const y = Math.max(8, (b.h_cm || 1000) / 100) * 0.45;
    window.__vuSelectedScreen = projectWorld(
      matrix,
      b.cx_cm / 100,
      y,
      b.cz_cm / 100,
      w,
      h,
    );
  }

  function selectBuilding(i) {
    exp.vm_select(handle, i | 0);
    selected = asI32(exp.vm_selected(handle));
    updateDetails();
    renderList();
    if (isPhone() && sheetCollapsed) {
      sheetCollapsed = false;
      syncPanelMode();
    }
  }

  /** Test/debug: focus a building by name substring without DOM clicks. */
  window.__vuSelectByName = (name) => {
    const n = String(name || "").toLowerCase();
    if (!n || n === "__none__" || n === "___none___") {
      // Clear selection (hero screenshots need materials without amber wash).
      if (typeof exp.vm_select === "function") exp.vm_select(handle, -1);
      selected = -1;
      renderList();
      syncPanelOrder();
      return true;
    }
    const b = buildings.find((x) => String(x.name || "").toLowerCase().includes(n));
    if (!b) return false;
    selectBuilding(b.i);
    return true;
  };

  /** Test/debug: set orbit camera pose (target xz, yaw, pitch, distance). */
  window.__vuCameraPose = (tx, tz, yaw, pitch, distance) => {
    if (typeof exp.vm_camera_pose !== "function") return false;
    return !!exp.vm_camera_pose(handle, tx, tz, yaw, pitch, distance);
  };
  window.__vuCameraLook = (tx, ty, tz, yaw, pitch, distance) => {
    if (typeof exp.vm_camera_look !== "function") return false;
    return !!exp.vm_camera_look(handle, tx, ty, tz, yaw, pitch, distance);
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
    if (hasRoute) {
      scroll.appendChild(routeSection);
      scroll.appendChild(listEl);
      scroll.appendChild(details);
      details.classList.add("collapsed");
    } else if (selected >= 0) {
      scroll.appendChild(details);
      scroll.appendChild(routeSection);
      scroll.appendChild(listEl);
      details.classList.remove("collapsed");
    } else {
      scroll.appendChild(listEl);
      scroll.appendChild(routeSection);
      scroll.appendChild(details);
      details.classList.remove("collapsed");
    }
  }

  function updateDetails() {
    const info = readJson(exp, handle, exp.vm_selected_json);
    if (!info) {
      details.innerHTML = `<p class="muted">Click a building for details.</p>`;
      syncPanelOrder();
      return;
    }
    const sources = (info.sources || [])
      .filter((s) => s && !/^OpenStreetMap\b/i.test(s) && !/^way\//i.test(s))
      .map((s) => {
        if (/^https?:\/\//i.test(s)) {
          const domain = escapeHtml(sourceDomain(s));
          const href = escapeHtml(s);
          return `<li><a href="${href}" target="_blank" rel="noopener noreferrer">${domain}</a></li>`;
        }
        return `<li>${escapeHtml(s)}</li>`;
      })
      .join("");
    const metaBits = [info.category].filter(Boolean);
    // Actions sit under the title so phone sheets keep Route from/to in the hit area.
    details.innerHTML = `
      <h2 id="title">${escapeHtml(info.name)}</h2>
      ${metaBits.length ? `<p class="meta">${escapeHtml(metaBits.join(" · "))}</p>` : ""}
      <div class="detail-actions">
        <button type="button" id="use-from">Route from</button>
        <button type="button" id="use-to">Route to</button>
      </div>
      ${info.inside ? `<p><strong>Inside:</strong> ${escapeHtml(info.inside)}</p>` : ""}
      ${info.desc ? `<p>${escapeHtml(info.desc)}</p>` : ""}
      ${sources ? `<ul class="sources">${sources}</ul>` : ""}`;
    syncPanelOrder();
    $("use-from")?.addEventListener("click", () => {
      fromSel.value = String(info.i);
      maybeRoute();
    });
    $("use-to")?.addEventListener("click", () => {
      toSel.value = String(info.i);
      maybeRoute();
    });
    if (!hasRoute) {
      requestAnimationFrame(() => {
        const scroll = document.querySelector(".panel-scroll");
        // Reordering the sheet can leave scrollTop pointing at the list; pin to details.
        if (scroll) scroll.scrollTop = 0;
        details.scrollIntoView({ block: "start", behavior: "auto" });
      });
    }
  }

  function syncRouteIdle() {
    const section = $("route-section");
    if (!section) return;
    section.classList.toggle("idle", !hasRoute);
  }

  function scrollRouteIntoView() {
    const section = $("route-section");
    section?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    routeBox?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function maybeRoute() {
    routeFrom = Number(fromSel.value);
    routeTo = Number(toSel.value);
    if (routeFrom < 0 || routeTo < 0 || routeFrom === routeTo) {
      exp.vm_clear_route(handle);
      renderer.setRoute(new Float32Array(), new Uint32Array());
      routeBox.innerHTML = "";
      hasRoute = false;
      syncRouteIdle();
      updateDetails();
      return;
    }
    const rc = asI32(exp.vm_route(handle, routeFrom, routeTo));
    const routeMesh = copyRouteMesh(exp, handle);
    renderer.setRoute(routeMesh.vertices, routeMesh.indices);
    const info = readRouteInfo(exp, handle);
    const steps = readJson(exp, handle, exp.vm_route_steps_json) || [];
    if (rc > 0 && info?.active) {
      // Destination stays selected; do not re-call vm_select (that would undo route fit).
      selected = asI32(exp.vm_selected(handle));
      if (selected < 0) selected = routeTo;
      hasRoute = true;
      syncRouteIdle();
      renderList();
      routeBox.innerHTML = `
        <h3>Walking route</h3>
        <p>${info.distanceM.toFixed(0)} m · ~${Math.max(1, Math.round(info.minutes))} min</p>
        <ol>${steps.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ol>`;
      updateDetails();
      if (isPhone() && sheetCollapsed) {
        sheetCollapsed = false;
        syncPanelMode();
      }
      requestAnimationFrame(() => scrollRouteIntoView());
    } else {
      hasRoute = false;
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
    for (const b of buildings) {
      if (!b?.name || b.cx_cm == null || b.cz_cm == null) continue;
      const x = b.cx_cm / 100;
      const z = b.cz_cm / 100;
      const y = Math.max(8, (b.h_cm || 1000) / 100) + 3.5;
      const p = projectWorld(vp, x, y, z, w, h);
      if (!p) continue;
      // Cull labels that sit under the phone sheet.
      if (isPhone() && !panel?.classList.contains("collapsed")) {
        const sheetTop = panel.getBoundingClientRect().top;
        const stageTop = canvas.getBoundingClientRect().top;
        if (p.y + stageTop > sheetTop - 8) continue;
      }
      const text = shortLabel(b.name);
      const isSelected = selectedId != null && selectedId >= 0 && b.i === selectedId;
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
    refreshBuildings();
  });
  category.addEventListener("change", () => {
    callSetCategory(exp, handle, category.value);
    refreshBuildings();
  });
  fromSel.addEventListener("change", maybeRoute);
  toSel.addEventListener("change", maybeRoute);
  $("clear-route")?.addEventListener("click", () => {
    fromSel.value = "-1";
    toSel.value = "-1";
    maybeRoute();
  });
  sheetToggle?.addEventListener("click", () => {
    if (!isPhone()) return;
    sheetCollapsed = !sheetCollapsed;
    syncPanelMode();
  });

  function cssSize() {
    const rect = canvas.getBoundingClientRect();
    return { w: rect.width, h: rect.height, dpr: Math.min(window.devicePixelRatio || 1, 2) };
  }

  function syncViewport() {
    const { w, h, dpr } = cssSize();
    renderer.resize(w, h, dpr);
    exp.vm_set_viewport(handle, w, h);
  }

  function pointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  // Declared early so pointer handlers can defer to two-finger touch logic.
  let pinchDist = 0;
  let pinchPanning = false;

  canvas.addEventListener("pointerdown", (e) => {
    // Multi-touch pinch/pan is handled by touch listeners; skip extra fingers.
    if (e.pointerType === "touch" && (pointers.size >= 1 || pinchPanning)) {
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, pointerPos(e));
    const p = pointerPos(e);
    const buttons = e.buttons >>> 0;
    const mods = e.shiftKey ? 1 : 0;
    exp.vm_pointer(handle, 0, p.x, p.y, buttons, mods);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId) || pinchPanning) return;
    const p = pointerPos(e);
    exp.vm_pointer(handle, 1, p.x, p.y, e.buttons >>> 0, e.shiftKey ? 1 : 0);
  });
  canvas.addEventListener("pointerup", (e) => {
    if (!pointers.has(e.pointerId)) {
      pointers.delete(e.pointerId);
      return;
    }
    const p = pointerPos(e);
    exp.vm_pointer(handle, 2, p.x, p.y, 0, 0);
    pointers.delete(e.pointerId);
    selected = asI32(exp.vm_selected(handle));
    updateDetails();
    renderList();
  });
  canvas.addEventListener("pointercancel", (e) => {
    pointers.delete(e.pointerId);
    if (!pinchPanning) exp.vm_pointer(handle, 2, 0, 0, 0, 0);
  });
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    exp.vm_pointer(handle, 3, 0, e.deltaY, 0, 0);
  }, { passive: false });

  // Two-finger pinch zoom + pan (touch). One-finger orbit uses pointer events.
  function touchMidCanvas(touches) {
    const rect = canvas.getBoundingClientRect();
    const a = touches[0];
    const b = touches[1];
    return {
      x: (a.clientX + b.clientX) * 0.5 - rect.left,
      y: (a.clientY + b.clientY) * 0.5 - rect.top,
      dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
    };
  }
  canvas.addEventListener("touchstart", (e) => {
    if (e.touches.length === 2) {
      const m = touchMidCanvas(e.touches);
      pinchDist = m.dist;
      // Begin pan mode (mods bit0); release any one-finger drag first.
      exp.vm_pointer(handle, 2, m.x, m.y, 0, 0);
      exp.vm_pointer(handle, 0, m.x, m.y, 1, 1);
      pinchPanning = true;
    }
  }, { passive: true });
  canvas.addEventListener("touchmove", (e) => {
    if (e.touches.length !== 2) return;
    const m = touchMidCanvas(e.touches);
    if (pinchDist > 0) {
      exp.vm_pointer(handle, 3, 0, (pinchDist - m.dist) * 2, 0, 0);
    }
    if (pinchPanning) {
      exp.vm_pointer(handle, 1, m.x, m.y, 1, 1);
    }
    pinchDist = m.dist;
  }, { passive: true });
  canvas.addEventListener("touchend", (e) => {
    if (pinchPanning && e.touches.length < 2) {
      const rect = canvas.getBoundingClientRect();
      exp.vm_pointer(handle, 2, 0, 0, 0, 0);
      pinchPanning = false;
      pinchDist = 0;
      void rect;
    }
  });

  window.addEventListener("resize", () => {
    syncViewport();
    syncPanelMode();
  });
  syncViewport();
  syncPanelMode();
  syncRouteIdle();
  refreshBuildings();
  updateDetails();

  const meta = readJson(exp, handle, exp.vm_meta_json);
  if (meta) {
    // Phones show one short line; desktop keeps the fuller credit.
    $("attrib").innerHTML = isPhone()
      ? `${escapeHtml(meta.copyright)} · ${escapeHtml(meta.license)} · Poly Haven CC0`
      : `${escapeHtml(meta.copyright)} · ${escapeHtml(meta.license)}. ` +
        `Geometry from OpenStreetMap; textures Poly Haven CC0; map logic in Blood.`;
  }
  status("");

  // --- Villanova time-of-day (America/New_York), live by default ---
  const todClock = $("tod-clock");
  const todScrub = $("tod-scrub");
  const todLiveBtn = $("tod-live");
  let liveTime = true;
  let scrubMinutes = nyParts().hour * 60 + nyParts().minute;
  /** Optional YYYY-MM-DD override (America/New_York calendar day) for testing. */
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
  if (todScrub) todScrub.value = String(scrubMinutes);
  let lastScrubSynced = scrubMinutes;

  function setLive(on) {
    liveTime = !!on;
    todLiveBtn?.classList.toggle("is-live", liveTime);
    if (liveTime) {
      const p = nyParts();
      scrubMinutes = p.hour * 60 + p.minute;
      if (todScrub) todScrub.value = String(scrubMinutes);
      const url = new URL(location.href);
      url.searchParams.delete("time");
      history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
  }

  todLiveBtn?.addEventListener("click", () => setLive(true));
  todScrub?.addEventListener("input", () => {
    liveTime = false;
    todLiveBtn?.classList.remove("is-live");
    scrubMinutes = Number(todScrub.value) | 0;
    lastScrubSynced = -1; // force lighting refresh on next frame
    const url = new URL(location.href);
    url.searchParams.set("time", formatHm(scrubMinutes));
    history.replaceState(null, "", url.pathname + url.search + url.hash);
  });

  function currentNyCivil() {
    if (liveTime) return nyParts();
    const today = dateOverride || nyParts();
    const hh = Math.floor(scrubMinutes / 60);
    const mm = scrubMinutes % 60;
    return {
      year: today.year,
      month: today.month,
      day: today.day,
      hour: hh,
      minute: mm,
      second: 0,
    };
  }

  function syncSunLighting() {
    const civil = currentNyCivil();
    const utc = nyWallToUtcDate(
      civil.year,
      civil.month,
      civil.day,
      civil.hour,
      civil.minute,
      civil.second,
    );
    const sun = readSunPosition(
      exp,
      handle,
      utc.getUTCFullYear(),
      utc.getUTCMonth() + 1,
      utc.getUTCDate(),
      utc.getUTCHours(),
      utc.getUTCMinutes(),
      utc.getUTCSeconds(),
    );
    let lighting = null;
    if (sun) {
      lighting = renderer.setSun({ dir: sun.dir, elevation: sun.elevation });
      window.__vuSun = {
        azimuth: sun.azimuth,
        elevation: sun.elevation,
        dir: sun.dir,
        ny: `${formatHm(civil.hour * 60 + civil.minute)}`,
        live: liveTime,
      };
    }
    if (todClock) {
      const label = formatHm(civil.hour * 60 + civil.minute);
      todClock.textContent = label;
      todClock.dateTime = `${civil.year}-${String(civil.month).padStart(2, "0")}-${String(civil.day).padStart(2, "0")}T${label}:00`;
    }
    if (todScrub && liveTime) {
      const mins = civil.hour * 60 + civil.minute;
      if (Number(todScrub.value) !== mins) todScrub.value = String(mins);
      scrubMinutes = mins;
    }
    todLiveBtn?.classList.toggle("is-live", liveTime);
    if (lighting?.phase) {
      document.body.dataset.tod = lighting.phase;
    }
    return lighting;
  }

  setLive(liveTime);
  syncSunLighting();

  let lastSunSync = 0;
  function frame(now) {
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
    const hourNow = (Number(todScrub?.value) || 0) / 60;
    const dt = lastSimNow ? (now - lastSimNow) / 1000 : 0.016;
    lastSimNow = now;
    // Capture hook: hold actors still without turning the simulation off.
    if (!window.__vuSimFrozen) life.tick(dt, hourNow);
    const actorBuf = life.instances(hourNow);
    renderer.setActors(actorBuf);
    renderer.setMovers(life.movers(hourNow));
    window.__vuSimMoving = life.movingCount(hourNow);
    window.__vuSimDebug = life.debugActors();
    const vp = readViewProj(exp, handle);
    if (vp) {
      const eye = readCameraEye(exp, handle);
      if (eye) {
        renderer.setCameraPos(eye);
        window.__vuCamEye = eye;
      }
      const camDist = typeof exp.vm_camera_distance === "function" ? Number(exp.vm_camera_distance(handle)) || 480 : 480;
      const dof = camDist < 42 ? Math.min(0.45, (42 - camDist) / 42) : 0;
      renderer.draw(new Float32Array(vp), selected >= 0 ? selected + 1 : 0, { dof });
      updateLabels(vp);
      publishSelectedScreen(vp);
      // Test/debug hooks: camera matrix + selection for Playwright assertions.
      window.__vuViewProj = Array.from(vp);
      window.__vuSelectedId = selected;
      if (typeof exp.vm_camera_distance === "function") {
        window.__vuCamDist = Number(exp.vm_camera_distance(handle)) || 480;
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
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
