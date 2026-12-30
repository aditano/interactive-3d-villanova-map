# Data attribution

Campus geometry and labels are derived from [OpenStreetMap](https://www.openstreetmap.org/) contributors.
Official building names follow the Villanova University Official Campus Map (July 2024)
and current University sources where OSM tags are outdated.

**Map scope:** Villanova main, south, and west campus plus the Commons.
Cabrini campus (Radnor) is out of scope.

- **Copyright:** © OpenStreetMap contributors
- **License:** [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/)

You must respect ODbL share-alike and attribution requirements when redistributing or building upon this data.

Bake input (not shipped to Pages): `data/raw/villanova_osm.json`.

## Materials (Textured 3D style)

Wall, roof, ground, and path textures are CC0 assets from [Poly Haven](https://polyhaven.com/):
`castle_wall_slates`, `red_brick_03`, `roof_slates_02`, `leafy_grass`,
`concrete_floor_02`, and `asphalt_02`. Each file under `web/tex/` packs that asset's
OpenGL normal map (red, green) with the relative luminance of its diffuse map (blue).

The ground mask (`ground.jpg`: ambient occlusion, lawn, woodland) and tree placements
are derived from OpenStreetMap footprints, greens and paths (ODbL). No paid imagery APIs
are used in the shipped site.

## Cinematic skies and terrain

Image-based lighting uses CC0 HDRIs from [Poly Haven](https://polyhaven.com/):
`kloofendal_48d_partly_cloudy_puresky` (day), `qwantani_sunset_puresky` (golden hour),
`syferfontein_0d_clear_puresky` (dawn), `qwantani_dusk_2_puresky` (dusk), and
`qwantani_night_puresky` (night), shipped as 1k
Radiance files under `web/hdri/`. Pure-sky maps are used so ground scenery from a
location HDRI is not projected onto the campus.

Ground relief uses a campus height grid derived from public USGS 3DEP / Mapzen
terrarium elevation samples,
stored in metres relative to St. Thomas of Villanova Church (`data/terrain.json`).

## Hero building references (not shipped)

Geometry for **Drosdick Hall** (College of Engineering; OSM `way/26314841`) and the
front of **St. Thomas of Villanova Church** was matched against public photos.
Reference images are used for modeling only and are **not** committed as textures.

- Church front faces south-southwest toward Lancaster Avenue. Sources: OSM `way/837494917`,
  https://sah-archipedia.org/buildings/PA-02-DE44.1 and
  https://commons.wikimedia.org/wiki/Category:St._Thomas_of_Villanova_Church_(Villanova,_Pennsylvania)
- Drosdick Hall: https://www.highconcrete.com/portfolio/projects/DrosdickHallVillanova/ and
  https://thelightingpractice.com/project/villanova-ceer-drosdick-hall/
- Identity check: Drosdick Hall is the College of Engineering building, dedicated in 1998 as
  the Center for Engineering Education and Research (CEER). Its expansion was built from
  February 2022 to April 2024 and opened in August 2024
  (https://www.villanova.edu/university/strategic-plan/ceer-expansion/drosdick-hall-fast-facts.html).
  The John and Joan Mullen Center for the Performing Arts is a separate building. The OSM
  outline predates construction, so the footprint was traced from aerial imagery.

## Campus life and landmarks

- **Wildcat Shuttle, Villanova Campus Loop.** Villanova Parking & Transportation lists six weekday stops: South (by Stanford Hall), Ithan Ave. Entrance, Connelly Center, Law School/Garey Hall, Farley Hall/St. Mary’s Hall, and Fedigan Hall/Tolentine Hall. Hours modeled as Monday–Friday 7:30 a.m.–10:30 p.m. Source: https://www.villanova.edu/university/parking-transportation/wildcat-shuttle.html. The travel order of those stops is the campus road loop connecting the modeled stop positions; the University page lists the stops and does not publish a separate stop sequence.
- **Vic Maggitti Hall.** New home of Falvey Library, opened 19 October 2026 on the former Kennedy Hall site. OSM way/1573493170. https://www.villanova.edu/university/media/press-releases/2026/vmh.html and https://www.villanova.edu/university/media/press-releases/2026/vmhfacts.html
- **Awakening (“the Oreo”).** Jay Dugan, 1985. Black marble disk about 12 ft high with two circular openings, three white travertine pylons. Dedicated 5 May 1985 outside the Connelly Center; moved in 2011 to the plaza by Dougherty Hall / Riley Ellipse. OSM node/4270283746. Falvey Library: https://blog.library.villanova.edu/2013/08/13/the-oreo-an-awakening/ and https://blog.library.villanova.edu/2019/03/27/do-you-know-about-the-oreo/
  The paved pad under it approximates the paving seen in those photos; OSM does not map it.
- **Fountain:** OSM `way/443469131` (`amenity=fountain`). Other water is drawn only where OpenStreetMap maps it.
- **Benches, parking lots, sports fields:** OSM `amenity=bench`, `amenity=parking` and `leisure=pitch`. Parked cars and field markings are generated inside those mapped areas.
- **Rail:** OSM Keystone Corridor and Norristown High Speed Line tracks and platforms.
- **Flagpole:** in front of John Barry Hall, per a Falvey Library exhibit describing the flag raised there. Its exact position is approximate.

## Site furniture
- Benches, waste baskets, bicycle parking, picnic tables, artwork, fountain: OpenStreetMap Overpass extract (`data/raw/osm_amenities.json`), ODbL.
- Street lamps: no `highway=street_lamp` nodes in the campus bbox. Posts at Drosdick Hall and the church approach follow ground photos; the rest are spaced beside paths and roads in `web/sim.js`, clear of road surfaces.
- Adirondack chairs on Mendel Field and the Riley Ellipse: movable seating that OSM does not map, so positions are illustrative.
- Mulch beds and shrubs at Falvey, Connelly and Bartley: traced from aerial imagery in `scripts/bake_sites.py` (see `refs/ledger.json`).

## Drosdick and church fronts, Lancaster bridge
Walks, plazas, roads, curbs, lawns and planting beds in `data/sites.json` were traced by hand
from aerial imagery in `scripts/bake_sites.py`. Materials, steps, walls, lamps and furniture
follow ground photos. Every source is listed in `refs/SOURCES.md`.

- Drosdick Hall: the drive, brick sidewalk, crosswalk, terrace and side lot replace OSM parking
  polygons that predate the 2024 expansion. Café seating, the round planter, the bin and the
  bike racks come from the photos.
- Church front: raised plaza, retaining walls, steps, floodlight poles and orchard follow the
  photos. The orchard grid is approximate, and the terrain below the plaza is lowered locally
  because the 16 m elevation grid is too coarse to show the drop.
- Lancaster Avenue pedestrian bridge: follows OSM `way/691286372` (`bridge=yes`) and
  `way/724633806`, with side stairs at `way/864840014` and `way/864840015`. The arch, voussoirs,
  "1842" panel, picket railing, piers, gilt crosses and elevator pavilion follow
  https://bowman.com/projects/villanova-pedestrian-bridge and
  https://www.highconcrete.com/portfolio/projects/villanova-bridge/. The steps at the south end
  (`way/672695723`) are a simplified stand-in for the rest of the crossing.

## Lancaster Avenue and Ithan Avenue intersection
`scripts/bake_intersection.py` centres the intersection on OSM node `109770688`
(40.0337069, -75.3393088). Curbs, lane lines, stop bars, crosswalks, sidewalks, verges and
plazas were traced from the DVRPC 2025 orthophoto (PASDA). Lane counts on Lancaster Avenue
match OSM `way/423650574` and `way/423650575`. Signal mast arms, signs, fences and the
entrance wall follow 16 Google Street View views captured in September 2024, listed in
`refs/intersection/photos.json` and described in `refs/intersection/notes.md`. Those images
are not shipped. The left-turn use of the inner southbound Ithan lane is inferred from the
layout; no sign or marking confirmed it. Pole and sign heights are approximate.

## St. Mary's Hall
The outline and courtyards follow OSM `relation/12949035`. Per-wing heights and roof shapes in
`data/st_marys_footprint.json` were measured from 2015 USGS 3DEP lidar
(`USGS_LPC_DE_DelawareValley_HD_2015_LAS_2017`, public domain). Roof colors and the parking
around the hall follow the DVRPC 2025 orthophoto. Facade details follow public photos listed in
`refs/ledger.json`; none of those photos is shipped.

## Road crossings
`data/crossings.json` lists every mapped road crossing within 200 m of a named building.
Sources are OSM `highway=crossing` nodes and `footway=crossing` ways
(`data/raw/osm_crossings.json`), crosswalks already traced for the Drosdick front, and painted
crosswalks read from the DVRPC 2025 orthophoto, with Google satellite imagery used where DVRPC
is shadowed or blurry (`data/crossings_survey.json`). Each crossing has a row in
`refs/ledger.json`. Signal pole positions and signal timing outside Lancaster & Ithan are
illustrative.

## Weather
Live conditions come from [Open-Meteo](https://open-meteo.com/) (CC BY 4.0). If that request
fails, the latest observation for station KLOM from the
[National Weather Service API](https://www.weather.gov/documentation/services-web-api) is used.

## Building information
`data/building_info.json` holds each building's kind, summary and, where one is published, its
year. Each entry cites its own sources. The Commons hall names come from OSM nodes
`8915583277`–`8915583282`, updated to their current names from Villanova's 2024 annual security
and fire safety report.

`data/building_overrides.json` adjusts height, family and pitched/flat roofs for the campus
accuracy pass. Dated reference photos and aerials are listed in `refs/ledger.json` and
`refs/LEDGER.md` (capture or publish date, URL, used or rejected, and why). Prefer DVRPC 2025
and post-renovation photos; Maggitti replaced Kennedy Hall (Oct 2026) and Finneran was
renovated in 2018.

Search aliases use former OSM names from `public/data/villanova.json` in
https://github.com/aditano/Villanova-3D-Recreation. The lamp offset rule, lane markings, raised
pedestrians on bridge decks, the greenhouse glass and three building heights follow ideas in
that project's `src/life.js`, `src/roads.js`, `src/traffic.js` and `src/height-rules.js`.

## Realism (desktop)
Full-quality desktop draws HDRI reflections on glass and water, fine roughness variation and
extra terrain relief. The phone and low tiers skip those effects.

## Off-campus context

Houses just outside the campus boundary come from
[Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints)
(ODbL 1.0). Their heights and the trees added around campus are derived from the public
USGS 3DEP 2015 Delaware Valley lidar survey.
