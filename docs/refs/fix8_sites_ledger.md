# fix8 sites and areas: reference ledger

## Church approach benches and campus seating orientation

Six benches on the St. Thomas of Villanova Church approach walk and bridge ramp were removed. They came from OSM nodes mapped on 2011-03-22, before the 2018 bridge and plaza rebuild.

| Source | URL | Date taken | Supports |
|---|---|---|---|
| DVRPC 2025 ortho | https://www.pasda.psu.edu/uci/DataSummary.aspx?dataset=3224 | 2025 | Leaf-off 1 ft imagery of plaza, walk, ramp and rear garden. Late winter/early spring 2025. No bench-like objects on the plaza, walk or ramp. Monastery garden is in shadow. |
| Google photosphere on church plaza (360 strip) | https://www.google.com/maps/@40.03569449934634,-75.343375043307,3a,100y,193h,80t/data=!3m4!1e1!3m2!1sCIHM0ogKEICAgIDGg5vuVg!2e10?hl=en | 2021-11 | Full 360 view of the raised plaza. Image capture: Nov 2021 (metadata 2021-11-10), by VU Communications. Plaza is bare granite paving with two planters; no benches. Heading in this user panorama is offset about 90 degrees. |
| Google photosphere at foot of bridge ramp, looking north | https://www.google.com/maps/@40.03540689651932,-75.3434851767214,3a,100y,13h,80t/data=!3m4!1e1!3m2!1sCIHM0ogKEICAgIDqnbaI4gE!2e10?hl=en | 2021-07 | Full length of the approach walk. Image capture: Jul 2021 (metadata 2021-07-12). Curbs and planting beds on both sides; no benches. |
| Google photosphere at foot of bridge ramp, looking south | https://www.google.com/maps/@40.03540689651932,-75.3434851767214,3a,100y,193h,80t/data=!3m4!1e1!3m2!1sCIHM0ogKEICAgIDqnbaI4gE!2e10?hl=en | 2021-07 | Bridge ramp where benches 13 and 14 sit. Image capture: Jul 2021. Clear ramp deck between stone parapets; no benches. |
| Google photosphere at foot of bridge ramp (360 strip) | https://www.google.com/maps/@40.03540689651932,-75.3434851767214,3a,100y,13h,80t/data=!3m4!1e1!3m2!1sCIHM0ogKEICAgIDqnbaI4gE!2e10?hl=en | 2021-07 | Sides of the walk near benches 10 and 15. Image capture: Jul 2021. No benches. |
| Google photosphere on bridge ramp near Lancaster Ave (360 strip) | https://www.google.com/maps/@40.03511380167927,-75.34354673752911,3a,100y,13h,80t/data=!3m4!1e1!3m2!1sCIHM0ogKEICAgIDGg5ffqgE!2e10?hl=en | 2021-11 | Ramp deck and widened landing. Image capture: Nov 2021. No benches on the ramp or landing. |
| photo_1 on-axis front | https://www.nytimes.com/2025/05/08/world/europe/villanova-pope-leo-xiv.html | 2025-05-08 (published/uploaded; capture UNVERIFIED) | Upper approach walk and plaza wall. Publication date; capture date UNVERIFIED. No benches visible. |
| photo_2 from bridge ramp | https://mainlinetoday.com/things-to-do/villanova-university/ | 2026-05 (published/uploaded; capture UNVERIFIED) | Most recent clear view of the whole walk. Upload month from image URL; capture date UNVERIFIED. No benches visible. |
| photo_6 rear of church | https://villanovan.com/23389/culture/villanova-campus-culture-involved-to-the-brim/ | 2023-09 (published/uploaded; capture UNVERIFIED) | Benches on the lawn west of Alumni Hall (bench 62). Publication month; capture date UNVERIFIED. Shows about three benches along that lawn edge, while OSM maps one. |
| photo_3 oblique from SE | https://villanovan.com/2244/news/justin-g-gmelich-named-chair-of-the-board-of-trustees/ | 2021-01-24 (published/uploaded; capture UNVERIFIED) | East side of plaza. No benches visible. |
| photo_4 oblique from SW | https://commons.wikimedia.org/wiki/File:AKSM_EM_2005.jpg | 2018-01-31 | Not used as current evidence. Predates the finished plaza. |
| Google z20 aerial | https://www.google.com/maps/@40.036,-75.344,200m/data=!3m1!1e3 | UNVERIFIED | Sharper supplemental view of walk and plaza. Date UNVERIFIED. No benches on walk or plaza. |
| OSM bench nodes 1213571854, 1213571855, 1213571874, 1213571880, 1213571884, 1213571887 | https://www.openstreetmap.org/node/1213571855 | 2011-03-22 (OSM edit) | Not used as current evidence. Stale pre-rebuild mapping. All six are version 1 from 2011-03-22. |
| OSM bench node 14316323771 | https://www.openstreetmap.org/node/14316323771 | 2026-10-24 (OSM edit) | On-site survey. StreetComplete, source=survey, changeset 190978878 and 190978876. |
| OSM bench node 5522840133 history | https://www.openstreetmap.org/node/5522840133/history | 2021-07-13 (OSM edit) | Shows the node was moved from near the Oreo onto the monastery wall. v1 2018-04-02 at 40.0356527,-75.3409036; v2 2021-07-13. |
| OSM monastery garden benches | https://www.openstreetmap.org/node/9733356881 | 2022-05-11 (OSM edit) | Three benches kept around the garden circle. Presence UNVERIFIED (shaded in DVRPC 2025). |
| OSM fountain ring benches | https://www.openstreetmap.org/node/4410563907 | 2026-10-24 (StreetComplete survey) | Six benches kept around the fountain north of Alumni Hall. |
| OSM benches campus-wide | https://www.openstreetmap.org/ | 2008-2026 (OSM edits) | Remaining bench positions. No bench carries an OSM `direction` tag. |
| DVRPC 2025 ortho and Google z20 aerial | https://www.pasda.psu.edu/uci/DataSummary.aspx?dataset=3224 | 2025 (DVRPC); Google UNVERIFIED | Row alignment at the Oreo, Farley Hall terrace edges, Tolentine drive and the plaza east of Mendel. |

