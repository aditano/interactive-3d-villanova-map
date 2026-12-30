# fix8 building rebuilds: reference ledger

References gathered 2026-12-30 for the rebuilds baked by `scripts/bake_fix8_buildings.py` from `data/fix8_buildings/*.json`.
Heights come from USGS 3DEP lidar flown 2015-04-15 and footprints were checked against the DVRPC 2025 orthophoto, unless a section says otherwise.
`page_publish` dates are publication or upload dates, so the photo may be older.

## Budget

The wasm mesh has one level of detail for every tier, so all rebuilds together stay under about 150k triangles. `scripts/fix8_compact.py` merges repeated parts to limit growth of `campus.min.json`.

| building | triangles (est.) | part data |
| --- | --- | --- |
| Dougherty Hall | 9,842 | 33 kB |
| Connelly Center | 5,715 | 29 kB |
| Saint Augustine Center for the Liberal Arts | 15,386 | 35 kB |
| **Total** | **30,943** | **97 kB** |

## Saint Augustine Center for the Liberal Arts (SAC)

**History.** Groundbreaking December 11, 1990; dedicated September 22, 1992. Designed by Ueland, Junker & McCauley as the 55th building on campus (about 96,000 sq ft). Later work found was internal: an HVAC and controls upgrade from summer 2012 to 2014 and interior renovations by Gbuild in summer 2023. No exterior renovation or addition was found, and 1992 through 2025 images show the same exterior, so the cutoff is the 1992 dedication. The two-story overbuild often linked to SAC was on the separate SAC parking garage. A September 2025 Villanovan opinion piece still describes the exterior as unchanged.

**Cutoff.** Photos before 1992-09 are rejected.

History sources: https://exhibits.library.villanova.edu/archive/sesquicentennial-celebration-historical-exhibit/future/dedication-saint-augustines-center-liberal-arts, https://exhibits.library.villanova.edu/archive/sesquicentennial-celebration-historical-exhibit/1985-1992/groundbreaking-ceremony-future-saint-augustine-center, https://exhibits.library.villanova.edu/archive/sesquicentennial-celebration-historical-exhibit/future/st-augustines-center-liberal-arts, https://wrightcx.com/index.php/projects/education/, https://www.pa.gov/content/dam/copapwp-pagov/en/dgs/documents/design-and-construction/documents/401-62%20p1%20bloomsburg%20university%20mccormick%20center%20renovations_wcx%20technical%20submission.pdf, https://www.linkedin.com/posts/gbuild-construction-managers_constructionmanagement-construction-inprogress-activity-7071504140060741632-PA_-, https://villanovan.com/30882/opinion/construction-villanova-should-keep-its-foot-on-the-gas/, https://butz.com/project/saint-augustine-center-garage-expansion/

**Model.**

- Massing from USGS 3DEP lidar (2015-04-15) and DVRPC 2025: 70 x 37 m ring around two open courtyards (about 13 x 16 m). Eave 149.4 m (14.1 m above the front lawn), ridge 152.5 m, central gable 154.5 m, dome 157.5 m. Replaces the flat 16 m boxes.
- Four floors on the southwest front and five on the northeast rear, where the ground drops about 3.3 m.
- Hipped slate roof around both courtyards, six cross gables on the front with paired recessed windows under shared lintels, and one central gable on the rear.
- Silhouette: projecting central gable with a recessed diamond window, and an octagonal cupola with a gilded cross behind it.
- Arched entrance under a canopy with steps and rails; two recessed secondary entrances under the outer gables.
- Walls use the coursed `church` stone (material 11), with the slightly darker `stone` (1) on the entrance bay.
- Trim uses the neutral grey `trim` material. The real precast trim has a faint salmon tint that no existing material matches.
- The southeast end of the front sits partly in the terrain pad raised for Vic Maggitti Hall. End walls and courtyard walls are inferred from the same window grid.

