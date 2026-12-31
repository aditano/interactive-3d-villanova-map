# Tone areas A–M ledger

Reference log for the area fixes built by `scripts/bake_tone_areas.py` from the modules in `scripts/tone_areas/`. Positions were measured on the DVRPC 2025 orthophoto. Coordinates are campus metres (+x east, +z south). Cameras for the comparison shots are in `scripts/tone_areas/views_*.json` and render with `node scripts/capture_tone_areas.mjs`.

## Shared sources

| Source | URL | Date | Used for |
|---|---|---|---|
| DVRPC 2025 Orthoimagery, County Mosaics (PASDA dataset 3224) | https://www.pasda.psu.edu/uci/DataSummary.aspx?dataset=3224 | 2025 | Ground truth for outlines, widths, stalls and markings in every area |
| Esri World Imagery (Vivid Advanced, WorldView-2) | https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer | 2025-05-17 | Leaf-on cross-check of paving, trees and layout |
| USGS 3DEP lidar, USGS_LPC_DE_DelawareValley_HD_2015_LAS_2017 | https://s3-us-west-2.amazonaws.com/usgs-lidar-public/USGS_LPC_DE_DelawareValley_HD_2015_LAS_2017/ept.json | 2015 (2015-04-15 over John Barry Hall) | John Barry Hall massing (G); rail and road profiles (K) |
| OpenStreetMap extract `data/raw/villanova_osm.json` | https://www.openstreetmap.org/ | Committed 2026-12-29 | Way ids, centrelines and tags |
| OpenStreetMap tags via Overpass | https://overpass-api.de/ | Queried 2026-12-31 | Highway, surface and service tags in the area M audit |

## Supplied screenshots

Files live under `refs/tone/` on branch `tone-refs-2026-12-30`, which is not merged.

| # | File | Area | Source | Date |
|---|---|---|---|---|
| 1 | `1_church_circle_google3d.jpg` | A | Google Maps 3D | Capture date not shown; supplied 2026-12-30 |
| 2 | `2_model_church_to_tolentine_night.jpg` | B | Screenshot of this model | Supplied 2026-12-30 |
| 3 | `3_church_to_tolentine_google3d.jpg` | B | Google Maps 3D | Capture date not shown; supplied 2026-12-30 |
| 4 | `4_model_behind_connelly_circle_night.jpg` | C | Screenshot of this model | Supplied 2026-12-30 |
| 5 | `5_behind_connelly_circle_google3d.jpg` | C | Google Maps 3D | Capture date not shown; supplied 2026-12-30 |
| 6 | `6_model_stanford_lot_lines_night.jpg` | D | Screenshot of this model | Supplied 2026-12-30 |
| 7 | `7_model_church_to_south_bridge_over_tracks_night.jpg` | E, I | Screenshot of this model | Supplied 2026-12-30 |
| 8 | `8_church_front_paths_google3d.jpg` | A, F | Google Maps 3D | Capture date not shown; supplied 2026-12-30 |
| 9 | `9_model_church_front_paths_night.jpg` | A, F | Screenshot of this model | Supplied 2026-12-30 |
| 10 | `10_john_barry_google3d.jpg` | G | Google Maps 3D | Capture date not shown; supplied 2026-12-30 |
| 11 | `11_model_john_barry_night.jpg` | G | Screenshot of this model | Supplied 2026-12-30 |
| 12 | `12_ithan_garage_road_google3d.jpg` | H | Google Maps 3D | Capture date not shown; supplied 2026-12-30 |
| 13 | `13_model_ithan_garage_road_night.jpg` | H | Screenshot of this model | Supplied 2026-12-30 |
| 14 | `14_oreo_loop_brick_google3d.jpg` | J (now M) | Google Maps 3D | Capture date not shown; supplied 2026-12-30 |
| 15 | `15_ithan_bridge_google3d.jpg` | K | Google Maps 3D | Capture date not shown; supplied 2026-12-30 |
| 16 | `16_model_ithan_bridge_night.jpg` | K | Screenshot of this model | Supplied 2026-12-30 |
| 17 | `17_dougherty_villanova_sign_streetview.jpg` | L | Google Street View, 40.0345982, -75.3416174 | September 2024 |
| 18 | `18_model_dougherty_sign_night.jpg` | L | Screenshot of this model | Supplied 2026-12-30 |
| 19 | `19_model_core_roads_vs_brick_night.jpg` | M | Screenshot of this model | Supplied 2026-12-30 |
| 20 | `20_core_roads_vs_brick_google_aerial.jpg` | M | Google Maps aerial | Capture date not shown; supplied 2026-12-30 |

