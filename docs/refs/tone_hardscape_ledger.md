# Tone hardscape ledger (2026-12-30, review update 2026-12-31)

Bartley Hall cream facade + wide front stairs + brick approach, St. Thomas church → cemetery SE joint (no brick over graves), and main-campus brick walkways. Applied by `scripts/bake_tone_hardscape.py` into `data/campus.min.json`. Shader: `MAT_BRICKPATH` (21) herringbone + pale outer edge. Bartley walls: `MAT_STUCCO` via `wall_mat_for` in `geom.blood`.

Coordinates are campus metres (+x east, +z south). Prefer newest dated sources; reject pre-renovation where known.

## Sources

| Asset | Date | Date source | URL / path | Used? | Why |
|---|---|---|---|---|---|
| Villanovan Bartley Hall walkup | 2025 | article date | `/opt/cursor/artifacts/refs/bartley-villanovan-2025.jpg` · also `bartley-villanovan-2024.jpg` | used | Post-renovation: cream/off-white precast upper facade, fieldstone base + cheek planters, wide shallow full-bay stair, brick plaza. |
| Keating Bartley renovation photos | ~2002 | project age | `/opt/cursor/artifacts/refs/bartley-keating-*.jpg` | rejected for facade colour | Older renovation documentation; do not override 2024–25 cream precast read. |
| Wikimedia Bartley front | 2014-06-10 | EXIF | Wikimedia · `bartley-wikimedia-2014.jpg` | used (stair count only) | 7 lower + landing + 3 upper; reject for current facade colour. |
| DVRPC 2025 ortho | 2025 | aerial_year | PASDA dataset 3224 · `docs/refs/tone/dvrpc2025-*.jpg` | used | Bartley oval brick, church–cemetery edge, main-campus path red vs grey. |
| Villanova sacred-spaces church/cemetery photo | recent | site photo | `/opt/cursor/artifacts/refs/church-cem-sacred.jpg` | used | SE wall meets tombstone field: low retaining wall + hedge buffer; grass (not brick) to graves. |
| RAMSA The Commons courtyard photos | 2019-07-30 | firm gallery | `/opt/cursor/artifacts/refs/commons-ramsa-*.jpg` | used | Courtyard walks are pale concrete/bluestone with brick as inlay panels only — not full brick ribbons. |

## Bartley Hall front

| Finding | Location | Change | Source |
|---|---|---|---|
| Facade read as gray rubble | Bartley shell walls | `wall_mat_for` → `MAT_STUCCO` (cream) for “Bartley Hall” | Villanovan 2025 |
| Hard fold kinks on curved SW facade | OSM footprint edges near door | Densify SW curve (~1.6 m segs + slight outward bow); backup in `tone_bartley_footprint` | Villanovan 2025 |
| Missing / narrow steep stairs | door ~ (409.2, 142.1), out (−0.815, −0.580) | Additive shell: 3 upper + landing + 7 lower; rise 0.165 / run 0.40; **~14.8 m wide**; 4 iron rail lanes; fieldstone cheek planters | Villanovan 2025 (+ Wikimedia for tread count) |
| Plain extrusion entry | central bay | Projecting arched frame + glass doors/mullions, columned glass flanks, gold cross, fieldstone water table | Villanovan 2025 |
| Brick approach plaza | oval ~14 m out from door | `brickpad` ellipse with island + concrete edging; approach path `705834185` trimmed to stair foot | DVRPC 2025 |
| SE approach walks were concrete | `tone_brick_zones.bartley` | Moved into `brick_paths` | DVRPC 2025 |

**UNVERIFIED:** Exact rail post spacing; medallion / lettering (not modeled).

## Church → cemetery SE patch

| Finding | Location | Change | Source |
|---|---|---|---|
| Undefined SE foundation band | church SE buffer ∩ box (5,−5)–(42,28) | Mulch foundation bed (not brick apron into cemetery) | sacred-spaces + DVRPC 2025 |
| Brick plaza + island | (35, −18) | Keep / add `island` only; existing brick plaza paths remain | DVRPC 2025 |
| Tall cream “retaining wall” (wrong) | west edge shell | **Removed.** Prior bake used raised STONE + `MAT_LIME` (cream) volumes that read as a concrete barrier | findagrave + sacred-spaces walk |
| Cemetery west edge | LineString (34.8,38.1)→(55.3,16.2) | Low gray fieldstone curb (~0.22 m) + **black iron picket fence** (posts ~2.5 m, pickets ~0.14 m, rails) + green hedge volume (mat **56**, not LIME) | findagrave + sacred-spaces |
| Long E–W walk still concrete | path `23547160` | Added to `brick_paths` | DVRPC 2025 |

**Do not** pave the grass strip between plaza and graves with brick. **Do not** invent a tall wall without a 2023+ confirming photo.

**UNVERIFIED:** Exact fence post count/finial style; hedge species.

## Main-campus brick walks

DVRPC 2025 shows red brick on large stretches of the academic core. Allow-list only.

| Zone | Path ids | Status | Source |
|---|---|---|---|
| Bartley court + SE oval feeds | 13 ids | brick | DVRPC 2025 |
| Connelly / Sullivan–Sheehan / east quad | 13 ids | brick | DVRPC 2025 |
| Church east walk | `23547160` | brick | DVRPC 2025 |
| Commons courtyard footways | — | **REVERTED** — keep fix8 concrete paving + brickpad inlays; RAMSA photos confirm pale concrete walks, not full brick ribbons | RAMSA 2019 + DVRPC 2025 |
| Oreo / Riley Ellipse ring + spurs | `575595865` + `98000007`–`14` + Connelly spurs | brick (was gray MAT_PATH; fix8 unbrick reversed) + pale `over_pave` inner band on Connelly side; inner lawn kept | Tone Google 3D `14_oreo_loop_brick_google3d.jpg` + DVRPC 2025 |