| building | image | date taken | date source | source | URL | used/rejected | why |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Saint Augustine Center for the Liberal Arts (SAC) | Full front facade in late winter | 2015-03-23 | exif | KCS Blog: Campus Spotlights | https://kentcollegesearch.wordpress.com/2015/04/07/villanova-university/ | used | High-resolution (4000x3000) leaf-off view of the whole front, including the cupola and cross; exterior unchanged since. View: SW (front) facade; camera on the lawn/walkway southwest of the building looking northeast |
| Saint Augustine Center for the Liberal Arts (SAC) | Front facade from the lawn | 2022-04-12 | page_publish | Pepper Ritchey / The Villanovan | https://villanovan.com/20577/opinion/clas-should-be-divided-into-college-of-arts-and-college-of-sciences/ | used | Clear, close, mostly leaf-off view of the front and entrance. Date is the upload date. View: SW (front) facade; camera on the lawn/walkway southwest of the building looking northeast |
| Saint Augustine Center for the Liberal Arts (SAC) | Front facade in spring | 2024-11-13 | page_publish | Lauren Armstrong / The Villanovan | https://villanovan.com/27405/news/the-ethics-program-celebrates-its-25th-anniversary/ | used | Most recently published front photo; shows the cupola. Date is the upload date; spring foliage means it was taken earlier. View: SW (front) facade; camera on the lawn/walkway southwest of the building looking northeast |
| Saint Augustine Center for the Liberal Arts (SAC) | Full front facade in autumn | unknown | undated | Villanova University Interactive Campus Map (CampusTours) | https://www.campusguide.villanova.edu/ | used | Sharpest full-width frontal elevation (2109x1400). Same shoot as the 2022 Villanovan image; asset ID suggests 2013 but file was modified 2021-01, so left undated. View: SW (front) facade; camera on the lawn/walkway southwest of the building looking northeast |
| Saint Augustine Center for the Liberal Arts (SAC) | Oblique approach to main entrance | unknown | undated | Villanova University Interactive Campus Map (CampusTours) | https://www.campusguide.villanova.edu/ | used | Best oblique view of the projecting entrance bay and its depth. Asset ID says 2013 but the file was replaced 2022-06-29, so left undated. View: SW facade seen obliquely; camera west of the entrance looking east |
| Saint Augustine Center for the Liberal Arts (SAC) | Entrance and east half of facade behind Augustine the Teacher statues | 2023-09 | filename | Villanova University Interactive Campus Map (CampusTours) | https://www.campusguide.villanova.edu/ | used | Close view of window bays, gable vents and entrance. Date is the upload month encoded in the asset ID IMG_20230921204704546; actual capture may be earlier. View: SW facade, southeast half; camera south of the building at the statue group (40.037041, -75.340976) looking north |
| Saint Augustine Center for the Liberal Arts (SAC) | Central and east facade with cupola | 2018-05-03 | exif | John Shetron / Villanova University | https://www.villanova.edu/university/academic-enterprise/student-support/education-abroad/advising.html | used | EXIF-dated close view of the diamond window, gables and cupola. View: SW (front) facade; camera on the lawn/walkway southwest of the building looking northeast |
| Saint Augustine Center for the Liberal Arts (SAC) | DVRPC 2025 orthophoto of roof and courtyards | 2025 | page_publish | DVRPC via PASDA | https://imagery.pasda.psu.edu/arcgis/rest/services/pasda/DVRPC2025/MapServer | used | Newest top-down view of roof form, cupola and both courtyards. Year is the imagery vintage. Crop spans 120 m centered on (211,-160), north up. View: Roof from directly above, north up |
| Saint Augustine Center for the Liberal Arts (SAC) | Photosphere of front facade | 2021-11-11 | street_view_capture | VU Communications via Google Street View | https://www.google.com/maps/@40.0370583,-75.3412883,3a,75y,280h,95t/data=!3m4!1e1!3m2!1sCIHM0ogKEICAgIDGnfO8cQ!2e10?hl=en | used | Dated photosphere labeled St. Augustine Center. Its stored orientation is off by roughly 125 degrees: heading 280 in the URL is what frames the building; the true bearing is about 45. View: SW facade; camera on the walkway southwest of the building looking northeast |
| Saint Augustine Center for the Liberal Arts (SAC) | Rear facade across the rail line | 2024-09 | street_view_capture | Google Street View | https://www.google.com/maps/@40.0379451,-75.3404128,3a,55y,210h,100t/data=!3m4!1e1!3m2!1sdSLRNRZ0OQnK4AHmOPOOXQ!2e0?hl=en | used | Most frontal view of the rear; partly hidden by trees and wires. View: NE (rear) facade; camera in the station parking lot north of the tracks looking SSW |
| Saint Augustine Center for the Liberal Arts (SAC) | Rear facade oblique from the east | 2024-09 | street_view_capture | Google Street View | https://www.google.com/maps/@40.0377463,-75.3400079,3a,55y,242h,98t/data=!3m4!1e1!3m2!1sm_oCypd5AIKGvAdYQem1Sg!2e0?hl=en | used | Oblique rear view showing window rows and the cross on the cupola. View: NE (rear) facade, southeast half; camera in the lot north of the tracks looking WSW |
| Saint Augustine Center for the Liberal Arts (SAC) | Rear facade oblique from the north | 2024-09 | street_view_capture | Google Street View | https://www.google.com/maps/@40.0381382,-75.3408165,3a,50y,175h,98t/data=!3m4!1e1!3m2!1sCI4idleucKQBle7HmZsJcA!2e0?hl=en | candidate | Mostly blocked by trees; kept out to stay within 3 views. |
| Saint Augustine Center for the Liberal Arts (SAC) | Front facade and sign wall | unknown | undated | Dreamstime | https://www.dreamstime.com/villanova-university-st-augustine-center-liberal-arts-philadelphia-pennsylvania-usa-july-villanova-university-st-augustine-image279953437 | candidate | Watermarked stock preview; caption mentions July but the year could not be read. |
| Saint Augustine Center for the Liberal Arts (SAC) | Upper facade and cupola, 1992 | 1992 | page_publish | Peter Finger / Falvey Library | https://exhibits.library.villanova.edu/archive/sesquicentennial-celebration-historical-exhibit/future/st-augustines-center-liberal-arts | candidate | Old but useful closeup of the cupola, diamond window and corner window. |
| Saint Augustine Center for the Liberal Arts (SAC) | Photosphere aimed at computed bearing | 2021-11-11 | street_view_capture | VU Communications via Google Street View | https://www.google.com/maps/@40.0370583,-75.3412883,3a,60y,57h,98t/data=!3m4!1e1!3m2!1sCIHM0ogKEICAgIDGnfO8cQ!2e10?hl=en | rejected | Shows a different (Gothic stone) building because the photosphere orientation is wrong. |
| Saint Augustine Center for the Liberal Arts (SAC) | Front facade 2012 | 2012-08-18 | exif | Wright Commissioning | https://wrightcx.com/index.php/projects/education/ | rejected | Only 300x200. |
| Saint Augustine Center for the Liberal Arts (SAC) | Front facade in autumn | 2022-11-16 | page_publish | The Villanovan | https://villanovan.com/21766/opinion/taking-liberal-arts-classes-as-a-stem-major/ | rejected | Lower-resolution copy of the CampusTours frontal photo. |
| Saint Augustine Center for the Liberal Arts (SAC) | Front facade in autumn | unknown | undated | Villanova University Interactive Campus Map (CampusTours) | https://www.campusguide.villanova.edu/ | rejected | Near-duplicate of the chosen CampusTours frontal photo. |
| Saint Augustine Center for the Liberal Arts (SAC) | Courtyard gathering | unknown | undated | Villanova University Interactive Campus Map (CampusTours) | https://www.campusguide.villanova.edu/ | rejected | People fill the frame; only a small patch of courtyard wall. |
| Saint Augustine Center for the Liberal Arts (SAC) | Distant front view | 2017-06-11 | page_publish | William Norton | https://williamnortonphotography.com/featured/saint-augustine-center-for-the-liberal-arts-william-norton.html | rejected | Distant, tree-obstructed and watermarked. Date is upload date. |
| Saint Augustine Center for the Liberal Arts (SAC) | Renovation framing 1 | 2023-06-05 | page_publish | Gbuild Construction Managers | https://www.linkedin.com/posts/gbuild-construction-managers_constructionmanagement-construction-inprogress-activity-7071504140060741632-PA_- | rejected | Interior. |
| Saint Augustine Center for the Liberal Arts (SAC) | Renovation framing 2 | 2023-06-05 | page_publish | Gbuild Construction Managers | https://www.linkedin.com/posts/gbuild-construction-managers_constructionmanagement-construction-inprogress-activity-7071504140060741632-PA_- | rejected | Interior. |
| Saint Augustine Center for the Liberal Arts (SAC) | Staircase | 2024-11-05 | page_publish | The Villanovan | https://villanovan.com/27187/opinion/why-liberal-arts/ | rejected | Interior. |
| Saint Augustine Center for the Liberal Arts (SAC) | Staircase mosaic | 2018-04-09 | exif | John Shetron / Villanova University via The Villanovan | https://villanovan.com/wp-content/uploads/2026/10/sac-staircase-mosaic.jpg | rejected | Interior. |
| Saint Augustine Center for the Liberal Arts (SAC) | Ellis Center header | 2022-04-22 | exif | Kielinski Photographers / Villanova University | https://www.villanova.edu/university/liberal-arts-sciences/experience/ellis-center.html | rejected | Interior. |
| Saint Augustine Center for the Liberal Arts (SAC) | OUS office | unknown | undated | Villanova University Interactive Campus Map (CampusTours) | https://www.campusguide.villanova.edu/ | rejected | Interior. |
| Saint Augustine Center for the Liberal Arts (SAC) | CampusTours topical tour image | 2023-09 | filename | Villanova University Interactive Campus Map (CampusTours) | https://www.campusguide.villanova.edu/ | rejected | Interior. |
| Saint Augustine Center for the Liberal Arts (SAC) | CampusTours topical tour image | 2023-09 | filename | Villanova University Interactive Campus Map (CampusTours) | https://www.campusguide.villanova.edu/ | rejected | Interior. |
| Saint Augustine Center for the Liberal Arts (SAC) | CampusTours topical tour image | 2023-09 | filename | Villanova University Interactive Campus Map (CampusTours) | https://www.campusguide.villanova.edu/ | rejected | Interior. |
| Saint Augustine Center for the Liberal Arts (SAC) | CampusTours topical tour image | 2023-09 | filename | Villanova University Interactive Campus Map (CampusTours) | https://www.campusguide.villanova.edu/ | rejected | Interior. |
| Saint Augustine Center for the Liberal Arts (SAC) | CampusTours topical tour image | 2023-09 | filename | Villanova University Interactive Campus Map (CampusTours) | https://www.campusguide.villanova.edu/ | rejected | Interior. |
| Saint Augustine Center for the Liberal Arts (SAC) | Strategic plan slide 1 | unknown | undated | Villanova University | https://www.villanova.edu/university/strategic-plan.html | rejected | Wrong building. |
| Saint Augustine Center for the Liberal Arts (SAC) | Strategic plan slide 2 | unknown | undated | Villanova University | https://www.villanova.edu/university/strategic-plan.html | rejected | Wrong building. |
| Saint Augustine Center for the Liberal Arts (SAC) | Law school entrance | 2015-03-23 | exif | KCS Blog | https://kentcollegesearch.wordpress.com/category/outside-of-california/ | rejected | Wrong building. |
| Saint Augustine Center for the Liberal Arts (SAC) | Gothic doorway seal | 2023-09 | filename | Villanova University Interactive Campus Map (CampusTours) | https://www.campusguide.villanova.edu/ | rejected | Wrong building. |

**Street View.** 43 probes on nearby roads; 31 returned imagery.