## A. Church circle

Sources: DVRPC 2025, Esri 2025-05-17, refs 1 and 8.

- The island west of the nave, on the Monastery side, is a circle of radius 6.0 m fitted to DVRPC 2025, centred at (-27.9, -10.2). It has a curb ring, a mulch bed, shrubs, flowers and a small stone pedestal with a figure. No tree stands in it.
- The loop around it is curbed asphalt traced from the orthophoto. Six cars park in unmarked kerbside spaces. A concrete walk leaves the loop to the west.
- This drive was not on the car graph before and stays off it.

## B. Church to Tolentine lot

Sources: DVRPC 2025, Esri 2025-05-17, OSM ways 23557344 and 44963191, refs 2 and 3.

- One continuous curbed drive runs from behind the Monastery into the Tolentine lot, widening at the two zebra crossings beside the brick plaza at the Tolentine corner.
- Behind the Monastery: 19 stalls in six bays on both sides, a concrete plaza up to the Mendel Field oval, concrete walks, and the widened brick link from the oval.
- Tolentine lot: a U of two aisles with four rows and 44 stalls, a planted end island and a sidewalk along the back. The entrance stays on the car graph.
- Nine trees and ten lamps line the corridor.
- Known difference: the real Tolentine stalls are angled. They are drawn perpendicular because the lot shader and the campus-wide stripe test use perpendicular stalls.

## C. Behind Connelly Center

Sources: DVRPC 2025, Esri 2025-05-17, OSM ways 23557323, 40532673, 575589687, 575589688 and 84822486, refs 4 and 5.

- The centrelines were moved onto the real paving and stay joined on the car graph.
- A round planted island of radius 8.0 m at (309.8, -14.6), with the one-way loop around its west side and a service apron toward Connelly.
- The drive past the tennis courts has 17 stalls on its west side and a short service spur to the east.
- Curbs, sidewalks on both drives, a low wall, planted beds, 13 trees and 11 lamp posts.

## D. Stanford lot stripes

Sources: DVRPC 2025, OSM ways 27925464 and 27925465, ref 6.

**Root cause.** `bake_geometry.py` and `bake_fix6.py` gave each OSM parking polygon one oriented bounding box, and the lot shader tiled an endless grid of 11.2 m stripes over that box. On the L-shaped South Campus Lot the box is 233 x 105 m, only 22% filled, and runs 5–30 degrees off both arms. The OSM outline itself sits about 3 m off the real asphalt. Parked cars came from a second grid that never matched the shader's 18.1 m module.

**Fix.**

- The South Campus Lot was retraced per arm on DVRPC 2025: 174 stalls of 2.7 x 5.5 m, the aisle centreline moved onto the real aisle, curbs and planted islands.
- Campus-wide, every striped surface is now an exact rectangle of whole stalls beside a recorded aisle, and the rest of each lot is plain asphalt. 18 generic lots were laid out again and 90 earlier rows were re-cut. Each parked car sits in one stall.
- The 18 generic lots outside the traced areas are laid out by rule inside their existing outlines. They were not individually retraced.
- Test: `scripts/test_lot_stripes.py`.

## E. Pedestrian bridge over the light rail

| Source | URL | Date | What it showed |
|---|---|---|---|
| Villanova University, past campus transformation projects | https://www.villanova.edu/university/campus-transformation/past-projects.html | Bridge opened spring 2018; read 2026-12-31 | Elevated walkway from SEPTA Villanova Station to the church plaza, spanning Lancaster Avenue |
| High Concrete Group | https://www.highconcrete.com/portfolio/projects/villanova-bridge/ | Undated; read 2026-12-31 | 366 ft precast bridge; an entrance pavilion marks the transition from the SEPTA overpass |
| Bowman | https://bowman.com/projects/villanova-pedestrian-bridge | 2022-06-08 | Engineering of the bridge over Lancaster Avenue |
| NBC10 Philadelphia | https://www.nbcphiladelphia.com/news/local/septas-villanova-station-on-nhsl-closed-for-bridge-construction/32287/ | 2017-10-30 | Workers connected the existing pedestrian overpass to the new bridge |
| Patch | https://patch.com/pennsylvania/radnor/villanova-septa-stop-reopens-after-weeks-long-closure | 2017-12-12 | The walkway over the tracks reopened with the rear of the new bridge |
| OSM way 672695726 | https://www.openstreetmap.org/way/672695726 | Edited 2019-02-24 | `highway=footway`, `bridge=yes`, `layer=1` across the tracks |

