# Reference sources

Ground photos and aerial imagery used to trace and model the Drosdick Hall and
St. Thomas of Villanova Church fronts and the Lancaster Avenue pedestrian bridge.
Most of these images are all rights reserved, so this public repository keeps only
their sources, georeferencing (`aerial*.json`) and observation notes (`notes.md`).
The images themselves were saved alongside the review artifacts under `refs/`.

Aerial frames: `frame` is `[ox, oz, degrees]`; world `x = ox + u*cos + v*sin`,
`z = oz + u*sin - v*cos`. Column 0 is `u0` and row 0 is `v1`.

# Drosdick Hall sources

### aerial.jpg / aerial.json
- Page: https://www.google.com/maps/@40.036,-75.344,200m/data=!3m1!1e3
- Image: https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z=20 (mosaic of zoom-20 tiles, resampled into the local frame)
- Credit: Google and its imagery providers
- License: Proprietary (Google Maps terms); no open license. Use as reference only.
- Date: unknown. Post-construction (2024 or later), autumn. Tiles retrieved 2026-12-30.

### aerial_alt.jpg / aerial_alt.json
- Page: https://www.pasda.psu.edu/uci/DataSummary.aspx?dataset=3224
- Image: https://imagery.pasda.psu.edu/arcgis/rest/services/pasda/DVRPC2025/MapServer/export?bbox=-8387549.741089652,4871079.94402417,-8387227.657873638,4871406.3373562135&bboxSR=3857&imageSR=3857&size=1644,1666&format=jpg&transparent=false&f=image
- Credit: Delaware Valley Regional Planning Commission (DVRPC), derived from Nearmap imagery; served by PASDA
- License: DVRPC data license https://catalog.dvrpc.org/dvrpc_data_license.html (credit DVRPC; metadata says internal use only, no commercial resale)
- Date: late winter/early spring 2025, leaf-off, 1 ft native resolution.

### photo_1.jpg
- Page: https://www.highconcrete.com/portfolio/projects/DrosdickHallVillanova/
- Image: https://www.highconcrete.com/globalassets/migratedresources/appraisals/college-of-engineering_resize_3949x5924_resize_3244x5924.jpg
- Credit: High Concrete Group (photographer not named)
- License: Unknown (no license stated; assume all rights reserved)
- Notes: Wide view from the curving drive with brick sidewalk and crosswalk; same photo as the owner reference. The same shot is also at https://www.pci.org/images/ProjectProfiles/274626/1.jpg

### photo_2.jpg
- Page: https://www.ramsa.com/expertise/project/drosdick-hall
- Image: https://www.ramsa.com/sites/default/files/A19010%202024FD54_441_RT.jpg
- Credit: Robert A.M. Stern Architects (photographer not named on page)
- License: All rights reserved (© 2026 Robert A.M. Stern Architects)
- Notes: Filename code "2024FD54" suggests Francis Dzikowski/OTTO, unconfirmed.

### photo_3.jpg
- Page: https://www.ramsa.com/expertise/project/drosdick-hall
- Image: https://www.ramsa.com/sites/default/files/A19010%202024FD54_446_RT.jpg
- Credit: Robert A.M. Stern Architects (photographer not named on page)
- License: All rights reserved (© 2026 Robert A.M. Stern Architects)
- Notes: Frontal view. A dusk version of the same view: https://www.thelightingpractice.com/wp-content/uploads/2024/12/OT2354156.jpg (Francis Dzikowski/OTTO).

### photo_4.jpg
- Page: https://www.pci.org/ProjectProfile?ID=274626
- Image: https://www.pci.org/images/ProjectProfiles/274626/3.jpg
- Credit: High Concrete Group (photo credit on the PCI project profile)
- License: Unknown (no license stated; assume all rights reserved)
- Notes: 2026 PCI Design Awards profile.

### photo_5.jpg
- Page: https://www.highconcrete.com/portfolio/projects/DrosdickHallVillanova/
- Image: https://www.highconcrete.com/globalassets/migratedresources/appraisals/gothic-architecture.jpg
- Credit: High Concrete Group (photographer not named)
- License: Unknown (no license stated; assume all rights reserved)
- Notes: Captioned "Gothic Architecture".

### photo_6.jpg
- Page: https://www.pci.org/ProjectProfile?ID=274626
- Image: https://www.pci.org/images/ProjectProfiles/274626/4.jpg
- Credit: High Concrete Group (photo credit on the PCI project profile)
- License: Unknown (no license stated; assume all rights reserved)
- Notes: 2026 PCI Design Awards profile.

### Background facts
- Architects: Robert A.M. Stern Architects and BLTa–A Perkins Eastman Studio. Contractor: Wohlsen Construction. Construction Feb 2022 to April 2024; opened August 2024. https://www.villanova.edu/university/strategic-plan/ceer-expansion/drosdick-hall-fast-facts.html
- The hero image on https://www.villanova.edu/university/strategic-plan/ceer-expansion.html (same as the earlier drosdick_vu.jpg) carries the alt text "Rendering of exterior of expanded CEER building", so it was left out.

# St. Thomas of Villanova Church sources

### aerial.jpg / aerial.json
- Page: https://www.google.com/maps/@40.036,-75.344,200m/data=!3m1!1e3
- Image: https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z=20 (mosaic of zoom-20 tiles, resampled into the local frame)
- Credit: Google and its imagery providers
- License: Proprietary (Google Maps terms); no open license. Use as reference only.
- Date: unknown. Post-construction (2024 or later), autumn. Tiles retrieved 2026-12-30.