- service (way 40532673) (40.03759, -75.34061): user photosphere found
- service (way 29008432) (40.03770, -75.34125): no coverage
- service (way 23557323) (40.03691, -75.34063): no coverage
- service (way 28457476) (40.03795, -75.34044): Google Street View pano found
- service (way 40532628) (40.03686, -75.34161): user photosphere found
- service (way 28807542) (40.03674, -75.34015): no coverage
- service (way 575595883) (40.03794, -75.34176): no coverage
- service (way 578765564) (40.03826, -75.34018): Google Street View pano found
- service (way 232184249) (40.03752, -75.33955): Google Street View pano found
- service (way 232184247) (40.03803, -75.33970): user photosphere found
- service (way 28457474) (40.03842, -75.34133): Google Street View pano found
- service (way 864844347) (40.03695, -75.34229): user photosphere found
- service (way 23557330) (40.03655, -75.33959): no coverage
- service (way 575589671) (40.03854, -75.33996): Google Street View pano found
- SW walkway side (40.03710, -75.34106): user photosphere found
- NE rail side (40.03773, -75.34059): Google Street View pano found
- NW end (40.03769, -75.34135): no coverage
- SE end (40.03715, -75.34030): Google Street View pano found
- grid probe around building (40.03805, -75.34165): no coverage
- grid probe around building (40.03724, -75.34165): user photosphere found
- grid probe around building (40.03805, -75.34130): Google Street View pano found

## Connelly Center

**History.** Built in the late 1970s (under construction in 1979) to a design by Vincent G. Kling & Partners and dedicated 21 September 1980 (67,000 sq ft). Latest work: a 2025 renovation by Crabtree, Rohrbaugh & Associates. Phase 1 (Villanova Room) was occupied in April 2025 and Phase 2 (ground-floor dining and lounges) finished in August 2025, with reopening on 25 August 2025. The university and architect describe it as an interior renovation, and The Villanovan reported that few exterior changes were expected. The only documented exterior work is that the exterior was painted and a new roof was installed in summer 2025. A separate land-development plan for about 14,608 sq ft of two-story additions was reviewed by Radnor Township in April 2025. No source shows it was built, and the preliminary plan was continued again on 26 October 2026. Cutoff choice: 1980-09 (completion), because the massing and openings are original and no confirmed exterior photo taken after August 2025 was found. All dated photos here predate the 2025 repainting and reroofing, so trim color and roof surfacing may differ slightly. The front plaza was reworked around 2011, when the Oreo sculpture moved away.

**Cutoff.** Photos before 1980-09 are rejected.

History sources: https://www.villanova.edu/university/strategic-plan/connelly-center.html, https://www.villanova.edu/university/president/speeches-messages/082525.html, https://www.cra-architects.com/project/villanova-university-connelly-center/, https://schooldesigns.com/Projects/villanova-connelly-center-renovations/, https://villanovan.com/30308/news/villanova-announces-connelly-center-renovation/, https://villanovan.com/30626/culture/the-re-opening-of-the-connelly-center/, https://blog.library.villanova.edu/2021/09/21/connelly-center/, https://exhibits.library.villanova.edu/archive/sesquicentennial-celebration-historical-exhibit/1968-1985/connelly-center-designed-architects-vincent-g-kling-and-partners, https://www.mainlinemedianews.com/2025/05/10/plans-to-update-villanovas-connelly-center-moving-forward/, https://radnor.openpennsylvania.org/meetings/2026-10-26-board-of-commissioners-oct-26-2026-1ddb667c-e018-40a4-9b27-65b1fa159f14

**Model.**

- Footprint kept from OSM; it matches lidar and DVRPC 2025. Lidar: eave 144.5 m, ridge 149.3 m, chimneys 151.5 m, east block roof 144.5 m, link 143.1 m.
- The real site drops 5 m from the front plaza (140.4 m) to the rear (135.5 m). `web/terrain.js` levels the ground around Connelly, so the model follows the front exposure: eave 4.3 m and ridge 9.1 m, down from the old 14 m box. The rear shows one tall glazed story where the real building shows two, and the east block is 6.4 m.
- Silhouette: four staggered 14.7 m gabled bays with deep porches, timber soffits and exposed W trusses in front of glazed gables.
- Recessed storefront glazing between block piers, a projecting entrance vestibule in the second bay, two masonry chimneys and the ridge skylight on the third bay.
- East block has a light flat roof (white in DVRPC 2025), a screened mechanical enclosure and two tall recessed glazed bays on the east face.
- Added the brick entrance plaza as one `brickpad` surface. Wall lettering is omitted.
- No exterior photo taken after the August 2025 repainting and reroofing was found. The renovation was interior, so earlier photos were used for massing and openings.

