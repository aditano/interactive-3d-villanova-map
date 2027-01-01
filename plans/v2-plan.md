# Villanova Interactive 3D Map: v2 Roadmap

Docs-only plan. No code, workflow, or `docs/` Pages changes are implied by this file. Goal: take the live campus map from a textured OSM-extrusion WebAssembly app toward the realism bar set by two Grok 5 launch demos (Playable Manhattan photo/lidar rebuild; SF Racing streamed city tiles), while keeping agent usage lean and the site phone-friendly.

Live site: https://aditano.github.io/interactive-3d-villanova-map/

Pinned Blood toolchain: **0.0.26** (`package.blood`).

---

## 1. Current state (repo audit)

### 1.1 Architecture

| Layer | Owns |
| --- | --- |
| Blood (WASM) | Campus JSON parse, footprint extrusion, landmark massing (`hero.blood`, `wings.blood`, `shells.blood`), walk graph + A*, pick rays, camera matrices, sun azimuth/elevation |
| Thin JS / WebGL2 | Mesh upload, PBR-ish shading, shadows, post stack (`web/gl.js`, `web/cinematic.js`), terrain draping, campus life (`web/sim.js`), weather, UI panels, site furniture |

Blood cannot host a full PBR campus renderer through `ui.web` today. Geometry and interaction math stay in Blood; rendering and ambient simulation stay in JavaScript.

Shipped Pages tree is the prebuilt `docs/` folder (~14 MB total). WASM binary is about 0.47 MB. `data/campus.min.json` is about 1.8 MB (168 named buildings, roads, paths, rail, greens, water, plazas, stadium, walk graph). Trees list about 2,441 instances. Materials are packed Poly Haven CC0 maps under `web/tex/`. Five 1k Poly Haven pure-sky HDRIs live under `web/hdri/`.

### 1.2 Rendering (what already exists)

Quality tiers (`?quality=full|phone|low`, or auto):

- **full (desktop):** PCSS soft shadows (up to 4096 shadow map), HDRI IBL on glass/water, SSAO, SSR, god rays, motion blur, bloom, cool/warm film grade, grain, vignette, higher tree/actor LOD radii, fine roughness variation, extra terrain relief.
- **phone:** Soft shadows (2048), AO-lite, bloom, grade; skips SSR, god rays, motion blur and HDRI reflections. Caps DPR (Android historical 1.6; iOS Safari starts near 0.9× and can step down). Thins trees and campus-life counts.
- **low:** Flat shading, no post, tiny shadow map; used for software GL and as fallback.

Watchdog: if full averages above ~38 ms/frame, cinematic intensity drops to the phone profile (mesh/shadow tier stays load-time). UI and roof labels stay sharp DOM overlays.

Already present toward the realism checklist: layered terrain relief (`data/terrain.json`, 16 m step USGS/Mapzen grid), normal/roughness packing in detail textures, AO (full SSAO / phone lite), HDRI sky blend across dawn/day/golden/dusk/night, soft shadows, water with reflections on full, leaf translucency, dust/mote particles, sun rays (full), motion blur with sharp UI (full), cool/warm grade + grain.

### 1.3 Data sources in use today

- **OpenStreetMap** footprints, paths, roads, amenities, crossings (ODbL). Raw extract: `data/raw/villanova_osm.json`.
- **Villanova Official Campus Map (July 2024)** and University pages for official names and Maggitti / shuttle facts.
- **DVRPC 2025 orthophoto** via PASDA for aerial tracing and the 2026-12-30 mismatch audit.
- **USGS 3DEP Delaware Valley HD 2015 lidar** for St. Mary's wing heights and fix8 canopy tree placement.
- **Poly Haven** CC0 textures and HDRIs.
- **Open-Meteo** (CC BY 4.0) + NWS backup for live weather.
- Ground photos and Street View: reference only, not shipped (see `refs/SOURCES.md`, `refs/ledger.json`).

Dated reference ledger: `refs/ledger.json` / `refs/LEDGER.md` (64 entries at last summary: 54 used, 1 rejected, 9 candidate).