### Audit and orientation

- All 63 benches and 21 chairs were checked against footways, roads, buildings, lots and trees.
- The existing bench yaw formula in `web/sim.js` was correct: the bench backrest is at local +x, so the sitter faces (-cos(yaw), sin(yaw)). Errors came from choosing the nearest footway point.
- No bench sat inside a building or road, or on a path centreline. One (OSM node 5522840133) sat on the monastery wall and was restored to its 2018 position by the Oreo; current presence there is UNVERIFIED.
- Explicit yaw now applies to the fountain ring, the monastery garden circle (nudged about 0.5 m off the ring path), the Alumni Hall lawn bench, the three Oreo rows, the Farley Hall terrace, the bench beside the Tolentine drive (nudged 0.8 m off the road edge) and the bench at the plaza east of Mendel. These facings are inferred from layout and are UNVERIFIED.
- Other benches keep the automatic facing, now square to the nearest footway segment, or to a drive when no footway is within 10 m.
- Older OSM benches (2008-2011) that could not be confirmed or ruled out from aerials were kept. UNVERIFIED.
- A 2023 photo shows about three benches west of Alumni Hall; only the one surveyed in OSM is modelled.
- Adirondack chairs are illustrative. They are gathered into loose groups on Mendel Field and the Riley Ellipse, facing inward and toward the open lawn.

## The Commons residence halls

The two aggregate footprints (OSM way/707826025 and way/691286056) are split into the six named halls of The Commons. Source data: `scripts/fix8_sites/commons_src.json`.

