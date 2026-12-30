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
| Building AABB picking | Canvas event coordinates |
| Pedestrian graph + Dijkstra walking routes + turn text | Search/category/details/route panels |
| Search / category filter state | DOM bindings |

Blood cannot drive a full PBR campus renderer through `ui.web` today (that package is a 2D UI host). The honest Blood-centric approach used here is: **Blood owns the scene and interaction math; WebGL2 is a dumb drawer.**

## Features

- Orbit, pan (shift-drag), and zoom with mouse and touch (including Safari)
- Main, south, and west campus plus the Commons from OpenStreetMap footprints, paths, roads, rail, greens, water, plazas, and stadium bowl (Cabrini campus in Radnor is out of scope)
- Dynamic Villanova time-of-day lighting: Blood computes real sun azimuth/elevation from campus coordinates; WebGL shading, cast shadows, sky/ambient, and night windows follow it. Default is live America/New_York time; scrub with the compact clock control or `?time=HH:MM` (optional `?date=YYYY-MM-DD` for testing)
- Click/tap a named building for name, category, height, and curated sourced facts when available
- Search + category filter (landmark-aware building list)
- Walking directions between buildings along OSM footways (simplified steps whose distances sum to the total)
- Ear-clipped roofs for concave footprints; landmark massing for the church, Finneran Pavilion, and stadium
- Roof labels for every named building (collision + zoom LOD)
- **Textured 3D** look: Poly Haven CC0 stone/brick/slate/grass textures, pitched roofs near the historic core, terracotta Alumni Hall roof, twin-spire St. Thomas church, instanced trees, baked ground map, distance haze — all wired into the existing time-of-day lighting (phone quality tier thins trees and window detail)
- **Cinematic** quality toggle (on by default, `?cine=0` to start flat): CC0 Poly Haven HDRI sky blended across dawn, day, golden hour, dusk, and night; terrain relief; normal and roughness variation; SSAO; soft shadows; leaf translucency; subtle particles; film grade, bloom, grain, and vignette. Phones keep the grade, bloom, AO-lite, and soft shadows, and skip SSR, god rays, and motion blur. Optional **After rain** toggle wets roads. UI and labels stay sharp.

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

## Data sources

- **OpenStreetMap** contributors — building footprints, roads, footways, rail, green space, water, plazas. © OpenStreetMap, [ODbL](https://opendatacommons.org/licenses/odbl/).
- Origin: St. Thomas of Villanova Church OSM way center (~40.03598, −75.34329). Local frame: **+X east, +Y up, +Z south**.
- Building heights use OSM `height` / `building:levels` when present; otherwise campus defaults from the extract.
- Curated short descriptions cite public Villanova sources; unknown fields are omitted, never invented.
- Shipped runtime data is `data/campus.min.json` only (compact). Rebuild from `data/raw/` with `scripts/bake_campus.py`.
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
scripts/build_site.sh  WASM + docs staging
```

## Known gaps

- Landmark massing is distinctive but simplified (church twin spires, pavilion roof block, stadium walls) — not photogrammetry.
- Unnamed OSM footprints are drawn but not listed as clickable details targets.
- Turn-by-turn steps are geometric (left/right/straight), not named campus walkways.
- No interior routing; graph follows outdoor pedestrian paths and walkable roads.
- `ui.web` is unused; 3D goes through WebGL2 as explained above.