### 1.4 Asset pipeline today

Offline Python bakers under `scripts/` (`bake_campus.py`, `bake_geometry.py`, `bake_sites.py`, `bake_intersection.py`, `bake_st_marys.py`, `bake_crossings.py`, `bake_tone_*`, `bake_fix8_*`), then `./scripts/build_site.sh` copies into `docs/` for GitHub Pages. No LFS, no paid imagery APIs, no CI deploy workflow. Everything loads up front: there is no streamed tile format yet.

### 1.5 Performance (phone vs laptop)

| Signal | What the repo shows |
| --- | --- |
| Intentional targets | Full tries to hold ~30 FPS (watchdog at 38 ms). Phone/iOS paths sacrifice resolution and effects first. |
| Headless Playwright (`TESTING.md`) | FPS numbers are **not** device truth (software GL). Load times often 5-15+ s under emulation. |
| Phone caps (`web/sim.js`) | ~120 peds / 30 cars / 1 shuttle / 80 parked / 180 props vs desktop ~320 / 64 / 3 / 320 / 900. |
| Tree LOD | Phone and low keep fewer canopy verts; west woods thinned harder on phone. |
| Real hardware | Not in CI. Remaining issue called out in `TESTING.md`: physical iOS Safari / Android Chrome and laptop GPU FPS unknown in-repo. |

**v2 must establish measured device budgets** (see Stage 0 / milestones). Working assumption for planning: laptop full tier ≥45 FPS orbit at mid campus; phone ≥30 FPS with life on and cinematic phone profile.

### 1.6 Known gaps

From the **2026-12-30 DVRPC aerial audit** (`docs/refs/fix5_aerial_findings.md`): **109 mismatches** across nine 400×400 m tiles (9 uncertain). Biggest themes at audit time: missing large structures (SAC, SAC Lot garage, Lower Bartley garage), incomplete athletics (Higgins turf, tennis, Pike/softball, track), sparse trees outside a central box, parking drawn as drive aisles, generic roofs, narrow service drives.

Later **fix6 / fix8** bakers closed many of those rows (garages, SAC shell, parking stalls, woods from lidar canopy, track/fields, widened drives). Residual risk for v2:

1. Still an **extrusion + hero** campus, not a photo-accurate rebuild: most facades are material families, not photogrammetry or per-building PBR sets.
2. **Terrain is coarse** (16 m). Church plaza and underpasses need local hacks.
3. **No interiors**, no accessibility routing mode, no event/dining live feeds, no loading-screen history carousel.
4. **Landmark pass incomplete** relative to Manhattan-grade photo fidelity (church, Drosdick, Oreo, Maggitti have heroes; many others remain aerial-primary).
5. **Monolithic load**: campus JSON + all trees + WASM + textures + HDRIs compete for first paint and memory.
6. **Blood vs renderer split**: pushing streamed tiles, KTX2, Draco/Meshopt, and heavy post may outgrow the current Blood-geometry / custom-GL contract.
7. Cabrini campus remains **out of scope**.

---

## 2. Data-driven rebuild path

Verify sources before baking. Prefer public-domain or clearly attributed open data. Do not ship Google/Nearmap pixels as textures without a license that allows it. DVRPC imagery is for planning/trace/compare; credit DVRPC; do not treat it as a commercial texture atlas.

### 2.1 Orthophoto (ground truth for footprints and lots)

| Item | Detail |
| --- | --- |
| Product | DVRPC 2025 Orthoimagery: County Mosaics (1 ft, leaf-off late winter / early spring 2025, Nearmap-derived) |
| PASDA summary | https://www.pasda.psu.edu/uci/DataSummary.aspx?dataset=3224 |
| REST | https://imagery.pasda.psu.edu/arcgis/rest/services/pasda/DVRPC2025/MapServer |
| Metadata | https://www.pasda.psu.edu/uci/FullMetadataDisplay.aspx?file=DVRPCMrSidMosaic2025.xml |
| License | DVRPC data license: https://catalog.dvrpc.org/dvrpc_data_license.html (credit DVRPC; planning-purpose public service; hold-harmless; no entitlement to updates). Metadata for related products has said internal / no commercial resale: treat as **reference and derivative geometry**, not redistributed orthotiles in Pages, unless counsel clears a mosaic bake. |