| building | image | date taken | date source | source | URL | used/rejected | why |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Connelly Center | Main entrance gable, head-on | 2020-11 | filename | The Villanovan | https://villanovan.com/1734/opinion/music-mystery-who-runs-the-aux-in-the-connelly-center/ | used | Clearest head-on view of the main entrance, glazed truss gable and vestibule. Same file first uploaded Nov 2020 (uploads/2020/11); fall 2020 banner and masks agree. Predates the summer 2025 repainting and reroofing; massing and openings are unchanged. View: SSW-facing main entrance (second gable from the west, recessed); camera on the brick plaza looking NNE. |
| Connelly Center | Third gable with signage, 3/4 view | 2023-09-27 | page_publish | The Villanovan | https://villanovan.com/23548/news/day-of-service-preview/ | used | Good 3/4 view of the projecting third gable, deep overhang, chimney and stepped plaza. Temporary tent at left and banner. Predates the summer 2025 repainting and reroofing; massing and openings are unchanged. View: SSW gable end and WNW roof slope of the third gable; camera on the upper plaza to the SW, looking roughly ENE. |
| Connelly Center | Front from the west in winter | 2025-02-19 | page_publish | The Villanovan | https://villanovan.com/28610/opinion/villanovas-clubs-should-be-more-inclusive/ | used | Newest dated ground photo found; shows the west gable, chimney and the row of gables in context with the Riley Ellipse steps. Predates the summer 2025 repainting and reroofing; massing and openings are unchanged. View: WNW eave side and SSW gable ends; camera near the Riley Ellipse west of the building, looking ESE. |
| Connelly Center | Main entrance gable at an angle | 2023-02-22 | page_publish | The Villanovan / Graydon Paul | https://villanovan.com/22386/news/university-hosts-annual-gender-and-womens-studies-conference/ | used | Unobstructed truss glazing with no banner; shows the side wall of the third gable. Predates the summer 2025 repainting and reroofing; massing and openings are unchanged. View: SSW entrance gable and WNW side of the third gable; camera on the plaza looking NE. |
| Connelly Center | Closeup of block wall and lettering | 2023-02-15 | page_publish | The Villanovan / Graydon Paul | https://villanovan.com/22272/news/winter-gala-preview/ | used | Closeup of the split-face block coursing, cap band and original lowercase lettering, the same lettering installed in May 1980. Warm low sun shifts the color. Predates the summer 2025 repainting and reroofing; massing and openings are unchanged. View: Block wall beside cafe seating under a roof overhang; exact wall uncertain. |
| Connelly Center | Oblique aerial from the southeast | 2016-01-03 | exif | Wind Watcher (Flickr) | https://www.flickr.com/photos/wind-watcher/24071051001/ | used | Best overall view of massing, roof, skylight and the flat-roofed east block. Date is Flickr dateTaken. The east roof was dark then and is white in 2025 imagery; Kennedy Hall to the north is now replaced by Vic Maggitti Hall. Predates the summer 2025 repainting and reroofing; massing and openings are unchanged. View: SSW front and ESE end; kite camera to the SE looking NW. |
| Connelly Center | Oblique aerial from the southwest | 2016-01-03 | exif | Wind Watcher (Flickr) | https://www.flickr.com/photos/wind-watcher/23858005690/ | used | Shows all four front gables, both chimneys, the skylight and the west eave side. Date is Flickr dateTaken. Predates the summer 2025 repainting and reroofing; massing and openings are unchanged. View: SSW front and WNW side; kite camera to the SW looking NE. |
| Connelly Center | Rear gables with two-story glazing (archive) | unknown | undated | Villanova University Digital Library | https://digital.library.villanova.edu/Item/vudl:617927 | used | Only ground-level view of the rear found. Undated black-and-white archive print, likely early 1980s judging by the young landscaping. Use for massing and glazing layout only; site work and colors may differ. View: Likely the NNE (rear) gable ends with two-story glazing; camera on the NNE side looking roughly west (inferred from the two-story exposure and the gables receding to the right). |
| Connelly Center | DVRPC 2025 ortho crop | 2025 | estimated | DVRPC via PASDA | https://www.pasda.psu.edu/uci/DataSummary.aspx?dataset=3224 | used | Leaf-off ortho showing footprint, roof layout and white east roof. Year comes from the DVRPC2025 dataset; leaf-off imagery is likely early 2025, before the summer 2025 reroofing. View: Nadir, north up, about 110 m square centered on (274.9, 25.6). |
| Connelly Center | Google satellite mosaic z20 | unknown | undated | Google | https://www.google.com/maps/@40.03575,-75.34000,120m/data=!3m1!1e3 | candidate | Sharper than the DVRPC crop but undated. Autumn foliage and earthworks on the Maggitti site.. Mosaic of z20 tiles; image_url is the center tile. |
| Connelly Center | Closeup of entrance gable truss | 2020-10-27 | filename | Artsci OUS (Flickr), Villanova photo CSP153 | https://www.flickr.com/photos/69194935@N06/51506771986/ | candidate | Truss and fascia detail; partly covered by a banner. Date from the title CSP153_20201027_0123, matching Flickr dateTaken. |
| Connelly Center | Front gables from the west | 2016-03-17 | exif | Falvey Library blog | https://blog.library.villanova.edu/2016/03/18/the-830-things-to-know-before-you-go-418/dsc_4477-resized/ | candidate | Low resolution (500x300). |
| Connelly Center | Blank block wall of east wing with banner | 2017-02-11 | exif | Falvey Library blog | https://blog.library.villanova.edu/2017/02/17/foto-friday-175th-anniversary-demisemiseptcentennial/connelly-banner-resize/ | candidate | Shows the windowless block wall of the flat-roofed wing; low resolution and covered by a banner. |
| Connelly Center | West gable and chimney (archive) | unknown | undated | Villanova University Digital Library | https://digital.library.villanova.edu/Item/vudl:617891 | candidate | Clean unobstructed elevation but undated archive print. |
| Connelly Center | Night long exposure along the front | 2008-10-22 | exif | Alex Bamberger (Flickr) | https://www.flickr.com/photos/alexbamberger/2969967601/ | rejected | Night shot with poor detail; predates the plaza rework. |
| Connelly Center | Distant oblique aerial | 2016-01-03 | exif | Wind Watcher (Flickr) | https://www.flickr.com/photos/wind-watcher/23526871773/ | rejected | Building is too small in the frame. |
| Connelly Center | Wide campus aerial | unknown | undated | Villanova University | https://www.villanova.edu/university/undergraduate-admission/visit/maps-and-directions.html | rejected | Connelly is tiny or not identifiable in the distance. |
| Connelly Center | Main entrance gable (smaller copy) | 2020-11 | filename | The Villanovan | https://villanovan.com/2555/culture/reducing-your-carbon-footprint-on-campus/ | rejected | Smaller duplicate of 01. |
| Connelly Center | Oreo sculpture with Connelly roof behind | 2022-09-07 | page_publish | The Villanovan | https://villanovan.com/20979/news/fall-2022-welcome-back-nova-nation/ | rejected | Only a sliver of roof is visible. |
| Connelly Center | Cafe tables outside Connelly | 2024-11-11 | exif | Thinh Nguyen (Flickr) | https://www.flickr.com/photos/191630354@N06/54134077241/ | rejected | Building is hidden by trees and umbrellas. |
| Connelly Center | Students on the lawn with Connelly behind | 2018-02 | filename | Villanova Admission Blog | https://villanovaadmission.wordpress.com/ | rejected | Low resolution. Shows the Oreo at its former site, so the photo predates this 2018-02 upload month. |
| Connelly Center | Construction on campus near Connelly | 2011-09-18 | exif | Mike Mahaffie (Flickr) | https://www.flickr.com/photos/mmahaffie/6160527789/ | rejected | Site construction; not a usable building view. |
| Connelly Center | 1980 date stone | 2016-03-17 | exif | Falvey Library blog | https://blog.library.villanova.edu/2016/03/18/the-830-things-to-know-before-you-go-418/dsc_4480/ | rejected | Tiny crop of the date stone only. |
| Connelly Center | Ramp and gables (archive) | unknown | undated | Villanova University Digital Library | https://digital.library.villanova.edu/Item/vudl:617903 | rejected | Mostly ramp walls; undated. |
| Connelly Center | Students outside Connelly (archive) | unknown | undated | Falvey Library blog | https://blog.library.villanova.edu/2020/07/17/content-roundup-middle-july-2020/vudl_617995/ | rejected | People dominate the frame; undated. |
| Connelly Center | Four gables under construction | 1979-03-26 | page_publish | Falvey Library blog / Villanova University Archives | https://blog.library.villanova.edu/2021/09/21/connelly-center/ | rejected | Under construction. Date from the caption and print label. |
| Connelly Center | Timber trusses under construction | 1979 | page_publish | Falvey Library blog / Villanova University Archives | https://blog.library.villanova.edu/2021/09/21/connelly-center/ | rejected | Under construction. Date from the caption. |
| Connelly Center | Signage installation | 1980-05 | page_publish | Falvey Library blog / Villanova University Archives | https://blog.library.villanova.edu/2021/09/21/connelly-center/ | rejected | Before opening. Date from the caption. |
| Connelly Center | Dedication ceremony | 1980-09-21 | page_publish | Falvey Library blog / Villanova University Archives | https://blog.library.villanova.edu/2021/09/21/connelly-center/ | rejected | Ceremony crowd; little of the building visible. |
| Connelly Center | Event outside Connelly | 2024-10-25 | page_publish | The Villanovan | https://villanovan.com/26983/news/majors-minors-fair-recap/ | rejected | Event photo; Connelly exterior is not visibly shown. |
| Connelly Center | Protest outside Connelly | 2023-11-14 | page_publish | The Villanovan | https://villanovan.com/24133/news/no-justice-no-peace-student-organizers-hold-protest-in-solidarity-with-palestine/ | rejected | Event photo; Connelly exterior is not visibly shown. |
| Connelly Center | 1842 Day art outside Connelly | 2023-09-20 | page_publish | The Villanovan | https://villanovan.com/23466/news/university-hosts-annual-1842-day/ | rejected | Event photo; Connelly exterior is not visibly shown. |
| Connelly Center | Food event outside Conn | 2025-03-25 | page_publish | The Villanovan | https://villanovan.com/29273/culture/catappetite-napoletano-brothers-cheese-wheel-pasta/ | rejected | Event photo; Connelly exterior is not visibly shown. |
| Connelly Center | Shuttle stop group photo | 2022-11-09 | page_publish | The Villanovan | https://villanovan.com/21689/news/lets-vote-nova-sponsors-shuttles-to-bring-students-to-polls/ | rejected | Event photo; Connelly exterior is not visibly shown. |
| Connelly Center | 1842 Day 2026 | 2026-09-29 | page_publish | The Villanovan | https://villanovan.com/35165/news/10th-annual-1842-day-recap/ | rejected | Event photo; Connelly exterior is not visibly shown. |
| Connelly Center | 1842 Day 2024 | 2024-10-08 | page_publish | The Villanovan | https://villanovan.com/26835/news/university-celebrates-eighth-annual-1842-day/ | rejected | Event photo; Connelly exterior is not visibly shown. |
| Connelly Center | Involvement Fair 2025 | 2025-09-09 | page_publish | The Villanovan | https://villanovan.com/30604/culture/finding-your-place-involvement-fair-2025/ | rejected | Event photo; Connelly exterior is not visibly shown. |
| Connelly Center | ASUMag Connelly (existing ledger image) | 2026-11 | filename | American School & University | https://www.asumag.com/contests/article/55419292/from-the-2026-educational-interiors-showcase-villanova-connelly-center-renovations | rejected | Interior (Emily C. Riley Commons). The earlier ledger mislabeled it as an exterior. |
| Connelly Center | CRA renovation photo Booth-1 | 2025-08-18 | exif | Crabtree, Rohrbaugh & Associates | https://www.cra-architects.com/project/villanova-university-connelly-center/ | rejected | Interior. The other six CRA renovation photos are also interiors. |
| Connelly Center | Renovated commons interior | 2025-08-14 | filename | Villanova University | https://www.villanova.edu/university/auxiliary/connelly-center.html | rejected | Interior. EXIF 2026-03-20 looks like an edit date. |
| Connelly Center | Renovated stair interior | 2025-09-04 | filename | Villanova University | https://www.villanova.edu/university/auxiliary/connelly-center.html | rejected | Interior. EXIF 2026-03-20 looks like an edit date. |
| Connelly Center | Revitalization page hero | unknown | undated | Villanova University | https://www.villanova.edu/university/strategic-plan/connelly-center.html | rejected | Interior. All other photos on this page are interiors or renderings. |
| Connelly Center | Revitalization rendering | 2025-05-08 | page_publish | Villanova University | https://www.villanova.edu/university/strategic-plan/connelly-center.html | rejected | Interior rendering. Date is when The Villanovan republished the same image. |
| Connelly Center | Press release rendering 1 | 2025-05-05 | page_publish | Villanova University | https://www.villanova.edu/university/media/press-releases/2025/Connelly-Center.html | rejected | Interior rendering. |
| Connelly Center | Magazine renovation photo | 2025 | filename | Villanova Magazine / John Shetron | https://www.villanova.edu/vu/magazine/fall-2025/nova-worthy/still-at-home-in-connelly.html | rejected | Interior. Year from the fall-2025 issue path. |
| Connelly Center | Reopening article photo | 2025-09-10 | page_publish | The Villanovan | https://villanovan.com/30626/culture/the-re-opening-of-the-connelly-center/ | rejected | Interior. |
| Connelly Center | Wawa inside Connelly | 2025-09-09 | filename | The Villanovan | https://villanovan.com/30611/opinion/was-the-renovation-necessary-the-reality-of-conns-transformation/ | rejected | Interior. |
| Connelly Center | Cinema interior | 2019-03-19 | filename | Villanova University Conference Services | https://www.villanova.edu/university/conference-services/university-facilities/connelly-center.html | rejected | Interior. |
| Connelly Center | Villanovan Brian_Luppy_CONN10.jpg | 2024-04-23 | page_publish | The Villanovan | https://villanovan.com/25868/news/a-new-push-for-employee-break-room-in-the-connelly-center/ | rejected | Pre-renovation interior. |
| Connelly Center | Villanovan Brian_Luppy_CONN9.jpg | 2024-02-06 | page_publish | The Villanovan | https://villanovan.com/24782/opinion/villanova-needs-more-third-places/ | rejected | Pre-renovation interior. |
| Connelly Center | Villanovan Brian_Luppy_CONN3.jpg | 2024-04-16 | page_publish | The Villanovan | https://villanovan.com/25789/opinion/connelly-center-employees-deserve-a-break-room/ | rejected | Pre-renovation interior. |
| Connelly Center | Villanovan Brian_Luppy_CONN1.jpg | 2024-02-06 | page_publish | The Villanovan | https://villanovan.com/24748/culture/faculty-art-exhibition-in-connelly-art-gallery/ | rejected | Pre-renovation interior. |
| Connelly Center | Villanovan CONN.jpg | 2025-03-18 | page_publish | The Villanovan | https://villanovan.com/29049/news/global-social-justice-initiative-fights-for-university-workers/ | rejected | Pre-renovation interior. |
| Connelly Center | Brutalist concrete building | unknown | undated | Varsity Tutors | https://www.varsitytutors.com/colleges/compare/thomas-jefferson-university-pa-vs-villanova-university-pa | rejected | Wrong building (appears to be the former Kennedy Hall). |
| Connelly Center | Vic Maggitti Hall | unknown | undated | Villanova University | https://www.villanova.edu/university/strategic-plan/vic-maggitti-hall.html | rejected | Wrong building: neighboring Vic Maggitti Hall. |
| Connelly Center | Donahue Hall entrance | 2024 | filename | The Villanovan (Issuu) | https://issuu.com/thevillanovan/docs/orientation_magazine_2024 | rejected | Wrong building: Donahue Hall. |
| Connelly Center | Oreo sculpture at Connelly | 2006-06-11 | page_publish | Wikimedia Commons | https://commons.wikimedia.org/wiki/File:Villanova-oreo-3.jpg | rejected | From the earlier ledger; the sculpture has since moved. Not downloaded. |
| Connelly Center | Esri World Imagery | 2025-01-05 | page_publish | Esri World Imagery | https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer | rejected | Lower resolution than the DVRPC ortho. Date from Esri metadata. |
| Connelly Center | Street View test capture s1 | 2021-08 | street_view_capture | Google Street View | https://www.google.com/maps/@40.0351697,-75.3406525,3a,80y,32h,95t/data=!3m4!1e1!3m2!1s00TOFPUBZg6Y97Z8j2ZReg!2e0?hl=en | rejected | Vasey Hall and trees block the view. |
| Connelly Center | Street View test capture s2 | 2021-08 | street_view_capture | Google Street View | https://www.google.com/maps/@40.0350808,-75.3404366,3a,70y,16h,95t/data=!3m4!1e1!3m2!1shN4u4mx0geml3hrFyzI7XA!2e0?hl=en | rejected | Vasey Hall blocks the view. |
| Connelly Center | Street View test capture s3 | 2021-11 | street_view_capture | Google Street View / VU Communications | https://www.google.com/maps/@40.0362693,-75.3405469,3a,90y,147h,95t/data=!3m4!1e1!3m2!1sCIHM0ogKEICAgIDG3YiObQ!2e10?hl=en | rejected | User photosphere; the former Kennedy Hall (University Shop) blocks the view. |
| Connelly Center | Street View test capture s4 | 2024-09 | street_view_capture | Google Street View | https://www.google.com/maps/@40.0343783,-75.3407498,3a,50y,21h,95t/data=!3m4!1e1!3m2!1sIND4LbDarz2gcvujM2uUlg!2e0?hl=en | rejected | About 160 m away; trees and buildings block the view. |
| Connelly Center | Ramp and gables (archive, smaller copy) | unknown | undated | Falvey Library blog / Villanova University Archives | https://blog.library.villanova.edu/2020/06/26/content-roundup-third-and-fourth-weeks-june-2020/vudl_617917/ | rejected | Mostly ramp walls; undated. |
| Connelly Center | Signage installation (smaller copy) | 1980-05 | page_publish | Falvey Library blog / Villanova University Archives | https://blog.library.villanova.edu/2020/09/11/content-roundup-second-week-september-2020/vudl_618163/ | rejected | Before opening. Date from the caption. |
| Connelly Center | Dedication speaker | 1980-09-21 | page_publish | Falvey Library blog / Villanova University Archives | https://blog.library.villanova.edu/2020/04/24/content-roundup-fourth-week-april-2020/vudl_618544/ | rejected | Ceremony; building not visible. |
| Connelly Center | Dedication contact sheet | 1980-03-09 | page_publish | Falvey Library blog / Villanova University Archives | https://blog.library.villanova.edu/2020/04/24/content-roundup-fourth-week-april-2020/vudl_605789/ | rejected | Contact sheet of ceremony photos. Date from the caption. |
| Connelly Center | Side of arch near Connelly | 2004-04-20 | exif | Lauren (Flickr) | https://www.flickr.com/photos/moosygirl/36707795/ | rejected | Gable mostly hidden by balloons. |
| Connelly Center | Unitas seal outside Connelly | 2008-05-12 | exif | odonoughue (Flickr) | https://www.flickr.com/photos/odonoughue/2490561814/ | rejected | Closeup of a plaza seal. |
| Connelly Center | 1842 seal outside Connelly | 2008-05-12 | exif | odonoughue (Flickr) | https://www.flickr.com/photos/odonoughue/2490560166/ | rejected | Closeup of a plaza seal. |
| Connelly Center | Oblique aerial from the ESE | 2016-01 | estimated | Flickr | https://www.flickr.com/photo.gne?id=23525440774 | rejected | Smaller, more distant version of the angle in 06. Date estimated from the same kite series. |
| Connelly Center | Oblique aerial from the ESE | 2016-01 | estimated | Flickr | https://www.flickr.com/photo.gne?id=24071046511 | rejected | Smaller, more distant version of the angle in 06. Date estimated from the same kite series. |
| Connelly Center | Main Line Media rendering | 2025-05-10 | page_publish | Main Line Media News | https://www.mainlinemedianews.com/2025/05/10/plans-to-update-villanovas-connelly-center-moving-forward/ | rejected | Interior rendering. |
| Connelly Center | YouTube thumbnail | unknown | undated | YouTube | https://www.youtube.com/watch?v=BrN_YwHTdaM | rejected | Interior. |
| Connelly Center | MapQuest listing photo | unknown | undated | MapQuest | https://www.mapquest.com/us/pennsylvania/presidents-lounge-connelly-center-434278469 | rejected | Food photo. |
| Connelly Center | Wawa listing photo | unknown | undated | Wawa | https://www.wawa.com/locations/8266 | rejected | Product photo. |
| Connelly Center | Renovation announcement rendering | 2025-05-08 | page_publish | The Villanovan | https://villanovan.com/30308/news/villanova-announces-connelly-center-renovation/ | rejected | Interior rendering. |
| Connelly Center | New Wawa article photo | 2025-09-24 | page_publish | The Villanovan | https://villanovan.com/30972/opinion/satire-all-these-villanova-changes-arent-necessary/ | rejected | Interior. |
| Connelly Center | Nova Noodle Co. | 2025-09-09 | page_publish | The Villanovan | https://villanovan.com/30619/opinion/a-welcome-improvement-to-the-connelly-center/ | rejected | Interior. |
| Connelly Center | Reused reception desk photo | 2026-02-17 | page_publish | The Villanovan | https://villanovan.com/33368/news/freedom-school-takes-place-after-being-rescheduled/ | rejected | Interior; reuse of a 2024 photo. |
| Connelly Center | Shuttle dispatcher | 2026-10-06 | page_publish | The Villanovan | https://villanovan.com/35233/culture/how-a-shuttle-drives-human-connection/ | rejected | Does not show Connelly. |
| Connelly Center | Vic Maggitti Hall opening | unknown | undated | American School & University | https://www.asumag.com/facilities/libraries-media-centers/news/55413060/villanova-opens-130-million-vic-maggitti-hall-new-home-of-falvey-library | rejected | Wrong building: Vic Maggitti Hall. |

