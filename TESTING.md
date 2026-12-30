# Villanova map — cross-device testing

- **Commit tested:** `6382690003ab1d8f766d68d1674d4097e670e0ef` (`6382690`)
- **Base URL:** `http://127.0.0.1:8790/interactive-3d-villanova-map/`
- **Date:** 2026-12-30T16:03:41.230Z
- **Harness:** `scripts/cross_device_test.mjs` (Playwright Chromium / Firefox / WebKit)

## Summary

Checks: **618 passed**, **21 failed** across 21 device/engine configurations.

Headless software rendering FPS/load times are **not representative** of real GPU devices.

## Matrix

| Device | Engine | Viewport | Check | Result | Detail |
| --- | --- | --- | --- | --- | --- |
| desktop-1280x800 | chromium | 1280x800 | load-no-console-errors | PASS |  |
| desktop-1280x800 | chromium | 1280x800 | load-no-failed-requests | PASS |  |
| desktop-1280x800 | chromium | 1280x800 | webgl-nonblank | FAIL | {"ok":false,"via":"toDataURL","nonzero":0,"avg":0} |
| desktop-1280x800 | chromium | 1280x800 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1280x800 | chromium | 1280x800 | pan-shift-drag | PASS | viewProj changed |
| desktop-1280x800 | chromium | 1280x800 | zoom-wheel | PASS | viewProj changed |
| desktop-1280x800 | chromium | 1280x800 | drag-does-not-select | PASS | before=-1 after=-1 h2=0 |
| desktop-1280x800 | chromium | 1280x800 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1280x800 | chromium | 1280x800 | panel-sections-no-overlap | PASS | sections=3 |
| desktop-1280x800 | chromium | 1280x800 | selected-in-clear-map | PASS | xy=(477,377) clearBottom=800 phone=false |
| desktop-1280x800 | chromium | 1280x800 | search-falvey | PASS | count=2 |
| desktop-1280x800 | chromium | 1280x800 | search-maggitti | PASS | count=1 |
| desktop-1280x800 | chromium | 1280x800 | map-labels-present | PASS | labels=15 |
| desktop-1280x800 | chromium | 1280x800 | search-no-results | PASS | count=0 |
| desktop-1280x800 | chromium | 1280x800 | category-library | PASS | count=3 |
| desktop-1280x800 | chromium | 1280x800 | route-computed | PASS | Walking route 273 m · ~3 min walk Tolentine Hall → Falvey Memorial Library Cl |
| desktop-1280x800 | chromium | 1280x800 | route-steps-visible | PASS |  |
| desktop-1280x800 | chromium | 1280x800 | details-collapsed-on-route | PASS |  |
| desktop-1280x800 | chromium | 1280x800 | clear-route | PASS |  |
| desktop-1280x800 | chromium | 1280x800 | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min walk Tolentine Hall |
| desktop-1280x800 | chromium | 1280x800 | panel-scroll | PASS | scroll 0→66 |
| desktop-1280x800 | chromium | 1280x800 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1280x800 | chromium | 1280x800 | controls-reachable-idle | PASS | idle |
| desktop-1280x800 | chromium | 1280x800 | controls-reachable-selected | PASS | selected |
| desktop-1280x800 | chromium | 1280x800 | details-first-after-select | PASS | first=details |
| desktop-1280x800 | chromium | 1280x800 | controls-reachable-route | PASS | route |
| desktop-1280x800 | chromium | 1280x800 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1280x800 | chromium | 1280x800 | tap-target-sizes | PASS | bad=0/39 |
| desktop-1280x800 | chromium | 1280x800 | random-routes | PASS | ok=8 fail=0 |
| desktop-1280x800 | webkit | 1280x800 | load-no-console-errors | PASS |  |
| desktop-1280x800 | webkit | 1280x800 | load-no-failed-requests | PASS |  |
| desktop-1280x800 | webkit | 1280x800 | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":131.42049153645834,"w":64,"h":64} |
| desktop-1280x800 | webkit | 1280x800 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1280x800 | webkit | 1280x800 | pan-shift-drag | PASS | viewProj changed |
| desktop-1280x800 | webkit | 1280x800 | zoom-wheel | PASS | viewProj changed |
| desktop-1280x800 | webkit | 1280x800 | drag-does-not-select | PASS | before=-1 after=-1 h2=0 |
| desktop-1280x800 | webkit | 1280x800 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1280x800 | webkit | 1280x800 | panel-sections-no-overlap | PASS | sections=3 |
| desktop-1280x800 | webkit | 1280x800 | selected-in-clear-map | PASS | xy=(477,377) clearBottom=800 phone=false |
| desktop-1280x800 | webkit | 1280x800 | search-falvey | PASS | count=2 |
| desktop-1280x800 | webkit | 1280x800 | search-maggitti | PASS | count=1 |
| desktop-1280x800 | webkit | 1280x800 | map-labels-present | PASS | labels=15 |
| desktop-1280x800 | webkit | 1280x800 | search-no-results | PASS | count=0 |
| desktop-1280x800 | webkit | 1280x800 | category-library | PASS | count=3 |
| desktop-1280x800 | webkit | 1280x800 | route-computed | PASS | Walking route 273 m · ~3 min walk Tolentine Hall → Falvey Memorial Library Clear |
| desktop-1280x800 | webkit | 1280x800 | route-steps-visible | PASS |  |
| desktop-1280x800 | webkit | 1280x800 | details-collapsed-on-route | PASS |  |
| desktop-1280x800 | webkit | 1280x800 | clear-route | PASS |  |
| desktop-1280x800 | webkit | 1280x800 | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min walk Tolentine Hall → |
| desktop-1280x800 | webkit | 1280x800 | panel-scroll | PASS | scroll 0→86 |
| desktop-1280x800 | webkit | 1280x800 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1280x800 | webkit | 1280x800 | controls-reachable-idle | PASS | idle |
| desktop-1280x800 | webkit | 1280x800 | controls-reachable-selected | PASS | selected |
| desktop-1280x800 | webkit | 1280x800 | details-first-after-select | PASS | first=details |
| desktop-1280x800 | webkit | 1280x800 | controls-reachable-route | PASS | route |
| desktop-1280x800 | webkit | 1280x800 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1280x800 | webkit | 1280x800 | tap-target-sizes | PASS | bad=0/39 |
| desktop-1280x800 | webkit | 1280x800 | random-routes | PASS | ok=8 fail=0 |
| desktop-1280x800 | firefox | 1280x800 | load-no-console-errors | PASS |  |
| desktop-1280x800 | firefox | 1280x800 | load-no-failed-requests | PASS |  |
| desktop-1280x800 | firefox | 1280x800 | webgl-nonblank | FAIL | {"ok":false,"via":"toDataURL","nonzero":0,"avg":0} |
| desktop-1280x800 | firefox | 1280x800 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1280x800 | firefox | 1280x800 | pan-shift-drag | PASS | viewProj changed |
| desktop-1280x800 | firefox | 1280x800 | zoom-wheel | PASS | viewProj changed |
| desktop-1280x800 | firefox | 1280x800 | drag-does-not-select | PASS | before=-1 after=-1 h2=0 |
| desktop-1280x800 | firefox | 1280x800 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1280x800 | firefox | 1280x800 | panel-sections-no-overlap | PASS | sections=3 |
| desktop-1280x800 | firefox | 1280x800 | selected-in-clear-map | PASS | xy=(477,377) clearBottom=800 phone=false |
| desktop-1280x800 | firefox | 1280x800 | search-falvey | PASS | count=2 |
| desktop-1280x800 | firefox | 1280x800 | search-maggitti | PASS | count=1 |
| desktop-1280x800 | firefox | 1280x800 | map-labels-present | PASS | labels=15 |
| desktop-1280x800 | firefox | 1280x800 | search-no-results | PASS | count=0 |
| desktop-1280x800 | firefox | 1280x800 | category-library | PASS | count=3 |
| desktop-1280x800 | firefox | 1280x800 | route-computed | PASS | Walking route 273 m · ~3 min walk Tolentine Hall → Falvey Memorial Library Cl |
| desktop-1280x800 | firefox | 1280x800 | route-steps-visible | PASS |  |
| desktop-1280x800 | firefox | 1280x800 | details-collapsed-on-route | PASS |  |
| desktop-1280x800 | firefox | 1280x800 | clear-route | PASS |  |
| desktop-1280x800 | firefox | 1280x800 | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min walk Tolentine Hall |
| desktop-1280x800 | firefox | 1280x800 | panel-scroll | PASS | scroll 0→61 |
| desktop-1280x800 | firefox | 1280x800 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1280x800 | firefox | 1280x800 | controls-reachable-idle | PASS | idle |
| desktop-1280x800 | firefox | 1280x800 | controls-reachable-selected | PASS | selected |
| desktop-1280x800 | firefox | 1280x800 | details-first-after-select | PASS | first=details |
| desktop-1280x800 | firefox | 1280x800 | controls-reachable-route | PASS | route |
| desktop-1280x800 | firefox | 1280x800 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1280x800 | firefox | 1280x800 | tap-target-sizes | PASS | bad=0/39 |
| desktop-1280x800 | firefox | 1280x800 | random-routes | PASS | ok=8 fail=0 |
| desktop-1440x900 | chromium | 1440x900 | load-no-console-errors | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | load-no-failed-requests | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | webgl-nonblank | FAIL | {"ok":false,"via":"toDataURL","nonzero":0,"avg":0} |
| desktop-1440x900 | chromium | 1440x900 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1440x900 | chromium | 1440x900 | pan-shift-drag | PASS | viewProj changed |
| desktop-1440x900 | chromium | 1440x900 | zoom-wheel | PASS | viewProj changed |
| desktop-1440x900 | chromium | 1440x900 | drag-does-not-select | PASS | before=-1 after=-1 h2=0 |
| desktop-1440x900 | chromium | 1440x900 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1440x900 | chromium | 1440x900 | panel-sections-no-overlap | PASS | sections=3 |
| desktop-1440x900 | chromium | 1440x900 | selected-in-clear-map | PASS | xy=(537,424) clearBottom=900 phone=false |
| desktop-1440x900 | chromium | 1440x900 | search-falvey | PASS | count=2 |
| desktop-1440x900 | chromium | 1440x900 | search-maggitti | PASS | count=1 |
| desktop-1440x900 | chromium | 1440x900 | map-labels-present | PASS | labels=15 |
| desktop-1440x900 | chromium | 1440x900 | search-no-results | PASS | count=0 |
| desktop-1440x900 | chromium | 1440x900 | category-library | PASS | count=3 |
| desktop-1440x900 | chromium | 1440x900 | route-computed | PASS | Walking route 273 m · ~3 min walk Tolentine Hall → Falvey Memorial Library Cl |
| desktop-1440x900 | chromium | 1440x900 | route-steps-visible | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | details-collapsed-on-route | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | clear-route | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min walk Tolentine Hall |
| desktop-1440x900 | chromium | 1440x900 | panel-scroll | FAIL | scroll 0→0 |
| desktop-1440x900 | chromium | 1440x900 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1440x900 | chromium | 1440x900 | controls-reachable-idle | PASS | idle |
| desktop-1440x900 | chromium | 1440x900 | controls-reachable-selected | PASS | selected |
| desktop-1440x900 | chromium | 1440x900 | details-first-after-select | PASS | first=details |
| desktop-1440x900 | chromium | 1440x900 | controls-reachable-route | PASS | route |
| desktop-1440x900 | chromium | 1440x900 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1440x900 | chromium | 1440x900 | tap-target-sizes | PASS | bad=0/39 |
| desktop-1440x900 | chromium | 1440x900 | random-routes | PASS | ok=8 fail=0 |
| desktop-1440x900 | webkit | 1440x900 | load-no-console-errors | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | load-no-failed-requests | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":131.03580729166666,"w":64,"h":64} |
| desktop-1440x900 | webkit | 1440x900 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1440x900 | webkit | 1440x900 | pan-shift-drag | PASS | viewProj changed |
| desktop-1440x900 | webkit | 1440x900 | zoom-wheel | PASS | viewProj changed |
| desktop-1440x900 | webkit | 1440x900 | drag-does-not-select | PASS | before=-1 after=-1 h2=0 |
| desktop-1440x900 | webkit | 1440x900 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1440x900 | webkit | 1440x900 | panel-sections-no-overlap | PASS | sections=3 |
| desktop-1440x900 | webkit | 1440x900 | selected-in-clear-map | PASS | xy=(537,424) clearBottom=900 phone=false |
| desktop-1440x900 | webkit | 1440x900 | search-falvey | PASS | count=2 |
| desktop-1440x900 | webkit | 1440x900 | search-maggitti | PASS | count=1 |
| desktop-1440x900 | webkit | 1440x900 | map-labels-present | PASS | labels=15 |
| desktop-1440x900 | webkit | 1440x900 | search-no-results | PASS | count=0 |
| desktop-1440x900 | webkit | 1440x900 | category-library | PASS | count=3 |
| desktop-1440x900 | webkit | 1440x900 | route-computed | PASS | Walking route 273 m · ~3 min walk Tolentine Hall → Falvey Memorial Library Clear |
| desktop-1440x900 | webkit | 1440x900 | route-steps-visible | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | details-collapsed-on-route | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | clear-route | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min walk Tolentine Hall → |
| desktop-1440x900 | webkit | 1440x900 | panel-scroll | FAIL | scroll 0→0 |
| desktop-1440x900 | webkit | 1440x900 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1440x900 | webkit | 1440x900 | controls-reachable-idle | PASS | idle |
| desktop-1440x900 | webkit | 1440x900 | controls-reachable-selected | PASS | selected |
| desktop-1440x900 | webkit | 1440x900 | details-first-after-select | PASS | first=details |
| desktop-1440x900 | webkit | 1440x900 | controls-reachable-route | PASS | route |
| desktop-1440x900 | webkit | 1440x900 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1440x900 | webkit | 1440x900 | tap-target-sizes | PASS | bad=0/39 |
| desktop-1440x900 | webkit | 1440x900 | random-routes | PASS | ok=8 fail=0 |
| desktop-1440x900 | firefox | 1440x900 | load-no-console-errors | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | load-no-failed-requests | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | webgl-nonblank | FAIL | {"ok":false,"via":"toDataURL","nonzero":0,"avg":0} |
| desktop-1440x900 | firefox | 1440x900 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1440x900 | firefox | 1440x900 | pan-shift-drag | PASS | viewProj changed |
| desktop-1440x900 | firefox | 1440x900 | zoom-wheel | PASS | viewProj changed |
| desktop-1440x900 | firefox | 1440x900 | drag-does-not-select | PASS | before=-1 after=-1 h2=0 |
| desktop-1440x900 | firefox | 1440x900 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1440x900 | firefox | 1440x900 | panel-sections-no-overlap | PASS | sections=3 |
| desktop-1440x900 | firefox | 1440x900 | selected-in-clear-map | PASS | xy=(537,424) clearBottom=900 phone=false |
| desktop-1440x900 | firefox | 1440x900 | search-falvey | PASS | count=2 |
| desktop-1440x900 | firefox | 1440x900 | search-maggitti | PASS | count=1 |
| desktop-1440x900 | firefox | 1440x900 | map-labels-present | PASS | labels=15 |
| desktop-1440x900 | firefox | 1440x900 | search-no-results | PASS | count=0 |
| desktop-1440x900 | firefox | 1440x900 | category-library | PASS | count=3 |
| desktop-1440x900 | firefox | 1440x900 | route-computed | PASS | Walking route 273 m · ~3 min walk Tolentine Hall → Falvey Memorial Library Cl |
| desktop-1440x900 | firefox | 1440x900 | route-steps-visible | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | details-collapsed-on-route | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | clear-route | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min walk Tolentine Hall |
| desktop-1440x900 | firefox | 1440x900 | panel-scroll | FAIL | scroll 0→0 |
| desktop-1440x900 | firefox | 1440x900 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1440x900 | firefox | 1440x900 | controls-reachable-idle | PASS | idle |
| desktop-1440x900 | firefox | 1440x900 | controls-reachable-selected | PASS | selected |
| desktop-1440x900 | firefox | 1440x900 | details-first-after-select | PASS | first=details |
| desktop-1440x900 | firefox | 1440x900 | controls-reachable-route | PASS | route |
| desktop-1440x900 | firefox | 1440x900 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1440x900 | firefox | 1440x900 | tap-target-sizes | PASS | bad=0/39 |
| desktop-1440x900 | firefox | 1440x900 | random-routes | PASS | ok=8 fail=0 |
| desktop-1920x1080 | chromium | 1920x1080 | load-no-console-errors | PASS |  |
| desktop-1920x1080 | chromium | 1920x1080 | load-no-failed-requests | PASS |  |
| desktop-1920x1080 | chromium | 1920x1080 | webgl-nonblank | FAIL | {"ok":false,"via":"toDataURL","nonzero":0,"avg":0} |
| desktop-1920x1080 | chromium | 1920x1080 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1920x1080 | chromium | 1920x1080 | pan-shift-drag | PASS | viewProj changed |
| desktop-1920x1080 | chromium | 1920x1080 | zoom-wheel | PASS | viewProj changed |
| desktop-1920x1080 | chromium | 1920x1080 | drag-does-not-select | PASS | before=-1 after=-1 h2=0 |
| desktop-1920x1080 | chromium | 1920x1080 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1920x1080 | chromium | 1920x1080 | panel-sections-no-overlap | PASS | sections=3 |
| desktop-1920x1080 | chromium | 1920x1080 | selected-in-clear-map | PASS | xy=(740,509) clearBottom=1080 phone=false |
| desktop-1920x1080 | chromium | 1920x1080 | search-falvey | PASS | count=2 |
| desktop-1920x1080 | chromium | 1920x1080 | search-maggitti | PASS | count=1 |
| desktop-1920x1080 | chromium | 1920x1080 | map-labels-present | PASS | labels=16 |
| desktop-1920x1080 | chromium | 1920x1080 | search-no-results | PASS | count=0 |
| desktop-1920x1080 | chromium | 1920x1080 | category-library | PASS | count=3 |
| desktop-1920x1080 | chromium | 1920x1080 | route-computed | PASS | Walking route 273 m · ~3 min walk Tolentine Hall → Falvey Memorial Library Cl |
| desktop-1920x1080 | chromium | 1920x1080 | route-steps-visible | PASS |  |
| desktop-1920x1080 | chromium | 1920x1080 | details-collapsed-on-route | PASS |  |
| desktop-1920x1080 | chromium | 1920x1080 | clear-route | PASS |  |
| desktop-1920x1080 | chromium | 1920x1080 | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min walk Tolentine Hall |
| desktop-1920x1080 | chromium | 1920x1080 | panel-scroll | FAIL | scroll 0→0 |
| desktop-1920x1080 | chromium | 1920x1080 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1920x1080 | chromium | 1920x1080 | controls-reachable-idle | PASS | idle |
| desktop-1920x1080 | chromium | 1920x1080 | controls-reachable-selected | PASS | selected |
| desktop-1920x1080 | chromium | 1920x1080 | details-first-after-select | PASS | first=details |
| desktop-1920x1080 | chromium | 1920x1080 | controls-reachable-route | PASS | route |
| desktop-1920x1080 | chromium | 1920x1080 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1920x1080 | chromium | 1920x1080 | tap-target-sizes | PASS | bad=0/39 |
| desktop-1920x1080 | chromium | 1920x1080 | random-routes | PASS | ok=8 fail=0 |
| desktop-1920x1080 | webkit | 1920x1080 | load-no-console-errors | PASS |  |
| desktop-1920x1080 | webkit | 1920x1080 | load-no-failed-requests | PASS |  |
| desktop-1920x1080 | webkit | 1920x1080 | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":124.485595703125,"w":64,"h":64} |
| desktop-1920x1080 | webkit | 1920x1080 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1920x1080 | webkit | 1920x1080 | pan-shift-drag | PASS | viewProj changed |
| desktop-1920x1080 | webkit | 1920x1080 | zoom-wheel | PASS | viewProj changed |
| desktop-1920x1080 | webkit | 1920x1080 | drag-does-not-select | PASS | before=-1 after=-1 h2=0 |
| desktop-1920x1080 | webkit | 1920x1080 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1920x1080 | webkit | 1920x1080 | panel-sections-no-overlap | PASS | sections=3 |
| desktop-1920x1080 | webkit | 1920x1080 | selected-in-clear-map | PASS | xy=(740,509) clearBottom=1080 phone=false |
| desktop-1920x1080 | webkit | 1920x1080 | search-falvey | PASS | count=2 |
| desktop-1920x1080 | webkit | 1920x1080 | search-maggitti | PASS | count=1 |
| desktop-1920x1080 | webkit | 1920x1080 | map-labels-present | PASS | labels=16 |
| desktop-1920x1080 | webkit | 1920x1080 | search-no-results | PASS | count=0 |
| desktop-1920x1080 | webkit | 1920x1080 | category-library | PASS | count=3 |
| desktop-1920x1080 | webkit | 1920x1080 | route-computed | PASS | Walking route 273 m · ~3 min walk Tolentine Hall → Falvey Memorial Library Clear |
| desktop-1920x1080 | webkit | 1920x1080 | route-steps-visible | PASS |  |
| desktop-1920x1080 | webkit | 1920x1080 | details-collapsed-on-route | PASS |  |
| desktop-1920x1080 | webkit | 1920x1080 | clear-route | PASS |  |
| desktop-1920x1080 | webkit | 1920x1080 | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min walk Tolentine Hall → |
| desktop-1920x1080 | webkit | 1920x1080 | panel-scroll | FAIL | scroll 0→0 |
| desktop-1920x1080 | webkit | 1920x1080 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1920x1080 | webkit | 1920x1080 | controls-reachable-idle | PASS | idle |
| desktop-1920x1080 | webkit | 1920x1080 | controls-reachable-selected | PASS | selected |
| desktop-1920x1080 | webkit | 1920x1080 | details-first-after-select | PASS | first=details |
| desktop-1920x1080 | webkit | 1920x1080 | controls-reachable-route | PASS | route |
| desktop-1920x1080 | webkit | 1920x1080 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1920x1080 | webkit | 1920x1080 | tap-target-sizes | PASS | bad=0/39 |
| desktop-1920x1080 | webkit | 1920x1080 | random-routes | PASS | ok=8 fail=0 |
| desktop-1920x1080 | firefox | 1920x1080 | load-no-console-errors | PASS |  |
| desktop-1920x1080 | firefox | 1920x1080 | load-no-failed-requests | PASS |  |
| desktop-1920x1080 | firefox | 1920x1080 | webgl-nonblank | FAIL | {"ok":false,"via":"toDataURL","nonzero":0,"avg":0} |
| desktop-1920x1080 | firefox | 1920x1080 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1920x1080 | firefox | 1920x1080 | pan-shift-drag | PASS | viewProj changed |
| desktop-1920x1080 | firefox | 1920x1080 | zoom-wheel | PASS | viewProj changed |
| desktop-1920x1080 | firefox | 1920x1080 | drag-does-not-select | PASS | before=-1 after=-1 h2=0 |
| desktop-1920x1080 | firefox | 1920x1080 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1920x1080 | firefox | 1920x1080 | panel-sections-no-overlap | PASS | sections=3 |
| desktop-1920x1080 | firefox | 1920x1080 | selected-in-clear-map | PASS | xy=(740,509) clearBottom=1080 phone=false |
| desktop-1920x1080 | firefox | 1920x1080 | search-falvey | PASS | count=2 |
| desktop-1920x1080 | firefox | 1920x1080 | search-maggitti | PASS | count=1 |
| desktop-1920x1080 | firefox | 1920x1080 | map-labels-present | PASS | labels=16 |
| desktop-1920x1080 | firefox | 1920x1080 | search-no-results | PASS | count=0 |
| desktop-1920x1080 | firefox | 1920x1080 | category-library | PASS | count=3 |
| desktop-1920x1080 | firefox | 1920x1080 | route-computed | PASS | Walking route 273 m · ~3 min walk Tolentine Hall → Falvey Memorial Library Cl |
| desktop-1920x1080 | firefox | 1920x1080 | route-steps-visible | PASS |  |
| desktop-1920x1080 | firefox | 1920x1080 | details-collapsed-on-route | PASS |  |
| desktop-1920x1080 | firefox | 1920x1080 | clear-route | PASS |  |
| desktop-1920x1080 | firefox | 1920x1080 | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min walk Tolentine Hall |
| desktop-1920x1080 | firefox | 1920x1080 | panel-scroll | FAIL | scroll 0→0 |
| desktop-1920x1080 | firefox | 1920x1080 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1920x1080 | firefox | 1920x1080 | controls-reachable-idle | PASS | idle |
| desktop-1920x1080 | firefox | 1920x1080 | controls-reachable-selected | PASS | selected |
| desktop-1920x1080 | firefox | 1920x1080 | details-first-after-select | PASS | first=details |
| desktop-1920x1080 | firefox | 1920x1080 | controls-reachable-route | PASS | route |
| desktop-1920x1080 | firefox | 1920x1080 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1920x1080 | firefox | 1920x1080 | tap-target-sizes | PASS | bad=0/39 |
| desktop-1920x1080 | firefox | 1920x1080 | random-routes | PASS | ok=8 fail=0 |
| iPhone SE | webkit | 320x568 (portrait) | load-no-console-errors | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | load-no-failed-requests | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":142.89363606770834,"w":64,"h":64} |
| iPhone SE | webkit | 320x568 (portrait) | map-coverage-70 | PASS | uncovered=0.833 |
| iPhone SE | webkit | 320x568 (portrait) | panel-sections-no-overlap | PASS | sections=3 |
| iPhone SE | webkit | 320x568 (portrait) | selected-in-clear-map | PASS | xy=(160,103) clearBottom=321 phone=true |
| iPhone SE | webkit | 320x568 (portrait) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone SE | webkit | 320x568 (portrait) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone SE | webkit | 320x568 (portrait) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone SE | webkit | 320x568 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone SE | webkit | 320x568 (portrait) | touch-drag-does-not-select | PASS | before=6 after=6 |
| iPhone SE | webkit | 320x568 (portrait) | search-falvey | PASS | count=2 |
| iPhone SE | webkit | 320x568 (portrait) | search-maggitti | PASS | count=1 |
| iPhone SE | webkit | 320x568 (portrait) | map-labels-present | PASS | labels=1 |
| iPhone SE | webkit | 320x568 (portrait) | search-no-results | PASS | count=0 |
| iPhone SE | webkit | 320x568 (portrait) | category-library | PASS | count=3 |
| iPhone SE | webkit | 320x568 (portrait) | route-computed | PASS | Walking route 273 m · ~3 min walk Tolentine Hall → Falvey Memorial Library Clear |
| iPhone SE | webkit | 320x568 (portrait) | route-steps-visible | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | details-collapsed-on-route | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | clear-route | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min walk Tolentine Hall → |
| iPhone SE | webkit | 320x568 (portrait) | panel-scroll | PASS | scroll 0→160 |
| iPhone SE | webkit | 320x568 (portrait) | sheet-collapse | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | sheet-expand | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | no-horizontal-overflow | PASS | panel 307/307 |
| iPhone SE | webkit | 320x568 (portrait) | tap-target-sizes | PASS | bad=0/40 |
| iPhone SE | webkit | 320x568 (portrait) | controls-reachable-idle | PASS | idle |
| iPhone SE | webkit | 320x568 (portrait) | controls-reachable-selected | PASS | selected |
| iPhone SE | webkit | 320x568 (portrait) | details-first-after-select | PASS | first=details |
| iPhone SE | webkit | 320x568 (portrait) | controls-reachable-route | PASS | route |
| iPhone SE | webkit | 320x568 (portrait) | random-routes | PASS | ok=5 fail=0 |
| iPhone SE | webkit | 320x568 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":133.72135416666666,"w":64,"h":64} |
| iPhone SE | webkit | 568x320 (landscape) | load-no-console-errors | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | load-no-failed-requests | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":142.5849609375,"w":64,"h":64} |
| iPhone SE | webkit | 568x320 (landscape) | map-coverage-70 | PASS | uncovered=0.738 |
| iPhone SE | webkit | 568x320 (landscape) | panel-sections-no-overlap | PASS | sections=3 |
| iPhone SE | webkit | 568x320 (landscape) | selected-in-clear-map | PASS | xy=(284,58) clearBottom=178 phone=true |
| iPhone SE | webkit | 568x320 (landscape) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone SE | webkit | 568x320 (landscape) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone SE | webkit | 568x320 (landscape) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone SE | webkit | 568x320 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone SE | webkit | 568x320 (landscape) | touch-drag-does-not-select | PASS | before=-1 after=-1 |
| iPhone SE | webkit | 568x320 (landscape) | search-falvey | PASS | count=2 |
| iPhone SE | webkit | 568x320 (landscape) | search-maggitti | PASS | count=1 |
| iPhone SE | webkit | 568x320 (landscape) | map-labels-present | PASS | labels=6 |
| iPhone SE | webkit | 568x320 (landscape) | search-no-results | PASS | count=0 |
| iPhone SE | webkit | 568x320 (landscape) | category-library | PASS | count=3 |
| iPhone SE | webkit | 568x320 (landscape) | route-computed | PASS | Walking route 273 m · ~3 min walk Tolentine Hall → Falvey Memorial Library Clear |
| iPhone SE | webkit | 568x320 (landscape) | route-steps-visible | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | details-collapsed-on-route | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | clear-route | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min walk Tolentine Hall → |
| iPhone SE | webkit | 568x320 (landscape) | panel-scroll | PASS | scroll 0→160 |
| iPhone SE | webkit | 568x320 (landscape) | sheet-collapse | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | sheet-expand | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | no-horizontal-overflow | PASS | panel 555/555 |
| iPhone SE | webkit | 568x320 (landscape) | tap-target-sizes | PASS | bad=0/40 |
| iPhone SE | webkit | 568x320 (landscape) | controls-reachable-idle | PASS | idle |
| iPhone SE | webkit | 568x320 (landscape) | controls-reachable-selected | PASS | selected |
| iPhone SE | webkit | 568x320 (landscape) | details-first-after-select | PASS | first=details |
| iPhone SE | webkit | 568x320 (landscape) | controls-reachable-route | PASS | route |
| iPhone SE | webkit | 568x320 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":144.59391276041666,"w":64,"h":64} |
| iPhone 15 | webkit | 393x659 (portrait) | load-no-console-errors | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | load-no-failed-requests | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":142.78116861979166,"w":64,"h":64} |
| iPhone 15 | webkit | 393x659 (portrait) | map-coverage-70 | PASS | uncovered=0.855 |
| iPhone 15 | webkit | 393x659 (portrait) | panel-sections-no-overlap | PASS | sections=3 |
| iPhone 15 | webkit | 393x659 (portrait) | selected-in-clear-map | PASS | xy=(196,119) clearBottom=374 phone=true |
| iPhone 15 | webkit | 393x659 (portrait) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone 15 | webkit | 393x659 (portrait) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone 15 | webkit | 393x659 (portrait) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone 15 | webkit | 393x659 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone 15 | webkit | 393x659 (portrait) | touch-drag-does-not-select | PASS | before=6 after=6 |
| iPhone 15 | webkit | 393x659 (portrait) | search-falvey | PASS | count=2 |
| iPhone 15 | webkit | 393x659 (portrait) | search-maggitti | PASS | count=1 |
| iPhone 15 | webkit | 393x659 (portrait) | map-labels-present | PASS | labels=1 |
| iPhone 15 | webkit | 393x659 (portrait) | search-no-results | PASS | count=0 |
| iPhone 15 | webkit | 393x659 (portrait) | category-library | PASS | count=3 |
| iPhone 15 | webkit | 393x659 (portrait) | route-computed | PASS | Walking route 273 m · ~3 min walk Tolentine Hall → Falvey Memorial Library Clear |
| iPhone 15 | webkit | 393x659 (portrait) | route-steps-visible | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | details-collapsed-on-route | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | clear-route | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min walk Tolentine Hall → |
| iPhone 15 | webkit | 393x659 (portrait) | panel-scroll | PASS | scroll 0→160 |
| iPhone 15 | webkit | 393x659 (portrait) | sheet-collapse | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | sheet-expand | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | no-horizontal-overflow | PASS | panel 380/380 |
| iPhone 15 | webkit | 393x659 (portrait) | tap-target-sizes | PASS | bad=0/40 |
| iPhone 15 | webkit | 393x659 (portrait) | controls-reachable-idle | PASS | idle |
| iPhone 15 | webkit | 393x659 (portrait) | controls-reachable-selected | PASS | selected |
| iPhone 15 | webkit | 393x659 (portrait) | details-first-after-select | PASS | first=details |
| iPhone 15 | webkit | 393x659 (portrait) | controls-reachable-route | PASS | route |
| iPhone 15 | webkit | 393x659 (portrait) | random-routes | PASS | ok=5 fail=0 |
| iPhone 15 | webkit | 393x659 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":145.55086263020834,"w":64,"h":64} |
| iPhone 15 | webkit | 659x393 (landscape) | load-no-console-errors | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | load-no-failed-requests | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":144.24300130208334,"w":64,"h":64} |
| iPhone 15 | webkit | 659x393 (landscape) | map-coverage-70 | PASS | uncovered=0.887 |
| iPhone 15 | webkit | 659x393 (landscape) | panel-sections-no-overlap | PASS | sections=3 |
| iPhone 15 | webkit | 659x393 (landscape) | selected-in-clear-map | FAIL | xy=(329,71) clearBottom=39 phone=true |
| iPhone 15 | webkit | 659x393 (landscape) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone 15 | webkit | 659x393 (landscape) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone 15 | webkit | 659x393 (landscape) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone 15 | webkit | 659x393 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone 15 | webkit | 659x393 (landscape) | touch-drag-does-not-select | PASS | before=-1 after=-1 |
| iPhone 15 | webkit | 659x393 (landscape) | search-falvey | PASS | count=2 |
| iPhone 15 | webkit | 659x393 (landscape) | search-maggitti | PASS | count=1 |
| iPhone 15 | webkit | 659x393 (landscape) | map-labels-present | PASS | labels=4 |
| iPhone 15 | webkit | 659x393 (landscape) | search-no-results | PASS | count=0 |
| iPhone 15 | webkit | 659x393 (landscape) | category-library | PASS | count=3 |
| iPhone 15 | webkit | 659x393 (landscape) | route-computed | PASS | Walking route 273 m · ~3 min walk Tolentine Hall → Falvey Memorial Library Clear |
| iPhone 15 | webkit | 659x393 (landscape) | route-steps-visible | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | details-collapsed-on-route | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | clear-route | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min walk Tolentine Hall → |
| iPhone 15 | webkit | 659x393 (landscape) | panel-scroll | PASS | scroll 0→160 |
| iPhone 15 | webkit | 659x393 (landscape) | sheet-collapse | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | sheet-expand | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | no-horizontal-overflow | PASS | panel 209/209 |
| iPhone 15 | webkit | 659x393 (landscape) | tap-target-sizes | PASS | bad=0/40 |
| iPhone 15 | webkit | 659x393 (landscape) | controls-reachable-idle | PASS | idle |
| iPhone 15 | webkit | 659x393 (landscape) | controls-reachable-selected | PASS | selected |
| iPhone 15 | webkit | 659x393 (landscape) | details-first-after-select | PASS | first=details |
| iPhone 15 | webkit | 659x393 (landscape) | controls-reachable-route | PASS | route |
| iPhone 15 | webkit | 659x393 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":145.797119140625,"w":64,"h":64} |
| iPad (gen 7) | webkit | 810x1080 (portrait) | load-no-console-errors | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | load-no-failed-requests | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":133.94612630208334,"w":64,"h":64} |
| iPad (gen 7) | webkit | 810x1080 (portrait) | map-coverage-70 | PASS | uncovered=0.915 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | panel-sections-no-overlap | PASS | sections=3 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | selected-in-clear-map | PASS | xy=(405,195) clearBottom=618 phone=true |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-one-finger-drag | PASS | viewProj changed |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-pinch-zoom | PASS | viewProj changed |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-two-finger-pan | PASS | viewProj changed |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-drag-does-not-select | PASS | before=6 after=6 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | search-falvey | PASS | count=2 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | search-maggitti | PASS | count=1 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | map-labels-present | PASS | labels=2 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | search-no-results | PASS | count=0 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | category-library | PASS | count=3 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | route-computed | PASS | Walking route 273 m · ~3 min walk Tolentine Hall → Falvey Memorial Library Clear |
| iPad (gen 7) | webkit | 810x1080 (portrait) | route-steps-visible | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | details-collapsed-on-route | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | clear-route | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min walk Tolentine Hall → |
| iPad (gen 7) | webkit | 810x1080 (portrait) | panel-scroll | PASS | scroll 0→160 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | sheet-collapse | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | sheet-expand | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | no-horizontal-overflow | PASS | panel 797/797 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | tap-target-sizes | PASS | bad=0/40 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | controls-reachable-idle | PASS | idle |
| iPad (gen 7) | webkit | 810x1080 (portrait) | controls-reachable-selected | PASS | selected |
| iPad (gen 7) | webkit | 810x1080 (portrait) | details-first-after-select | PASS | first=details |
| iPad (gen 7) | webkit | 810x1080 (portrait) | controls-reachable-route | PASS | route |
| iPad (gen 7) | webkit | 810x1080 (portrait) | random-routes | PASS | ok=5 fail=0 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":146.0703125,"w":64,"h":64} |
| iPad (gen 7) | webkit | 1080x810 (landscape) | load-no-console-errors | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | load-no-failed-requests | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":139.74853515625,"w":64,"h":64} |
| iPad (gen 7) | webkit | 1080x810 (landscape) | map-coverage-70 | FAIL | uncovered=0.673 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | panel-sections-no-overlap | PASS | sections=3 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | selected-in-clear-map | PASS | xy=(377,377) clearBottom=810 phone=false |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-one-finger-drag | PASS | viewProj changed |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-pinch-zoom | PASS | viewProj changed |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-two-finger-pan | PASS | viewProj changed |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-drag-does-not-select | PASS | before=-1 after=-1 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | search-falvey | PASS | count=2 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | search-maggitti | PASS | count=1 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | map-labels-present | PASS | labels=13 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | search-no-results | PASS | count=0 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | category-library | PASS | count=3 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | route-computed | PASS | Walking route 273 m · ~3 min walk Tolentine Hall → Falvey Memorial Library Clear |
| iPad (gen 7) | webkit | 1080x810 (landscape) | route-steps-visible | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | details-collapsed-on-route | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | clear-route | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min walk Tolentine Hall → |
| iPad (gen 7) | webkit | 1080x810 (landscape) | panel-scroll | PASS | scroll 0→76 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| iPad (gen 7) | webkit | 1080x810 (landscape) | no-horizontal-overflow | PASS | panel 350/350 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | tap-target-sizes | PASS | bad=0/39 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | controls-reachable-idle | PASS | idle |
| iPad (gen 7) | webkit | 1080x810 (landscape) | controls-reachable-selected | PASS | selected |
| iPad (gen 7) | webkit | 1080x810 (landscape) | details-first-after-select | PASS | first=details |
| iPad (gen 7) | webkit | 1080x810 (landscape) | controls-reachable-route | PASS | route |
| iPad (gen 7) | webkit | 1080x810 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":99.10750325520833,"w":64,"h":64} |
| Pixel 7 | chromium | 412x839 (portrait) | load-no-console-errors | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | load-no-failed-requests | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | webgl-nonblank | FAIL | {"ok":false,"via":"toDataURL","nonzero":0,"avg":0} |
| Pixel 7 | chromium | 412x839 (portrait) | map-coverage-70 | PASS | uncovered=0.885 |
| Pixel 7 | chromium | 412x839 (portrait) | panel-sections-no-overlap | PASS | sections=3 |
| Pixel 7 | chromium | 412x839 (portrait) | selected-in-clear-map | PASS | xy=(206,152) clearBottom=479 phone=true |
| Pixel 7 | chromium | 412x839 (portrait) | touch-one-finger-drag | PASS | viewProj changed |
| Pixel 7 | chromium | 412x839 (portrait) | touch-pinch-zoom | PASS | viewProj changed |
| Pixel 7 | chromium | 412x839 (portrait) | touch-two-finger-pan | PASS | viewProj changed |
| Pixel 7 | chromium | 412x839 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| Pixel 7 | chromium | 412x839 (portrait) | touch-drag-does-not-select | PASS | before=34 after=34 |
| Pixel 7 | chromium | 412x839 (portrait) | search-falvey | PASS | count=2 |
| Pixel 7 | chromium | 412x839 (portrait) | search-maggitti | PASS | count=1 |
| Pixel 7 | chromium | 412x839 (portrait) | map-labels-present | PASS | labels=3 |
| Pixel 7 | chromium | 412x839 (portrait) | search-no-results | PASS | count=0 |
| Pixel 7 | chromium | 412x839 (portrait) | category-library | PASS | count=3 |
| Pixel 7 | chromium | 412x839 (portrait) | route-computed | PASS | Walking route 273 m · ~3 min walk Tolentine Hall → Falvey Memorial Library Cl |
| Pixel 7 | chromium | 412x839 (portrait) | route-steps-visible | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | details-collapsed-on-route | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | clear-route | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min walk Tolentine Hall |
| Pixel 7 | chromium | 412x839 (portrait) | panel-scroll | PASS | scroll 0→160 |
| Pixel 7 | chromium | 412x839 (portrait) | sheet-collapse | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | sheet-expand | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | no-horizontal-overflow | PASS | panel 399/399 |
| Pixel 7 | chromium | 412x839 (portrait) | tap-target-sizes | PASS | bad=0/40 |
| Pixel 7 | chromium | 412x839 (portrait) | controls-reachable-idle | PASS | idle |
| Pixel 7 | chromium | 412x839 (portrait) | controls-reachable-selected | PASS | selected |
| Pixel 7 | chromium | 412x839 (portrait) | details-first-after-select | PASS | first=details |
| Pixel 7 | chromium | 412x839 (portrait) | controls-reachable-route | PASS | route |
| Pixel 7 | chromium | 412x839 (portrait) | random-routes | PASS | ok=5 fail=0 |
| Pixel 7 | chromium | 412x839 (portrait) | orientation-rotate-still-renders | FAIL | {"ok":false,"via":"toDataURL","nonzero":0,"avg":0} |
| Pixel 7 | chromium | 839x412 (landscape) | load-no-console-errors | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | load-no-failed-requests | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | webgl-nonblank | FAIL | {"ok":false,"via":"toDataURL","nonzero":0,"avg":0} |
| Pixel 7 | chromium | 839x412 (landscape) | map-coverage-70 | PASS | uncovered=0.894 |
| Pixel 7 | chromium | 839x412 (landscape) | panel-sections-no-overlap | PASS | sections=3 |
| Pixel 7 | chromium | 839x412 (landscape) | selected-in-clear-map | FAIL | xy=(419,74) clearBottom=39 phone=true |
| Pixel 7 | chromium | 839x412 (landscape) | touch-one-finger-drag | PASS | viewProj changed |
| Pixel 7 | chromium | 839x412 (landscape) | touch-pinch-zoom | PASS | viewProj changed |
| Pixel 7 | chromium | 839x412 (landscape) | touch-two-finger-pan | PASS | viewProj changed |
| Pixel 7 | chromium | 839x412 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| Pixel 7 | chromium | 839x412 (landscape) | touch-drag-does-not-select | PASS | before=-1 after=-1 |
| Pixel 7 | chromium | 839x412 (landscape) | search-falvey | PASS | count=2 |
| Pixel 7 | chromium | 839x412 (landscape) | search-maggitti | PASS | count=1 |
| Pixel 7 | chromium | 839x412 (landscape) | map-labels-present | PASS | labels=5 |
| Pixel 7 | chromium | 839x412 (landscape) | search-no-results | PASS | count=0 |
| Pixel 7 | chromium | 839x412 (landscape) | category-library | PASS | count=3 |
| Pixel 7 | chromium | 839x412 (landscape) | route-computed | PASS | Walking route 273 m · ~3 min walk Tolentine Hall → Falvey Memorial Library Cl |
| Pixel 7 | chromium | 839x412 (landscape) | route-steps-visible | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | details-collapsed-on-route | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | clear-route | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min walk Tolentine Hall |
| Pixel 7 | chromium | 839x412 (landscape) | panel-scroll | PASS | scroll 0→160 |
| Pixel 7 | chromium | 839x412 (landscape) | sheet-collapse | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | sheet-expand | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | no-horizontal-overflow | PASS | panel 266/266 |
| Pixel 7 | chromium | 839x412 (landscape) | tap-target-sizes | PASS | bad=0/40 |
| Pixel 7 | chromium | 839x412 (landscape) | controls-reachable-idle | PASS | idle |
| Pixel 7 | chromium | 839x412 (landscape) | controls-reachable-selected | PASS | selected |
| Pixel 7 | chromium | 839x412 (landscape) | details-first-after-select | PASS | first=details |
| Pixel 7 | chromium | 839x412 (landscape) | controls-reachable-route | PASS | route |
| Pixel 7 | chromium | 839x412 (landscape) | orientation-rotate-still-renders | FAIL | {"ok":false,"via":"toDataURL","nonzero":0,"avg":0} |
| iPhone Duo Outer | webkit | 466x678 (portrait) | load-no-console-errors | PASS |  |
| iPhone Duo Outer | webkit | 466x678 (portrait) | load-no-failed-requests | PASS |  |
| iPhone Duo Outer | webkit | 466x678 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":142.66316731770834,"w":64,"h":64} |
| iPhone Duo Outer | webkit | 466x678 (portrait) | map-coverage-70 | PASS | uncovered=0.862 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | panel-sections-no-overlap | PASS | sections=3 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | selected-in-clear-map | PASS | xy=(233,122) clearBottom=385 phone=true |
| iPhone Duo Outer | webkit | 466x678 (portrait) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone Duo Outer | webkit | 466x678 (portrait) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone Duo Outer | webkit | 466x678 (portrait) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone Duo Outer | webkit | 466x678 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone Duo Outer | webkit | 466x678 (portrait) | touch-drag-does-not-select | PASS | before=6 after=6 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | search-falvey | PASS | count=2 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | search-maggitti | PASS | count=1 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | map-labels-present | PASS | labels=2 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | search-no-results | PASS | count=0 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | category-library | PASS | count=3 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | route-computed | PASS | Walking route 273 m · ~3 min walk Tolentine Hall → Falvey Memorial Library Clear |
| iPhone Duo Outer | webkit | 466x678 (portrait) | route-steps-visible | PASS |  |
| iPhone Duo Outer | webkit | 466x678 (portrait) | details-collapsed-on-route | PASS |  |
| iPhone Duo Outer | webkit | 466x678 (portrait) | clear-route | PASS |  |
| iPhone Duo Outer | webkit | 466x678 (portrait) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min walk Tolentine Hall → |
| iPhone Duo Outer | webkit | 466x678 (portrait) | panel-scroll | PASS | scroll 0→160 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | sheet-collapse | PASS |  |
| iPhone Duo Outer | webkit | 466x678 (portrait) | sheet-expand | PASS |  |
| iPhone Duo Outer | webkit | 466x678 (portrait) | no-horizontal-overflow | PASS | panel 453/453 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | tap-target-sizes | PASS | bad=0/40 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | controls-reachable-idle | PASS | idle |
| iPhone Duo Outer | webkit | 466x678 (portrait) | controls-reachable-selected | PASS | selected |
| iPhone Duo Outer | webkit | 466x678 (portrait) | details-first-after-select | PASS | first=details |
| iPhone Duo Outer | webkit | 466x678 (portrait) | controls-reachable-route | PASS | route |
| iPhone Duo Outer | webkit | 466x678 (portrait) | random-routes | PASS | ok=5 fail=0 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":139.45052083333334,"w":64,"h":64} |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | load-no-console-errors | PASS |  |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | load-no-failed-requests | PASS |  |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":143.67814127604166,"w":64,"h":64} |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | map-coverage-70 | PASS | uncovered=0.842 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | panel-sections-no-overlap | PASS | sections=3 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | selected-in-clear-map | PASS | xy=(233,107) clearBottom=334 phone=true |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | touch-drag-does-not-select | PASS | before=6 after=6 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | search-falvey | PASS | count=2 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | search-maggitti | PASS | count=1 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | map-labels-present | PASS | labels=2 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | search-no-results | PASS | count=0 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | category-library | PASS | count=3 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | route-computed | PASS | Walking route 273 m · ~3 min walk Tolentine Hall → Falvey Memorial Library Clear |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | route-steps-visible | PASS |  |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | details-collapsed-on-route | PASS |  |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | clear-route | PASS |  |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min walk Tolentine Hall → |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | panel-scroll | PASS | scroll 0→160 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | sheet-collapse | PASS |  |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | sheet-expand | PASS |  |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | no-horizontal-overflow | PASS | panel 453/453 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | tap-target-sizes | PASS | bad=0/40 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | controls-reachable-idle | PASS | idle |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | controls-reachable-selected | PASS | selected |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | details-first-after-select | PASS | first=details |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | controls-reachable-route | PASS | route |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | random-routes | PASS | ok=5 fail=0 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":147.94807942708334,"w":64,"h":64} |
| iPhone Duo Inner | webkit | 951x669 (landscape) | load-no-console-errors | PASS |  |
| iPhone Duo Inner | webkit | 951x669 (landscape) | load-no-failed-requests | PASS |  |
| iPhone Duo Inner | webkit | 951x669 (landscape) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":142.60782877604166,"w":64,"h":64} |
| iPhone Duo Inner | webkit | 951x669 (landscape) | map-coverage-70 | FAIL | uncovered=0.442 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | panel-sections-no-overlap | PASS | sections=3 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | selected-in-clear-map | PASS | xy=(341,311) clearBottom=669 phone=false |
| iPhone Duo Inner | webkit | 951x669 (landscape) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone Duo Inner | webkit | 951x669 (landscape) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone Duo Inner | webkit | 951x669 (landscape) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone Duo Inner | webkit | 951x669 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone Duo Inner | webkit | 951x669 (landscape) | touch-drag-does-not-select | PASS | before=-1 after=-1 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | search-falvey | PASS | count=2 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | search-maggitti | PASS | count=1 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | map-labels-present | PASS | labels=12 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | search-no-results | PASS | count=0 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | category-library | PASS | count=3 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | route-computed | PASS | Walking route 273 m · ~3 min walk Tolentine Hall → Falvey Memorial Library Clear |
| iPhone Duo Inner | webkit | 951x669 (landscape) | route-steps-visible | PASS |  |
| iPhone Duo Inner | webkit | 951x669 (landscape) | details-collapsed-on-route | PASS |  |
| iPhone Duo Inner | webkit | 951x669 (landscape) | clear-route | PASS |  |
| iPhone Duo Inner | webkit | 951x669 (landscape) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min walk Tolentine Hall → |
| iPhone Duo Inner | webkit | 951x669 (landscape) | panel-scroll | PASS | scroll 0→160 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | sheet-collapse | FAIL |  |
| iPhone Duo Inner | webkit | 951x669 (landscape) | sheet-expand | PASS |  |
| iPhone Duo Inner | webkit | 951x669 (landscape) | no-horizontal-overflow | PASS | panel 270/270 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | tap-target-sizes | PASS | bad=0/40 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | controls-reachable-idle | PASS | idle |
| iPhone Duo Inner | webkit | 951x669 (landscape) | controls-reachable-selected | PASS | selected |
| iPhone Duo Inner | webkit | 951x669 (landscape) | details-first-after-select | PASS | first=details |
| iPhone Duo Inner | webkit | 951x669 (landscape) | controls-reachable-route | PASS | route |
| iPhone Duo Inner | webkit | 951x669 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":94.92423502604167,"w":64,"h":64} |
| iPhone Duo Inner | webkit | 669x951 (portrait) | load-no-console-errors | PASS |  |
| iPhone Duo Inner | webkit | 669x951 (portrait) | load-no-failed-requests | PASS |  |
| iPhone Duo Inner | webkit | 669x951 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":131.25113932291666,"w":64,"h":64} |
| iPhone Duo Inner | webkit | 669x951 (portrait) | map-coverage-70 | PASS | uncovered=0.901 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | panel-sections-no-overlap | PASS | sections=3 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | selected-in-clear-map | PASS | xy=(334,172) clearBottom=544 phone=true |
| iPhone Duo Inner | webkit | 669x951 (portrait) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone Duo Inner | webkit | 669x951 (portrait) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone Duo Inner | webkit | 669x951 (portrait) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone Duo Inner | webkit | 669x951 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone Duo Inner | webkit | 669x951 (portrait) | touch-drag-does-not-select | PASS | before=6 after=6 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | search-falvey | PASS | count=2 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | search-maggitti | PASS | count=1 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | map-labels-present | PASS | labels=2 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | search-no-results | PASS | count=0 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | category-library | PASS | count=3 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | route-computed | PASS | Walking route 273 m · ~3 min walk Tolentine Hall → Falvey Memorial Library Clear |
| iPhone Duo Inner | webkit | 669x951 (portrait) | route-steps-visible | PASS |  |
| iPhone Duo Inner | webkit | 669x951 (portrait) | details-collapsed-on-route | PASS |  |
| iPhone Duo Inner | webkit | 669x951 (portrait) | clear-route | PASS |  |
| iPhone Duo Inner | webkit | 669x951 (portrait) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min walk Tolentine Hall → |
| iPhone Duo Inner | webkit | 669x951 (portrait) | panel-scroll | PASS | scroll 0→160 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | sheet-collapse | PASS |  |
| iPhone Duo Inner | webkit | 669x951 (portrait) | sheet-expand | PASS |  |
| iPhone Duo Inner | webkit | 669x951 (portrait) | no-horizontal-overflow | PASS | panel 656/656 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | tap-target-sizes | PASS | bad=0/40 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | controls-reachable-idle | PASS | idle |
| iPhone Duo Inner | webkit | 669x951 (portrait) | controls-reachable-selected | PASS | selected |
| iPhone Duo Inner | webkit | 669x951 (portrait) | details-first-after-select | PASS | first=details |
| iPhone Duo Inner | webkit | 669x951 (portrait) | controls-reachable-route | PASS | route |
| iPhone Duo Inner | webkit | 669x951 (portrait) | random-routes | PASS | ok=5 fail=0 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":147.08723958333334,"w":64,"h":64} |