### 2.2 Terrain and roof heights (lidar)

| Item | Detail |
| --- | --- |
| Product | USGS LPC DE DelawareValley HD 2015 (QL2-class 3DEP, ~0.7 m NPS, spring 2015) |
| OpenTopography | https://portal.opentopography.org/usgsDataset?dsid=USGS_LPC_DE_DelawareValley_HD_2015_LAS_2017 |
| PASDA DEM derivative | DVRPC 2015 LiDAR DEM: https://www.pasda.psu.edu/uci/DataSummary.aspx?dataset=3188 |
| USGS 3DEP policy | https://www.usgs.gov/3d-elevation-program/about-3dep-products-services: products free, **without use restrictions** (public domain federal work) |
| Use | Bare-earth DEM for layered terrain; building/roof returns for eave heights and wing splits (as already done for St. Mary's); canopy CHM for tree placement |

### 2.3 Campus footprints and networks (OSM)

| Item | Detail |
| --- | --- |
| Source | OpenStreetMap Overpass / API extracts (existing `data/raw/`) |
| License | ODbL 1.0: https://www.openstreetmap.org/copyright and https://opendatacommons.org/licenses/odbl/ |
| Duties | Attribution + share-alike on the database. Keep `data/ATTRIBUTION.md` current. |
| Role | Building multipolygons, footways, roads, rail, amenities, crossings. Seed for walk graph and shuttle stop placement. |

### 2.4 Villanova authoritative names and map

| Item | Detail |
| --- | --- |
| Official Campus Map (July 2024 PDF) | https://www.villanova.edu/content/dam/villanova/conferenceservices/documents/Campus%20Map%20and%20Directions%202024.pdf |
| Maps & Directions hub | https://www.villanova.edu/university/undergraduate-admission/visit/maps-and-directions.html |
| Building names list | https://www.villanova.edu/university/comm-marketing/guidelines/brand-platform/editorial-style-guidelines/building-names.html (editorial style; confirm live URL when baking) |
| Interactive / virtual visit | https://tour.villanova.edu/ |
| License | University copyright. Use for **naming and wayfinding truth**, not as a texture or redistributed basemap. Prefer citing University pages in `building_info.json`. |

### 2.5 County parcels (optional context)

Villanova main campus sits primarily in **Radnor Township, Delaware County**, with nearby Montgomery County context for surrounding ownership checks.

| County | Access | License note |
| --- | --- | --- |
| Montgomery | https://www.montgomerycountypa.gov/departments/data-mapping-services/core-datasets/parcels and https://gis.montcopa.org/opendata (REST FeatureServer available) | County open GIS; credit Montgomery County; confirm terms on download for redistribution of derived boundaries. |
| Delaware | Viewer / request path: https://delcopa.gov/odmi/data-requests and Board of Assessments contacts; Hub: https://delaware-county-pennsylvania-dcpd.hub.arcgis.com | Parcel GIS is assessment-controlled; **not a frictionless open dump**. Useful for ownership questions (e.g. houses east of West Campus marked UNCERTAIN in the aerial audit). Request only if a milestone needs it; do not block the rebuild on it. |

### 2.6 Rebuild workflow (data first)

1. Refresh OSM extract; reconcile names to the July 2024 map + Maggitti (Oct 2026).
2. Clip USGS lidar DEM + first-return CHM to the campus bbox; bake a **finer terrain grid** (target 2-4 m) and per-building height table.
3. Trace hardscape deltas against DVRPC 2025 (lots, courts, roofs); write ledger rows with used/rejected.
4. Optional: Montco/Delco parcels for off-footprint ownership, not for rendering.
5. Emit v2 bake products (section 3) instead of one giant `campus.min.json` forever.

---

## 3. Offline bake pipeline → streamed / LOD campus tiles

Inspired by SF Racing (512 m streamed tiles, per-frame streamer budget, KTX2/Draco/Meshopt) scaled down to a ~1 km² campus for **mobile WebAssembly**.

### 3.1 Tile schema

- Grid: **256 m** logical tiles (campus fits in roughly a 4×5 to 5×6 active set). Prefer 256 m over 512 m so phones keep fewer resident tiles.
- Layers per tile (priority order for the streamer): DEM + ground albedo/mask → roads/paths → building shells → vegetation instances → props → optional GI/light bake → optional interior portals.
- LODs: L0 (far shells + atlas), L1 (near massing + material families), L2 (landmark hero meshes, only for camera neighborhood).
- Origin stays church-relative metres (40.03598, −75.34329) for continuity with routes and ledger coords.

### 3.2 Compression and formats

| Asset | Format | Notes |
| --- | --- | --- |
| Meshes | glTF + Meshopt or Draco | One static batch per material per tile where possible (Manhattan lesson: merge by material). |
| Textures | KTX2 (BasisU UASTC/ETC1S) | Diffuse + packed normal/roughness/AO. Phone uses smaller max size (512-1024). |
| Terrain | quantized height + normal pyramid | Stream only active tiles; skirt seams. |
| Instances | binary instance buffers | Trees, lamps, cars; GPU cull by tile AABB. |

### 3.3 Runtime streamer budget

| Budget | Target |
| --- | --- |
| Streamer CPU | ≤ **1.0-1.5 ms**/frame decode+upload (SF Racing used 1.5 ms; campus should aim ≤1.0 ms on phone). |
| Resident GPU memory | **≤ 180 MB** textures+meshes on mid phone; **≤ 400 MB** on laptop full. |
| Peak JS heap | **≤ 120 MB** after first idle on phone. |
| Concurrent tile fetches | 2 on phone, 4 on desktop; velocity lookahead 0.6-1.0 s along pan/orbit. |
| First paint | WASM + hub tile + HDRI stub ≤ **3 s** on campus Wi‑Fi mid phone; history loading screen covers the rest. |

### 3.4 Offline bake stages (agents)

Bounded agent packs (one pack ≈ one PR series):

1. **Clip + DEM/CHM** from USGS tiles.
2. **Building height + shell** bake from lidar + OSM.
3. **Ground atlas** from DVRPC-derived masks (do not ship raw ortho unless licensed).
4. **KTX2 / Meshopt packager** writing `tiles/{ix}_{iz}/`.
5. **Streamer harness** in JS with budget meters (dev overlay).

Keep Blood responsible for route graph and pick IDs; either keep a global lightweight graph JSON or shard graph edges with tile residency.

---

## 4. Feature roadmap

### 4.1 Building interiors (key buildings)

Public lobbies / published floor plans only (no secure areas). Priority:

1. Vic Maggitti Hall (Falvey Library) lobby and atrium.
2. Connelly Center main level.
3. St. Thomas of Villanova Church nave (simplified).
4. Drosdick Hall public lobby.
5. Bartley / VSB public corridors if plans are public.

Interaction: enter via doorway portal; fade exterior LOD; keep UI sheet with floor selector. Source: University PDFs and published plan images under fair use / permission; never scrape private CAD.

### 4.2 Live campus life

Already: Wildcat Shuttle loop, traffic, class-change pedestrians, signal waits.

v2 upgrades:

- Route polyline snapped to real Campus Loop geometry; dwell times from Parking & Transportation.
- Pedestrian densities keyed to published class blocks; phone caps stay hard.
- Optional SEPTA / rail context at Villanova Station as ambient only (no live paid API required for v1 of this feature).

### 4.3 Event / dining / hours overlays

- Layer toggles on the details sheet: today's events (ICS or University feed if public), dining open/closed, building hours when published.
- Fail soft: static JSON fallback baked weekly if feeds break.
- No scraping behind auth walls.

### 4.4 Accessibility routing

- Second graph profile: step-free edges only (elevators, curb ramps, Lancaster bridge elevator pavilion).
- UI: "Accessible route" toggle; announce stairs avoided and extra distance.
- Data: OSM `wheelchair=*`, hand audit of major buildings, ledger rows for UNVERIFIED curb cuts.

### 4.5 Loading screens with Villanova history

- Full-bleed campus vignette + rotating **short facts** (founding 1842, Augustinian heritage, bridge "1842" panel, Oreo relocation 2011, Maggitti opening 2026, etc.).
- Cite Falvey Library / University pages; keep copy in `data/history_facts.json`.
- Progress bar tied to tile + WASM + texture readiness (SF Racing pattern, campus-scaled).

### 4.6 Photo-accurate landmark pass

Priority heroes (photo + lidar + ledger):

| Landmark | Why |
| --- | --- |
| St. Thomas of Villanova Church | Campus icon; twin spires; plaza |
| Drosdick Hall (Engineering) | Post-2024 expansion; Gothic precast |
| Awakening ("the Oreo") | Identity sculpture on Riley Ellipse |
| Vic Maggitti Hall | New library; replaces Kennedy |

Method: Manhattan-style: ground photos for facades, lidar for massing, DVRPC for roof plan, merged static meshes per material, instanced repeats for windows where honest. Reject outdated refs in the ledger.

---

## 5. Realism pass (checklist → mobile-friendly mapping)

Map the demo checklist to tiered delivery. Phone must stay usable; full desktop can show the full look.

| Effect | Desktop full | Phone | Notes |
| --- | --- | --- | --- |
| Layered terrain | Finer DEM + local sculpt | Same DEM, fewer sculpt layers | Replace 16 m grid |
| Normal / roughness maps | Full KTX2 sets | Half-res / shared atlases | Already partially present |
| AO | SSAO or GTAO-lite | AO-lite (keep) | Avoid GTAO on phone |
| HDRI sky | Keep + optional higher-res | Keep 1k blend | Already present |
| Soft shadows | Cascaded or dual-cascade PCSS | Single cascade soft (keep) | Cascade only if FPS holds |
| Fresnel water | SSR + Fresnel | Specular Fresnel, no SSR | Already split by tier |
| Backlit leaves | Translucency (keep) | Cheaper wrap lighting | |
| Dust | Particles (keep) | Fewer motes | |
| Sun rays | God rays (keep) | Off | |
| Motion blur | On, sharp UI | Off | |
| Cool/warm grade + grain | On | On (keep) | Film look is cheap relative to SSR |

Do **not** chase Manhattan clustered lights or SF Racing full baked GI until tiles and memory budgets pass. Prefer baked light probes per tile on desktop only.

---

## 6. Staged milestones (7 stages)

Each stage is a **bounded agent set** (suggest 1-3 agents, not a swarm). Pass/fail is binary. FPS targets are **on-device** (one laptop + one mid phone), not headless Playwright.

### Stage 0: Measure and freeze baselines

**Agents:** 1 (instrumentation + capture script).

**Work:** FPS overlay, memory counters, load waterfall; capture church / Maggitti / west woods / phone orbit.

**Pass:**

- [ ] Documented laptop FPS (full) and phone FPS (phone tier) on named devices.
- [ ] Cold load bytes and JS heap recorded.
- [ ] No code path changes beyond meters.

**Fail:** No device numbers → do not start Stage 2 streaming.

### Stage 1: Data foundation

**Agents:** 2 (lidar/DEM bake; OSM+name reconcile + ledger).

**Work:** Finer terrain; height table; name sync to official map; re-score remaining aerial findings after fix8.

**Pass:**

- [ ] Terrain step ≤ 4 m over campus bbox.
- [ ] ≥95% of named buildings have lidar or override heights.
- [ ] Residual aerial mismatch list published under `plans/` or `refs/` (counts, not necessarily zero).
- [ ] `blood check` / `blood test` still green if Blood touched; otherwise bake tests only.

**Fail:** Heights regress St. Mary's wing split or Maggitti footprint.

### Stage 2: Tile bake + streamer skeleton

**Agents:** 2 (baker; JS streamer).

**Work:** 256 m tiles, Meshopt/KTX2, residency + lookahead, budget HUD.

**Pass:**

- [ ] Hub tile + 8-neighbors stream under **1.5 ms**/frame average streamer time on laptop.
- [ ] Phone resident memory ≤ **180 MB** GPU estimate (or documented proxy).
- [ ] Cold interactive map ≤ **3 s** to first orbit on mid phone Wi‑Fi.
- [ ] Laptop ≥ **45 FPS**, phone ≥ **30 FPS** mid-campus orbit with life off.

**Fail:** Monolithic JSON still required for first paint.

### Stage 3: Landmark photo pass

**Agents:** 2 (church+Oreo; Drosdick+Maggitti).

**Work:** Hero mesh upgrades; ledger updates; material merges.

**Pass:**

- [ ] Side-by-side stills vs ledger photos for all four landmarks (human review).
- [ ] Phone FPS still ≥ **30** with landmarks in view.
- [ ] No new UNVERIFIED without ledger row.

### Stage 4: Realism tier polish

**Agents:** 1-2 (terrain/materials; post budget).

**Work:** Checklist in §5; cascade shadows only if Stage 2 FPS headroom ≥20%.

**Pass:**

- [ ] Checklist items marked done or explicitly deferred with reason.
- [ ] Laptop ≥ **45 FPS** with full cinematic; phone ≥ **30 FPS** with phone cinematic.
- [ ] Auto-drop watchdog still protects <30 FPS desktop GPUs.

### Stage 5: Campus life + overlays + loading

**Agents:** 2 (sim/shuttle; history loader + hours JSON).

**Work:** History facts screen; dining/hours static overlay; shuttle fidelity.

**Pass:**

- [ ] Loading facts rotate; attribution present.
- [ ] Hours overlay toggles without dropping below FPS floors (life on: laptop ≥40, phone ≥28).
- [ ] Shuttle follows Campus Loop stops list from University Parking & Transportation.

### Stage 6: Accessibility routing + interior pilots

**Agents:** 2 (graph; Maggitti+Connelly interiors).

**Work:** Step-free graph; two lobby interiors.

**Pass:**

- [ ] Accessible route from Maggitti to Connelly avoids stairs; distance shown.
- [ ] Interior enter/exit works on phone gestures.
- [ ] FPS floors held with one interior loaded.

### Stage 7: Engine decision gate

**Agents:** 1 (spike report only).

**Work:** Compare staying on Blood+custom GL vs Three.js (or similar) for tiles, KTX2, post, and interiors. Produce a go/no-go note in `plans/`.

**Pass:**

- [ ] Written recommendation with memory/FPS spike numbers.
- [ ] If migrate: staged port plan that preserves routes, ledger, and Pages deploy.
- [ ] If stay: list Blood/WASM constraints accepted for v2.x.

---

## 7. Risks and open questions

### 7.1 Is Blood the right engine at this scale?

**Today:** Blood 0.0.26 is a strong fit for **typed campus logic** (graphs, picks, sun, extrusion) compiled to a small WASM module, with WebGL2 owning the pretty pixels. That split already ships.

**Pressure points for v2:**

- Streamed glTF/KTX2 ecosystems, inspector tooling, and post stacks are mature in **Three.js / Babylon**; re-implementing them in bespoke `gl.js` raises maintenance cost.
- Blood `ui.web` is not a 3D host; expecting Blood to own clustered lights, SSR, and tile IO is a mismatch.
- Agent throughput: more custom GL means more one-off shader bugs per milestone.

**Recommendation (pending Stage 7 spike):** Keep Blood for **graph, search, routing, sun, and pick IDs**. Evaluate moving the renderer and tile streamer to Three.js (or keeping custom GL if Stage 2-4 stay inside budgets with lean agents). Do not rewrite logic and renderer in the same stage.

### 7.2 Other risks

| Risk | Mitigation |
| --- | --- |
| DVRPC / Nearmap license blocks shipping orthotiles | Trace to vectors/masks; credit; do not embed ortho in Pages without clearance |
| 2015 lidar older than Maggitti / Drosdick expansion | Prefer DVRPC 2025 + post-construction photos for those sites; lidar for massing elsewhere |
| Phone memory cliff with trees + life + tiles | Hard caps; west woods already thinned; streamer priorities |
| Scope creep to Cabrini / full interiors | Keep Cabrini out; interiors only for public lobbies |
| Agent spend | Stages sized 1-3 agents; Stage 0 gate; no parallel landmark swarm |
| Aerial audit drift | Re-run orthophoto compare after Stage 1; track residual count |
| University trademark / branding | Use names correctly; avoid implying official University product |

### 7.3 Open questions

1. May we ship **derived** color ground atlases sampled from DVRPC, or only vector traces?
2. Is there University permission for **lobby floor plans** suitable for public Web use?
3. Target devices for FPS gates (exact laptop GPU + phone models)?
4. Should v2 remain a **single Pages artifact**, or allow a CDN/tile host later?
5. After Stage 7, who signs the Blood vs Three.js call?
6. Do Delaware County parcels justify the request friction for the UNCERTAIN west-woods houses?

---

## Appendix A: Demo lessons (compressed)

**Playable Manhattan:** photo + lidar + city data; interiors; permit scaffolding; merge static meshes by material; chunked instancing; SSR, GTAO, clustered lights, upscaling.

**SF Racing:** offline bake to streamed 512 m tiles (DEM, aerial, ground, buildings, roads, vegetation, baked GI); 1.5 ms streamer budget; velocity lookahead; layer priorities; KTX2/Draco/Meshopt; HDRI; cascaded soft shadows; sun shafts; backlit foliage; cool-shadow / warm-highlight grade + grain; loading screens with maps and local history.

Campus v2 borrows the **data bake + stream + grade + history loader** pattern at smaller tile size, and the **material-merged heroes + instancing** pattern for landmarks, without copying city-scale light clustering until budgets allow.

## Appendix B: Lean agent policy

- Prefer **serial stages** over wide parallel remakes.
- One landmark pair per agent max in Stage 3.
- No agent may edit `.github/workflows` or regenerate all of `docs/` unless a later implementation PR explicitly scopes Pages rebuild.
- Every implementation PR cites the stage pass/fail checklist it claims.

## Appendix C: Source link checklist (verified live for this plan)

- PASDA DVRPC 2025 ortho dataset 3224: https://www.pasda.psu.edu/uci/DataSummary.aspx?dataset=3224
- DVRPC data license: https://catalog.dvrpc.org/dvrpc_data_license.html
- PASDA DVRPC 2015 LiDAR DEM dataset 3188: https://www.pasda.psu.edu/uci/DataSummary.aspx?dataset=3188
- USGS 3DEP products (free, no use restrictions): https://www.usgs.gov/3d-elevation-program/about-3dep-products-services
- USGS Delaware Valley HD 2015 LPC (OpenTopography): https://portal.opentopography.org/usgsDataset?dsid=USGS_LPC_DE_DelawareValley_HD_2015_LAS_2017
- OSM copyright / ODbL: https://www.openstreetmap.org/copyright
- Villanova maps hub: https://www.villanova.edu/university/undergraduate-admission/visit/maps-and-directions.html
- Villanova Official Campus Map PDF (July 2024): https://www.villanova.edu/content/dam/villanova/conferenceservices/documents/Campus%20Map%20and%20Directions%202024.pdf
- Montgomery County parcels: https://www.montgomerycountypa.gov/departments/data-mapping-services/core-datasets/parcels
- Montgomery County open data: https://gis.montcopa.org/opendata
- Delaware County data requests: https://delcopa.gov/odmi/data-requests

---

*Plan authored from a repo audit of Blood 0.0.26 sources, `web/*` renderer, `refs/*` ledger, `docs/refs/fix5_aerial_findings.md` (109 mismatches), and live checks of the data URLs above.*
