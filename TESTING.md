# Villanova map — cross-device testing

- **Commit tested:** `fee6b8e2dce4bc8a12bdf8327df1133ce59f7e12` (`fee6b8e`)
- **Base URL:** `http://127.0.0.1:8890/interactive-3d-villanova-map/`
- **Tested URL:** `http://127.0.0.1:8890/interactive-3d-villanova-map/?quality=low&date=2026-06-17&time=13:00`
- **Mode:** full
- **Date:** 2026-12-30T22:20:56.694Z
- **Harness:** `scripts/cross_device_test.mjs` (Playwright Chromium / Firefox / WebKit)

## Summary

Checks: **712 passed**, **0 failed** across 21 device/engine configurations.

Headless software rendering FPS/load times are **not representative** of real GPU devices.

## Configurations

| Device | Engine | Viewport | Pass | Fail | Duration s |
| --- | --- | --- | ---: | ---: | ---: |
| desktop-1280x800 | chromium | 1280x800 | 33 | 0 | 15 |
| desktop-1280x800 | webkit | 1280x800 | 33 | 0 | 15 |
| desktop-1280x800 | firefox | 1280x800 | 33 | 0 | 14 |
| desktop-1440x900 | chromium | 1440x900 | 33 | 0 | 16 |
| desktop-1440x900 | webkit | 1440x900 | 33 | 0 | 15 |
| desktop-1440x900 | firefox | 1440x900 | 33 | 0 | 14 |
| desktop-1920x1080 | chromium | 1920x1080 | 33 | 0 | 18 |
| desktop-1920x1080 | webkit | 1920x1080 | 33 | 0 | 17 |
| desktop-1920x1080 | firefox | 1920x1080 | 33 | 0 | 14 |
| iPhone SE | webkit | 320x568 (portrait) | 35 | 0 | 10 |
| iPhone SE | webkit | 568x320 (landscape) | 34 | 0 | 8 |
| iPhone 15 | webkit | 393x659 (portrait) | 35 | 0 | 12 |
| iPhone 15 | webkit | 659x393 (landscape) | 34 | 0 | 11 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | 35 | 0 | 21 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | 34 | 0 | 18 |
| Pixel 7 | chromium | 412x839 (portrait) | 35 | 0 | 9 |
| Pixel 7 | chromium | 839x412 (landscape) | 34 | 0 | 9 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | 35 | 0 | 13 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | 35 | 0 | 14 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | 34 | 0 | 24 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | 35 | 0 | 19 |

## Matrix

