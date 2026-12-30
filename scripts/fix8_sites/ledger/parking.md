## Parked cars beside Drosdick Hall

Eighteen generated cars stood on the lawn and walks southeast of Drosdick Hall. They came from a 2018 OSM parking polygon that `bake_geometry.py` had excluded and `bake_fix6.py` brought back when it regenerated lots and cars.

| Source | URL | Date taken | Supports |
|---|---|---|---|
| OSM way 599866496 (amenity=parking) | https://www.openstreetmap.org/way/599866496 | 2018-06-20 (OSM edit) | The stale polygon, version 1, mapped before Drosdick Hall was built. |
| DVRPC 2025 ortho | https://www.pasda.psu.edu/uci/DataSummary.aspx?dataset=3224 | 2025 | The current curved lot lies further from the building. Lawn, planting and a brick walk cover the strip where the cars stood. |
| Google z20 aerial | https://www.google.com/maps/@40.036,-75.344,200m/data=!3m1!1e3 | UNVERIFIED (post-construction, 2024 or later) | Same layout as DVRPC 2025. |
| Drosdick site sources | `refs/SOURCES.md` | 2024-2025 | Basis for the traced lot and its parked cars. |

- The stale polygon is removed from `props.parking` and `campus.surfaces`, along with its 18 cars in `props.cars`.
- The current lot and its 27 cars in `props.site_cars` are unchanged.
- `scripts/fix8_parking_test.py` checks that every parked car in both lists sits on visible asphalt.