**Street View.** 43 probes on nearby roads; 5 returned imagery.

- roundabout NE of building (service 176) (40.03603, -75.33976): no coverage
- roundabout E side (40.03608, -75.33944): no coverage
- service drive E of building (139) (40.03558, -75.33942): no coverage
- service drive SE (139) (40.03537, -75.33955): no coverage
- campus drive E (59) (40.03598, -75.33938): no coverage
- lawn/path N of building (40.03629, -75.34000): no coverage
- lawn/path NW of building (40.03647, -75.34059): user photosphere
- near campus drive ESE (59) (40.03567, -75.33883): no coverage
- service S (64) (40.03520, -75.34071): street view coverage
- near service drive S (64) (40.03481, -75.34024): street view coverage
- service W (107) (40.03587, -75.34126): no coverage
- service N (109) (40.03668, -75.34020): no coverage
- plaza SW (path) (40.03544, -75.34047): no coverage
- plaza S (path) (40.03540, -75.34006): no coverage
- East Lancaster Ave (40.03435, -75.34078): street view coverage
- East Lancaster Ave E (40.03391, -75.33974): street view coverage
- campus drive N (59) (40.03674, -75.34016): no coverage
- campus drive NE (59) (40.03643, -75.33963): no coverage
- campus drive NW (59) (40.03690, -75.34072): no coverage
- campus drive ESE (59) (40.03550, -75.33884): no coverage
- campus drive far E (59) (40.03523, -75.33810): no coverage
- SAC lot (40.03691, -75.33988): no coverage
- service W (107) mid (40.03588, -75.34188): no coverage
- grid around building (215,-20) (40.03616, -75.34077): no coverage
- grid around building (215,10) (40.03589, -75.34077): no coverage
- grid around building (215,40) (40.03562, -75.34077): no coverage
- grid around building (215,70) (40.03535, -75.34077): no coverage
- grid around building (245,-20) (40.03616, -75.34042): no coverage
- grid around building (245,10) (40.03589, -75.34042): no coverage
- grid around building (245,40) (40.03562, -75.34042): no coverage
- grid around building (245,70) (40.03535, -75.34042): no coverage
- grid around building (275,-20) (40.03616, -75.34006): no coverage
- grid around building (275,10) (40.03589, -75.34006): no coverage
- grid around building (275,40) (40.03562, -75.34006): no coverage
- grid around building (275,70) (40.03535, -75.34006): no coverage
- grid around building (305,-20) (40.03616, -75.33971): no coverage
- grid around building (305,10) (40.03589, -75.33971): no coverage
- grid around building (305,40) (40.03562, -75.33971): no coverage
- grid around building (305,70) (40.03535, -75.33971): no coverage
- grid around building (345,-20) (40.03616, -75.33924): no coverage
- grid around building (345,10) (40.03589, -75.33924): no coverage
- grid around building (345,40) (40.03562, -75.33924): no coverage
- grid around building (345,70) (40.03535, -75.33924): no coverage

