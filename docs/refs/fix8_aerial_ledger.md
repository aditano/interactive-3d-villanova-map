# fix8 aerial ledger

Remaining findings from `docs/refs/fix5_aerial_findings.md` (ranks 12+ and per-tile lists), applied by `scripts/bake_fix8_aerial.py`. Coordinates are campus metres (+x east, +z south). Outlines come from OpenStreetMap where mapped and were otherwise traced on DVRPC 2025 and Google imagery. Parked cars and exact stall counts are illustrative.

## Parking

| Finding | Location | Change | Source |
|---|---|---|---|
| Rank 14 | Commons drive, (-36, 193) to (200, 296) | Stall rows on the south side and on the north side of the east half; trees on the stalls removed | DVRPC 2025, Google |
| Ranks 15, 17 | (670, 280) east of Finneran and the stadium | One paved lot with double-loaded rows along every aisle | DVRPC 2025 |
| Rank 18 | (-232, -740) | Paved lot, five stall rows | OSM way 23547882 |
| Rank 19 | (50, -619) Welsh, Rudolph, Moulden | Paved row of perpendicular stalls | OSM way 40532811 |
| Rank 20 | (35, -268) Greenhouse yard | Continuous asphalt yard with three stall rows | DVRPC 2025, Google |
| Rank 21 | (430, -120), (365, -135) Steam Plant | Paved yard and stall rows (surfaces only) | DVRPC 2025, Google |
| Rank 23 | (465, -75), (555, -25) Facilities and Faris | Paved yard and stalls on both sides of the drive (surfaces only) | DVRPC 2025, Google |
| west_nw | (-348, -677), (-307, -632), (-189, -849) | Three paved lots with stalls | OSM ways 23547603, 40532808, 40532809 |
| law | (125, -232), (330, -160), (350, -415), (322, -338) | Mendel north lot, Scarpa extension, Garey east and south rows | DVRPC 2025, Google |
| main_west | (-485, 90) Kennedy Hall | Double-loaded lot and north apron | DVRPC 2025, Google |
| main_west | (-378, 95) south of Stone Hall | Paved pad. **UNVERIFIED** extent (trees and shadow hide the edges) | Google |
| main_west | (-232, 135) lot L2 | Rows re-aligned to the real north-south aisles, planted strips between them | DVRPC 2025, Google |
| commons | (-20, -70) north of the monastery | Stall rows | DVRPC 2025, Google |
| main_east | (412, 225), (460, 218), (335, 170), (350, -30) | Stall rows at Jake Nevin, the Sheehan loop and the Connelly drive | DVRPC 2025, Google |
| south | (45, 585) Donahue Hall | Apron with one stall row | Google |
| main_north | (38, -380) | Paved pull-off with stalls | DVRPC 2025 |

## Trees

New trees sit on canopy peaks of the USGS 3DEP 2015 Delaware Valley lidar canopy height model (multi-return vegetation above 5 m), checked against Google imagery. The sampled list is stored in `data/fix8_aerial_src.json`. The bake drops any tree that lands on a building, road, path, lot, court or crossing, including ones other fix8 streams add. Spacing is kept moderate to hold the phone budget.

| Finding | Location | Change | Source |
|---|---|---|---|
| Rank 16 | South Campus and central lawn (120, 540) | Mature trees across the lawn and along the west and south edges | USGS lidar 2015, Google |
| Rank 24 | Pike Field edges (450, 490), (290, 460) | Tree rows on the SE and NE edges, woods in the wedge west of the softball field | USGS lidar 2015, Google |
| Rank 12 | (-360, -620), (-150, -880) | Gaps filled in the fix6 woods along the railway, Hardings Run and Dundale | USGS lidar 2015 |
| main_north | (-120, -460) courts and Farley Hall | Trees in the strip between the courts and the railway and around Farley | USGS lidar 2015 |
| law | (180, -470) St. Mary's Hall | Trees around the hall | USGS lidar 2015 |
| main_west | (-460, 100) Kennedy Hall | Trees around both properties | USGS lidar 2015 |
| main_east | (520, 100) Driscoll to Finneran | Trees east of the old box and along the rail corridor | USGS lidar 2015 |
| commons | (110, -60) woods north of Austin Hall | Crowns widened and gaps filled for a continuous canopy | Google |
| commons | (37, 18) plaza island | Large tree removed | DVRPC 2025, Google |
| main_east | (285, 190) to (315, 210) | Kept clear; the extra row was already gone in the base data | DVRPC 2025, Google |
| south | (208, 524) turnaround island | Mature tree added | DVRPC 2025, Google |

## Sidewalks, roads and crosswalks

New walks are drawn only, except the Riley Ellipse, whose walk-graph nodes move onto the refit ring. Road centrelines stay put so crosswalk-only routing holds. Widened drives and entrance flares are asphalt laid under the existing road.