| Device | Engine | Viewport | Check | Result | Detail |
| --- | --- | --- | --- | --- | --- |
| desktop-1280x800 | chromium | 1280x800 | load-no-console-errors | PASS |  |
| desktop-1280x800 | chromium | 1280x800 | load-no-failed-requests | PASS |  |
| desktop-1280x800 | chromium | 1280x800 | webgl-nonblank | PASS | {"ok":true,"nonzero":4096,"avg":149.7,"via":"readPixels","w":64,"h":64} |
| desktop-1280x800 | chromium | 1280x800 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1280x800 | chromium | 1280x800 | pan-shift-drag | PASS | viewProj changed |
| desktop-1280x800 | chromium | 1280x800 | zoom-wheel | PASS | viewProj changed |
| desktop-1280x800 | chromium | 1280x800 | drag-does-not-select | PASS | before=-1 after=-1 h2=0 |
| desktop-1280x800 | chromium | 1280x800 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1280x800 | chromium | 1280x800 | panel-sections-no-overlap | PASS | sections=1 |
| desktop-1280x800 | chromium | 1280x800 | selected-in-clear-map | PASS | xy=(479,374) clearRight=908 |
| desktop-1280x800 | chromium | 1280x800 | search-falvey | PASS | count=2 |
| desktop-1280x800 | chromium | 1280x800 | search-maggitti | PASS | count=1 |
| desktop-1280x800 | chromium | 1280x800 | map-labels-present | PASS | labels=18 |
| desktop-1280x800 | chromium | 1280x800 | search-no-results | PASS | count=0 |
| desktop-1280x800 | chromium | 1280x800 | category-library | PASS | kind="Former library" expected="Former library" shown=true count=2 |
| desktop-1280x800 | chromium | 1280x800 | route-section-hidden-without-route | PASS | hidden |
| desktop-1280x800 | chromium | 1280x800 | route-computed | PASS | Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Library Clear |
| desktop-1280x800 | chromium | 1280x800 | route-steps-visible | PASS | steps=15 |
| desktop-1280x800 | chromium | 1280x800 | details-collapsed-on-route | PASS |  |
| desktop-1280x800 | chromium | 1280x800 | clear-route | PASS |  |
| desktop-1280x800 | chromium | 1280x800 | route-from-to-buttons | PASS | Route to here: Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Lib |
| desktop-1280x800 | chromium | 1280x800 | panel-scroll | PASS | wheel 0→160 |
| desktop-1280x800 | chromium | 1280x800 | sheet-collapse | PASS | #drawer-tab |
| desktop-1280x800 | chromium | 1280x800 | sheet-expand | PASS | #drawer-tab |
| desktop-1280x800 | chromium | 1280x800 | controls-reachable-closed | PASS | closed: 1 controls |
| desktop-1280x800 | chromium | 1280x800 | controls-reachable-idle | PASS | idle: 3 controls |
| desktop-1280x800 | chromium | 1280x800 | controls-reachable-selected | PASS | selected: 5 controls |
| desktop-1280x800 | chromium | 1280x800 | details-first-after-select | PASS | first=details |
| desktop-1280x800 | chromium | 1280x800 | controls-reachable-picker | PASS | ask: 5 controls; pick: 5 controls |
| desktop-1280x800 | chromium | 1280x800 | controls-reachable-route | PASS | route: 4 controls |
| desktop-1280x800 | chromium | 1280x800 | tap-target-sizes | PASS | bad=0/45 |
| desktop-1280x800 | chromium | 1280x800 | no-horizontal-overflow | PASS | panel 367/367 scroll 295/295 |
| desktop-1280x800 | chromium | 1280x800 | random-routes | PASS | ok=8 fail=0 |
| desktop-1280x800 | webkit | 1280x800 | load-no-console-errors | PASS |  |
| desktop-1280x800 | webkit | 1280x800 | load-no-failed-requests | PASS |  |
| desktop-1280x800 | webkit | 1280x800 | webgl-nonblank | PASS | {"ok":true,"nonzero":4096,"avg":149.8,"via":"readPixels","w":64,"h":64} |
| desktop-1280x800 | webkit | 1280x800 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1280x800 | webkit | 1280x800 | pan-shift-drag | PASS | viewProj changed |
| desktop-1280x800 | webkit | 1280x800 | zoom-wheel | PASS | viewProj changed |
| desktop-1280x800 | webkit | 1280x800 | drag-does-not-select | PASS | before=-1 after=-1 h2=0 |
| desktop-1280x800 | webkit | 1280x800 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1280x800 | webkit | 1280x800 | panel-sections-no-overlap | PASS | sections=1 |
| desktop-1280x800 | webkit | 1280x800 | selected-in-clear-map | PASS | xy=(479,374) clearRight=908 |
| desktop-1280x800 | webkit | 1280x800 | search-falvey | PASS | count=2 |
| desktop-1280x800 | webkit | 1280x800 | search-maggitti | PASS | count=1 |
| desktop-1280x800 | webkit | 1280x800 | map-labels-present | PASS | labels=18 |
| desktop-1280x800 | webkit | 1280x800 | search-no-results | PASS | count=0 |
| desktop-1280x800 | webkit | 1280x800 | category-library | PASS | kind="Former library" expected="Former library" shown=true count=2 |
| desktop-1280x800 | webkit | 1280x800 | route-section-hidden-without-route | PASS | hidden |
| desktop-1280x800 | webkit | 1280x800 | route-computed | PASS | Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Library Clear |
| desktop-1280x800 | webkit | 1280x800 | route-steps-visible | PASS | steps=15 |
| desktop-1280x800 | webkit | 1280x800 | details-collapsed-on-route | PASS |  |
| desktop-1280x800 | webkit | 1280x800 | clear-route | PASS |  |
| desktop-1280x800 | webkit | 1280x800 | route-from-to-buttons | PASS | Route to here: Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Lib |
| desktop-1280x800 | webkit | 1280x800 | panel-scroll | PASS | wheel 0→3 |
| desktop-1280x800 | webkit | 1280x800 | sheet-collapse | PASS | #drawer-tab |
| desktop-1280x800 | webkit | 1280x800 | sheet-expand | PASS | #drawer-tab |
| desktop-1280x800 | webkit | 1280x800 | controls-reachable-closed | PASS | closed: 1 controls |
| desktop-1280x800 | webkit | 1280x800 | controls-reachable-idle | PASS | idle: 3 controls |
| desktop-1280x800 | webkit | 1280x800 | controls-reachable-selected | PASS | selected: 5 controls |
| desktop-1280x800 | webkit | 1280x800 | details-first-after-select | PASS | first=details |
| desktop-1280x800 | webkit | 1280x800 | controls-reachable-picker | PASS | ask: 5 controls; pick: 5 controls |
| desktop-1280x800 | webkit | 1280x800 | controls-reachable-route | PASS | route: 4 controls |
| desktop-1280x800 | webkit | 1280x800 | tap-target-sizes | PASS | bad=0/45 |
| desktop-1280x800 | webkit | 1280x800 | no-horizontal-overflow | PASS | panel 367/367 scroll 295/295 |
| desktop-1280x800 | webkit | 1280x800 | random-routes | PASS | ok=8 fail=0 |
| desktop-1280x800 | firefox | 1280x800 | load-no-console-errors | PASS |  |
| desktop-1280x800 | firefox | 1280x800 | load-no-failed-requests | PASS |  |
| desktop-1280x800 | firefox | 1280x800 | webgl-nonblank | PASS | {"ok":true,"nonzero":4096,"avg":149.8,"via":"readPixels","w":64,"h":64} |
| desktop-1280x800 | firefox | 1280x800 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1280x800 | firefox | 1280x800 | pan-shift-drag | PASS | viewProj changed |
| desktop-1280x800 | firefox | 1280x800 | zoom-wheel | PASS | viewProj changed |
| desktop-1280x800 | firefox | 1280x800 | drag-does-not-select | PASS | before=-1 after=-1 h2=0 |
| desktop-1280x800 | firefox | 1280x800 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1280x800 | firefox | 1280x800 | panel-sections-no-overlap | PASS | sections=1 |
| desktop-1280x800 | firefox | 1280x800 | selected-in-clear-map | PASS | xy=(479,374) clearRight=908 |
| desktop-1280x800 | firefox | 1280x800 | search-falvey | PASS | count=2 |
| desktop-1280x800 | firefox | 1280x800 | search-maggitti | PASS | count=1 |
| desktop-1280x800 | firefox | 1280x800 | map-labels-present | PASS | labels=18 |
| desktop-1280x800 | firefox | 1280x800 | search-no-results | PASS | count=0 |
| desktop-1280x800 | firefox | 1280x800 | category-library | PASS | kind="Former library" expected="Former library" shown=true count=2 |
| desktop-1280x800 | firefox | 1280x800 | route-section-hidden-without-route | PASS | hidden |
| desktop-1280x800 | firefox | 1280x800 | route-computed | PASS | Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Library Clear |
| desktop-1280x800 | firefox | 1280x800 | route-steps-visible | PASS | steps=15 |
| desktop-1280x800 | firefox | 1280x800 | details-collapsed-on-route | PASS |  |
| desktop-1280x800 | firefox | 1280x800 | clear-route | PASS |  |
| desktop-1280x800 | firefox | 1280x800 | route-from-to-buttons | PASS | Route to here: Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Lib |
| desktop-1280x800 | firefox | 1280x800 | panel-scroll | PASS | wheel 0→160 |
| desktop-1280x800 | firefox | 1280x800 | sheet-collapse | PASS | #drawer-tab |
| desktop-1280x800 | firefox | 1280x800 | sheet-expand | PASS | #drawer-tab |
| desktop-1280x800 | firefox | 1280x800 | controls-reachable-closed | PASS | closed: 1 controls |
| desktop-1280x800 | firefox | 1280x800 | controls-reachable-idle | PASS | idle: 3 controls |
| desktop-1280x800 | firefox | 1280x800 | controls-reachable-selected | PASS | selected: 5 controls |
| desktop-1280x800 | firefox | 1280x800 | details-first-after-select | PASS | first=details |
| desktop-1280x800 | firefox | 1280x800 | controls-reachable-picker | PASS | ask: 5 controls; pick: 5 controls |
| desktop-1280x800 | firefox | 1280x800 | controls-reachable-route | PASS | route: 4 controls |
| desktop-1280x800 | firefox | 1280x800 | tap-target-sizes | PASS | bad=0/45 |
| desktop-1280x800 | firefox | 1280x800 | no-horizontal-overflow | PASS | panel 367/367 scroll 295/295 |
| desktop-1280x800 | firefox | 1280x800 | random-routes | PASS | ok=8 fail=0 |
| desktop-1440x900 | chromium | 1440x900 | load-no-console-errors | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | load-no-failed-requests | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | webgl-nonblank | PASS | {"ok":true,"nonzero":4096,"avg":150.1,"via":"readPixels","w":64,"h":64} |
| desktop-1440x900 | chromium | 1440x900 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1440x900 | chromium | 1440x900 | pan-shift-drag | PASS | viewProj changed |
| desktop-1440x900 | chromium | 1440x900 | zoom-wheel | PASS | viewProj changed |
| desktop-1440x900 | chromium | 1440x900 | drag-does-not-select | PASS | before=-1 after=-1 h2=0 |
| desktop-1440x900 | chromium | 1440x900 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1440x900 | chromium | 1440x900 | panel-sections-no-overlap | PASS | sections=1 |
| desktop-1440x900 | chromium | 1440x900 | selected-in-clear-map | PASS | xy=(539,421) clearRight=1068 |
| desktop-1440x900 | chromium | 1440x900 | search-falvey | PASS | count=2 |
| desktop-1440x900 | chromium | 1440x900 | search-maggitti | PASS | count=1 |
| desktop-1440x900 | chromium | 1440x900 | map-labels-present | PASS | labels=18 |
| desktop-1440x900 | chromium | 1440x900 | search-no-results | PASS | count=0 |
| desktop-1440x900 | chromium | 1440x900 | category-library | PASS | kind="Former library" expected="Former library" shown=true count=2 |
| desktop-1440x900 | chromium | 1440x900 | route-section-hidden-without-route | PASS | hidden |
| desktop-1440x900 | chromium | 1440x900 | route-computed | PASS | Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Library Clear |
| desktop-1440x900 | chromium | 1440x900 | route-steps-visible | PASS | steps=15 |
| desktop-1440x900 | chromium | 1440x900 | details-collapsed-on-route | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | clear-route | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | route-from-to-buttons | PASS | Route to here: Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Lib |
| desktop-1440x900 | chromium | 1440x900 | panel-scroll | PASS | wheel 0→160 |
| desktop-1440x900 | chromium | 1440x900 | sheet-collapse | PASS | #drawer-tab |
| desktop-1440x900 | chromium | 1440x900 | sheet-expand | PASS | #drawer-tab |
| desktop-1440x900 | chromium | 1440x900 | controls-reachable-closed | PASS | closed: 1 controls |
| desktop-1440x900 | chromium | 1440x900 | controls-reachable-idle | PASS | idle: 3 controls |
| desktop-1440x900 | chromium | 1440x900 | controls-reachable-selected | PASS | selected: 5 controls |
| desktop-1440x900 | chromium | 1440x900 | details-first-after-select | PASS | first=details |
| desktop-1440x900 | chromium | 1440x900 | controls-reachable-picker | PASS | ask: 5 controls; pick: 5 controls |
| desktop-1440x900 | chromium | 1440x900 | controls-reachable-route | PASS | route: 4 controls |
| desktop-1440x900 | chromium | 1440x900 | tap-target-sizes | PASS | bad=0/45 |
| desktop-1440x900 | chromium | 1440x900 | no-horizontal-overflow | PASS | panel 367/367 scroll 295/295 |
| desktop-1440x900 | chromium | 1440x900 | random-routes | PASS | ok=8 fail=0 |
| desktop-1440x900 | webkit | 1440x900 | load-no-console-errors | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | load-no-failed-requests | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | webgl-nonblank | PASS | {"ok":true,"nonzero":4096,"avg":150,"via":"readPixels","w":64,"h":64} |
| desktop-1440x900 | webkit | 1440x900 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1440x900 | webkit | 1440x900 | pan-shift-drag | PASS | viewProj changed |
| desktop-1440x900 | webkit | 1440x900 | zoom-wheel | PASS | viewProj changed |
| desktop-1440x900 | webkit | 1440x900 | drag-does-not-select | PASS | before=-1 after=-1 h2=0 |
| desktop-1440x900 | webkit | 1440x900 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1440x900 | webkit | 1440x900 | panel-sections-no-overlap | PASS | sections=1 |
| desktop-1440x900 | webkit | 1440x900 | selected-in-clear-map | PASS | xy=(539,421) clearRight=1068 |
| desktop-1440x900 | webkit | 1440x900 | search-falvey | PASS | count=2 |
| desktop-1440x900 | webkit | 1440x900 | search-maggitti | PASS | count=1 |
| desktop-1440x900 | webkit | 1440x900 | map-labels-present | PASS | labels=18 |
| desktop-1440x900 | webkit | 1440x900 | search-no-results | PASS | count=0 |
| desktop-1440x900 | webkit | 1440x900 | category-library | PASS | kind="Former library" expected="Former library" shown=true count=2 |
| desktop-1440x900 | webkit | 1440x900 | route-section-hidden-without-route | PASS | hidden |
| desktop-1440x900 | webkit | 1440x900 | route-computed | PASS | Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Library Clear |
| desktop-1440x900 | webkit | 1440x900 | route-steps-visible | PASS | steps=15 |
| desktop-1440x900 | webkit | 1440x900 | details-collapsed-on-route | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | clear-route | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | route-from-to-buttons | PASS | Route to here: Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Lib |
| desktop-1440x900 | webkit | 1440x900 | panel-scroll | PASS | wheel 0→49 |
| desktop-1440x900 | webkit | 1440x900 | sheet-collapse | PASS | #drawer-tab |
| desktop-1440x900 | webkit | 1440x900 | sheet-expand | PASS | #drawer-tab |
| desktop-1440x900 | webkit | 1440x900 | controls-reachable-closed | PASS | closed: 1 controls |
| desktop-1440x900 | webkit | 1440x900 | controls-reachable-idle | PASS | idle: 3 controls |
| desktop-1440x900 | webkit | 1440x900 | controls-reachable-selected | PASS | selected: 5 controls |
| desktop-1440x900 | webkit | 1440x900 | details-first-after-select | PASS | first=details |
| desktop-1440x900 | webkit | 1440x900 | controls-reachable-picker | PASS | ask: 5 controls; pick: 5 controls |
| desktop-1440x900 | webkit | 1440x900 | controls-reachable-route | PASS | route: 4 controls |
| desktop-1440x900 | webkit | 1440x900 | tap-target-sizes | PASS | bad=0/45 |
| desktop-1440x900 | webkit | 1440x900 | no-horizontal-overflow | PASS | panel 367/367 scroll 295/295 |
| desktop-1440x900 | webkit | 1440x900 | random-routes | PASS | ok=8 fail=0 |
| desktop-1440x900 | firefox | 1440x900 | load-no-console-errors | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | load-no-failed-requests | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | webgl-nonblank | PASS | {"ok":true,"nonzero":4096,"avg":150,"via":"readPixels","w":64,"h":64} |
| desktop-1440x900 | firefox | 1440x900 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1440x900 | firefox | 1440x900 | pan-shift-drag | PASS | viewProj changed |
| desktop-1440x900 | firefox | 1440x900 | zoom-wheel | PASS | viewProj changed |
| desktop-1440x900 | firefox | 1440x900 | drag-does-not-select | PASS | before=-1 after=-1 h2=0 |
| desktop-1440x900 | firefox | 1440x900 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1440x900 | firefox | 1440x900 | panel-sections-no-overlap | PASS | sections=1 |
| desktop-1440x900 | firefox | 1440x900 | selected-in-clear-map | PASS | xy=(539,421) clearRight=1068 |
| desktop-1440x900 | firefox | 1440x900 | search-falvey | PASS | count=2 |
| desktop-1440x900 | firefox | 1440x900 | search-maggitti | PASS | count=1 |
| desktop-1440x900 | firefox | 1440x900 | map-labels-present | PASS | labels=18 |
| desktop-1440x900 | firefox | 1440x900 | search-no-results | PASS | count=0 |
| desktop-1440x900 | firefox | 1440x900 | category-library | PASS | kind="Former library" expected="Former library" shown=true count=2 |
| desktop-1440x900 | firefox | 1440x900 | route-section-hidden-without-route | PASS | hidden |
| desktop-1440x900 | firefox | 1440x900 | route-computed | PASS | Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Library Clear |
| desktop-1440x900 | firefox | 1440x900 | route-steps-visible | PASS | steps=15 |
| desktop-1440x900 | firefox | 1440x900 | details-collapsed-on-route | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | clear-route | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | route-from-to-buttons | PASS | Route to here: Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Lib |
| desktop-1440x900 | firefox | 1440x900 | panel-scroll | PASS | wheel 0→160 |
| desktop-1440x900 | firefox | 1440x900 | sheet-collapse | PASS | #drawer-tab |
| desktop-1440x900 | firefox | 1440x900 | sheet-expand | PASS | #drawer-tab |
| desktop-1440x900 | firefox | 1440x900 | controls-reachable-closed | PASS | closed: 1 controls |
| desktop-1440x900 | firefox | 1440x900 | controls-reachable-idle | PASS | idle: 3 controls |
| desktop-1440x900 | firefox | 1440x900 | controls-reachable-selected | PASS | selected: 5 controls |
| desktop-1440x900 | firefox | 1440x900 | details-first-after-select | PASS | first=details |
| desktop-1440x900 | firefox | 1440x900 | controls-reachable-picker | PASS | ask: 5 controls; pick: 5 controls |
| desktop-1440x900 | firefox | 1440x900 | controls-reachable-route | PASS | route: 4 controls |
| desktop-1440x900 | firefox | 1440x900 | tap-target-sizes | PASS | bad=0/45 |
| desktop-1440x900 | firefox | 1440x900 | no-horizontal-overflow | PASS | panel 367/367 scroll 295/295 |
| desktop-1440x900 | firefox | 1440x900 | random-routes | PASS | ok=8 fail=0 |
| desktop-1920x1080 | chromium | 1920x1080 | load-no-console-errors | PASS |  |
| desktop-1920x1080 | chromium | 1920x1080 | load-no-failed-requests | PASS |  |
| desktop-1920x1080 | chromium | 1920x1080 | webgl-nonblank | PASS | {"ok":true,"nonzero":4096,"avg":150.9,"via":"readPixels","w":64,"h":64} |
| desktop-1920x1080 | chromium | 1920x1080 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1920x1080 | chromium | 1920x1080 | pan-shift-drag | PASS | viewProj changed |
| desktop-1920x1080 | chromium | 1920x1080 | zoom-wheel | PASS | viewProj changed |
| desktop-1920x1080 | chromium | 1920x1080 | drag-does-not-select | PASS | before=-1 after=-1 h2=0 |
| desktop-1920x1080 | chromium | 1920x1080 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1920x1080 | chromium | 1920x1080 | panel-sections-no-overlap | PASS | sections=1 |
| desktop-1920x1080 | chromium | 1920x1080 | selected-in-clear-map | PASS | xy=(742,505) clearRight=1548 |
| desktop-1920x1080 | chromium | 1920x1080 | search-falvey | PASS | count=2 |
| desktop-1920x1080 | chromium | 1920x1080 | search-maggitti | PASS | count=1 |
| desktop-1920x1080 | chromium | 1920x1080 | map-labels-present | PASS | labels=18 |
| desktop-1920x1080 | chromium | 1920x1080 | search-no-results | PASS | count=0 |
| desktop-1920x1080 | chromium | 1920x1080 | category-library | PASS | kind="Former library" expected="Former library" shown=true count=2 |
| desktop-1920x1080 | chromium | 1920x1080 | route-section-hidden-without-route | PASS | hidden |
| desktop-1920x1080 | chromium | 1920x1080 | route-computed | PASS | Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Library Clear |
| desktop-1920x1080 | chromium | 1920x1080 | route-steps-visible | PASS | steps=15 |
| desktop-1920x1080 | chromium | 1920x1080 | details-collapsed-on-route | PASS |  |
| desktop-1920x1080 | chromium | 1920x1080 | clear-route | PASS |  |
| desktop-1920x1080 | chromium | 1920x1080 | route-from-to-buttons | PASS | Route to here: Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Lib |
| desktop-1920x1080 | chromium | 1920x1080 | panel-scroll | PASS | wheel 0→160 |
| desktop-1920x1080 | chromium | 1920x1080 | sheet-collapse | PASS | #drawer-tab |
| desktop-1920x1080 | chromium | 1920x1080 | sheet-expand | PASS | #drawer-tab |
| desktop-1920x1080 | chromium | 1920x1080 | controls-reachable-closed | PASS | closed: 1 controls |
| desktop-1920x1080 | chromium | 1920x1080 | controls-reachable-idle | PASS | idle: 3 controls |
| desktop-1920x1080 | chromium | 1920x1080 | controls-reachable-selected | PASS | selected: 5 controls |
| desktop-1920x1080 | chromium | 1920x1080 | details-first-after-select | PASS | first=details |
| desktop-1920x1080 | chromium | 1920x1080 | controls-reachable-picker | PASS | ask: 5 controls; pick: 5 controls |
| desktop-1920x1080 | chromium | 1920x1080 | controls-reachable-route | PASS | route: 4 controls |
| desktop-1920x1080 | chromium | 1920x1080 | tap-target-sizes | PASS | bad=0/45 |
| desktop-1920x1080 | chromium | 1920x1080 | no-horizontal-overflow | PASS | panel 367/367 scroll 295/295 |
| desktop-1920x1080 | chromium | 1920x1080 | random-routes | PASS | ok=8 fail=0 |
| desktop-1920x1080 | webkit | 1920x1080 | load-no-console-errors | PASS |  |
| desktop-1920x1080 | webkit | 1920x1080 | load-no-failed-requests | PASS |  |
| desktop-1920x1080 | webkit | 1920x1080 | webgl-nonblank | PASS | {"ok":true,"nonzero":4096,"avg":150.9,"via":"readPixels","w":64,"h":64} |
| desktop-1920x1080 | webkit | 1920x1080 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1920x1080 | webkit | 1920x1080 | pan-shift-drag | PASS | viewProj changed |
| desktop-1920x1080 | webkit | 1920x1080 | zoom-wheel | PASS | viewProj changed |
| desktop-1920x1080 | webkit | 1920x1080 | drag-does-not-select | PASS | before=-1 after=-1 h2=0 |
| desktop-1920x1080 | webkit | 1920x1080 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1920x1080 | webkit | 1920x1080 | panel-sections-no-overlap | PASS | sections=1 |
| desktop-1920x1080 | webkit | 1920x1080 | selected-in-clear-map | PASS | xy=(742,505) clearRight=1548 |
| desktop-1920x1080 | webkit | 1920x1080 | search-falvey | PASS | count=2 |
| desktop-1920x1080 | webkit | 1920x1080 | search-maggitti | PASS | count=1 |
| desktop-1920x1080 | webkit | 1920x1080 | map-labels-present | PASS | labels=18 |
| desktop-1920x1080 | webkit | 1920x1080 | search-no-results | PASS | count=0 |
| desktop-1920x1080 | webkit | 1920x1080 | category-library | PASS | kind="Former library" expected="Former library" shown=true count=2 |
| desktop-1920x1080 | webkit | 1920x1080 | route-section-hidden-without-route | PASS | hidden |
| desktop-1920x1080 | webkit | 1920x1080 | route-computed | PASS | Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Library Clear |
| desktop-1920x1080 | webkit | 1920x1080 | route-steps-visible | PASS | steps=15 |
| desktop-1920x1080 | webkit | 1920x1080 | details-collapsed-on-route | PASS |  |
| desktop-1920x1080 | webkit | 1920x1080 | clear-route | PASS |  |
| desktop-1920x1080 | webkit | 1920x1080 | route-from-to-buttons | PASS | Route to here: Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Lib |
| desktop-1920x1080 | webkit | 1920x1080 | panel-scroll | PASS | wheel 0→73 |
| desktop-1920x1080 | webkit | 1920x1080 | sheet-collapse | PASS | #drawer-tab |
| desktop-1920x1080 | webkit | 1920x1080 | sheet-expand | PASS | #drawer-tab |
| desktop-1920x1080 | webkit | 1920x1080 | controls-reachable-closed | PASS | closed: 1 controls |
| desktop-1920x1080 | webkit | 1920x1080 | controls-reachable-idle | PASS | idle: 3 controls |
| desktop-1920x1080 | webkit | 1920x1080 | controls-reachable-selected | PASS | selected: 5 controls |
| desktop-1920x1080 | webkit | 1920x1080 | details-first-after-select | PASS | first=details |
| desktop-1920x1080 | webkit | 1920x1080 | controls-reachable-picker | PASS | ask: 5 controls; pick: 5 controls |
| desktop-1920x1080 | webkit | 1920x1080 | controls-reachable-route | PASS | route: 4 controls |
| desktop-1920x1080 | webkit | 1920x1080 | tap-target-sizes | PASS | bad=0/45 |
| desktop-1920x1080 | webkit | 1920x1080 | no-horizontal-overflow | PASS | panel 367/367 scroll 295/295 |
| desktop-1920x1080 | webkit | 1920x1080 | random-routes | PASS | ok=8 fail=0 |
| desktop-1920x1080 | firefox | 1920x1080 | load-no-console-errors | PASS |  |
| desktop-1920x1080 | firefox | 1920x1080 | load-no-failed-requests | PASS |  |
| desktop-1920x1080 | firefox | 1920x1080 | webgl-nonblank | PASS | {"ok":true,"nonzero":4096,"avg":150.8,"via":"readPixels","w":64,"h":64} |
| desktop-1920x1080 | firefox | 1920x1080 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1920x1080 | firefox | 1920x1080 | pan-shift-drag | PASS | viewProj changed |
| desktop-1920x1080 | firefox | 1920x1080 | zoom-wheel | PASS | viewProj changed |
| desktop-1920x1080 | firefox | 1920x1080 | drag-does-not-select | PASS | before=-1 after=-1 h2=0 |
| desktop-1920x1080 | firefox | 1920x1080 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1920x1080 | firefox | 1920x1080 | panel-sections-no-overlap | PASS | sections=1 |
| desktop-1920x1080 | firefox | 1920x1080 | selected-in-clear-map | PASS | xy=(742,505) clearRight=1548 |
| desktop-1920x1080 | firefox | 1920x1080 | search-falvey | PASS | count=2 |
| desktop-1920x1080 | firefox | 1920x1080 | search-maggitti | PASS | count=1 |
| desktop-1920x1080 | firefox | 1920x1080 | map-labels-present | PASS | labels=18 |
| desktop-1920x1080 | firefox | 1920x1080 | search-no-results | PASS | count=0 |
| desktop-1920x1080 | firefox | 1920x1080 | category-library | PASS | kind="Former library" expected="Former library" shown=true count=2 |
| desktop-1920x1080 | firefox | 1920x1080 | route-section-hidden-without-route | PASS | hidden |
| desktop-1920x1080 | firefox | 1920x1080 | route-computed | PASS | Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Library Clear |
| desktop-1920x1080 | firefox | 1920x1080 | route-steps-visible | PASS | steps=15 |
| desktop-1920x1080 | firefox | 1920x1080 | details-collapsed-on-route | PASS |  |
| desktop-1920x1080 | firefox | 1920x1080 | clear-route | PASS |  |
| desktop-1920x1080 | firefox | 1920x1080 | route-from-to-buttons | PASS | Route to here: Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Lib |
| desktop-1920x1080 | firefox | 1920x1080 | panel-scroll | PASS | wheel 0→160 |
| desktop-1920x1080 | firefox | 1920x1080 | sheet-collapse | PASS | #drawer-tab |
| desktop-1920x1080 | firefox | 1920x1080 | sheet-expand | PASS | #drawer-tab |
| desktop-1920x1080 | firefox | 1920x1080 | controls-reachable-closed | PASS | closed: 1 controls |
| desktop-1920x1080 | firefox | 1920x1080 | controls-reachable-idle | PASS | idle: 3 controls |
| desktop-1920x1080 | firefox | 1920x1080 | controls-reachable-selected | PASS | selected: 5 controls |
| desktop-1920x1080 | firefox | 1920x1080 | details-first-after-select | PASS | first=details |
| desktop-1920x1080 | firefox | 1920x1080 | controls-reachable-picker | PASS | ask: 5 controls; pick: 5 controls |
| desktop-1920x1080 | firefox | 1920x1080 | controls-reachable-route | PASS | route: 4 controls |
| desktop-1920x1080 | firefox | 1920x1080 | tap-target-sizes | PASS | bad=0/45 |
| desktop-1920x1080 | firefox | 1920x1080 | no-horizontal-overflow | PASS | panel 367/367 scroll 295/295 |
| desktop-1920x1080 | firefox | 1920x1080 | random-routes | PASS | ok=8 fail=0 |
| iPhone SE | webkit | 320x568 (portrait) | load-no-console-errors | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | load-no-failed-requests | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | webgl-nonblank | PASS | {"ok":true,"nonzero":4096,"avg":147.3,"via":"readPixels","w":64,"h":64} |
| iPhone SE | webkit | 320x568 (portrait) | map-coverage-70 | PASS | uncovered=0.851 |
| iPhone SE | webkit | 320x568 (portrait) | panel-sections-no-overlap | PASS | sections=2 |
| iPhone SE | webkit | 320x568 (portrait) | selected-in-clear-map | PASS | xy=(160,103) clearBottom=321 |
| iPhone SE | webkit | 320x568 (portrait) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone SE | webkit | 320x568 (portrait) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone SE | webkit | 320x568 (portrait) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone SE | webkit | 320x568 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone SE | webkit | 320x568 (portrait) | touch-drag-does-not-select | PASS | before=-1 after=-1 |
| iPhone SE | webkit | 320x568 (portrait) | search-falvey | PASS | count=2 |
| iPhone SE | webkit | 320x568 (portrait) | search-maggitti | PASS | count=1 |
| iPhone SE | webkit | 320x568 (portrait) | map-labels-present | PASS | labels=13 |
| iPhone SE | webkit | 320x568 (portrait) | search-no-results | PASS | count=0 |
| iPhone SE | webkit | 320x568 (portrait) | category-library | PASS | kind="Former library" expected="Former library" shown=true count=2 |
| iPhone SE | webkit | 320x568 (portrait) | route-section-hidden-without-route | PASS | hidden |
| iPhone SE | webkit | 320x568 (portrait) | route-computed | PASS | Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Library Clear |
| iPhone SE | webkit | 320x568 (portrait) | route-steps-visible | PASS | steps=15 |
| iPhone SE | webkit | 320x568 (portrait) | details-collapsed-on-route | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | clear-route | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | route-from-to-buttons | PASS | Route to here: Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Lib |
| iPhone SE | webkit | 320x568 (portrait) | panel-scroll | PASS | scrollBy 0→160 |
| iPhone SE | webkit | 320x568 (portrait) | sheet-collapse | PASS | #sheet-toggle |
| iPhone SE | webkit | 320x568 (portrait) | sheet-expand | PASS | #sheet-toggle |
| iPhone SE | webkit | 320x568 (portrait) | controls-reachable-closed | PASS | closed: 2 controls |
| iPhone SE | webkit | 320x568 (portrait) | controls-reachable-idle | PASS | idle: 3 controls |
| iPhone SE | webkit | 320x568 (portrait) | controls-reachable-selected | PASS | selected: 5 controls |
| iPhone SE | webkit | 320x568 (portrait) | details-first-after-select | PASS | first=details |
| iPhone SE | webkit | 320x568 (portrait) | controls-reachable-picker | PASS | ask: 4 controls; pick: 4 controls |
| iPhone SE | webkit | 320x568 (portrait) | controls-reachable-route | PASS | route: 4 controls |
| iPhone SE | webkit | 320x568 (portrait) | tap-target-sizes | PASS | bad=0/46 |
| iPhone SE | webkit | 320x568 (portrait) | no-horizontal-overflow | PASS | panel 307/307 scroll 289/289 |
| iPhone SE | webkit | 320x568 (portrait) | random-routes | PASS | ok=5 fail=0 |
| iPhone SE | webkit | 320x568 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"nonzero":3456,"avg":158.7,"via":"readPixels","w":54,"h":64} |
| iPhone SE | webkit | 568x320 (landscape) | load-no-console-errors | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | load-no-failed-requests | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | webgl-nonblank | PASS | {"ok":true,"nonzero":4096,"avg":150.5,"via":"readPixels","w":64,"h":64} |
| iPhone SE | webkit | 568x320 (landscape) | map-coverage-70 | PASS | uncovered=0.746 |
| iPhone SE | webkit | 568x320 (landscape) | panel-sections-no-overlap | PASS | sections=2 |
| iPhone SE | webkit | 568x320 (landscape) | selected-in-clear-map | PASS | xy=(284,58) clearBottom=178 |
| iPhone SE | webkit | 568x320 (landscape) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone SE | webkit | 568x320 (landscape) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone SE | webkit | 568x320 (landscape) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone SE | webkit | 568x320 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone SE | webkit | 568x320 (landscape) | touch-drag-does-not-select | PASS | before=-1 after=-1 |
| iPhone SE | webkit | 568x320 (landscape) | search-falvey | PASS | count=2 |
| iPhone SE | webkit | 568x320 (landscape) | search-maggitti | PASS | count=1 |
| iPhone SE | webkit | 568x320 (landscape) | map-labels-present | PASS | labels=16 |
| iPhone SE | webkit | 568x320 (landscape) | search-no-results | PASS | count=0 |
| iPhone SE | webkit | 568x320 (landscape) | category-library | PASS | kind="Former library" expected="Former library" shown=true count=2 |
| iPhone SE | webkit | 568x320 (landscape) | route-section-hidden-without-route | PASS | hidden |
| iPhone SE | webkit | 568x320 (landscape) | route-computed | PASS | Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Library Clear |
| iPhone SE | webkit | 568x320 (landscape) | route-steps-visible | PASS | steps=15 |
| iPhone SE | webkit | 568x320 (landscape) | details-collapsed-on-route | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | clear-route | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | route-from-to-buttons | PASS | Route to here: Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Lib |
| iPhone SE | webkit | 568x320 (landscape) | panel-scroll | PASS | scrollBy 0→160 |
| iPhone SE | webkit | 568x320 (landscape) | sheet-collapse | PASS | #sheet-toggle |
| iPhone SE | webkit | 568x320 (landscape) | sheet-expand | PASS | #sheet-toggle |
| iPhone SE | webkit | 568x320 (landscape) | controls-reachable-closed | PASS | closed: 2 controls |
| iPhone SE | webkit | 568x320 (landscape) | controls-reachable-idle | PASS | idle: 3 controls |
| iPhone SE | webkit | 568x320 (landscape) | controls-reachable-selected | PASS | selected: 5 controls |
| iPhone SE | webkit | 568x320 (landscape) | details-first-after-select | PASS | first=details |
| iPhone SE | webkit | 568x320 (landscape) | controls-reachable-picker | PASS | ask: 4 controls; pick: 4 controls |
| iPhone SE | webkit | 568x320 (landscape) | controls-reachable-route | PASS | route: 4 controls |
| iPhone SE | webkit | 568x320 (landscape) | tap-target-sizes | PASS | bad=0/46 |
| iPhone SE | webkit | 568x320 (landscape) | no-horizontal-overflow | PASS | panel 555/555 scroll 537/537 |
| iPhone SE | webkit | 568x320 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"nonzero":1920,"avg":149.1,"via":"readPixels","w":30,"h":64} |
| iPhone 15 | webkit | 393x659 (portrait) | load-no-console-errors | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | load-no-failed-requests | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | webgl-nonblank | PASS | {"ok":true,"nonzero":4096,"avg":146.6,"via":"readPixels","w":64,"h":64} |
| iPhone 15 | webkit | 393x659 (portrait) | map-coverage-70 | PASS | uncovered=0.868 |
| iPhone 15 | webkit | 393x659 (portrait) | panel-sections-no-overlap | PASS | sections=2 |
| iPhone 15 | webkit | 393x659 (portrait) | selected-in-clear-map | PASS | xy=(196,119) clearBottom=374 |
| iPhone 15 | webkit | 393x659 (portrait) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone 15 | webkit | 393x659 (portrait) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone 15 | webkit | 393x659 (portrait) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone 15 | webkit | 393x659 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone 15 | webkit | 393x659 (portrait) | touch-drag-does-not-select | PASS | before=-1 after=-1 |
| iPhone 15 | webkit | 393x659 (portrait) | search-falvey | PASS | count=2 |
| iPhone 15 | webkit | 393x659 (portrait) | search-maggitti | PASS | count=1 |
| iPhone 15 | webkit | 393x659 (portrait) | map-labels-present | PASS | labels=16 |
| iPhone 15 | webkit | 393x659 (portrait) | search-no-results | PASS | count=0 |
| iPhone 15 | webkit | 393x659 (portrait) | category-library | PASS | kind="Former library" expected="Former library" shown=true count=2 |
| iPhone 15 | webkit | 393x659 (portrait) | route-section-hidden-without-route | PASS | hidden |
| iPhone 15 | webkit | 393x659 (portrait) | route-computed | PASS | Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Library Clear |
| iPhone 15 | webkit | 393x659 (portrait) | route-steps-visible | PASS | steps=15 |
| iPhone 15 | webkit | 393x659 (portrait) | details-collapsed-on-route | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | clear-route | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | route-from-to-buttons | PASS | Route to here: Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Lib |
| iPhone 15 | webkit | 393x659 (portrait) | panel-scroll | PASS | scrollBy 0→160 |
| iPhone 15 | webkit | 393x659 (portrait) | sheet-collapse | PASS | #sheet-toggle |
| iPhone 15 | webkit | 393x659 (portrait) | sheet-expand | PASS | #sheet-toggle |
| iPhone 15 | webkit | 393x659 (portrait) | controls-reachable-closed | PASS | closed: 2 controls |
| iPhone 15 | webkit | 393x659 (portrait) | controls-reachable-idle | PASS | idle: 3 controls |
| iPhone 15 | webkit | 393x659 (portrait) | controls-reachable-selected | PASS | selected: 5 controls |
| iPhone 15 | webkit | 393x659 (portrait) | details-first-after-select | PASS | first=details |
| iPhone 15 | webkit | 393x659 (portrait) | controls-reachable-picker | PASS | ask: 4 controls; pick: 4 controls |
| iPhone 15 | webkit | 393x659 (portrait) | controls-reachable-route | PASS | route: 4 controls |
| iPhone 15 | webkit | 393x659 (portrait) | tap-target-sizes | PASS | bad=0/46 |
| iPhone 15 | webkit | 393x659 (portrait) | no-horizontal-overflow | PASS | panel 380/380 scroll 362/362 |
| iPhone 15 | webkit | 393x659 (portrait) | random-routes | PASS | ok=5 fail=0 |
| iPhone 15 | webkit | 393x659 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"nonzero":4096,"avg":151.2,"via":"readPixels","w":64,"h":64} |
| iPhone 15 | webkit | 659x393 (landscape) | load-no-console-errors | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | load-no-failed-requests | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | webgl-nonblank | PASS | {"ok":true,"nonzero":4096,"avg":149.6,"via":"readPixels","w":64,"h":64} |
| iPhone 15 | webkit | 659x393 (landscape) | map-coverage-70 | PASS | uncovered=0.884 |
| iPhone 15 | webkit | 659x393 (landscape) | panel-sections-no-overlap | PASS | sections=2 |
| iPhone 15 | webkit | 659x393 (landscape) | selected-in-clear-map | PASS | xy=(329,71) clearRight=439 |
| iPhone 15 | webkit | 659x393 (landscape) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone 15 | webkit | 659x393 (landscape) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone 15 | webkit | 659x393 (landscape) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone 15 | webkit | 659x393 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone 15 | webkit | 659x393 (landscape) | touch-drag-does-not-select | PASS | before=-1 after=-1 |
| iPhone 15 | webkit | 659x393 (landscape) | search-falvey | PASS | count=2 |
| iPhone 15 | webkit | 659x393 (landscape) | search-maggitti | PASS | count=1 |
| iPhone 15 | webkit | 659x393 (landscape) | map-labels-present | PASS | labels=3 |
| iPhone 15 | webkit | 659x393 (landscape) | search-no-results | PASS | count=0 |
| iPhone 15 | webkit | 659x393 (landscape) | category-library | PASS | kind="Former library" expected="Former library" shown=true count=2 |
| iPhone 15 | webkit | 659x393 (landscape) | route-section-hidden-without-route | PASS | hidden |
| iPhone 15 | webkit | 659x393 (landscape) | route-computed | PASS | Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Library Clear |
| iPhone 15 | webkit | 659x393 (landscape) | route-steps-visible | PASS | steps=15 |
| iPhone 15 | webkit | 659x393 (landscape) | details-collapsed-on-route | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | clear-route | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | route-from-to-buttons | PASS | Route to here: Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Lib |
| iPhone 15 | webkit | 659x393 (landscape) | panel-scroll | PASS | scrollBy 0→160 |
| iPhone 15 | webkit | 659x393 (landscape) | sheet-collapse | PASS | #sheet-toggle |
| iPhone 15 | webkit | 659x393 (landscape) | sheet-expand | PASS | #sheet-toggle |
| iPhone 15 | webkit | 659x393 (landscape) | controls-reachable-closed | PASS | closed: 2 controls |
| iPhone 15 | webkit | 659x393 (landscape) | controls-reachable-idle | PASS | idle: 3 controls |
| iPhone 15 | webkit | 659x393 (landscape) | controls-reachable-selected | PASS | selected: 5 controls |
| iPhone 15 | webkit | 659x393 (landscape) | details-first-after-select | PASS | first=details |
| iPhone 15 | webkit | 659x393 (landscape) | controls-reachable-picker | PASS | ask: 4 controls; pick: 4 controls |
| iPhone 15 | webkit | 659x393 (landscape) | controls-reachable-route | PASS | route: 4 controls |
| iPhone 15 | webkit | 659x393 (landscape) | tap-target-sizes | PASS | bad=0/46 |
| iPhone 15 | webkit | 659x393 (landscape) | no-horizontal-overflow | PASS | panel 209/209 scroll 191/191 |
| iPhone 15 | webkit | 659x393 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"nonzero":2624,"avg":148.3,"via":"readPixels","w":41,"h":64} |
| iPad (gen 7) | webkit | 810x1080 (portrait) | load-no-console-errors | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | load-no-failed-requests | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | webgl-nonblank | PASS | {"ok":true,"nonzero":4096,"avg":151.5,"via":"readPixels","w":64,"h":64} |
| iPad (gen 7) | webkit | 810x1080 (portrait) | map-coverage-70 | PASS | uncovered=0.972 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | panel-sections-no-overlap | PASS | sections=1 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | selected-in-clear-map | PASS | xy=(188,502) clearRight=438 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-one-finger-drag | PASS | viewProj changed |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-pinch-zoom | PASS | viewProj changed |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-two-finger-pan | PASS | viewProj changed |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-drag-does-not-select | PASS | before=-1 after=-1 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | search-falvey | PASS | count=2 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | search-maggitti | PASS | count=1 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | map-labels-present | PASS | labels=18 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | search-no-results | PASS | count=0 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | category-library | PASS | kind="Former library" expected="Former library" shown=true count=2 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | route-section-hidden-without-route | PASS | hidden |
| iPad (gen 7) | webkit | 810x1080 (portrait) | route-computed | PASS | Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Library Clear |
| iPad (gen 7) | webkit | 810x1080 (portrait) | route-steps-visible | PASS | steps=15 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | details-collapsed-on-route | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | clear-route | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | route-from-to-buttons | PASS | Route to here: Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Lib |
| iPad (gen 7) | webkit | 810x1080 (portrait) | panel-scroll | PASS | scrollBy 0→160 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | sheet-collapse | PASS | #drawer-tab |
| iPad (gen 7) | webkit | 810x1080 (portrait) | sheet-expand | PASS | #drawer-tab |
| iPad (gen 7) | webkit | 810x1080 (portrait) | controls-reachable-closed | PASS | closed: 1 controls |
| iPad (gen 7) | webkit | 810x1080 (portrait) | controls-reachable-idle | PASS | idle: 3 controls |
| iPad (gen 7) | webkit | 810x1080 (portrait) | controls-reachable-selected | PASS | selected: 5 controls |
| iPad (gen 7) | webkit | 810x1080 (portrait) | details-first-after-select | PASS | first=details |
| iPad (gen 7) | webkit | 810x1080 (portrait) | controls-reachable-picker | PASS | ask: 5 controls; pick: 5 controls |
| iPad (gen 7) | webkit | 810x1080 (portrait) | controls-reachable-route | PASS | route: 4 controls |
| iPad (gen 7) | webkit | 810x1080 (portrait) | tap-target-sizes | PASS | bad=0/45 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | no-horizontal-overflow | PASS | panel 367/367 scroll 295/295 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | random-routes | PASS | ok=5 fail=0 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"nonzero":4096,"avg":176.8,"via":"readPixels","w":64,"h":64} |
| iPad (gen 7) | webkit | 1080x810 (landscape) | load-no-console-errors | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | load-no-failed-requests | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | webgl-nonblank | PASS | {"ok":true,"nonzero":4096,"avg":149.7,"via":"readPixels","w":64,"h":64} |
| iPad (gen 7) | webkit | 1080x810 (landscape) | map-coverage-70 | PASS | uncovered=0.963 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | panel-sections-no-overlap | PASS | sections=1 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | selected-in-clear-map | PASS | xy=(377,377) clearRight=708 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-one-finger-drag | PASS | viewProj changed |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-pinch-zoom | PASS | viewProj changed |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-two-finger-pan | PASS | viewProj changed |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-drag-does-not-select | PASS | before=-1 after=-1 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | search-falvey | PASS | count=2 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | search-maggitti | PASS | count=1 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | map-labels-present | PASS | labels=18 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | search-no-results | PASS | count=0 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | category-library | PASS | kind="Former library" expected="Former library" shown=true count=2 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | route-section-hidden-without-route | PASS | hidden |
| iPad (gen 7) | webkit | 1080x810 (landscape) | route-computed | PASS | Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Library Clear |
| iPad (gen 7) | webkit | 1080x810 (landscape) | route-steps-visible | PASS | steps=15 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | details-collapsed-on-route | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | clear-route | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | route-from-to-buttons | PASS | Route to here: Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Lib |
| iPad (gen 7) | webkit | 1080x810 (landscape) | panel-scroll | PASS | scrollBy 0→160 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | sheet-collapse | PASS | #drawer-tab |
| iPad (gen 7) | webkit | 1080x810 (landscape) | sheet-expand | PASS | #drawer-tab |
| iPad (gen 7) | webkit | 1080x810 (landscape) | controls-reachable-closed | PASS | closed: 1 controls |
| iPad (gen 7) | webkit | 1080x810 (landscape) | controls-reachable-idle | PASS | idle: 3 controls |
| iPad (gen 7) | webkit | 1080x810 (landscape) | controls-reachable-selected | PASS | selected: 5 controls |
| iPad (gen 7) | webkit | 1080x810 (landscape) | details-first-after-select | PASS | first=details |
| iPad (gen 7) | webkit | 1080x810 (landscape) | controls-reachable-picker | PASS | ask: 5 controls; pick: 5 controls |
| iPad (gen 7) | webkit | 1080x810 (landscape) | controls-reachable-route | PASS | route: 4 controls |
| iPad (gen 7) | webkit | 1080x810 (landscape) | tap-target-sizes | PASS | bad=0/45 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | no-horizontal-overflow | PASS | panel 367/367 scroll 295/295 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"nonzero":4096,"avg":152.3,"via":"readPixels","w":64,"h":64} |
| Pixel 7 | chromium | 412x839 (portrait) | load-no-console-errors | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | load-no-failed-requests | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | webgl-nonblank | PASS | {"ok":true,"nonzero":4096,"avg":149.4,"via":"readPixels","w":64,"h":64} |
| Pixel 7 | chromium | 412x839 (portrait) | map-coverage-70 | PASS | uncovered=0.896 |
| Pixel 7 | chromium | 412x839 (portrait) | panel-sections-no-overlap | PASS | sections=2 |
| Pixel 7 | chromium | 412x839 (portrait) | selected-in-clear-map | PASS | xy=(206,152) clearBottom=532 |
| Pixel 7 | chromium | 412x839 (portrait) | touch-one-finger-drag | PASS | viewProj changed |
| Pixel 7 | chromium | 412x839 (portrait) | touch-pinch-zoom | PASS | viewProj changed |
| Pixel 7 | chromium | 412x839 (portrait) | touch-two-finger-pan | PASS | viewProj changed |
| Pixel 7 | chromium | 412x839 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| Pixel 7 | chromium | 412x839 (portrait) | touch-drag-does-not-select | PASS | before=-1 after=-1 |
| Pixel 7 | chromium | 412x839 (portrait) | search-falvey | PASS | count=2 |
| Pixel 7 | chromium | 412x839 (portrait) | search-maggitti | PASS | count=1 |
| Pixel 7 | chromium | 412x839 (portrait) | map-labels-present | PASS | labels=16 |
| Pixel 7 | chromium | 412x839 (portrait) | search-no-results | PASS | count=0 |
| Pixel 7 | chromium | 412x839 (portrait) | category-library | PASS | kind="Former library" expected="Former library" shown=true count=2 |
| Pixel 7 | chromium | 412x839 (portrait) | route-section-hidden-without-route | PASS | hidden |
| Pixel 7 | chromium | 412x839 (portrait) | route-computed | PASS | Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Library Clear |
| Pixel 7 | chromium | 412x839 (portrait) | route-steps-visible | PASS | steps=15 |
| Pixel 7 | chromium | 412x839 (portrait) | details-collapsed-on-route | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | clear-route | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | route-from-to-buttons | PASS | Route to here: Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Lib |
| Pixel 7 | chromium | 412x839 (portrait) | panel-scroll | PASS | swipe 0→177 |
| Pixel 7 | chromium | 412x839 (portrait) | sheet-collapse | PASS | #sheet-toggle |
| Pixel 7 | chromium | 412x839 (portrait) | sheet-expand | PASS | #sheet-toggle |
| Pixel 7 | chromium | 412x839 (portrait) | controls-reachable-closed | PASS | closed: 2 controls |
| Pixel 7 | chromium | 412x839 (portrait) | controls-reachable-idle | PASS | idle: 3 controls |
| Pixel 7 | chromium | 412x839 (portrait) | controls-reachable-selected | PASS | selected: 5 controls |
| Pixel 7 | chromium | 412x839 (portrait) | details-first-after-select | PASS | first=details |
| Pixel 7 | chromium | 412x839 (portrait) | controls-reachable-picker | PASS | ask: 4 controls; pick: 4 controls |
| Pixel 7 | chromium | 412x839 (portrait) | controls-reachable-route | PASS | route: 4 controls |
| Pixel 7 | chromium | 412x839 (portrait) | tap-target-sizes | PASS | bad=0/46 |
| Pixel 7 | chromium | 412x839 (portrait) | no-horizontal-overflow | PASS | panel 399/399 scroll 381/381 |
| Pixel 7 | chromium | 412x839 (portrait) | random-routes | PASS | ok=5 fail=0 |
| Pixel 7 | chromium | 412x839 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"nonzero":4096,"avg":181.3,"via":"readPixels","w":64,"h":64} |
| Pixel 7 | chromium | 839x412 (landscape) | load-no-console-errors | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | load-no-failed-requests | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | webgl-nonblank | PASS | {"ok":true,"nonzero":4096,"avg":149.8,"via":"readPixels","w":64,"h":64} |
| Pixel 7 | chromium | 839x412 (landscape) | map-coverage-70 | PASS | uncovered=0.892 |
| Pixel 7 | chromium | 839x412 (landscape) | panel-sections-no-overlap | PASS | sections=2 |
| Pixel 7 | chromium | 839x412 (landscape) | selected-in-clear-map | PASS | xy=(419,74) clearRight=561 |
| Pixel 7 | chromium | 839x412 (landscape) | touch-one-finger-drag | PASS | viewProj changed |
| Pixel 7 | chromium | 839x412 (landscape) | touch-pinch-zoom | PASS | viewProj changed |
| Pixel 7 | chromium | 839x412 (landscape) | touch-two-finger-pan | PASS | viewProj changed |
| Pixel 7 | chromium | 839x412 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| Pixel 7 | chromium | 839x412 (landscape) | touch-drag-does-not-select | PASS | before=-1 after=-1 |
| Pixel 7 | chromium | 839x412 (landscape) | search-falvey | PASS | count=2 |
| Pixel 7 | chromium | 839x412 (landscape) | search-maggitti | PASS | count=1 |
| Pixel 7 | chromium | 839x412 (landscape) | map-labels-present | PASS | labels=3 |
| Pixel 7 | chromium | 839x412 (landscape) | search-no-results | PASS | count=0 |
| Pixel 7 | chromium | 839x412 (landscape) | category-library | PASS | kind="Former library" expected="Former library" shown=true count=2 |
| Pixel 7 | chromium | 839x412 (landscape) | route-section-hidden-without-route | PASS | hidden |
| Pixel 7 | chromium | 839x412 (landscape) | route-computed | PASS | Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Library Clear |
| Pixel 7 | chromium | 839x412 (landscape) | route-steps-visible | PASS | steps=15 |
| Pixel 7 | chromium | 839x412 (landscape) | details-collapsed-on-route | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | clear-route | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | route-from-to-buttons | PASS | Route to here: Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Lib |
| Pixel 7 | chromium | 839x412 (landscape) | panel-scroll | PASS | swipe 0→167 |
| Pixel 7 | chromium | 839x412 (landscape) | sheet-collapse | PASS | #sheet-toggle |
| Pixel 7 | chromium | 839x412 (landscape) | sheet-expand | PASS | #sheet-toggle |
| Pixel 7 | chromium | 839x412 (landscape) | controls-reachable-closed | PASS | closed: 2 controls |
| Pixel 7 | chromium | 839x412 (landscape) | controls-reachable-idle | PASS | idle: 3 controls |
| Pixel 7 | chromium | 839x412 (landscape) | controls-reachable-selected | PASS | selected: 5 controls |
| Pixel 7 | chromium | 839x412 (landscape) | details-first-after-select | PASS | first=details |
| Pixel 7 | chromium | 839x412 (landscape) | controls-reachable-picker | PASS | ask: 4 controls; pick: 4 controls |
| Pixel 7 | chromium | 839x412 (landscape) | controls-reachable-route | PASS | route: 4 controls |
| Pixel 7 | chromium | 839x412 (landscape) | tap-target-sizes | PASS | bad=0/46 |
| Pixel 7 | chromium | 839x412 (landscape) | no-horizontal-overflow | PASS | panel 266/266 scroll 249/249 |
| Pixel 7 | chromium | 839x412 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"nonzero":4096,"avg":148.3,"via":"readPixels","w":64,"h":64} |
| iPhone Duo Outer | webkit | 466x678 (portrait) | load-no-console-errors | PASS |  |
| iPhone Duo Outer | webkit | 466x678 (portrait) | load-no-failed-requests | PASS |  |
| iPhone Duo Outer | webkit | 466x678 (portrait) | webgl-nonblank | PASS | {"ok":true,"nonzero":4096,"avg":147,"via":"readPixels","w":64,"h":64} |
| iPhone Duo Outer | webkit | 466x678 (portrait) | map-coverage-70 | PASS | uncovered=0.873 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | panel-sections-no-overlap | PASS | sections=2 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | selected-in-clear-map | PASS | xy=(233,122) clearBottom=385 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone Duo Outer | webkit | 466x678 (portrait) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone Duo Outer | webkit | 466x678 (portrait) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone Duo Outer | webkit | 466x678 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone Duo Outer | webkit | 466x678 (portrait) | touch-drag-does-not-select | PASS | before=-1 after=-1 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | search-falvey | PASS | count=2 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | search-maggitti | PASS | count=1 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | map-labels-present | PASS | labels=18 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | search-no-results | PASS | count=0 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | category-library | PASS | kind="Former library" expected="Former library" shown=true count=2 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | route-section-hidden-without-route | PASS | hidden |
| iPhone Duo Outer | webkit | 466x678 (portrait) | route-computed | PASS | Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Library Clear |
| iPhone Duo Outer | webkit | 466x678 (portrait) | route-steps-visible | PASS | steps=15 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | details-collapsed-on-route | PASS |  |
| iPhone Duo Outer | webkit | 466x678 (portrait) | clear-route | PASS |  |
| iPhone Duo Outer | webkit | 466x678 (portrait) | route-from-to-buttons | PASS | Route to here: Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Lib |
| iPhone Duo Outer | webkit | 466x678 (portrait) | panel-scroll | PASS | scrollBy 0→160 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | sheet-collapse | PASS | #sheet-toggle |
| iPhone Duo Outer | webkit | 466x678 (portrait) | sheet-expand | PASS | #sheet-toggle |
| iPhone Duo Outer | webkit | 466x678 (portrait) | controls-reachable-closed | PASS | closed: 2 controls |
| iPhone Duo Outer | webkit | 466x678 (portrait) | controls-reachable-idle | PASS | idle: 3 controls |
| iPhone Duo Outer | webkit | 466x678 (portrait) | controls-reachable-selected | PASS | selected: 5 controls |
| iPhone Duo Outer | webkit | 466x678 (portrait) | details-first-after-select | PASS | first=details |
| iPhone Duo Outer | webkit | 466x678 (portrait) | controls-reachable-picker | PASS | ask: 4 controls; pick: 4 controls |
| iPhone Duo Outer | webkit | 466x678 (portrait) | controls-reachable-route | PASS | route: 4 controls |
| iPhone Duo Outer | webkit | 466x678 (portrait) | tap-target-sizes | PASS | bad=0/46 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | no-horizontal-overflow | PASS | panel 453/453 scroll 435/435 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | random-routes | PASS | ok=5 fail=0 |
| iPhone Duo Outer | webkit | 466x678 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"nonzero":4096,"avg":173.8,"via":"readPixels","w":64,"h":64} |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | load-no-console-errors | PASS |  |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | load-no-failed-requests | PASS |  |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | webgl-nonblank | PASS | {"ok":true,"nonzero":4096,"avg":147.1,"via":"readPixels","w":64,"h":64} |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | map-coverage-70 | PASS | uncovered=0.854 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | panel-sections-no-overlap | PASS | sections=2 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | selected-in-clear-map | PASS | xy=(233,107) clearBottom=334 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | touch-drag-does-not-select | PASS | before=-1 after=-1 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | search-falvey | PASS | count=2 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | search-maggitti | PASS | count=1 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | map-labels-present | PASS | labels=17 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | search-no-results | PASS | count=0 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | category-library | PASS | kind="Former library" expected="Former library" shown=true count=2 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | route-section-hidden-without-route | PASS | hidden |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | route-computed | PASS | Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Library Clear |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | route-steps-visible | PASS | steps=15 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | details-collapsed-on-route | PASS |  |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | clear-route | PASS |  |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | route-from-to-buttons | PASS | Route to here: Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Lib |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | panel-scroll | PASS | scrollBy 0→160 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | sheet-collapse | PASS | #sheet-toggle |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | sheet-expand | PASS | #sheet-toggle |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | controls-reachable-closed | PASS | closed: 2 controls |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | controls-reachable-idle | PASS | idle: 3 controls |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | controls-reachable-selected | PASS | selected: 5 controls |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | details-first-after-select | PASS | first=details |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | controls-reachable-picker | PASS | ask: 4 controls; pick: 4 controls |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | controls-reachable-route | PASS | route: 4 controls |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | tap-target-sizes | PASS | bad=0/46 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | no-horizontal-overflow | PASS | panel 453/453 scroll 435/435 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | random-routes | PASS | ok=5 fail=0 |
| iPhone Duo Outer Short | webkit | 466x590 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"nonzero":4096,"avg":180.8,"via":"readPixels","w":64,"h":64} |
| iPhone Duo Inner | webkit | 951x669 (landscape) | load-no-console-errors | PASS |  |
| iPhone Duo Inner | webkit | 951x669 (landscape) | load-no-failed-requests | PASS |  |
| iPhone Duo Inner | webkit | 951x669 (landscape) | webgl-nonblank | PASS | {"ok":true,"nonzero":4096,"avg":146.4,"via":"readPixels","w":64,"h":64} |
| iPhone Duo Inner | webkit | 951x669 (landscape) | map-coverage-70 | PASS | uncovered=0.954 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | panel-sections-no-overlap | PASS | sections=1 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | selected-in-clear-map | PASS | xy=(341,311) clearRight=579 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone Duo Inner | webkit | 951x669 (landscape) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone Duo Inner | webkit | 951x669 (landscape) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone Duo Inner | webkit | 951x669 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone Duo Inner | webkit | 951x669 (landscape) | touch-drag-does-not-select | PASS | before=-1 after=-1 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | search-falvey | PASS | count=2 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | search-maggitti | PASS | count=1 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | map-labels-present | PASS | labels=18 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | search-no-results | PASS | count=0 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | category-library | PASS | kind="Former library" expected="Former library" shown=true count=2 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | route-section-hidden-without-route | PASS | hidden |
| iPhone Duo Inner | webkit | 951x669 (landscape) | route-computed | PASS | Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Library Clear |
| iPhone Duo Inner | webkit | 951x669 (landscape) | route-steps-visible | PASS | steps=15 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | details-collapsed-on-route | PASS |  |
| iPhone Duo Inner | webkit | 951x669 (landscape) | clear-route | PASS |  |
| iPhone Duo Inner | webkit | 951x669 (landscape) | route-from-to-buttons | PASS | Route to here: Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Lib |
| iPhone Duo Inner | webkit | 951x669 (landscape) | panel-scroll | PASS | scrollBy 0→160 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | sheet-collapse | PASS | #drawer-tab |
| iPhone Duo Inner | webkit | 951x669 (landscape) | sheet-expand | PASS | #drawer-tab |
| iPhone Duo Inner | webkit | 951x669 (landscape) | controls-reachable-closed | PASS | closed: 1 controls |
| iPhone Duo Inner | webkit | 951x669 (landscape) | controls-reachable-idle | PASS | idle: 3 controls |
| iPhone Duo Inner | webkit | 951x669 (landscape) | controls-reachable-selected | PASS | selected: 5 controls |
| iPhone Duo Inner | webkit | 951x669 (landscape) | details-first-after-select | PASS | first=details |
| iPhone Duo Inner | webkit | 951x669 (landscape) | controls-reachable-picker | PASS | ask: 5 controls; pick: 5 controls |
| iPhone Duo Inner | webkit | 951x669 (landscape) | controls-reachable-route | PASS | route: 4 controls |
| iPhone Duo Inner | webkit | 951x669 (landscape) | tap-target-sizes | PASS | bad=0/45 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | no-horizontal-overflow | PASS | panel 367/367 scroll 295/295 |
| iPhone Duo Inner | webkit | 951x669 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"nonzero":4096,"avg":152.7,"via":"readPixels","w":64,"h":64} |
| iPhone Duo Inner | webkit | 669x951 (portrait) | load-no-console-errors | PASS |  |
| iPhone Duo Inner | webkit | 669x951 (portrait) | load-no-failed-requests | PASS |  |
| iPhone Duo Inner | webkit | 669x951 (portrait) | webgl-nonblank | PASS | {"ok":true,"nonzero":4096,"avg":150.3,"via":"readPixels","w":64,"h":64} |
| iPhone Duo Inner | webkit | 669x951 (portrait) | map-coverage-70 | PASS | uncovered=0.906 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | panel-sections-no-overlap | PASS | sections=2 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | selected-in-clear-map | PASS | xy=(334,172) clearBottom=645 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone Duo Inner | webkit | 669x951 (portrait) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone Duo Inner | webkit | 669x951 (portrait) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone Duo Inner | webkit | 669x951 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone Duo Inner | webkit | 669x951 (portrait) | touch-drag-does-not-select | PASS | before=-1 after=-1 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | search-falvey | PASS | count=2 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | search-maggitti | PASS | count=1 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | map-labels-present | PASS | labels=18 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | search-no-results | PASS | count=0 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | category-library | PASS | kind="Former library" expected="Former library" shown=true count=2 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | route-section-hidden-without-route | PASS | hidden |
| iPhone Duo Inner | webkit | 669x951 (portrait) | route-computed | PASS | Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Library Clear |
| iPhone Duo Inner | webkit | 669x951 (portrait) | route-steps-visible | PASS | steps=15 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | details-collapsed-on-route | PASS |  |
| iPhone Duo Inner | webkit | 669x951 (portrait) | clear-route | PASS |  |
| iPhone Duo Inner | webkit | 669x951 (portrait) | route-from-to-buttons | PASS | Route to here: Walking route 552 m · ~7 min walk Tolentine Hall → Falvey Memorial Lib |
| iPhone Duo Inner | webkit | 669x951 (portrait) | panel-scroll | PASS | scrollBy 0→160 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | sheet-collapse | PASS | #sheet-toggle |
| iPhone Duo Inner | webkit | 669x951 (portrait) | sheet-expand | PASS | #sheet-toggle |
| iPhone Duo Inner | webkit | 669x951 (portrait) | controls-reachable-closed | PASS | closed: 2 controls |
| iPhone Duo Inner | webkit | 669x951 (portrait) | controls-reachable-idle | PASS | idle: 3 controls |
| iPhone Duo Inner | webkit | 669x951 (portrait) | controls-reachable-selected | PASS | selected: 5 controls |
| iPhone Duo Inner | webkit | 669x951 (portrait) | details-first-after-select | PASS | first=details |
| iPhone Duo Inner | webkit | 669x951 (portrait) | controls-reachable-picker | PASS | ask: 4 controls; pick: 4 controls |
| iPhone Duo Inner | webkit | 669x951 (portrait) | controls-reachable-route | PASS | route: 4 controls |
| iPhone Duo Inner | webkit | 669x951 (portrait) | tap-target-sizes | PASS | bad=0/46 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | no-horizontal-overflow | PASS | panel 656/656 scroll 638/638 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | random-routes | PASS | ok=5 fail=0 |
| iPhone Duo Inner | webkit | 669x951 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"nonzero":4096,"avg":172.5,"via":"readPixels","w":64,"h":64} |