Also DVRPC 2025, Esri 2025-05-17 and ref 7. No Street View of this span was used.

- The university bridge crosses Lancaster Avenue and ends at the station. The adjoining SEPTA overpass carries on across the tracks.
- The deck now continues from the Lancaster span over both tracks to a landing on the South Campus side. Clearance is at least 7.2 m under the deck. The line runs on third rail, so there is no catenary here.
- Steel girder deck on piers clear of both tracks, railings, tall protective fencing with diagonals over the tracks, and lamps. A stair descends east and then south to the walk by the lot at (-38.6, 230.8); a second stair drops to the north platform side.
- The walk graph follows the deck and stairs. A sidewalk from the Wildcat Path crossing to Stanford Hall's west door was added so the route uses the bridge.
- Known difference: the 7.2 m clearance follows the requested minimum. The real overpass height was not measured, and the fencing and stair layout are simplified.
- Test: `scripts/test_ped_bridge.mjs`.

## F. Brick drive east of the church

Sources: DVRPC 2025, Esri 2025-05-17, refs 8 and 9.

- A smooth brick drive, at least 5.5 m wide, sweeps from the right corner of the front plaza around the church's east side, north toward St. Rita and east past the cemetery. It has curbs and a pale edge.
- A planted mulch bed and low wall sit between the church and the drive. The lawn island inside the loop was retraced (172 m²).
- The cemetery fence and hedge follow the edge of the brick, with a gateway where the east walk passes through.

## G. John Barry Hall and the V plaza

| Source | URL | Date | What it showed |
|---|---|---|---|
| The Villanovan, article photo of John Barry Hall | https://villanovan.com/21144/ | 2022-09-21 | Tan stone, twin gabled entrances, four-light window groups, twin flagpoles |
| The Villanovan, Admitted Students Day | https://villanovan.com/25762/news/villanova-celebrates-admitted-students-day/ | 2024-04-17 | The facade across Mendel Field |
| Hunter Roberts Construction Group, Campus Landscape Transformation Phase 4 | https://www.hrcg.com/projects/villanova-university-campus-landscape-transformation-phase-4/ | Completed August 2019; page published 2023-03-03 | Entrance plaza of granite, bluestone and brick pavers; the V inlay |
| Historical Marker Database, Barry Hall - 1947 | https://www.hmdb.org/m.asp?m=146305 | 2020-03-07 | Memorial plaques on stone near the hall |
| Villanova University, past campus transformation projects | https://www.villanova.edu/university/campus-transformation/past-projects.html | Fall 2019; read 2026-12-31 | Brick walks with bluestone borders around Mendel Field |

Also USGS lidar 2015-04-15, DVRPC 2025, Esri 2025-05-17, refs 10 and 11.

- Footprint and heights come from lidar, because the orthophoto leans: eave 148.6 m, ridge 151.9 m, flat core 148.1 m. Five pitched slate-gray roof sections surround the flat core with its skylight and stack.
- Tan coursed stone (new material 64), two storeys of four-light windows between limestone piers, and two projecting gabled entrances with pointed limestone panels and twin lancets. The ground under the hall is levelled.
- A walled brick terrace wraps a planted bed between the entrances and opens onto the V plaza. The real plaza is a rectangle with a V inlaid in pavers, so it is built that way.
- Brick walks with bluestone borders run from the oval to the junction plaza at the west end and on to the Chemical Engineering Building. The walk continuing west is concrete. Beds, 11 trees and lamps line the walks.
- The window rhythm on the rear repeats the one seen on the front.

## H. Ithan Garage access

Sources: DVRPC 2025, OSM ways 12157539, 864843279 and 770603607, refs 12 and 13.

- South Ithan Avenue is 11.6 m between curbs with three lanes: one each way and a centre turn lane that becomes the left-turn lane at Lancaster Avenue. Double yellow lines, edge lines and arrows.
- The main entry and exit apron at the garage's west corner has a portal, a divider island and a kiosk.
- A second two-lane drive, 7.6 m wide, leaves Lancaster Avenue south of the Mullen Center and ends in a turnaround court with a second portal at the garage's southeast corner.
- Between the garage and the rail line the imagery shows a paved walk and a planted strip, so that side is built as a walk with beds and trees.
- Curbs, sidewalks on both sides, refitted crosswalks, 15 trees and 16 lamps. The walk graph follows the new sidewalks.