## Load time & FPS (headless caveat)

| Config | Load ms | FPS est (1s rAF) |
| --- | ---: | ---: |
| chromium desktop-1280x800 1280x800 | 24672 | 2 |
| webkit desktop-1280x800 1280x800 | 34405 | 1 |
| firefox desktop-1280x800 1280x800 | 7082 | 61 |
| chromium desktop-1440x900 1440x900 | 5395 | 61 |
| webkit desktop-1440x900 1440x900 | 12090 | 0 |
| firefox desktop-1440x900 1440x900 | 7687 | 59 |
| chromium desktop-1920x1080 1920x1080 | 7354 | 3 |
| webkit desktop-1920x1080 1920x1080 | 11409 | 0 |
| firefox desktop-1920x1080 1920x1080 | 8767 | 49 |
| webkit iPhone SE 320x568 | 10608 | — |
| webkit iPhone SE 568x320 | 8587 | — |
| webkit iPhone 15 393x659 | 7257 | — |
| webkit iPhone 15 659x393 | 15866 | — |
| webkit iPad (gen 7) 810x1080 | 13113 | — |
| webkit iPad (gen 7) 1080x810 | 9793 | — |
| chromium Pixel 7 412x839 | 6034 | — |
| chromium Pixel 7 839x412 | 5552 | — |
| webkit iPhone Duo Outer 466x678 | 7280 | — |
| webkit iPhone Duo Outer Short 466x590 | 7402 | — |
| webkit iPhone Duo Inner 951x669 | 8834 | — |
| webkit iPhone Duo Inner 669x951 | 10431 | — |

