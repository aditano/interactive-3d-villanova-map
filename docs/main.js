import {
  loadBlood,
  callLoad,
  callSetSearch,
  callSetCategory,
  copyMesh,
  copyRouteMesh,
  readJson,
  readViewProj,
  readRouteInfo,
  asI32,
} from "./glue.js";
import { createRenderer } from "./gl.js";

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
  const landmark = (n) => {
    const s = String(n || "").toLowerCase();
    if (s.includes("st. thomas of villanova church")) return 0;
    if (s.includes("finneran")) return 1;
    if (s.includes("falvey memorial")) return 2;
    if (s.includes("tolentine")) return 3;
    if (s.includes("connelly")) return 4;
    if (s.includes("bartley")) return 5;
    if (s.includes("mendel")) return 6;
    return 50;
  };
  return [...items].sort((a, b) => {
    const la = landmark(a.name);
    const lb = landmark(b.name);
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

/**
 * Short labels for a few OSM-verified landmarks (non-overlapping).
 * Mendel Hall (way/23529508) is correct in data but reads wrong in the 3D view, so it is omitted.
 */
const LABEL_RULES = [
  { match: /st\.?\s*thomas of villanova church/i, short: "Church", osm: "way/837494917" },
  { match: /falvey memorial/i, short: "Falvey", osm: "way/23529512" },
  { match: /tolentine/i, short: "Tolentine", osm: "way/23547093" },
  { match: /finneran/i, short: "Pavilion", osm: "way/27925504" },
];

function projectWorld(vp, x, y, z, cssW, cssH) {
  const clipX = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
  const clipY = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
  const clipW = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
  if (Math.abs(clipW) < 1e-5) return null;
  const ndcX = clipX / clipW;
  const ndcY = clipY / clipW;
  if (ndcX < -1.15 || ndcX > 1.15 || ndcY < -1.15 || ndcY > 1.15) return null;
  return {
    x: (ndcX * 0.5 + 0.5) * cssW,
    y: (1 - (ndcY * 0.5 + 0.5)) * cssH,
  };
}

function labelsOverlap(a, b, pad = 8) {
  return Math.abs(a.x - b.x) < (a.w + b.w) * 0.5 + pad &&
    Math.abs(a.y - b.y) < (a.h + b.h) * 0.5 + pad;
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
  const renderer = createRenderer(canvas);
  const mesh = copyMesh(exp, handle);
  renderer.setMesh(mesh.vertices, mesh.indices);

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
    const candidates = [];
    for (const rule of LABEL_RULES) {
      const b = buildings.find((x) => rule.match.test(x.name || ""));
      if (!b || b.cx_cm == null || b.cz_cm == null) continue;
      const x = b.cx_cm / 100;
      const z = b.cz_cm / 100;
      const y = Math.max(8, (b.h_cm || 1000) / 100) + 4;
      const p = projectWorld(vp, x, y, z, w, h);
      if (!p) continue;
      candidates.push({
        text: rule.short,
        x: p.x,
        y: p.y,
        w: rule.short.length * 7 + 16,
        h: 18,
      });
    }
    // Greedy non-overlap: keep earlier (higher priority) labels.
    const kept = [];
    for (const c of candidates) {
      if (kept.some((k) => labelsOverlap(c, k))) continue;
      kept.push(c);
    }
    labelsEl.innerHTML = kept.map((c) =>
      `<span class="map-label" style="left:${c.x.toFixed(1)}px;top:${c.y.toFixed(1)}px">${escapeHtml(c.text)}</span>`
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
      ? `${escapeHtml(meta.copyright)} · ${escapeHtml(meta.license)}`
      : `${escapeHtml(meta.copyright)} · ${escapeHtml(meta.license)}. ` +
        `Geometry from OpenStreetMap; map logic in Blood.`;
  }
  status("");

  function frame() {
    syncViewport();
    const vp = readViewProj(exp, handle);
    if (vp) {
      renderer.draw(new Float32Array(vp), selected >= 0 ? selected + 1 : 0);
      updateLabels(vp);
      publishSelectedScreen(vp);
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
