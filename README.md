# Interactive 3D Villanova Map

Interactive 3D map of Villanova University (Villanova, PA) with building details and walking directions. **Application logic is written in [Blood](https://blood-lang.org)** and compiled to WebAssembly. A thin JavaScript layer loads the module, uploads Blood-generated meshes to WebGL2, and hosts the HTML UI.

Live (after Pages is enabled): [https://aditano.github.io/interactive-3d-villanova-map/](https://aditano.github.io/interactive-3d-villanova-map/)

## Blood version

Pinned toolchain: **0.0.26** (`toolchain: "0.0.26"` in `package.blood`).

```sh
curl -fsSL https://blood-lang.org/install.sh | sh
export PATH="$HOME/.blood/bin:$PATH"
blood toolchain use 0.0.26
```

WebAssembly builds need `wasm-ld` (LLVM LLD) and a wasm32-capable Clang.

## What is in Blood vs JavaScript

| In Blood (WASM) | Thin JS / HTML |
|---|---|
| Campus JSON parse | `fetch` + pass bytes into `vm_load` |
| Footprint extrusion, landmark massing, path/road ribbons | WebGL2 draw of Blood vertex/index buffers |
| Orbit / pan / zoom camera + view-projection matrix | Pointer / wheel / pinch forwarding |
| Building footprint picking | Tap recognition (`web/nav.js`) and canvas events |
| Pedestrian graph + A* walking routes + turn text | Search/details/route panels, geolocation, live weather, glowing route line |
| Search / category filter state | DOM bindings |
| Hand-modelled landmarks (`hero.blood`) | Terrain draping, lighting, post-processing |
| Sun position | Campus simulation (`web/sim.js`) |
| | Traced site work, traffic signals and the Lancaster bridge (`web/site.js`) |
| | Crosswalk stripes and signal cycle (`web/crossings.js`) |

Blood cannot drive a full PBR campus renderer through `ui.web` today (that package is a 2D UI host). **Blood owns the scene geometry and interaction math; JavaScript and WebGL2 own rendering and the ambient simulation.**

## Features

- Pan with left-drag, orbit with right-drag, and zoom with the wheel, plus touch gestures (including Safari)
- Main, south, and west campus plus the Commons from OpenStreetMap footprints, paths, roads, rail, greens, water, plazas, and stadium bowl (Cabrini campus in Radnor is out of scope)
- Dynamic Villanova time-of-day lighting: Blood computes real sun azimuth/elevation from campus coordinates; WebGL shading, cast shadows, sky/ambient, and night windows follow it. The clock always follows America/New_York; `?time=HH:MM` and `?date=YYYY-MM-DD` pin it for testing
- Click or tap a named building to open a sheet with its name, what it is, a short description and a sourced year when one is published. Dragging, pinching and long presses never select. Tap empty ground, swipe the sheet down, press × or press Escape to deselect
- Search (landmark-aware building list; former names such as "CEER" and "Law School" also match). On desktop and tablet the search and directions drawer starts off-screen: the caret at the right edge opens and closes it, and Escape or a click on the map closes it. Phones keep the bottom sheet
- **Route from here** and **Route to here** on every building: start from your location or from a building or spot you pick, then follow a glowing A* route along OSM footways and over the Lancaster bridge, with distance and walking time at 1.4 m/s. Routes cross a road only at a mapped crosswalk, bridge or underpass (`data/crossings.json`)
- Ear-clipped roofs for concave footprints; hand-modelled St. Thomas church, Drosdick Hall, Vic Maggitti Hall, Villanova Stadium and the Oreo; St. Mary's Hall is built wing by wing from lidar heights (`wings.blood`)
- Walks, roads, curbs, beds and furniture in front of Drosdick Hall and the church, plus mulch beds at Falvey, Connelly and Bartley
- Lancaster Avenue & Ithan Avenue intersection traced from the DVRPC 2025 orthophoto: lanes, turn lanes, crosswalks, signal mast arms, signs and verges
- Campus accuracy overrides in `data/building_overrides.json`; dated reference ledger in `refs/ledger.json` / `refs/LEDGER.md`
- Roof labels for every named building (collision + zoom LOD)
- **Textured 3D** look: Poly Haven CC0 stone/brick/slate/grass textures, pitched roofs near the historic core, terracotta Alumni Hall roof, twin-spire St. Thomas church, instanced trees, distance haze, and a tint-and-outline selection that keeps materials visible. The phone tier thins trees and lowers resolution.
- **Campus life**, always on: Wildcat Shuttle buses on the Villanova Campus Loop (weekdays 7:30–22:30, with dwell at each stop), lane-following traffic, and pedestrians whose numbers follow class-change times and who wait for the walk signal at signalized crossings. Phones cap the counts, and the simulation pauses in hidden tabs.
- **Cinematic** rendering, chosen automatically from the GPU and frame time: CC0 Poly Haven HDRI sky blended across dawn, day, golden hour, dusk, and night; terrain relief; normal and roughness variation; SSAO; PCSS soft shadows; screen-space reflections; leaf translucency; subtle particles; god rays; motion blur; film grade, bloom, grain, and vignette. Phones keep the grade, bloom, AO-lite, and soft shadows, and skip SSR, god rays, and motion blur. Live weather from Open-Meteo (National Weather Service as backup) shows as an icon beside the clock and wets roads in rain; `?weather=clear|clouds|rain|snow|storm` forces a condition and shows a debug label. UI and labels stay sharp. Software renderers fall back to a low tier with flat shading and no post-processing; force a tier with `?quality=full|phone|low`.

## Build

```sh
export PATH="$HOME/.blood/bin:$PATH"
blood check
blood test
blood lint
./scripts/build_site.sh   # writes docs/ for GitHub Pages
```

Refresh OSM-derived data (optional; needs network):

```sh
# Source extract lives at data/raw/villanova_osm.json
python3 scripts/bake_campus.py
python3 scripts/bake_geometry.py   # roofs, base heights, lots and fields
python3 scripts/bake_sites.py      # traced fronts, bridge graph, aliases
(cd scripts && python3 bake_intersection.py)  # only the Lancaster & Ithan site
python3 scripts/bake_st_marys.py   # per-wing St. Mary's Hall and its parking
python3 scripts/bake_crossings.py  # crossings and the walk graph
python3 scripts/bake_tone_areas.py # Tone areas A-M and campus-wide stall rows (run last; --undo before rerunning other bakers)
./scripts/build_site.sh
```

## GitHub Pages

This repo commits a prebuilt static site in `docs/` (with `.nojekyll` and relative asset paths). Enable Pages on `main` → deploy from `/docs`. No custom Actions workflow, no LFS, no paid APIs.

Local preview of the project subpath:

```sh
mkdir -p /tmp/pages/interactive-3d-villanova-map
cp -R docs/. /tmp/pages/interactive-3d-villanova-map/
python3 -m http.server 8765 -d /tmp/pages
# open http://127.0.0.1:8765/interactive-3d-villanova-map/
```

Browser tests (Playwright in `.tools/`, site served at `MAP_BASE`, default port 8790):

```sh
node scripts/layout_sim_test.mjs
node scripts/touch_test.mjs
node scripts/go_test.mjs
node scripts/drawer_test.mjs
python3 scripts/test_planting_beds.py
python3 scripts/test_site_integrity.py
python3 scripts/test_crossings.py
python3 scripts/test_lot_stripes.py
python3 scripts/test_tone_areas.py
node scripts/test_core_surfaces.mjs
node scripts/test_ped_bridge.mjs
node scripts/test_ithan_bridge.mjs
node scripts/test_keystone_underpass.mjs
node scripts/test_intersection_align.mjs
node scripts/test_dougherty_sign.mjs
# scripts/cross_device_test.mjs still targets the removed category and From/To menus
```

## Data sources

- **OpenStreetMap** contributors — building footprints, roads, footways, rail, green space, water, plazas. © OpenStreetMap, [ODbL](https://opendatacommons.org/licenses/odbl/).
- Origin: St. Thomas of Villanova Church OSM way center (~40.03598, −75.34329). Local frame: **+X east, +Y up, +Z south**.
- Building heights use OSM `height` / `building:levels` when present; otherwise campus defaults from the extract.
- Curated short descriptions cite public Villanova sources; unknown fields are omitted, never invented.
- Shipped runtime data is `data/campus.min.json`, `terrain.json`, `props.json`, `trees.min.json`, `sites.json`, `crossings.json` and `building_info.json`.
- See `data/ATTRIBUTION.md`.
- Wildcat Shuttle stops: Villanova Parking & Transportation, Villanova Campus Loop. Awakening (“the Oreo”): Falvey Library notes on Jay Dugan’s 1985 sculpture. Vic Maggitti Hall: Villanova press release, opened 19 October 2026 as the new home of Falvey Library.
- Cinematic skies are CC0 Poly Haven HDRIs. See `data/ATTRIBUTION.md`.

## Layout

```
package.blood          Blood package (toolchain 0.0.26, math + graph)
*.blood                Campus, camera, geom, pick, route, app, wasm_api, tests
data/campus*.json      Baked campus + walk graph
web/                   Source static host (copied into docs/)
docs/                  GitHub Pages site
scripts/bake_campus.py Data bake
scripts/bake_sites.py  Traced Drosdick and church fronts
scripts/bake_intersection.py  Lancaster & Ithan intersection
scripts/bake_st_marys.py  St. Mary's Hall wings and parking
scripts/bake_crossings.py  Road crossings and walk graph
scripts/bake_tone_areas.py Tone areas A-M (sources in docs/refs/tone_areas_ledger.md)
scripts/aerial_compare.py  Model vs DVRPC 2025 orthophoto
refs/                  Reference sources and observation notes
scripts/build_site.sh  WASM + docs staging
scripts/capture_final.mjs  Screenshot and video capture
scripts/capture_fixes.mjs  Reference comparisons and aerial overlays
scripts/*_test.mjs     Browser tests
```

## Known gaps

- Landmark models are simplified and generic buildings share procedural facades. This is not photogrammetry.
- The shuttle stop order is inferred; Villanova publishes the stops but not their sequence.
- The steps at the south end of the Lancaster bridge are simplified.
- Unnamed OSM footprints are drawn but not listed as clickable details targets.
- Turn-by-turn steps are geometric (left/right/straight), not named campus walkways.
- No interior routing. The graph follows outdoor walkways and, where none connects, the edge of campus drives.
- Seven buildings (Picotte, Delurey, Military Sciences, O'Dwyer, Middleton, Greenhouse, Galberry) have no mapped crossing on their side of the road, so their routes start at the nearest reachable walkway. Some walks, such as Tolentine to Falvey, detour to reach a mapped crossing.
- `ui.web` is unused; 3D goes through WebGL2 as explained above.
