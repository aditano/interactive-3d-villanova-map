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