## Dougherty Hall

**History.** Built 1954 (plaque and Falvey Library) and dedicated 1955 as Villanova's first student center, designed by Henry D. Dagit and Sons. Dining hall interior renovated summer 2009 (internal ramp removed, second entrance to the dining room). In May-October 2012 the Kennedy Oval in front of the north side was rebuilt as the raised Riley Ellipse. Later interior work: a 28,000 sq ft dining renovation by Target Building / Blackney Hayes Architects (year not stated), Cafe Nova renovation (year not stated), and hallway upgrades in 2021-2024. The June 2024 Campus Master Plan lists a future Dougherty Hall renovation; no exterior work found through 2026. Cutoff 2012-10 follows completion of the Riley Ellipse setting.

**Cutoff.** Photos before 2012-10 are rejected.

History sources: https://www.hmdb.org/m.asp?m=146290, https://exhibits.library.villanova.edu/archive/sesquicentennial-celebration-historical-exhibit/1950-1960/spire-dougherty-hall, https://digital.library.villanova.edu/Item/vudl:747641, https://villanovan.com/10884/uncategorized/construction-sweeps-across-campus/, https://www.villanova.edu/content/dam/villanova/ucomm/documents/VM_Spring2012.pdf, https://targetbuilding.com/project/dougherty-dining-hall/, http://www.flatironbuildingco.com/cafe-nova-dougherty-hall/, https://www.midatl.net/case-study/villanova-university/, https://villanovan.com/26133/news/making-sense-of-the-campus-master-plan/

**Model.**