## I. Parking behind the Commons

Sources: DVRPC 2025, Esri 2025-05-17, OSM ways 728351484 and 864840009, ref 7. No Street View was used.

- Drive behind the Commons along the rail: 90 perpendicular stalls in 11 bays (14 straight rows, since bays on the curve are split), on the rail side throughout and on both sides in the east. Planted islands and five walled enclosures split the bays. Curbs, a sidewalk on its real line, a hedge on the rail side, trees and lamps.
- Lot west of the pedestrian bridge: two north-south aisles with four rows and end islands, plus two rows along the drive to its south, 70 stalls in all.
- Small lot at the foot of the bridge stairs: 13 stalls, with the walk routed around it.
- All rows pass the area D stripe and car test.

## J. Oreo loop

Superseded by area M. The ring (OSM 575595865) and its eight spurs are brick, with a pale edge band, the curb ring around the lawn and the concrete crescent on the south inner edge. Their ids are in `scripts/test_tone_hardscape.py`.

## K. Bridge at South Ithan Avenue

| Source | URL | Date | What it showed |
|---|---|---|---|
| OSM way 26315441 | https://www.openstreetmap.org/way/26315441 | Edited 2026-11-30 | Light rail, `bridge=yes`, `layer=1` |
| OSM way 232067990 | https://www.openstreetmap.org/way/232067990 | Edited 2026-11-30 | Light rail, `bridge=yes`, `layer=1` |
| OSM way 335442826 | https://www.openstreetmap.org/way/335442826 | Edited 2025-02-18 | South Ithan Avenue, `maxheight=10'0"` |
| USGS 3DEP lidar | See shared sources | 2015 | Rail bed 4.26 m above the road at the crossing |

Also DVRPC 2025, Esri 2025-05-17, refs 15 and 16.

**Departure from the request.** The request described Lancaster Avenue crossing over tracks in a cut with 5–6 m clearance. Ref 15 shows South Ithan Avenue at Stadium station, and there the Norristown High Speed Line crosses over the road. OSM, the lidar and the photo agree, so the real arrangement was built. The road bridge over the Amtrak Keystone Corridor at Villanova station carries North Spring Mill Road and already exists in `web/station_site.js`.

- Terrain is graded on a 1 m patch from the lidar profiles, eased onto the surrounding terrain on every approach.
- Steel girder deck with parapet railings, concrete abutments, wing walls on the northwest side, a clearance board and lamps under the deck. Clearance is 3.13 m against the posted 3.05 m.
- Both Stadium platforms stand on the embankment with shelters, lamps, stairs from the sidewalk and an access ramp. Fencing runs along the foot of the embankment.
- Cars and walkers follow the road under the span. Walkers on the stairs and platforms follow their height. The paving joins the area H road and its crosswalks.
- Test: `scripts/test_ithan_bridge.mjs`.

## L. Dougherty monument sign

Sources: ref 17 (Street View, September 2024), ref 18, DVRPC 2025.

- The walled bed measures 16 x 4 m on DVRPC 2025, 10 m south of Dougherty Hall.
- A 12 m wide, 1.6 m tall pale cast-stone wall stands in the bed facing Lancaster Avenue. VILLANOVA is raised navy geometry. Five ground uplights wash the face at night. The bed keeps its flowers and shrubs.
- Test: `scripts/test_dougherty_sign.mjs`.

## M. Core roads and brick paths

Sources: DVRPC 2025, OSM tags via Overpass (2026-12-31), refs 14, 19 and 20.

- `docs/audits/core_roads_vs_brick.csv` and `.json` classify 138 segments with old class, new class, width and evidence. Evidence is the OSM tags plus the median CIE Lab colour sampled along each way.
- Seven service-road segments became walk-only brick paths, including the west end of way 23557323. Fourteen concrete paths and the Sullivan courtyard plaza became brick, and six existing brick walks were set to their measured widths.
- Lancaster Avenue, Ithan Avenue, the Connelly back access, the rail-side drive and the lot approaches stay roads.
- No way was deleted outright as phantom. The converted segments were removed from the car graph. Two service stubs under construction in the 2025 imagery were left as mapped.
- Test: `scripts/test_core_surfaces.mjs`.