| Finding | Location | Change | Source |
|---|---|---|---|
| athletics | (423, 337) to (557, 452) | Sidewalk along the SW side of Lancaster Avenue | OSM way 864843257 |
| commons | (30, 116) to (272, 202) | Sidewalk along the north side of Lancaster Avenue | DVRPC 2025, Google |
| commons | (198, -18) Riley Ellipse | 5 m concrete ring fitted to the lawn, crescent at the south, brick surround; spokes and 39 walk-graph nodes moved onto the new ring | OSM way 427856094, DVRPC 2025 |
| main_west | (-209, 12) to (-155, 9) | Western end of the Simpson Hall walk | OSM way 104043654 |
| main_west | (-312, -52) | Curving walk north of Military Sciences | DVRPC 2025 |
| main_east | (470, 72), (417, 34) | Walk SE of Driscoll; Driscoll path widened to 4 m with a 10 m circle | DVRPC 2025 |
| law | (141, -424) | Walk south of St. Mary's Hall | DVRPC 2025 |
| law | (127, -253), (139, -279) | Station switchback ramps (skipped when the sites stream already draws them) | OSM ways 1573497192, 1573497198 |
| west_nw | (-360, -805) | Three mown meadow trails | DVRPC 2025 |
| west_ne | (-15, -840) | Drive linking Dundale to the driveway at (30, -853) | Google |
| commons | (-88, 140) | Commons entrance drive widened to 11 m with flared mouth | DVRPC 2025 |
| main_north | (-20, -414), (55, -362) | Farley drive widened to 9 m; station junction filled | DVRPC 2025, Google |
| main_north | (-80, -120) | Tolentine drive widened to 11 m, brick plaza on its NE side | DVRPC 2025 |
| main_east | (310, -15), (345, 8) | Connelly loop widened to 8 m and junction filled | DVRPC 2025, Google |
| south | (218, 320) | One paved junction at the Commons drive and South Ithan | DVRPC 2025 |
| athletics | (412, 330) | Flared entrance east of Mullen | DVRPC 2025 |
| main_east | (496, 166), (571, 175) | Entrance flare and apron beside Davis | DVRPC 2025 |
| commons, law | (115, -13), (344, -415) | Asphalt added on the side where the real drive runs; centreline kept for routing | DVRPC 2025, Google |
| all tiles | Crossings #9, 10, 11, 16, 21, 24, 26, 30, 38, 49, 50, 51, 53, 68, 69, 70, 75 | Lengthened to the measured span (10-24 m) with asphalt underneath; #70 shifted east, #30 extended east | DVRPC 2025, Google |
| law | Crossing #35 (98, -261) | Drive widened on the south side only, clear of the station tunnel stair; crossing left at its mapped length | DVRPC 2025 |
| law, main_east | Crossings #43 (154, -226), #12 (361, 42) | Left as mapped. **UNVERIFIED**: OSM tags both as marked and shadow hides the spot | OSM |

## Buildings

New structures are appended after the existing buildings and carry a `label` with an empty `name`, so they add context without becoming routing destinations. Each one is skipped when another stream already models that spot. Shaped geometry (enclosures, barn, cooling tower, shelter and the custom roofs below) is baked into `shells` in `data/campus.min.json` and drawn by `shells.blood`. A building with a detailed multi-wing model ignores its shell.

| Finding | Location | Change | Source |
|---|---|---|---|
| Rank 13 | (90, -845), (95, -797), (110, -710), (128, -620), (183, -655), (210, -567) | Six pitched-roof houses in the woods east of the West Campus halls. **UNVERIFIED**: whether the university owns them | Google, DVRPC 2025 |
| west_nw | (-178, -878) | Barn west of Picotte Hall with a dirt yard on its south side | Google, DVRPC 2025 |
| west_ne | (15, -720), (45, -644) | Two walled enclosures beside the parking row | DVRPC 2025 |
| law | (165, -208) | Cooling tower northeast of Mendel with two fan stacks | OSM way 1573497185 |
| law | (113, -477), (328, -255) | Walled equipment enclosure at St. Mary's and service yard at Scarpa | DVRPC 2025 |
| law | (385, -153) | Sheds left out: the Steam Plant is limited to parking surfaces here. **UNVERIFIED**: possibly temporary storage | DVRPC 2025 |
| main_west | (-434, 136), (-452, 127) | Flat-roofed building and narrow shed beside the rail line | Google, DVRPC 2025 |
| main_west | (-513, 94) | Named Kennedy Hall (category Admin) | OSM way 864843272 |
| main_west | (-211, 27) Simpson Hall | Footprint kept. **UNVERIFIED**: the 3 m eastward extension may be roof lean | DVRPC 2025 |
| main_east | (492, 56) | White stair house at the west corner of the Lower Bartley garage | DVRPC 2025 |
| commons | (-59, 208) | Shelter on the north platform | OSM way 427870463 |

## Roofs

Custom roofs replace the generic extrusion through `shells`. Buildings that carry a multi-wing model are skipped. Heights of individual roof masses are estimates from shadows and oblique appearance in the imagery.