- Roof form corrected against lidar: the "recessed middle strip" in the fix5 aerial finding is the shadow side of a raised gable. Modeled as a 13 m wide slate gable hall (eave 149.3, ridge 153.7 abs) between two long flat white-membrane wings (146.3-146.4 abs) with low parapets and coping.
- Footprint: old 57.5 x 41.4 m rectangle (2375 m2); new about 57 x 41 m (2289 m2), shifted ~1.5 m east, with the gable ends projecting 0.5 m and a 34 m north pavilion projecting 0.9 m.
- Height: old 15 m above -2.78. New base -0.7 at the north entrance (lidar 141.4, abs_minus_model 142.1); flat roofs 5.0 m, eave 7.9 m, ridge 12.3 m above it. Real south ground is 137.1, so the south side shows about 9 m of wall.
- Silhouette feature: the octagonal needle fleche on the ridge, with flared base, open lantern, crocketed spire and cross. Lidar only caught the lantern (156.7); the tip at 164.8 abs is estimated from photos.
- North: smooth ashlar pavilion with stepped parapet, 18-light ribbon window and two Tudor-arched triple-door entrances with lanterns; clerestory band of ten bays under the eave. South: 4 + 2 + 4 two-storey glazed bays with limestone piers, panelled spandrels, paired centre doors, raised seal block and a walled flower bed.
- Ends: raised parapet gables with kneelers, louvered oculus, tall stair window over a hooded door, and a covered loading dock on the east side of the north wing.
- Approximations: rendered terrain drops ~3.3 m north to south against 4.3 m in reality, so the lower storey is slightly compressed. The west end (no photo) mirrors the east gable. The south clerestory is assumed. The VILLANOVA lettering in the bed is plain planting, and the service deck toward Connelly is omitted.

| building | image | date taken | date source | source | URL | used/rejected | why |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Dougherty Hall | North front across the Riley Ellipse | 2023-10-25 | page_publish | The Villanovan | https://villanovan.com/23795/opinion/pit-playlist-peaceful-or-pandemonium/ | used | Full north elevation with the spire and both wings. View: North facade; camera on the Riley Ellipse north of the building looking south |
| Dougherty Hall | North entrance walk-up | 2020-03-07 | page_publish | HMdb.org / Devry Becker Jones (CC0) | https://www.hmdb.org/m.asp?m=146290 | used | Clear three-quarter walk-up of the arched entrances, ribbon window and parapet. Date is the capture date stated by the photographer on the HMdb page. View: North facade, western entrance arch in foreground; camera on the path northwest of the entrance looking southeast |
| Dougherty Hall | Arched entrance closeup | 2025-02-04 | page_publish | The Villanovan / Graydon Paul | https://villanovan.com/graydon_paul_bhmpit-2/ | used | Recent closeup of the Gothic arch, ashlar masonry, plaque and lantern. View: North facade entrance arch (the western arch, beside the historical marker); camera just north of the door |
| Dougherty Hall | Elevated view over the Riley Ellipse | 2013-04-16 | page_publish | Villanova University Virtual Tour (CampusTours) | https://virtualvisit.villanova.edu/ | used | Only elevated oblique view found; shows roofline, spire, clerestory and north wing. Date is when the image was added to the virtual tour (encoded in its asset ID); capture may be earlier. View: North facade from an elevated position north of the Riley Ellipse, looking south |
| Dougherty Hall | South facade window bays | 2013-04-16 | page_publish | Villanova University Virtual Tour (CampusTours) | https://virtualvisit.villanova.edu/ | used | Detailed view of the two-story window grid, spandrels, center doors and carved seal. Date is when the image was added to the virtual tour (encoded in its asset ID); capture may be earlier. View: South facade facing Lancaster Avenue; camera on the lawn south of the building looking north |
| Dougherty Hall | DVRPC 2025 orthophoto roof crop | 2025 | filename | DVRPC via PASDA | https://www.pasda.psu.edu/uci/DataSummary.aspx?dataset=3224 | used | Shows the long gabled main roof, flat-roofed north wing and service court. Date is the 2025 vintage in the dataset name. View: Nadir orthophoto, north up, 120 m square centered on campus x=180, z=67 |
| Dougherty Hall | East gable end and loading area | 2021-08 | street_view_capture | Google Street View | https://www.google.com/maps/@40.0351702,-75.3406519,3a,90y,297h,100t/data=!3m4!1e1!3m2!1s00TOFPUBZg6Y97Z8j2ZReg!2e0?hl=en | used | Only clear view of an end wall; shows gable, oculus, stair glazing and dock. View: East gable end; camera in the service lot east of the building looking west-northwest |
| Dougherty Hall | South facade from Lancaster Avenue | 2024-09 | street_view_capture | Google Street View | https://www.google.com/maps/@40.0345447,-75.3415501,3a,50y,20h,95t/data=!3m4!1e1!3m2!1sxefWeLqIIVwYRjFSsykwHw!2e0?hl=en | used | Recent full-length view of the south side with spire. View: South facade; camera on East Lancaster Avenue about 100 m south-southwest, looking north-northeast |
| Dougherty Hall | South facade from farther west on Lancaster | 2024-09 | street_view_capture | Google Street View | https://www.google.com/maps/@40.0346793,-75.3421307,3a,50y,46h,95t/data=!3m4!1e1!3m2!1ss9j8rHhvbmVZmMFxPMcPzA!2e0?hl=en | candidate | Similar to the chosen Lancaster view, more distant. |
| Dougherty Hall | East end from Dougherty Drive | 2021-08 | street_view_capture | Google Street View | https://www.google.com/maps/@40.0350437,-75.3403229,3a,75y,293h,98t/data=!3m4!1e1!3m2!1sWCvTj5Fwb6pEyRVOTruWCw!2e0?hl=en | candidate | Distant and partly blocked; Vasey Hall in foreground. |
| Dougherty Hall | South facade with spire | 2013-04-03 | page_publish | Villanova University Virtual Tour (CampusTours) | https://virtualvisit.villanova.edu/ | candidate | Good alternate of the south side. Date is when the image was added to the virtual tour (encoded in its asset ID); capture may be earlier. |
| Dougherty Hall | South facade banner crop | unknown | undated | Villanova University Dean of Students | https://www.villanova.edu/university/student-life/dean-of-students.html | candidate | Undated and tightly cropped. |
| Dougherty Hall | 1842 Day sign in front of Dougherty | 2025-09-30 | page_publish | The Villanovan | https://villanovan.com/34993/news/1842-day-preview/ | candidate | Recent but facade blocked by the sign and crowd. |
| Dougherty Hall | Virtual tour panorama toward Dougherty | 2021-11-30 | page_publish | Villanova University Virtual Tour (CampusTours) | https://virtualvisit.villanova.edu/ | candidate | Backlit and distant. Date is when the image was added to the virtual tour (encoded in its asset ID); capture may be earlier. |
| Dougherty Hall | Connelly Center panorama | 2021-11-30 | page_publish | Villanova University Virtual Tour (CampusTours) | https://virtualvisit.villanova.edu/ | candidate | Only a small, backlit glimpse of Dougherty. Date is when the image was added to the virtual tour (encoded in its asset ID); capture may be earlier. |
| Dougherty Hall | Riley Ellipse in winter | 2014-12-18 | page_publish | Villanova University Virtual Tour (CampusTours) | https://virtualvisit.villanova.edu/ | candidate | Distant, older. Date is when the image was added to the virtual tour (encoded in its asset ID); capture may be earlier. |
| Dougherty Hall | Oreo with Dougherty behind | 2013-07-15 | page_publish | Villanova University Virtual Tour (CampusTours) | https://virtualvisit.villanova.edu/ | candidate | Building partly hidden by the sculpture. Date is when the image was added to the virtual tour (encoded in its asset ID); capture may be earlier. |
| Dougherty Hall | Riley Ellipse with Dougherty behind | 2014-12-18 | page_publish | Villanova University Virtual Tour (CampusTours) | https://virtualvisit.villanova.edu/ | candidate | Building partly hidden. Date is when the image was added to the virtual tour (encoded in its asset ID); capture may be earlier. |
| Dougherty Hall | Oreo with Dougherty behind | 2022-06-29 | page_publish | Villanova University Virtual Tour (CampusTours) | https://virtualvisit.villanova.edu/ | candidate | Building mostly hidden. Date is when the image was added to the virtual tour (encoded in its asset ID); capture may be earlier. |
| Dougherty Hall | South facade behind trees | 2024-09 | street_view_capture | Google Street View | https://www.google.com/maps/@40.0344487,-75.3409664,3a,50y,349h,95t/data=!3m4!1e1!3m2!1sZzaHGYWp125-S4LJXaiWWw!2e0?hl=en | rejected | Mostly hidden by trees. |
| Dougherty Hall | Table outside Dougherty | 2021-04-21 | page_publish | The Villanovan | https://villanovan.com/1295/culture/muslim-students-association-hosts-ramadan-dinners/ | rejected | Building mostly blocked by people and a tent. |
| Dougherty Hall | Dougherty Hall 1954 plaque | 2020-03-07 | page_publish | HMdb.org / Devry Becker Jones (CC0) | https://www.hmdb.org/m.asp?m=146290 | rejected | Plaque only. |
| Dougherty Hall | Food trucks at dusk | 2021-03-31 | page_publish | The Villanovan | https://villanovan.com/1654/culture/students-share-thoughts-on-food-truck-friday/ | rejected | Too dark and distant. |
| Dougherty Hall | Christmas lights at Riley Ellipse | 2022-12-06 | page_publish | The Villanovan | https://villanovan.com/21906/opinion/best-christmas-decorations-on-campus/ | rejected | Night scene, building not visible. |
| Dougherty Hall | NYT campus photo (existing ledger image) | 2025-05-08 | page_publish | The New York Times | https://static01.nyt.com/images/2025/05/08/multimedia/08nat-pope-villanova-tgpj/08nat-pope-villanova-tgpj-superJumbo.jpg | rejected | Wrong building: shows St. Thomas of Villanova Church and neighbors, not Dougherty Hall. Existing file /tmp/ledger/images/dougherty-hall/nyt-campus-2025-05-dougherty.jpg. |
| Dougherty Hall | Dougherty Hall behind University Shop sign | 2025-05-29 | exif | Villanova University | https://www.villanova.edu/university/events/christmas.html | rejected | Sign dominates the frame; building mostly hidden. |
| Dougherty Hall | Drone view of Old Falvey | 2024-01-05 | page_publish | Falvey Library blog | https://blog.library.villanova.edu/2024/01/05/foto-friday-birds-eye-view/default-31/ | rejected | Wrong building. |
| Dougherty Hall | Snow scene at Dougherty Hall, 1960 | 1960 | page_publish | Falvey Library blog | https://blog.library.villanova.edu/2021/12/17/photo-friday-villanova-winters-through-the-years/campus-view-snow-scene-dougherty-hall/ | rejected | Archival 1960 photo, before cutoff. |
| Dougherty Hall | Another campus building | unknown | undated | Lavner Camps | https://www.lavnercampsandprograms.com/location/villanova-university-summer-camps-tech-camps-stem-camps/ | rejected | Wrong building. |
| Dougherty Hall | Pit interior | 2024-10-01 | page_publish | The Villanovan | https://villanovan.com/26648/opinion/meal-plans-are-confusing-but-worth-it/ | rejected | Interior. |
| Dougherty Hall | Pit interior | 2023-12-06 | page_publish | The Villanovan | https://villanovan.com/24378/opinion/a-call-for-more-dining-hall-appreciation/ | rejected | Interior. |
| Dougherty Hall | Official Dougherty dining photo | 2023-08-30 | exif | Villanova University Dining | https://www.villanova.edu/university/dining/where-to-eat/dougherty-hall.html | rejected | Interior. |
| Dougherty Hall | Wildcard office interior | 2013-07-15 | page_publish | Villanova University Virtual Tour (CampusTours) | https://virtualvisit.villanova.edu/ | rejected | Interior. |
| Dougherty Hall | Cafe Nova interior | 2013-07-15 | page_publish | Villanova University Virtual Tour (CampusTours) | https://virtualvisit.villanova.edu/ | rejected | Interior. |
| Dougherty Hall | The spire of Dougherty Hall, 1991 | 1991 | page_publish | Falvey Library Exhibits / Peter Finger | https://exhibits.library.villanova.edu/archive/sesquicentennial-celebration-historical-exhibit/1950-1960/spire-dougherty-hall | rejected | Before cutoff. |

