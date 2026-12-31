# Tone hardscape ledger (2026-12-30)

Bartley Hall front stairs + brick approach, St. Thomas church → cemetery SE patch, and main-campus brick walkways. Applied by `scripts/bake_tone_hardscape.py` into `data/campus.min.json` (shells / surfaces / `brick_paths`). Shader: `MAT_BRICKPATH` (21) in `web/gl.js` / `docs/gl.js` upgraded to herringbone with a pale outer edge.

Coordinates are campus metres (+x east, +z south). Prefer newest dated sources; reject pre-renovation where known.

## Sources

| Asset | Date | Date source | URL / path | Used? | Why |
|---|---|---|---|---|---|
| Wikimedia Bartley Hall front elevation | 2014-06-10 | EXIF | https://upload.wikimedia.org/wikipedia/commons/6/6d/Bartley-Hall-External-Front-Pic.jpg · `refs/bartley-wikimedia-2014.jpg` | used | Clear stair count: **7 lower + mid landing + 3 upper**; metal rails; brick plaza in foreground. No major facade renovation since. |
| DVRPC 2025 ortho (PASDA Nearmap leaf-off) | 2025 | aerial_year | https://www.pasda.psu.edu/uci/DataSummary.aspx?dataset=3224 · crops in `/opt/cursor/artifacts/refs/dvrpc2025-*.jpg` | used | Current Bartley oval brick, church–cemetery edge hardscape colours, main-campus path red vs grey. |
| Church SE notes (prior fix streams) | 2025–2026 | project | brick plaza + island near (35, −18); cemetery west ring | used | Locates the undefined grass/dirt patch SE of the church where it meets the Augustinian cemetery. |

## Bartley Hall front

| Finding | Location | Change | Source |
|---|---|---|---|
| Missing front stairs | door ~ (409.2, 142.1), outward (−0.815, −0.580) | Additive shell on Bartley id `23529504`: 3 upper risers + 1.15 m landing + 7 lower risers (rise 0.165 m, run 0.34 m), ~9.2 m wide; three iron handrails; right cheek planter | Wikimedia 2014-06-10 |
| Brick approach plaza | oval ~14 m out from door | `brickpad` ellipse (~22×14 m) with planted island + concrete edging | DVRPC 2025 |
| SE approach walks were concrete | path ids in `tone_brick_zones.bartley` | Moved into `brick_paths` (MAT_BRICKPATH) | DVRPC 2025 |

**UNVERIFIED:** Exact landing depth and rail post spacing (photo foreshortening); planter stone colour.

## Church → cemetery SE patch

| Finding | Location | Change | Source |
|---|---|---|---|
| Undefined dirt/grass band SE of church | box (15,−8)–(55,45) minus church/cemetery | Brick apron linking church-east plaza toward cemetery; mulch foundation bed along SE wall | DVRPC 2025 + prior notes |
| Brick plaza + island | (35, −18) | `brickpad` ring + `island` | prior church notes |
| Soft cemetery edge | west cemetery ring | Concrete curb + short iron posts | DVRPC 2025 |
| Long E–W walk still concrete | path `23547160` | Added to `brick_paths` | DVRPC 2025 |

**UNVERIFIED:** Exact fence post count/style along the cemetery; whether the apron brick is herringbone vs running bond at grade.

## Main-campus brick walks

DVRPC 2025 shows red brick (not grey concrete) on large stretches of the academic core. Allow-list only — do not flip every footway.

| Zone | Path ids (see `tone_brick_zones`) | Kept concrete | Source |
|---|---|---|---|
| Bartley court + SE oval feeds | 13 ids | service drives / parking connectors | DVRPC 2025 |
| Connelly / Sullivan–Sheehan / east quad | 13 ids | road-adjacent asphalt | DVRPC 2025 |
| Commons courtyard footways | 29 ids | courtyard already had `brickpad`; ribbons were grey | DVRPC 2025 + RAMSA Commons refs |
| Church east walk | `23547160` | neighbouring `23547159` / `23547161` left concrete | DVRPC 2025 |

Shader: `m == 21` now matches the herringbone used for plaza `m == 48`, with a pale ~18 cm outer edge on typical ribbon half-width.

## Review pairs

After captures under `/opt/cursor/artifacts/final/` (and before under `/opt/cursor/artifacts/tone_before/`):

- Bartley front / steps close — before vs after vs Wikimedia 2014
- Church default + church–cemetery close — before vs after vs DVRPC crop
- Aerial main-campus paths — before vs after (brick vs concrete) vs DVRPC crop