### aerial_alt.jpg / aerial_alt.json
- Page: https://www.pasda.psu.edu/uci/DataSummary.aspx?dataset=3224
- Image: https://imagery.pasda.psu.edu/arcgis/rest/services/pasda/DVRPC2025/MapServer/export?bbox=-8387296.058438523,4870990.169651514,-8387086.430068003,4871233.495292809&bboxSR=3857&imageSR=3857&size=1070,1242&format=jpg&transparent=false&f=image
- Credit: Delaware Valley Regional Planning Commission (DVRPC), derived from Nearmap imagery; served by PASDA
- License: DVRPC data license https://catalog.dvrpc.org/dvrpc_data_license.html (credit DVRPC; metadata says internal use only, no commercial resale)
- Date: late winter/early spring 2025, leaf-off, 1 ft native resolution.

### photo_1.jpg
- Page: https://www.nytimes.com/2025/05/08/world/europe/villanova-pope-leo-xiv.html
- Image: https://static01.nyt.com/images/2025/05/08/multimedia/08nat-pope-villanova-tgpj/08nat-pope-villanova-tgpj-superJumbo.jpg
- Credit: The New York Times (photographer not retrieved)
- License: All rights reserved (The New York Times)
- Notes: Published 2025-05-08. Shows the current plaza.

### photo_2.jpg
- Page: https://mainlinetoday.com/things-to-do/villanova-university/
- Image: https://assets.mainlinetoday.com/2026/05/Villanovachurch.png
- Credit: Rachel Ward / Main Line Today
- License: All rights reserved (© 2026 Main Line Today)
- Notes: Published May 2026.

### photo_3.jpg
- Page: https://villanovan.com/2244/news/justin-g-gmelich-named-chair-of-the-board-of-trustees/
- Image: https://villanovan.com/wp-content/uploads/2021/01/4a51963fc0757d8f0ec6f8604b82cb81.jpg
- Credit: Courtesy of Villanova University, via The Villanovan
- License: Unknown (no license stated; assume all rights reserved)
- Notes: Published 2021-01-24.

### photo_4.jpg
- Page: https://commons.wikimedia.org/wiki/File:AKSM_EM_2005.jpg
- Image: https://upload.wikimedia.org/wikipedia/commons/2/21/AKSM_EM_2005.jpg
- Credit: Maggie Mengel, AKSM photography (uploaded by Amckeo04)
- License: CC BY-SA 4.0
- Notes: Taken 2018-01-31, before or during the plaza rebuild.

### photo_5.jpg
- Page: https://villanovan.com/36193/news/fall-semester-recap/
- Image: https://villanovan.com/wp-content/uploads/2026/12/church.jpeg
- Credit: The Villanovan (photographer not credited)
- License: Unknown (no license stated; assume all rights reserved)
- Notes: Published 2026-12-08.

### photo_6.jpg
- Page: https://villanovan.com/23389/culture/villanova-campus-culture-involved-to-the-brim/
- Image: https://villanovan.com/wp-content/uploads/2023/09/NOVA-SUNSET-OLIVIA-GORDON.png
- Credit: Olivia Gordon / The Villanovan (name from the file name)
- License: Unknown (no license stated; assume all rights reserved)
- Notes: Published September 2023. Rear of the church.

### photo_7.jpg
- Page: https://villanovan.com/3142/news/university-receives-5-million-gift-from-lorenzini-family-foundation-for-intergroup-dialogue-center/
- Image: https://villanovan.com/wp-content/uploads/2020/09/87e6a2b400bce292b663be42852d3c0d.jpg
- Credit: The Villanovan (photographer not credited)
- License: Unknown (no license stated; assume all rights reserved)
- Notes: Published 2020-09-23.

### Background
- Plaza expanded with the pedestrian bridge, opened March 2018: https://www.villanova.edu/university/campus-transformation/past-projects.html
- Orchard along the walk and "Villanova College" pillar caps: https://villanovan.com/5380/news/building-the-new-nova/
- Campus hardscape (brick pavers with bluestone borders, granite): https://www.hrcg.com/projects/villanova-university-campus-landscape-transformation-phase-4/

# Lancaster Avenue pedestrian bridge sources

### bridge_bowman_01.jpg, bridge_bowman_04.jpg, bridge_bowman_06.jpg
- Page: https://bowman.com/projects/villanova-pedestrian-bridge
- Images: https://bowman.com/wp-content/uploads/2022/06/PA-Villanova_website-01.jpg, https://bowman.com/wp-content/uploads/2022/06/PA-Villanova_website-04.jpg, https://bowman.com/wp-content/uploads/2022/06/PA-Villanova_website-06.jpg
- Credit: Bowman Consulting
- License: Unknown (assume all rights reserved)
- Notes: Shallow segmental arch over Lancaster Avenue, fieldstone spandrels, stepped limestone voussoirs, black picket railing, square fieldstone piers with limestone caps. Gilt crosses stand on the piers flanking the arch. South of the road the walkway runs on open spans between capped piers to a glass elevator pavilion.

### bridge_highconcrete.jpg
- Page: https://www.highconcrete.com/portfolio/projects/villanova-bridge/
- Credit: High Concrete Group
- License: Unknown (assume all rights reserved)
- Notes: Carved "1842" panel over the crown of the arch, limestone coping and black picket fence.

# Lancaster Avenue and Ithan Avenue intersection sources

- OSM node 109770688: https://www.openstreetmap.org/node/109770688
- DVRPC 2025 orthophoto: https://www.pasda.psu.edu/uci/DataSummary.aspx?dataset=3224 (crop in `refs/intersection/aerial.json`)
- Google Street View, September 2024, 16 views: `refs/intersection/photos.json`. License: proprietary, reference only, not shipped.
- Observations: `refs/intersection/notes.md`