## Touch input method

- **Chromium (Pixel / Android emulation):** CDP `Input.dispatchTouchEvent` for one-finger drag, pinch, and two-finger pan; `page.touchscreen.tap` for taps.
- **WebKit (iPhone / iPad):** dispatched `PointerEvent` for one-finger drag; dispatched `TouchEvent` for pinch and two-finger pan; `page.touchscreen.tap` for taps.

## Bugs found and fixed in this pass

- Phone CSS hid category + From/To/clear in selection and idle states — controls stay visible; details remain first after select.
- Harness no-op gesture checks replaced with real camera/selection/scroll assertions; UI driven via fill/selectOption/click/tap only.
- Falvey / Old Falvey / Picotte descriptions reworded to drop note-like and OpenStreetMap footprint wording; facts kept.
- Phone chrome collapsed into Menu + time chip + peek sheet; map coverage ≥70% asserted on Duo and phone profiles.

## Remaining issues

- Headless software GL FPS/load times are not representative of real GPU devices.
- Real iOS Safari / Chrome Android hardware not exercised — Playwright device descriptors only.
- iPhone Duo viewports are derived estimates from published pixel sizes, not Apple-published CSS points.

## Not tested

- Real physical phones/tablets/laptops (all runs are Playwright headless or headed emulation)
- GPU performance / thermal throttling on device hardware
- iOS Safari / Chrome Android network conditions and Safe Area quirks beyond viewport CSS
- Screen readers / a11y beyond basic roles
- GitHub Pages CDN caching / HTTPS redirect behavior

## Screenshots

- `test_laptop.png` — Chromium 1440×900
- `test_iphone.png` / `final_iphone.png` — iPhone SE portrait right after selecting the church (before orbit/pan)
- `test_ipad.png` — iPad portrait (WebKit)
- `test_android.png` / `final_android.png` — Pixel portrait right after selecting the church
- Earlier rail-centered mobile shots were from capturing after the harness had already orbited/pinched/panned the camera; framing after a fresh select is what these finals show.
