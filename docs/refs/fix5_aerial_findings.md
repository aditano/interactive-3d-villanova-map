# Aerial comparison of the Villanova model with DVRPC 2025 imagery (fix5)

This audit lists 109 mismatches between the 3D model and the DVRPC 2025 orthophoto across nine tiles. 9 of them are marked UNCERTAIN in whole or in part. None of these mismatches were fixed in this PR.

The biggest gaps are three large missing structures (the St. Augustine Center, the SAC Lot garage and the Lower Bartley garage), the athletic grounds on West Campus and around Pike Field, and the absence of trees outside the central campus. Most building footprints and road centrelines line up well.

## Most visible mismatches

Every finding scored 6 or higher, most visible first. The full lists are in the tile sections.

| Rank | Score | Tile | Category | Location | Mismatch |
|---|---|---|---|---|---|
| 1 | 10 | law | building | (291, -103) SAC Lot garage, south of the rail line | A parking garage of about 100 × 38 m (3,800 m²) is absent. The OSM outline (way 23547151) fits the visible deck. |
| 2 | 10 | law | building | (211, -160) St. Augustine Center | A building of about 70 × 38 m with two courtyards (about 2,500 m²) is absent. The OSM outline (relation 1474025) fits. |
| 3 | 9 | west_nw | field | (-225, -653) Higgins Soccer Complex, west of St. Clare Hall | The fenced artificial-turf complex (about 150 × 120 m, 18,400 m²), with two marked pitches and bleachers between them, is plain grass in the model. |
| 4 | 9 | west_ne | trees | (130, -700) woods east and north of the West Campus halls | The model has no trees in this tile. Dense woodland covers most of the on-campus land here, roughly x = 0 to 270 and z = -900 to -520. |
| 5 | 9 | main_east | building | (535, 63) Lower Bartley Lot garage | A parking deck of about 75 × 26 m (roughly 2,000 m² visible) is absent. The 2,800 m² OSM outline (way 26944734) sits about 15 m south of the visible deck, so the model's aisle lines run up to about 15 m onto grass. (certain for the missing deck; **UNCERTAIN** for its size, since part may be below grade) |
| 6 | 9 | athletics | field | (396, 436) Pike Field (OSM way 22171609) | The whole 28,000 m² polygon is drawn as one striped artificial-turf field. In reality most of it is natural grass, and the polygon also covers the softball complex, the sidewalk and tree row along Lancaster Avenue, and a wooded wedge west of the softball field. |
| 7 | 8 | west_nw | parking | (-158, -603) south and east of Higgins | One L-shaped lot (6,150 m² in OSM), with two double-loaded rows south of the field and a row along its east side, is reduced to narrow service roads on grass. |
| 8 | 8 | athletics | field | (344, 432) Villanova Softball Complex | The 4,250 m² complex is indistinguishable from the surrounding striped turf. Missing are the dirt infield of about 30 × 30 m at (325, 428), the outfield fence arc, the foul lines and the V logo. The data outline itself fits the field. |
| 9 | 8 | athletics | track | (560, 330) Villanova Stadium | The red 8-lane running track (OSM relation 38953, about 3,800 m² of track, roughly 10 m wide) and the infield areas inside both bends are missing. The model shows only the football field on grass. |
| 10 | 7 | west_nw | court | (-320, -730) tennis courts north-west of Higgins | All 8 tennis courts are missing. The fenced block is about 135 × 38 m (5,000 m²) and is grass in the model. |
| 11 | 7 | west_nw | parking | (-87, -731) north of St. Clare Hall | A lot of about 125 × 55 m (5,100 m²) with several rows of stalls keeps only its drive aisles. |
| 12 | 7 | west_nw | trees | (-360, -620) and (-150, -880) around the west campus | The model has no trees in this tile. Woods line the railway to the south-west, the stream corridor north of the tennis courts and the Dundale grounds. |
| 13 | 7 | west_ne | building | (90, -845), (95, -797), (110, -710), (128, -620), (183, -655), (210, -567) in the woods east of the halls | Six houses of roughly 200–350 m² each, inside the OSM campus boundary, are missing. Modelled driveways reach four of them and end in empty grass. (certain that the houses are missing; **UNCERTAIN** whether the university owns them, since several of the drives are tagged private in OSM) |
| 14 | 7 | commons | parking | (-90, 185) to (200, 295) drive south of the Commons | Rows of parking stalls line about 300 m of this drive. The model draws only the road, and several model trees stand where the stalls are. |
| 15 | 7 | main_east | parking | (645, 265) east of Finneran Pavilion | A large lot, roughly 4,000 m² inside the tile and continuing east, is only aisle roads over grass. The aisles themselves line up. |
| 16 | 7 | south | trees | (120, 540) central lawn and all of South Campus | The model has no trees south of South Ithan Avenue (`trees.min.json` ends at z≈370). DVRPC and Google show dozens of mature trees across the central lawn and dense tree cover along the west and south edges. |
| 17 | 7 | athletics | parking | (670, 320) east of the stadium | A large surface lot with several aisles is drawn as bare drive lanes on grass. About 2,500 m² of it lies inside this tile, and it continues north and east. |
| 18 | 6 | west_nw | parking | (-232, -740) between the tennis courts and Higgins | A lot of about 120 × 40 m (3,300 m²) is reduced to its aisles. |
| 19 | 6 | west_ne | parking | (50, -619) east of Welsh, Rudolph and Moulden | Perpendicular stalls line about 220 m of the inner drive (2,070 m² in OSM). The model draws only the drive. |
| 20 | 6 | main_north | parking | (35, -268) yard behind Mendel, around the Greenhouse | Roughly 3,000 m² of continuous asphalt with parking rows surrounds the Greenhouse between Mendel and North Spring Mill Road. The model has only narrow service roads separated by grass. |
| 21 | 6 | law | parking | (430, -120) around the Steam Plant | Parking rows and paved yard on both sides of the plant, roughly 1,500–2,000 m² in total, are only a 4.2 m road in the model. More angled stalls line the southwest side of the drive near (365, -135). |
| 22 | 6 | commons | roof | (100, 210) the Commons residence halls | The real roofs mix white flat sections with grey mansard edges. The model gives every hall a uniform grey roof. |
| 23 | 6 | main_east | parking | (465, -75) and (555, -25), Facilities Management and Faris lab | The paved yard around Facilities and the stalls on both sides of the drive east of Faris (about 17 m wide overall) are only a 4.2 m road. |
| 24 | 6 | athletics | trees | (450, 490) SE edge of Pike Field and (290, 460) west of the softball field | The model has no trees anywhere in this tile. Rows of trees line the SE and NE edges of Pike Field, and the wedge between the softball field and the rail line is wooded. |

