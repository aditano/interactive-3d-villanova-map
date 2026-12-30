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