## Load time & FPS (headless caveat)

| Config | Load ms | FPS est (1s rAF) |
| --- | ---: | ---: |
| chromium desktop-1280x800 1280x800 | 1380 | 60 |
| webkit desktop-1280x800 1280x800 | 1659 | 60 |
| firefox desktop-1280x800 1280x800 | 1762 | 60 |
| chromium desktop-1440x900 1440x900 | 1397 | 60 |
| webkit desktop-1440x900 1440x900 | 1684 | 62 |
| firefox desktop-1440x900 1440x900 | 1739 | 60 |
| chromium desktop-1920x1080 1920x1080 | 1469 | 60 |
| webkit desktop-1920x1080 1920x1080 | 1745 | 54 |
| firefox desktop-1920x1080 1920x1080 | 1736 | 60 |
| webkit iPhone SE 320x568 | 1701 | — |
| webkit iPhone SE 568x320 | 1715 | — |
| webkit iPhone 15 393x659 | 1741 | — |
| webkit iPhone 15 659x393 | 1723 | — |
| webkit iPad (gen 7) 810x1080 | 1877 | — |
| webkit iPad (gen 7) 1080x810 | 1799 | — |
| chromium Pixel 7 412x839 | 1337 | — |
| chromium Pixel 7 839x412 | 1734 | — |
| webkit iPhone Duo Outer 466x678 | 1795 | — |
| webkit iPhone Duo Outer Short 466x590 | 1766 | — |
| webkit iPhone Duo Inner 951x669 | 1910 | — |
| webkit iPhone Duo Inner 669x951 | 2130 | — |