**Street View.** 26 probes on nearby roads; 11 returned imagery.

- unnamed (service) (40.03569, -75.34141): no coverage
- unnamed (service) (40.03520, -75.34072): coverage: pano 00TOFPUBZg6Y97Z8j2ZReg captured 2021-08 at x=224.8, z=90.2 (Villanova, Pennsylvania)
- East Lancaster Avenue (trunk) (40.03456, -75.34154): coverage: pano xefWeLqIIVwYRjFSsykwHw captured 2024-09 at x=148.3, z=159.8 (844 US-30); other dates: 2023-05, 2022-06, 2021-08, 2019-07, 2018-10, 2017-11, 2016-11, 2016-06, 2015-10, 2012-10, 2012-04, 2007-11
- unnamed (service) (40.03683, -75.34120): coverage: pano CIHM0ogKEICAgIDGnfO8cQ captured 2021-11 at x=170.6, z=-120.0
- unnamed (service) (40.03448, -75.33957): coverage: pano yJDDSrcP0n9TiFVptOR8cA captured 2021-08 at x=316.4, z=163.4 (Villanova, Pennsylvania)
- campus grounds 0deg (40.03587, -75.34118): no coverage
- campus grounds 90deg (40.03538, -75.34053): error Expecting value: line 1 column 1 (char 0)
- campus grounds 180deg (40.03488, -75.34118): no coverage
- campus grounds 270deg (40.03538, -75.34182): no coverage
- campus grounds east (retry) (40.03538, -75.34053): no coverage
- service drive east (40.03531, -75.34065): coverage: pano 00TOFPUBZg6Y97Z8j2ZReg captured 2021-08 at x=224.8, z=90.2 (Villanova, Pennsylvania)
- service drive toward Vasey Hall (40.03508, -75.34036): coverage: pano WCvTj5Fwb6pEyRVOTruWCw captured 2021-08 at x=252.9, z=104.2 (Villanova, Pennsylvania)
- Dougherty Drive (40.03495, -75.34012): coverage: pano e5sqRP9pX9swyAjwjgZvLQ captured 2021-08 at x=270.7, z=113.2 (Villanova, Pennsylvania)
- Dougherty Drive (40.03477, -75.33989): coverage: pano _KFmEmip39okNjLW_HM3AQ captured 2021-08 at x=293.9, z=130.4 (Villanova, Pennsylvania)
- East Lancaster Avenue (40.03445, -75.34094): coverage: pano ZzaHGYWp125-S4LJXaiWWw captured 2024-09 at x=198.0, z=170.5 (845 Lancaster Ave); other dates: 2023-05, 2021-07, 2019-07, 2018-10, 2017-11, 2017-07, 2016-11, 2016-06, 2015-10, 2012-10, 2012-04, 2007-10
- East Lancaster Avenue (40.03465, -75.34212): coverage: pano s9j8rHhvbmVZmMFxPMcPzA captured 2024-09 at x=98.8, z=144.8 (844 E Lancaster Ave); other dates: 2023-05, 2022-06, 2021-08, 2019-07, 2018-10, 2017-11, 2016-11, 2016-06, 2015-10, 2012-10, 2012-04, 2007-11
- Riley Ellipse (40.03580, -75.34106): no coverage
- lawn south (40.03499, -75.34141): no coverage
- path west (40.03553, -75.34165): no coverage