## Area M — core roads vs red brick (Tone 19/20)

Zone: Lancaster Ave → rail, Tolentine/Monastery/church east to Vasey/Connelly/tennis/Lower Bartley. Supersedes Oreo-only Area J for car-graph cleanup.

| Finding | Change | Source |
|---|---|---|
| Internal OSM `service` ways drawn as asphalt with lane lines (esp. `23557323` Maggitti/Connelly spine; church/Tolentine loops; Bartley court feeds) | Converted roads→`footway` paths + `brick_paths` (`MAT_BRICKPATH` 21); removed from car graph | Tone Google aerial `20_core_roads_vs_brick_google_aerial.jpg` + DVRPC 2025 + model night `19_…` |
| Oreo ring still gray path | Force-brick `575595865` + Riley links (also in tone oreo zone) | Tone 14 + 20 |
| Real vehicle roads | Keep asphalt: Lancaster trunks, Commons entrance `578765779`, Ithan/lot approaches, Lower Bartley lot feeds | OSM highway=trunk/primary + aerial asphalt lots |
| Audit table | `docs/audits/core_roads_vs_brick.{json,csv}` — segment_id, old/new class, evidence | bake: `scripts/bake_core_surfaces.py` |
| Regression | `scripts/test_core_surfaces.py` — brick audit rows off car graph + on `brick_paths` | — |

**UNVERIFIED:** Exact OSM surface tags (extract already processed); some edge service stubs near lot mouths may need a later pass if aerial shows mixed asphalt apron.

## Area B — Church → Tolentine corridor (2026-12-31)

| Finding | Location | Change | Source |
|---|---|---|---|
| Phantom brick across monastery lot | OSM `1059369115`–`18` | **Removed** from `paths`; asphalt `drive` surfaces paint the lot interior | Tone model `2_model_church_to_tolentine_night.jpg` vs Google 3D `3_church_to_tolentine_google3d.jpg` |
| Narrow Mendel / church brick legs | `443469132`, `27030909`, `443466776`, … | Wider `w` (3.0–3.4 m); allow-list `church_tolentine` in `brick_paths` | DVRPC 2025 + Tone 3 |
| Tolentine apron vs brick ring | (−15, −72)–(40, −42) | Asphalt apron strip (not brick) along monastery / Tolentine drive edge | DVRPC 2025 |

## Area C — Connelly–Maggitti–tennis roundabout (2026-12-31)

| Finding | Location | Change | Source |
|---|---|---|---|
| Missing rear turnaround | ~(265, −81) behind Connelly / Maggitti | Circular asphalt loop + planted island + concrete curb + brick walk ribbon on Maggitti side | Tone `4_model_behind_connelly_circle_night.jpg` + `5_behind_connelly_circle_google3d.jpg` + DVRPC 2025 |

## Area E — Lancaster / SEPTA pedestrian bridge (2026-12-31)

| Finding | Location | Change | Source |
|---|---|---|---|
| Deck segment gaps | `web/site.js` `buildBridge` south spans | Overlapping spans on `L.deckAt`; rails use `deckAt` profile | Tone `7_model_church_to_south_bridge_over_tracks_night.jpg` |
| Rail clearance | Over Keystone south of Lancaster | Deck raised to `road + 7.9` m (≥ 7 m over rail bed) | DVRPC 2025 + SEPTA corridor |
| Regression guard | `scripts/test_lancaster_ped_bridge.mjs` | Deck step &lt; 0.3 m; rail clearance ≥ 7 m | — |

## Review pairs (PR #17 follow-up)

Cameras in `scripts/capture_tone_review.mjs`:
- Church / aerials: `CameraPose` (longer range).
- Cemetery fence + Bartley walkup: `__vuFreeCamera` with FOV in **radians** and heights above `__vuHeightAt` (plaza framing matching Villanovan 2025). Do not pass degree values into `__vuFov` on close shots.
- Bartley SW facade 3/4 aerial: `tone_*_bartley_facade_34` (windows beside entry).

Before: `/opt/cursor/artifacts/tone_before_review/` · After: `/opt/cursor/artifacts/final/` · Pairs: `/opt/cursor/artifacts/tone_pair_*.jpg`

- Church SE joint + fence walkalong — before vs after vs findagrave / sacred-spaces
- Bartley plaza walkup (+ 25 m check) — before vs after vs Villanovan 2025
- Aerial quad / Commons — before vs after (Commons stays concrete)

## Bartley SW continuous curve (post-#17)

Per-segment bow densify in #17 sharpened the two main entrance-bay kinks (~18°/14° → ~27°/24°) and dropped shader windows (segments &lt; 1.8 m). Follow-up:

- Catmull-Rom through the original soft SW control points; adjacent segment turns &lt; 6°.
- `tone_sw_ends = [ax, az, bx, bz]` endpoint coordinates; Blood resolves indices **after** `clean_ring` (winding flips invalidate stored lo/hi).
- Reflected Catmull pads + Laplacian smooth: no inward end hooks, no cm-scale rounding zigzag.
- `emit_smooth_arc_walls` (smooth normals + arc-length UV starting at 0.001); `prepareMesh` sets `L = tone_sw_arc`.
- Guards: `scripts/test_tone_hardscape.py` (max turn &lt; 6°) and `scripts/test_bartley_curve_mesh.mjs` (real mesh: outside walls match ccc88bb, curve ≥33 with no clipped column, SW ≥56, no smooth across &gt;30° corners).