| Finding | Location | Change | Source |
|---|---|---|---|
| Rank 22 | (100, 210) the Commons | White flat decks inside grey mansard slopes, with dormers, rooftop units and the McGuinn cupola. `commons_roof` applies to any building named "Commons" or aliased "The Commons", and adjoining halls share one continuous roof | DVRPC 2025, Google |
| athletics | (353, 323) Mullen Center | Several roof masses: recessed central court, fly tower, raised pitched wings on the east and south-east, lobby terrace | Google, DVRPC 2025 |
| south | (285, 356) Ithan Garage | Top deck with stall rows, two sunken ramp lanes, stair towers and illustrative parked cars | DVRPC 2025 |
| south | (14, 535) Good Counsel Hall | Flat white roof with equipment | DVRPC 2025 |
| south | (175, 593) Caughlin, (124, 622) McGuire, (239, 505) St. Monica, (238, 560) St. Katharine | Flat roofs with screened equipment wells | DVRPC 2025 |
| main_west | (-509, 98) Kennedy Hall | Flat white roof. Footprint kept; **UNVERIFIED**: the larger OSM outline may reflect roof lean | DVRPC 2025 |
| south, commons | Stanford, Donahue and Dougherty Halls | Left to the buildings stream, which rebuilds them as multi-wing models | |

## Fields, courts and paving

Surfaces in this group carry pre-cut triangles (`tris`), so thin markings and shapes with holes draw cleanly. Extra ground kinds (paint, gravel, mulch, slate and the overlays drawn above footpaths) are mapped in `shells.blood`.

| Finding | Location | Change | Source |
|---|---|---|---|
| Rank 3 | (-225, -653) Higgins Soccer Complex | The fix6 pitches and bleachers ran crosswise. They now sit side by side, west and east of one bleacher strip, with pitch markings, goals and the centre V | Google, DVRPC 2025 |
| Rank 8 | (344, 432) Villanova Softball Complex | Turf outfield, arched dirt infield, warning track, foul lines, bases, V logo, outfield wall, backstop, dugouts and bleachers | OSM way 575589682, Google |
| Rank 10 | (-320, -730) Higgins tennis | Green surround over the concrete pad | Google |
| athletics | (575, 410) stadium west stand | Curved extension around the south bend, outside the track oval | DVRPC 2025 |
| athletics | (590, 428) south of the stadium | Paved plaza and service apron outside the track oval | DVRPC 2025 |
| athletics | (370, 502), (352, 493) Pike Field | Throwing runway and grey throwing sector. The runway uses the nearest red ground material | DVRPC 2025, Google |
| west_nw | (-179, -529), (-160, -545), (-137, -553) | Basketball court with hoops and two sand volleyball courts with nets | OSM ways 40584504, 40532655, 40532656 |
| south | (86, 645) SW of McGuire Hall | Sand volleyball area with two courts | OSM way 27030923 |
| main_west | (-293, -57) | Fenced paved pad. **UNVERIFIED** use, so no court lines | DVRPC 2025 |
| main_east | (390, -12) | Continuous surround under the four tennis courts | DVRPC 2025 |
| main_east | (357, 108) Sullivan/Sheehan courtyard | Two planted islands and an 8 m diagonal walk | OSM ways 705848429, 705848430 |
| west_ne | (7, -522) Gallen/Klekotka quad | Planted centre inside the paved disc | DVRPC 2025 |
| main_north | (-45, -198) | Brick-edged V plaza | DVRPC 2025, Google |
| commons | (220, 85) between Dougherty and Vasey | Paved terrace | DVRPC 2025 |
| commons | (92, -8) NW of Austin Hall | Paved area. **UNVERIFIED** use (possibly the grotto) | DVRPC 2025 |
| commons | (62, 33) Augustinian cemetery | Rows of grave markers; individual positions are illustrative | OSM way 26944747 |
| commons | (50, 165), (185, 240) Commons courtyards | Wider paving, junction plazas, brick inlay, mulch beds, shrubs and small trees. Bed outlines are approximate | DVRPC 2025, Google |
| commons | (50, 240) | Gravel ballast beside the light-rail tracks | DVRPC 2025 |
| south | (220, 375) Stadium-Ithan Avenue stop | Two platforms of about 50 m with canopies | DVRPC 2025 |

## Off-campus edges

| Finding | Location | Change | Source |
|---|---|---|---|
| main_west, south, athletics and the off-campus notes on the other tiles | (-330, 250), (-450, -50), (-70, 550), (500, 620) and the rest of the band within 130 m of the campus boundary | 256 low-cost houses with gable or hip roofs. Each footprint is simplified to one or two rectangles; heights come from lidar. Wall colours and roof shapes are illustrative | Microsoft Global ML Building Footprints (ODbL), USGS lidar 2015 |
| Same | Same band | 321 widely spaced trees on canopy peaks | USGS lidar 2015 |

The houses live in `context` in `data/campus.min.json` and stay out of the `buildings` list, so they cannot be selected and draw no pedestrians. `emit_context` in `shells.blood` draws them and `prepareMesh` in `web/terrain.js` sets each one level on the terrain. The bake skips any house that overlaps a building, road, track, paved surface or walk-graph edge.