| Building | Source | URL | Date taken | Supports | Notes |
|---|---|---|---|---|---|
| The Commons | Villanova Official Campus Map August 2026 | https://www.villanova.edu/content/dam/villanova/admission/campusmap.pdf | 2026-08 (map_edition) | Current printable map; confirms buildings 67-72 and that The Refectory is in Friar Hall (72). | Linked from https://www.villanova.edu/university/undergraduate-admission/visit/maps-and-directions.html. This edition no longer color-codes campus sections. |
| The Commons | Villanova Official Campus Map July 2024 | https://www.villanova.edu/content/dam/villanova/conferenceservices/documents/Campus%20Map%20and%20Directions%202024.pdf | 2024-07 (map_edition) | Buildings 67-72 run west to east; grouped in Section 6, Lancaster Avenue Campus. |  |
| The Commons | Villanova Interactive Campus Map (CampusTours) building polygons | https://virtualvisit.villanova.edu/ | 2026-12-30 (page_fetch) | Per-hall georeferenced polygons and descriptions from the official interactive map. | Data file https://virtualvisit.villanova.edu/xml/CL_villanova.xml (GPOLY ids dated 2022-09-14). Polygons sit about 5-6 m north of the model footprint and were shifted before placing cuts. map.villanova.edu did not resolve. |
| The Commons | Villanova Residence Life The Commons page | https://www.villanova.edu/university/residence-life/residence-halls/commons.html | 2026-12-30 (page_fetch) | Official list of the six halls; opened Fall 2019. |  |
| The Commons | Villanova Annual Security and Fire Safety Report 2024 | https://www.villanova.edu/university/public-safety/reports-policies/annual-security-fire-safety-report-2024.html | 2024 (report_year) | Renaming dates: Chapter to Dobbin (Oct 2020), Arch to McGuinn (Dec 2020), Cupola to Hovnanian (Dec 2021). Also Refectory in Friar and IT support in Dobbin. |  |
| The Commons | Villanova Previous Campus Transformation Projects | https://www.villanova.edu/university/campus-transformation/past-projects.html | 2026-12-30 (page_fetch) | Six buildings, 1,135 beds; residents moved in August 2019. |  |
| The Commons | Villanova Fitness & Recreation facilities | https://www.villanova.edu/university/fitness-recreation/facilities.html | 2026-12-30 (page_fetch) | McGuinn Fitness Center and Canon Group Fitness Studios. |  |
| Hovnanian Hall | Villanova press release: H. Hovnanian Family Foundation gift | https://www.villanova.edu/villanova/media/pressreleases/2022/vu-receives-10milliondollar-gift-from-hovnanian-family-foundation.html | 2022 (url_year) | Namesake of Hovnanian Hall. | Release is filed under 2022; the security report dates the renaming to December 2021. |
| Friar Hall | Villanova Dining: Holy Grounds, Commons | https://www.villanova.edu/university/dining/where-to-eat/commons.html | 2026-12-30 (page_fetch) | Holy Grounds is on the first floor of Friar Hall. |  |
| The Commons | Villanova Magazine Summer 2019: Making a Residence Hall a Home | https://www.villanova.edu/university/sites/magazine/summer-2019/making-a-residence-hall-a-home.html | 2019 (issue_season) | Original six hall names. |  |
| Hovnanian Hall | Philadelphia Inquirer: Villanova residential complex opens | https://www.inquirer.com/education/villanova-university-campus-dorms-crosses-development-20190817.html | 2019-08-17 (page_publish) | Origin of the former name Cupola Hall. | Seen via search excerpt only. |
| The Commons | OpenStreetMap nodes 8915583277-8915583282 | https://www.openstreetmap.org/node/8915583277 | 2026-12-30 (osm_api_fetch) | One point per hall, using the original 2019 names. | OSM has no per-hall polygons; way/707826025 and way/691286056 are the unnamed aggregates. |
| The Commons | DVRPC 2025 ortho crop (PASDA) | https://www.pasda.psu.edu/uci/DataSummary.aspx?dataset=3224 | 2025 (aerial_year) | Backdrop used to check the split against the roofs. | Served from https://imagery.pasda.psu.edu/arcgis/rest/services/pasda/DVRPC2025/MapServer |
| McGuinn Hall | Residence Life exterior photo of McGuinn Hall | https://www.villanova.edu/content/university/residence-life/residence-halls/commons/_jcr_content/pagecontent/displaybox/par_container/image.img.jpg/1647965919851.jpg | unknown (UNVERIFIED) (undated) | Candidate exterior photo, not used for geometry. Officially captioned exterior photo of this hall. | Capture date unknown; URL timestamp suggests upload on 2022-03-22. |
| Canon Hall | Residence Life exterior photo of Canon Hall | https://www.villanova.edu/content/university/residence-life/residence-halls/commons/_jcr_content/pagecontent/displaybox/par_container/image_354997957.img.jpg/1655218819607.jpg | unknown (UNVERIFIED) (undated) | Candidate exterior photo, not used for geometry. Officially captioned exterior photo of this hall. | Capture date unknown; URL timestamp suggests upload on 2022-06-14. |
| Dobbin Hall | Residence Life exterior photo of Dobbin Hall | https://www.villanova.edu/content/university/residence-life/residence-halls/commons/_jcr_content/pagecontent/displaybox/par_container/image_638586941.img.jpg/1647965928803.jpg | unknown (UNVERIFIED) (undated) | Candidate exterior photo, not used for geometry. Officially captioned exterior photo of this hall. | Capture date unknown; URL timestamp suggests upload on 2022-03-22. |
| Hovnanian Hall | Residence Life exterior photo of Hovnanian Hall | https://www.villanova.edu/content/university/residence-life/residence-halls/commons/_jcr_content/pagecontent/displaybox/par_container/image_929247275.img.jpg/1647965952490.jpg | unknown (UNVERIFIED) (undated) | Candidate exterior photo, not used for geometry. Officially captioned exterior photo of this hall. | Capture date unknown; URL timestamp suggests upload on 2022-03-22. |
| Friar Hall | Residence Life exterior photo of Friar Hall | https://www.villanova.edu/content/university/residence-life/residence-halls/commons/_jcr_content/pagecontent/displaybox/par_container/image_853780626.img.jpg/1605554481766.jpg | unknown (UNVERIFIED) (undated) | Candidate exterior photo, not used for geometry. Officially captioned exterior photo of this hall. | Capture date unknown; URL timestamp suggests upload on 2020-11-16. |
| Trinity Hall | Residence Life exterior photo of Trinity Hall | https://www.villanova.edu/content/university/residence-life/residence-halls/commons/_jcr_content/pagecontent/displaybox/par_container/image_1408091081.img.jpg/1605554475643.jpg | unknown (UNVERIFIED) (undated) | Candidate exterior photo, not used for geometry. Officially captioned exterior photo of this hall. | Capture date unknown; URL timestamp suggests upload on 2020-11-16. |

