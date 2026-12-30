# fix8 building rebuilds: reference ledger

References gathered 2026-12-30 for the rebuilds baked by `scripts/bake_fix8_buildings.py` from `data/fix8_buildings/*.json`.
Heights come from USGS 3DEP lidar flown 2015-04-15 and footprints were checked against the DVRPC 2025 orthophoto, unless a section says otherwise.
`page_publish` dates are publication or upload dates, so the photo may be older.

## Budget

The wasm mesh has one level of detail for every tier, so all rebuilds together stay under about 150k triangles. `scripts/fix8_compact.py` merges repeated parts to limit growth of `campus.min.json`.

| building | triangles (est.) | part data |
| --- | --- | --- |
| Saint Augustine Center for the Liberal Arts | 15,386 | 35 kB |
| **Total** | **15,386** | **35 kB** |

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