## Touch input method

- **Chromium (Pixel / Android emulation):** CDP `Input.dispatchTouchEvent` with explicit timestamps for taps, one-finger drag, pinch, two-finger pan and panel scrolling.
- **WebKit (iPhone / iPad / Duo):** dispatched `PointerEvent`s for scene taps and one-finger drag; dispatched `PointerEvent`s plus `TouchEvent`s for pinch and two-finger pan, which the app reads from touch events. Panel scrolling sets `scrollTop` on a user-scrollable container.
- **UI controls:** `page.touchscreen.tap` on touch configs and `page.mouse.click` on desktop, at a point where the control is the topmost element. The random-route sample drives the same controls with DOM events.

## Harness updates in this pass

- Category check searches "Library", opens Falvey Memorial Library and compares `#detail-kind` with `data/building_info.json`.
- Route checks use Route from here / Route to here → Pick a building → search → result, and clear with `#route-clear`.
- The panel is opened through `#drawer-tab` or `#sheet-toggle`; reachability covers the controls of each state.
- Mouse orbit uses right-drag; two-finger pan uses several moves; scene taps must select a building.
- Each configuration runs under a watchdog and always closes its browser.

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
- Live Open-Meteo / NWS responses (stubbed with a fixed clear reading; fallbacks are covered by `scripts/drawer_test.mjs`)
- Render tiers other than `low` (set `QUALITY=auto` to use the app's own choice)

## Screenshots

- `test_laptop.png` — Chromium 1440×900
- `test_iphone.png` / `final_iphone.png` — iPhone SE portrait right after selecting the church (before orbit/pan)
- `test_ipad.png` — iPad portrait (WebKit)
- `test_android.png` / `final_android.png` — Pixel portrait right after selecting the church
- `polish_duo_*.png` — iPhone Duo profiles at first load