### Halls

| Hall | Model id | Parent | OSM | Map no. | Former name | Confidence | Notes |
|---|---|---|---|---|---|---|---|
| McGuinn Hall | 707826025 | 707826025 | node/8915583277 | 67 | Arch Hall (renamed December 2020) | identity high, cut lines medium | Cut with Trinity placed mid-wing on the east side of the west courtyard, following the official interactive map seam. |
| Trinity Hall | 97000068 | 707826025 | node/8915583278 | 68 | none | identity high, cut lines medium | Includes the west and north wings of the east courtyard, per the official interactive map polygons. |
| Canon Hall | 97000069 | 707826025 | node/8915583279 | 69 | none | identity high, cut lines medium | The east wing of the east courtyard. The interactive map draws a diagonal seam at the northeast corner; simplified here to a straight cut from the inner corner. |
| Dobbin Hall | 691286056 | 691286056 | node/8915583280 | 70 | Chapter Hall (renamed October 2020) | identity high, cut lines medium | Namesake UNVERIFIED: likely Rev. Edmund J. Dobbin, OSA (Villanova president 1988-2006), but no source explicitly linking him to this hall was found, so it is left out of the summary. OSM node/8916270192 (amenity=mailroom) falls within about 1 m of the cut; the interactive map puts the mail center in Dobbin. |
| Hovnanian Hall | 97000071 | 691286056 | node/8915583281 | 71 | Cupola Hall (renamed December 2021) | identity high, cut lines medium | The Inquirer (2019) reports the original name Cupola referred to the cupola on the roof. |
| Friar Hall | 97000072 | 691286056 | node/8915583282 | 72 | none | identity high, cut lines medium | Cut perpendicular to the wing at the inner corner where Hovnanian meets Friar. |

- UNVERIFIED: the exact party-wall lines between adjoining halls. OSM has no per-hall polygons, so each cut is a straight approximation of the seam on the official interactive map.
- UNVERIFIED: the namesake of Dobbin Hall (left out of the summary).
- UNVERIFIED: the entrance points used for routing are the nearest mapped doorway or path nodes on each hall.
- Appended halls use synthetic ids 97000068-97000072 because their OSM node ids exceed the u32 `Building.id`.
- The Commons consists of exactly these six halls (Residence Life, Campus Transformation, interactive map). No other building belongs to it.
- The John and Joan Mullen Center (864843280) and Ithan Garage (700139005) are neighbors across Ithan Avenue. The 2024 map groups Mullen, Moriarty, Griffin, Geraghty, Farrell, Stone, Kintsuba, Kennedy (75) and Riley with The Commons as 'Section 6, Lancaster Avenue Campus', which is broader than The Commons.
- L-4 The Commons Lot is a surface parking lot behind the halls. The Mildred Boyd Adams Community Bridge links the area to Main Campus.
- confidence refers to hall identity and position; boundary_confidence refers to the exact cut lines, which are straight approximations of the interactive map seams.
- Footprints are closed rings like the model. Residence Life mentions a market-style convenience store at The Commons without naming a hall, so it is not assigned.