## Patterns across tiles

- **Trees stop at a fixed box.** All modelled trees lie between x≈-393 and x≈429 and between z≈-454 and z≈370. Most of West Campus and South Campus, the athletics grounds, St. Mary's Hall and the area around Finneran Pavilion are bare.
- **Service drives are one narrow width.** Most campus drives are 4.2 m wide in the data. Real drives, entrances and junctions are often 8–12 m wide, and many crosswalks are about half their real length.
- **Parking is often only a drive aisle.** Many lots and roadside stall rows have no paved surface.
- **Generic roofs.** Several flat-roofed residence halls have pitched roofs, and multi-part roofs are single slabs.
- **No clearly rotated building was found.** Footprint differences are limited to a few small buildings, and most of those are uncertain.

## Method

- **Images.** Each `fix5_aerial_<tile>.jpg` shows the DVRPC 2025 orthophoto on the left, the model in the middle and a 50% blend on the right. Every panel covers the same 400 × 400 m square at 1000 × 1000 px (0.4 m per pixel), north up.
- **Source.** DVRPC 2025 orthoimagery from PASDA (https://www.pasda.psu.edu/uci/DataSummary.aspx?dataset=3224). Google zoom-20 imagery of unknown date was used as a second opinion.
- **Render.** Orthographic straight-down camera, phone quality tier with all 900 trees enabled, 17 June at 13:00, clear weather, no fog. People and moving traffic are hidden. Static parked cars in lots remain.
- **Alignment.** An early capture shifted ground layers 6–8 m toward each tile centre. That was a capture-only shader bug, fixed in commit 7491f9f, and every image here was rendered after the fix. Cross-correlating each render with the model's own road and building data gives a shift of 0.4 m or less in every tile. One quadrant of the athletics tile gave a 12 m outlier for roads, in an area where the turf surface covers much of the ground.
- **Measuring.** Offsets and sizes were read by eye from zoomed crops with a 5 or 10 m grid, with the model's data outlines drawn over the photo. Expect about ±1–2 m. Areas quoted from OSM come from the OSM outline. Crosswalk numbers (#n) refer to the table in `fix5_crosswalks_counts.md`.
- **Coordinates.** (x, z) in metres from 40.03598, -75.34329. +x is east and +z is south.
- **Visibility score.** 10 is a dominant feature of the tile, 7 a missing large lot or court block, 4 a missing path or a 5 m offset, and 1 a small detail. Scores are judgement calls, and the order within one score is arbitrary.

## Coverage

The nine tiles cover 97.1% of the 1.03 km² OSM campus boundary (way 68730290) and every named building in the model. Four edge strips fall outside the grid and were not audited: about 16,100 m² west of `west_nw`, 9,300 m² east of the stadium, 3,800 m² east of `law` and 700 m² west of `main_west`.

| Tile | Area | x range | z range |
|---|---|---|---|
| west_nw | West campus NW: Higgins field, tennis, Dundale | -420 to -20 | -900 to -500 |
| west_ne | West campus NE: apartments, St. Mary's north | -20 to 380 | -900 to -500 |
| main_north | Mendel, John Barry, station | -310 to 90 | -500 to -100 |
| law | St. Mary's, Garey, law school, garage | 90 to 490 | -500 to -100 |
| main_west | Main campus west: Drosdick, Lancaster offices | -530 to -130 | -100 to 300 |
| commons | Church, Tolentine, Commons | -130 to 270 | -100 to 300 |
| main_east | Connelly, Bartley, Finneran | 270 to 670 | -100 to 300 |
| south | South campus | -100 to 300 | 300 to 700 |
| athletics | Stadium, Pike Field, Mullen | 300 to 700 | 300 to 700 |

## Limits and uncertainty

- DVRPC 2025 is leaf-off with long shadows. Bare trees and features in shadow are easy to miss.
- Tall roofs lean a few metres in the photo, so roof shifts of 1–3 m were generally ignored.
- The model is rendered in summer. Colour and season differences were ignored unless the surface type is clearly wrong.
- 18 of the 79 mapped crosswalks were confirmed only in Google imagery. Their state in 2025 is UNVERIFIED.
- **UNVERIFIED:** Vic Maggitti Hall at (252, -59) was under construction in DVRPC 2025. Its outline roughly fits the site, but the finished roof and surroundings cannot be checked.
- This is a visual review. Small paths, sheds and individual trees may have been missed, and off-campus land gets at most one line per tile.

## Findings by tile

### west_nw (West campus NW: Higgins field, tennis, Dundale)

Image: `fix5_aerial_west_nw.jpg`

| Score | Category | Location | Mismatch | Confidence |
|---|---|---|---|---|
| 9 | field | (-225, -653) Higgins Soccer Complex, west of St. Clare Hall | The fenced artificial-turf complex (about 150 × 120 m, 18,400 m²), with two marked pitches and bleachers between them, is plain grass in the model. | certain |
| 8 | parking | (-158, -603) south and east of Higgins | One L-shaped lot (6,150 m² in OSM), with two double-loaded rows south of the field and a row along its east side, is reduced to narrow service roads on grass. | certain |
| 7 | court | (-320, -730) tennis courts north-west of Higgins | All 8 tennis courts are missing. The fenced block is about 135 × 38 m (5,000 m²) and is grass in the model. | certain |
| 7 | parking | (-87, -731) north of St. Clare Hall | A lot of about 125 × 55 m (5,100 m²) with several rows of stalls keeps only its drive aisles. | certain |
| 7 | trees | (-360, -620) and (-150, -880) around the west campus | The model has no trees in this tile. Woods line the railway to the south-west, the stream corridor north of the tennis courts and the Dundale grounds. | certain |
| 6 | parking | (-232, -740) between the tennis courts and Higgins | A lot of about 120 × 40 m (3,300 m²) is reduced to its aisles. | certain |
| 5 | parking | (-348, -677), (-307, -632), (-189, -849) south of the tennis courts, west of Higgins, west of Picotte Hall | Three smaller lots (about 1,500, 1,050 and 1,250 m²) are missing their stall areas. All six missing lots total about 18,300 m², or about 14,000 m² beyond the roads already drawn. | certain |
| 5 | building | (-178, -878) west of Picotte Hall at Dundale | A barn-like building of about 23 × 17 m (roughly 350–400 m²) is missing, along with a cluttered yard on its south side. It is inside the campus boundary and absent from OSM. | certain |
| 4 | court | (-179, -529) south of the Higgins lot | A basketball court of about 32 × 18 m (580 m²) is missing. | certain |
| 4 | court | (-160, -545) and (-137, -553) east of that basketball court | Two sand volleyball courts, each about 21 × 13 m (550 m² together), are missing. | certain |
| 4 | path | (-360, -805) meadow north-west of the tennis courts | Three mown trails about 2–3 m wide cross the meadow in a triangle between roughly (-410, -810), (-320, -840) and (-320, -785), about 300 m in total. None are modelled. | certain |
| 3 | crosswalk | (-152, -691) south-west of Burns Hall | Crosswalk #70 is about 12 m long in the imagery, while the model paints only about 4–5 m over the road. The painted part sits about 3–4 m west of the real zebra's centre. | certain |

**Matches well:** The footprints and rotation of St. Clare, Jackson, Gallen, Burns and Picotte Halls, and the quad plaza at (-55, -651) with its radiating paths fit the imagery. The pond at (-166, -789) is present, and its 600 m² outline fits the water.

Off campus, houses and woods outside the boundary are mostly absent.

### west_ne (West campus NE: apartments, St. Mary's north)

Image: `fix5_aerial_west_ne.jpg`

| Score | Category | Location | Mismatch | Confidence |
|---|---|---|---|---|
| 9 | trees | (130, -700) woods east and north of the West Campus halls | The model has no trees in this tile. Dense woodland covers most of the on-campus land here, roughly x = 0 to 270 and z = -900 to -520. | certain |
| 7 | building | (90, -845), (95, -797), (110, -710), (128, -620), (183, -655), (210, -567) in the woods east of the halls | Six houses of roughly 200–350 m² each, inside the OSM campus boundary, are missing. Modelled driveways reach four of them and end in empty grass. | certain that the houses are missing; **UNCERTAIN** whether the university owns them, since several of the drives are tagged private in OSM. |
| 6 | parking | (50, -619) east of Welsh, Rudolph and Moulden | Perpendicular stalls line about 220 m of the inner drive (2,070 m² in OSM). The model draws only the drive. | certain |
| 4 | road | (-15, -840) east of Picotte Hall at Dundale | A drive of about 100 m links the Dundale drive at (-60, -822) to the end of the modelled driveway at (30, -853). The model leaves that gap. | certain (clear in Google, partly shadowed in DVRPC) |
| 3 | plaza | (7, -522) quad between Gallen and Klekotka Halls | The model draws a solid paved disc about 14 m across. The real plaza is a paved ring around a planted centre. | certain |
| 1 | structure | (15, -720) and (45, -644) beside the parking row | Two walled enclosures of about 8 × 8 m, probably dumpster pens, are missing. | certain |

**Matches well:** The footprints and rotation of Welsh, Rudolph, Moulden and Klekotka Halls fit the imagery. The lot at (152, -528) and crosswalks #71 and #72 near (115, -513) line up with the imagery.

Off campus, houses and woods outside the boundary are mostly absent.

### main_north (Mendel, John Barry, station)

Image: `fix5_aerial_main_north.jpg`

| Score | Category | Location | Mismatch | Confidence |
|---|---|---|---|---|
| 6 | parking | (35, -268) yard behind Mendel, around the Greenhouse | Roughly 3,000 m² of continuous asphalt with parking rows surrounds the Greenhouse between Mendel and North Spring Mill Road. The model has only narrow service roads separated by grass. | certain |
| 4 | trees | (-120, -460) around the courts and Farley Hall | Model trees end near z = -450. The wooded strip between the courts and the railway, and the trees around Farley, are missing. | certain |
| 4 | road / crosswalk | (55, -362) junction north-west of Villanova Station | The junction is one paved area about 20 m across, spanned by a continuous zebra of about 20 m. The model has two separate roads, so crosswalk #11 is painted as two pieces of about 7 m with a grass gap of about 5 m. | certain |
| 4 | road | (-20, -414) south of Farley Hall | The drive is about 9 m wide in the imagery and about 5–6 m in the model (4.2 m in the data). Crosswalks #9 and #10 are clipped to about 5 m as a result. | certain |
| 3 | plaza | (-45, -198) between John Barry Hall and Mendel Field | The square plaza with the "V" emblem, about 10 × 10 m, is drawn as a narrow path across grass. | certain |
| 3 | paving | (-80, -120) drive between Tolentine Hall and Mendel Field | The drive widens to about 10–12 m here, against about 5 m in the model, and a brick plaza on its north-east side near (-78, -128) is missing. Crosswalks #68 and #69 span only the narrow modelled road. | certain |
| 2 | parking | (38, -380) north-west of the station junction | A paved pull-off of about 20 × 8 m with a few parked cars, on the north-east side of the road, is missing. | certain |

**Matches well:** The footprints of Mendel, John Barry, White, Fedigan, Chemical Engineering and Farley Halls; Google confirms Mendel's outline where DVRPC shows lean and shadow. The path from Farley to the station follows the real route within about 1–2 m, and the Mendel Field ring and both basketball courts at (-122, -492) and (-91, -473) are in the right place.

Off campus, houses and woods outside the boundary are mostly absent.

### law (St. Mary's, Garey, law school, garage)

Image: `fix5_aerial_law.jpg`

| Score | Category | Location | Mismatch | Confidence |
|---|---|---|---|---|
| 10 | building | (291, -103) SAC Lot garage, south of the rail line | A parking garage of about 100 × 38 m (3,800 m²) is absent. The OSM outline (way 23547151) fits the visible deck. | certain |
| 10 | building | (211, -160) St. Augustine Center | A building of about 70 × 38 m with two courtyards (about 2,500 m²) is absent. The OSM outline (relation 1474025) fits. | certain |
| 6 | parking | (430, -120) around the Steam Plant | Parking rows and paved yard on both sides of the plant, roughly 1,500–2,000 m² in total, are only a 4.2 m road in the model. More angled stalls line the southwest side of the drive near (365, -135). | certain |
| 5 | parking | (125, -232) north of Mendel Science Center | A paved service and parking lot of about 50 × 25 m (roughly 1,100 m²) is represented only by narrow road stubs. | certain |
| 4 | building | (165, -208) cooling tower northeast of Mendel | A structure of about 16 × 7 m (120 m²) is absent and matches OSM way 1573497185. | certain |
| 4 | parking | (330, -160) southeast end of the lot south of Scarpa | The lot continues about 40 m southeast past the modelled surface, with stalls on both sides of the drive (roughly 600 m²). | certain |
| 4 | path | (127, -253) and (139, -279) Villanova Station access ramps | Two switchback ramps to the station platforms are missing. Each runs about 50 m along the tracks, from (106, -266) toward (150, -238) on the south side and from (116, -292) toward (158, -267) on the north side. OSM ways 1573497192 and 1573497198 measure about 110 m and 95 m including the return legs. | certain |
| 4 | trees | (180, -470) around St. Mary's Hall | The model has no trees north of z≈-454. Mature trees stand north of St. Mary's Hall, in and around its courtyards and along its south front. | certain |
| 3 | parking | (350, -415) and (322, -338), around Garey Hall | Rows of stalls about 40–45 m long beside the drives east and south of Garey have no lot surface. The lot north of Garey is modelled. | certain |
| 3 | road | (344, -415) drive east of Garey | The model centreline runs near the northeast edge of the drive, about 3–4 m northeast of its centre. | certain |
| 3 | structure | (113, -477) northwest side of St. Mary's Hall | A walled equipment enclosure of about 15 × 14 m is absent. | certain |
| 3 | structure | (385, -153) northwest of the Steam Plant | A cluster of sheds or containers covering about 25 × 20 m is absent. | **UNCERTAIN**: these may be temporary storage units. |
| 3 | crosswalk | (186, -363), (133, -319) and (98, -261) near the law school garage, the station and Mendel | Crosswalks are shorter than in the imagery. #75 is about 12 m long in the imagery, and #26 and #35 are about 10 m. Each is about 5 m in the model. A model tree also hides part of #75. | certain |
| 2 | structure | (328, -255) southwest side of Scarpa Hall | A walled service yard of about 12 × 12 m is absent. | certain |
| 2 | path | (141, -424) south of St. Mary's Hall | A straight walkway of about 20 m from (131, -423) to (151, -425) is absent. | certain |
| 2 | crosswalk | (154, -226) crossing #43 north of Mendel | The model paints a default zebra for this OSM crossing. No markings are clear in DVRPC, and Google shows only faint possible stripes. | **UNCERTAIN**: shadow covers the spot in DVRPC. |

**Matches well:** The North Campus Parking Garage and the Scarpa and Garey footprints fit (small roof shifts in DVRPC look like lean). The diagonal path from (205, -369) to (244, -397) and the paver crossings #62 and #79 near (290, -308) line up.

Off campus, houses and woods outside the boundary are mostly absent.

### main_west (Main campus west: Drosdick, Lancaster offices)

Image: `fix5_aerial_main_west.jpg`

| Score | Category | Location | Mismatch | Confidence |
|---|---|---|---|---|
| 5 | building | (-434, 136) south of the Technology Services lot, beside the rail line | A flat-roofed building of about 16 × 13 m is missing, along with a narrower 15 × 5 m structure just west of it at (-452, 127). Both are in DVRPC and Google, sit inside the campus boundary and have no OSM footprint. | certain |
| 5 | parking | (-485, 90) east side of Kennedy Hall | A parking lot of about 20 × 70 m with stalls on both sides is drawn as a single narrow aisle. The paved apron north of the building near (-495, 55) is also only a narrow drive. | certain |
| 5 | trees | (-460, 100) around Kennedy Hall and Technology Services | The model has no trees west of x≈-392. The photo shows trees along the Lancaster Avenue frontage and around both properties. | certain |
| 4 | path | (-182, 12) between Simpson Hall and the church | The paved walk from Simpson Hall toward the church (OSM way 104043654) starts at x≈-155 in the model. The western 50–55 m, from (-209, 12), is missing. Google shows it as paved. | certain |
| 3 | parking | (-378, 95) south of Stone Hall | A paved area of roughly 20 × 20 m, with a few parked cars in Google, is only a short dead-end stub in the model. | **UNCERTAIN** (trees and shadow hide its edges) |
| 3 | roof / footprint | (-509, 98) Kennedy Hall, 1 Aldwyn Lane | The real roof is flat and white, and the model uses a pitched roof. The model footprint (876 m²) is smaller than the OSM one (1,149 m²) and sits about 3–4 m inside the visible roof on the north and east sides. | certain for the roof; **UNCERTAIN** for the footprint (roof lean may explain part of it) |
| 3 | path | (-312, -52) north of the Military Sciences Building | A curving paved walk of about 25 m from (-318, -40) to (-302, -58) is missing. | certain |
| 3 | court | (-293, -57) between Delurey Hall and the Military Sciences Building | A fenced paved pad of about 18 × 10 m is grass in the model. | certain (use unknown) |
| 3 | off-campus | (-330, 250) south of the rail line and (-450, -50) NW corner | Off-campus houses and woods are mostly absent. | certain |
| 2 | crosswalk | (-494, -5) North Spring Mill Road at Lancaster Avenue | The ladder crosswalk (#30) is about 21–22 m long in the imagery, ending near x≈-479. The model paints about 17–18 m and stops about 6 m short of the east end. | certain |
| 2 | parking | (-232, 135) lot L2 (OSM 1571390355) around Griffin and Geraghty Halls | The lot outline and aisles fit. The planted strips between the parking rows, such as the one near (-232, 135), are missing, so the lot reads as one continuous paved surface. | certain |
| 2 | footprint | (-211, 27) Simpson Hall | The visible roof extends about 3 m farther east than the model footprint. | **UNCERTAIN**: roof lean and shadow may explain part of it. |
| 1 | name (data only) | (-513, 94) Kennedy Hall | The building is in the model with an empty name and category "Other". OSM way 864843272 names it Kennedy Hall. The project's Kennedy Hall rename applies to a different building (way 28355173). | certain (data only, not visible in imagery) |

**Matches well:** The Drosdick Hall footprint, including the expansion, and the traced front drive, islands and crosswalks around (-170, -20) follow DVRPC closely. The Technology Services lot and the L2 lot outline match the photo, and the split entrance at (-286, 70) is modelled.

### commons (Church, Tolentine, Commons)

Image: `fix5_aerial_commons.jpg`

| Score | Category | Location | Mismatch | Confidence |
|---|---|---|---|---|
| 7 | parking | (-90, 185) to (200, 295) drive south of the Commons | Rows of parking stalls line about 300 m of this drive. The model draws only the road, and several model trees stand where the stalls are. | certain |
| 6 | roof | (100, 210) the Commons residence halls | The real roofs mix white flat sections with grey mansard edges. The model gives every hall a uniform grey roof. | certain |
| 5 | path | (198, -18) Riley Ellipse | The model draws a thin brick ring outside the real concrete walk, which is about 4–6 m wide. The model ring is about 5 m west of the walk at z=0, about 6–8 m south of it at x=200, and about 3–4 m outside it on the north and east sides. | certain |
| 5 | path | (150, 147) north side of Lancaster Avenue | About 250 m of sidewalk, from x≈30 to x≈270, is missing. It is visible in DVRPC and Google and is not mapped in OSM. | certain |
| 5 | road / crosswalk | (-88, 140) Commons entrance drive off Lancaster Avenue | The drive is about 11 m wide and the model draws about 4–5 m. Crosswalk #21 at its mouth is about 20 m long and #16 at its south end about 11 m. Both are about 4 m in the model. | certain |
| 5 | roof | (180, 67) Dougherty Hall | The real roof has two long white wings with a recessed middle strip. The model draws one grey gable. | certain |
| 4 | paving | (220, 85) between Dougherty and Vasey Halls | A paved terrace of roughly 15 × 25 m is grass in the model. | certain |
| 4 | parking | (-20, -70) north of the monastery | A parking lot of about 60 × 15 m is drawn as a single narrow road. | certain |
| 4 | surface | (62, 33) Augustinian cemetery | The cemetery, about 55 × 22 m with rows of grave markers, is plain grass in the model. | certain |
| 4 | surface | (50, 165) and (185, 240) Commons courtyards | The courtyards have paved plazas, planting beds and small trees. The model shows plain grass with paths. | certain |
| 4 | trees | (110, -60) woods north of Austin Hall | Google shows a near-continuous tree canopy here. The model has scattered individual trees with open grass between them. | certain |
| 3 | paving | (92, -8) north-west of Austin Hall | A paved area of about 12 × 18 m is missing. | certain that the paving is missing; **UNCERTAIN** what it is (possibly the grotto). |
| 3 | rail | (50, 240) rail corridor south of the Commons | The gravel ballast strip beside the tracks is drawn as grass. | certain |
| 2 | road | (115, -13) drive north of Austin Hall | Between x≈90 and x≈140 the model centreline runs about 3 m south of the real drive's centre. | certain |
| 2 | extra trees | (37, 18) plaza island east of the church | The model puts a large tree on the island. The imagery shows low planting. | certain |
| 1 | structure | (-59, 208) north platform of the rail stop | A small shelter of about 4 × 4 m on the north platform is missing. | certain |

**Matches well:** The footprints of Corr and Austin Halls fit. The Lancaster Avenue centreline, its south sidewalk, the path west of the church, the path along the cemetery, the woods paths near (100–140, -55) and the Commons courtyard paths follow the imagery. Crosswalk #32 lines up within about 1–2 m.

### main_east (Connelly, Bartley, Finneran)

Image: `fix5_aerial_main_east.jpg`

| Score | Category | Location | Mismatch | Confidence |
|---|---|---|---|---|
| 9 | building | (535, 63) Lower Bartley Lot garage | A parking deck of about 75 × 26 m (roughly 2,000 m² visible) is absent. The 2,800 m² OSM outline (way 26944734) sits about 15 m south of the visible deck, so the model's aisle lines run up to about 15 m onto grass. | certain for the missing deck; **UNCERTAIN** for its size, since part may be below grade. |
| 7 | parking | (645, 265) east of Finneran Pavilion | A large lot, roughly 4,000 m² inside the tile and continuing east, is only aisle roads over grass. The aisles themselves line up. | certain |
| 6 | parking | (465, -75) and (555, -25), Facilities Management and Faris lab | The paved yard around Facilities and the stalls on both sides of the drive east of Faris (about 17 m wide overall) are only a 4.2 m road. | certain |
| 5 | court | (390, -12) tennis courts | The four courts sit on one continuous paved block of about 35 × 67 m (2,300 m²). The model has only the courts, leaving about 1,250 m² of surround as grass. | certain |
| 5 | trees | (520, 100) around Driscoll, Health Services, Davis and Faris | The model has no trees east of x≈429. Google shows trees around Driscoll Hall, beside the Lower Bartley garage near (570, 115), along North Ithan Avenue and along the rail corridor. | certain |
| 4 | parking | (412, 225) and (460, 218), north of Jake Nevin Field House | Parking rows on both sides of the building, roughly 1,000 m² together, are only narrow roads. | certain |
| 4 | surface | (357, 108) Sullivan/Sheehan courtyard | The oval plaza is centred within about 1–2 m of the real one, but it is solid paving. The real oval has two planted islands of about 90–100 m² each, and the diagonal walk between them is about 8–10 m wide against about 2 m in the model. | certain |
| 4 | road | (310, -15) drop-off loop north of Connelly Center | The loop pavement is about 8 m wide, roughly twice the modelled road, and widens further at the junction near (345, 8). A row of stalls near (350, -30) is also absent. | certain |
| 3 | parking | (335, 170) loop southwest of Sheehan Hall | Stalls around the loop are absent, so the real paved area is wider and the inner lawn smaller. The road alignment is fine. | certain |
| 3 | path | (470, 72) southeast of Driscoll Hall | A walkway of about 45 m from (453, 86) to (483, 57) is absent. | certain |
| 3 | path | (417, 34) path to Driscoll Hall | The path lines up within about 1 m but is about 4 m wide against about 2 m in the model, and its circular widening of about 10 m is absent. | certain |
| 3 | extra trees | (305, 200) lawn north of Lancaster Avenue | The model has a dense row of large trees along the lawn between about (285, 190) and (315, 210). Both DVRPC and Google show open lawn there, with trees only farther east near x≈320. | certain |
| 2 | structure | (492, 56) west corner of the Lower Bartley garage | A white structure of about 6 × 6 m is absent. | certain |
| 2 | crosswalk | (361, 42) crossing #12 southeast of Connelly | The model has a zebra crossing where neither image shows markings. | **UNCERTAIN**: shadow and tree cover. |
| 2 | crosswalk | (496, 166) and (571, 175) entrances off North Ithan Avenue and beside Davis | #53 is a continuous zebra of about 17 m across the flared entrance, while the model paints about 12 m in two pieces. #24 is about 10 m long in the imagery and about 5 m in the model, and the paved apron beside it is grass. | certain |

**Matches well:** The four tennis courts align within about 1 m. The Finneran, Davis, Bartley, Connelly and Jake Nevin footprints fit, and the Lancaster/Ithan crossings line up.

Off campus, houses and woods outside the boundary are mostly absent.

### south (South campus)

Image: `fix5_aerial_south.jpg`

| Score | Category | Location | Mismatch | Confidence |
|---|---|---|---|---|
| 7 | trees | (120, 540) central lawn and all of South Campus | The model has no trees south of South Ithan Avenue (`trees.min.json` ends at z≈370). DVRPC and Google show dozens of mature trees across the central lawn and dense tree cover along the west and south edges. | certain |
| 5 | roof | (159, 452) Stanford Hall and (14, 535) Good Counsel Hall | Both have flat white roofs in DVRPC (about 2,200 and 2,000 m²). The model gives them grey pitched roofs. Footprints and rotation match. | certain |
| 5 | court | (86, 645) SW of McGuire Hall | A sand volleyball area of about 22 × 28 m (OSM way 27030923, 556 m²) is plain grass in the model. It is visible in both DVRPC and Google. | certain |
| 5 | roof | (285, 356) Ithan Garage | The footprint matches, but the 8,000 m² top deck is a blank slab. The real deck has parking rows and two long ramp openings of about 60 m near (295, 375). | certain |
| 5 | roof | (175, 593) Caughlin, (124, 622) McGuire, (239, 505) St. Monica and (238, 560) St. Katharine Halls | All four have flat roofs with rooftop equipment in DVRPC and pitched roofs in the model. | certain |
| 4 | transit | (220, 375) Stadium–Ithan Avenue stop, west of Ithan Garage | The two real platforms run about 50–55 m, from roughly (205, 352) to (238, 397), with canopies. The model draws two short pads of about 15 m at their north end, near (207, 362). | certain |
| 4 | road / crosswalk | (218, 320) junction of the Commons drive and South Ithan Avenue | The real junction is one broad paved area. The model uses separate narrow roads with grass between them. Crosswalk #49 is about 13 m long against about 8 m in the model, and #50 is about 8–10 m against about 5 m. | certain |
| 3 | parking | (45, 585) west side of Donahue Hall | The service drive has a paved apron with a row of about 8 parking spaces along its east side, roughly 35 m long (z≈562–598) and 6–8 m deep. The model shows only a narrow road. | certain |
| 3 | roof | (83, 576) Donahue Hall | The flat roof and footprint are right. The model omits the roughly 20 × 30 m cluster of rooftop mechanical equipment on the west half, near (70, 578). | certain |
| 2 | trees | (208, 524) turnaround west of St. Monica Hall | The loop and surrounding paths match. The mature tree in the 12 m centre island is missing. | certain |
| 2 | off-campus | (-70, 550) west of South Campus | Off-campus houses and tree cover are absent. | certain |
| 2 | crosswalk | (62, 419) South Ithan Avenue at the South Campus entrance | Crosswalk #51 is about 12 m long in the imagery and about 8 m in the model. | certain |

**Matches well:** The crossing paths on the central lawn near (110, 500) follow the photo within about 1–2 m, and the turnaround loop is in the right place. The South Campus Lot, Good Counsel Lot and the basketball court at (219, 464) line up with the photo.

### athletics (Stadium, Pike Field, Mullen)

Image: `fix5_aerial_athletics.jpg`

| Score | Category | Location | Mismatch | Confidence |
|---|---|---|---|---|
| 9 | field | (396, 436) Pike Field (OSM way 22171609) | The whole 28,000 m² polygon is drawn as one striped artificial-turf field. In reality most of it is natural grass, and the polygon also covers the softball complex, the sidewalk and tree row along Lancaster Avenue, and a wooded wedge west of the softball field. | certain |
| 8 | field | (344, 432) Villanova Softball Complex | The 4,250 m² complex is indistinguishable from the surrounding striped turf. Missing are the dirt infield of about 30 × 30 m at (325, 428), the outfield fence arc, the foul lines and the V logo. The data outline itself fits the field. | certain |
| 8 | track | (560, 330) Villanova Stadium | The red 8-lane running track (OSM relation 38953, about 3,800 m² of track, roughly 10 m wide) and the infield areas inside both bends are missing. The model shows only the football field on grass. | certain |
| 7 | parking | (670, 320) east of the stadium | A large surface lot with several aisles is drawn as bare drive lanes on grass. About 2,500 m² of it lies inside this tile, and it continues north and east. | certain |
| 6 | trees | (450, 490) SE edge of Pike Field and (290, 460) west of the softball field | The model has no trees anywhere in this tile. Rows of trees line the SE and NE edges of Pike Field, and the wedge between the softball field and the rail line is wooded. | certain |
| 5 | stands | (575, 410) south end of the stadium's west stand | The west stand's footprint curves around the south end of the track. The model draws a straight block and leaves out the last 20–25 m of that curve. Both stands are also flat blue slabs. | certain |
| 5 | paving | (590, 428) south of the stadium | A paved plaza and service area of roughly 70 × 15 m between the track and the service drive is grass in the model, apart from the narrow drive itself. | certain |
| 5 | path | (490, 395) SW side of Lancaster Avenue, across from the stadium | About 175 m of sidewalk, from roughly (423, 337) to (557, 452) (part of OSM way 864843257), is missing. The Pike Field turf covers that strip and the row of trees beside it. | certain |
| 4 | roof | (353, 323) Mullen Center | The footprint matches. The real roof has several distinct masses, including a dark recessed central section near (355, 315) and a raised wing on the east side. The model is one flat slab with four small units. | certain |
| 4 | field | (370, 502) south corner of Pike Field | A red throwing runway about 35 × 6 m and a grey throwing sector of about 15 × 12 m at (352, 493) are missing. | certain |
| 3 | road / crosswalk | (412, 330) entrance off Lancaster Avenue east of Mullen Center | The real entrance flares wide where it meets Lancaster Avenue. Crosswalk #38 is about 9–10 m long there and about 5 m in the model, and the sidewalk it connects to is missing. | certain |
| 3 | off-campus | (500, 620) south of Pike Field | Most off-campus houses and trees are absent. | certain |

**Matches well:** The stadium football field and the east stand line up with the photo, and the Mullen Center footprint fits. The Lancaster Avenue and Pike Field service-drive centrelines follow the real roads.
