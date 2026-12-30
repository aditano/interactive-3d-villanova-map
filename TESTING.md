# Villanova map — cross-device testing

- **Commit tested:** `02e28716ff899fe2f7fb26364673dd2d742b71ef` (`02e2871`)
- **Base URL:** `http://127.0.0.1:8790/interactive-3d-villanova-map/`
- **Date:** 2026-12-30T01:42:11.199Z
- **Harness:** `scripts/cross_device_test.mjs` (Playwright Chromium / Firefox / WebKit)

## Summary

Checks: **301 passed**, **22 failed** across 11 device/engine configurations.

Headless software rendering FPS/load times are **not representative** of real GPU devices.

## Matrix

| Device | Engine | Viewport | Check | Result | Detail |
| --- | --- | --- | --- | --- | --- |
| desktop-1440x900 | chromium | 1440x900 | load-no-console-errors | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | load-no-failed-requests | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":51.36669921875,"w":64,"h":64} |
| desktop-1440x900 | chromium | 1440x900 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1440x900 | chromium | 1440x900 | pan-shift-drag | PASS | viewProj changed |
| desktop-1440x900 | chromium | 1440x900 | zoom-wheel | PASS | viewProj changed |
| desktop-1440x900 | chromium | 1440x900 | drag-does-not-select | PASS | before=86 after=86 h2=1 |
| desktop-1440x900 | chromium | 1440x900 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1440x900 | chromium | 1440x900 | panel-sections-no-overlap | PASS | sections=3 |
| desktop-1440x900 | chromium | 1440x900 | selected-in-clear-map | PASS | xy=(561,438) clearBottom=850 phone=false |
| desktop-1440x900 | chromium | 1440x900 | search-falvey | PASS | count=2 |
| desktop-1440x900 | chromium | 1440x900 | search-maggitti | PASS | count=1 |
| desktop-1440x900 | chromium | 1440x900 | map-labels-present | PASS | labels=17 |
| desktop-1440x900 | chromium | 1440x900 | search-no-results | PASS | count=0 |
| desktop-1440x900 | chromium | 1440x900 | category-library | PASS | count=3 |
| desktop-1440x900 | chromium | 1440x900 | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continu |
| desktop-1440x900 | chromium | 1440x900 | route-steps-visible | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | details-collapsed-on-route | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | clear-route | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and contin |
| desktop-1440x900 | chromium | 1440x900 | panel-scroll | PASS | scroll 0→5 |
| desktop-1440x900 | chromium | 1440x900 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1440x900 | chromium | 1440x900 | controls-reachable-idle | PASS | idle |
| desktop-1440x900 | chromium | 1440x900 | controls-reachable-selected | PASS | selected |
| desktop-1440x900 | chromium | 1440x900 | details-first-after-select | PASS | first=details |
| desktop-1440x900 | chromium | 1440x900 | controls-reachable-route | PASS | route |
| desktop-1440x900 | chromium | 1440x900 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1440x900 | chromium | 1440x900 | tap-target-sizes | PASS | bad=0/39 |
| desktop-1440x900 | chromium | 1440x900 | random-routes | PASS | ok=3 fail=0 |
| desktop-1440x900 | webkit | 1440x900 | load-no-console-errors | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | load-no-failed-requests | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":48.363525390625,"w":64,"h":64} |
| desktop-1440x900 | webkit | 1440x900 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1440x900 | webkit | 1440x900 | pan-shift-drag | PASS | viewProj changed |
| desktop-1440x900 | webkit | 1440x900 | zoom-wheel | FAIL | viewProj unchanged |
| desktop-1440x900 | webkit | 1440x900 | drag-does-not-select | PASS | before=86 after=86 h2=1 |
| desktop-1440x900 | webkit | 1440x900 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1440x900 | webkit | 1440x900 | panel-sections-no-overlap | PASS | sections=3 |
| desktop-1440x900 | webkit | 1440x900 | selected-in-clear-map | PASS | xy=(561,438) clearBottom=850 phone=false |
| desktop-1440x900 | webkit | 1440x900 | search-falvey | PASS | count=2 |
| desktop-1440x900 | webkit | 1440x900 | search-maggitti | PASS | count=1 |
| desktop-1440x900 | webkit | 1440x900 | map-labels-present | PASS | labels=17 |
| desktop-1440x900 | webkit | 1440x900 | search-no-results | PASS | count=0 |
| desktop-1440x900 | webkit | 1440x900 | category-library | PASS | count=3 |
| desktop-1440x900 | webkit | 1440x900 | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continue |
| desktop-1440x900 | webkit | 1440x900 | route-steps-visible | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | details-collapsed-on-route | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | clear-route | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and continu |
| desktop-1440x900 | webkit | 1440x900 | panel-scroll | PASS | scroll 0→22 |
| desktop-1440x900 | webkit | 1440x900 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1440x900 | webkit | 1440x900 | controls-reachable-idle | PASS | idle |
| desktop-1440x900 | webkit | 1440x900 | controls-reachable-selected | PASS | selected |
| desktop-1440x900 | webkit | 1440x900 | details-first-after-select | PASS | first=details |
| desktop-1440x900 | webkit | 1440x900 | controls-reachable-route | PASS | route |
| desktop-1440x900 | webkit | 1440x900 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1440x900 | webkit | 1440x900 | tap-target-sizes | PASS | bad=0/39 |
| desktop-1440x900 | webkit | 1440x900 | random-routes | PASS | ok=3 fail=0 |
| desktop-1440x900 | firefox | 1440x900 | load-no-console-errors | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | load-no-failed-requests | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":51.94189453125,"w":64,"h":64} |
| desktop-1440x900 | firefox | 1440x900 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1440x900 | firefox | 1440x900 | pan-shift-drag | PASS | viewProj changed |
| desktop-1440x900 | firefox | 1440x900 | zoom-wheel | FAIL | viewProj unchanged |
| desktop-1440x900 | firefox | 1440x900 | drag-does-not-select | PASS | before=86 after=86 h2=1 |
| desktop-1440x900 | firefox | 1440x900 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1440x900 | firefox | 1440x900 | panel-sections-no-overlap | PASS | sections=3 |
| desktop-1440x900 | firefox | 1440x900 | selected-in-clear-map | PASS | xy=(562,439) clearBottom=850 phone=false |
| desktop-1440x900 | firefox | 1440x900 | search-falvey | PASS | count=2 |
| desktop-1440x900 | firefox | 1440x900 | search-maggitti | PASS | count=1 |
| desktop-1440x900 | firefox | 1440x900 | map-labels-present | PASS | labels=17 |
| desktop-1440x900 | firefox | 1440x900 | search-no-results | PASS | count=0 |
| desktop-1440x900 | firefox | 1440x900 | category-library | PASS | count=3 |
| desktop-1440x900 | firefox | 1440x900 | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continu |
| desktop-1440x900 | firefox | 1440x900 | route-steps-visible | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | details-collapsed-on-route | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | clear-route | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and contin |
| desktop-1440x900 | firefox | 1440x900 | panel-scroll | PASS | scroll 0→1 |
| desktop-1440x900 | firefox | 1440x900 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1440x900 | firefox | 1440x900 | controls-reachable-idle | PASS | idle |
| desktop-1440x900 | firefox | 1440x900 | controls-reachable-selected | PASS | selected |
| desktop-1440x900 | firefox | 1440x900 | details-first-after-select | PASS | first=details |
| desktop-1440x900 | firefox | 1440x900 | controls-reachable-route | PASS | route |
| desktop-1440x900 | firefox | 1440x900 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1440x900 | firefox | 1440x900 | tap-target-sizes | PASS | bad=0/39 |
| desktop-1440x900 | firefox | 1440x900 | random-routes | PASS | ok=3 fail=0 |
| iPhone SE | webkit | 320x568 (portrait) | load-no-console-errors | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | load-no-failed-requests | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":48.190348307291664,"w":64,"h":64} |
| iPhone SE | webkit | 320x568 (portrait) | panel-sections-no-overlap | PASS | sections=3 |
| iPhone SE | webkit | 320x568 (portrait) | selected-in-clear-map | PASS | xy=(159,150) clearBottom=296 phone=true |
| iPhone SE | webkit | 320x568 (portrait) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone SE | webkit | 320x568 (portrait) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone SE | webkit | 320x568 (portrait) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone SE | webkit | 320x568 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone SE | webkit | 320x568 (portrait) | touch-drag-does-not-select | PASS | before=86 after=86 |
| iPhone SE | webkit | 320x568 (portrait) | search-falvey | PASS | count=2 |
| iPhone SE | webkit | 320x568 (portrait) | search-maggitti | PASS | count=1 |
| iPhone SE | webkit | 320x568 (portrait) | map-labels-present | PASS | labels=4 |
| iPhone SE | webkit | 320x568 (portrait) | search-no-results | PASS | count=0 |
| iPhone SE | webkit | 320x568 (portrait) | category-library | PASS | count=3 |
| iPhone SE | webkit | 320x568 (portrait) | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continue |
| iPhone SE | webkit | 320x568 (portrait) | route-steps-visible | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | details-collapsed-on-route | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | clear-route | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and continu |
| iPhone SE | webkit | 320x568 (portrait) | panel-scroll-collapse | FAIL | mouse.wheel: Mouse wheel is not supported in mobile WebKit |
| iPhone SE | webkit | 320x568 (portrait) | no-horizontal-overflow | PASS | panel 286/286 |
| iPhone SE | webkit | 320x568 (portrait) | tap-target-sizes | PASS | bad=0/40 |
| iPhone SE | webkit | 320x568 (portrait) | controls-reachable-idle | PASS | idle |
| iPhone SE | webkit | 320x568 (portrait) | controls-reachable-selected | PASS | selected |
| iPhone SE | webkit | 320x568 (portrait) | details-first-after-select | PASS | first=details |
| iPhone SE | webkit | 320x568 (portrait) | controls-reachable-route | PASS | route |
| iPhone SE | webkit | 320x568 (portrait) | random-routes | PASS | ok=5 fail=0 |
| iPhone SE | webkit | 320x568 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":48.503336588541664,"w":64,"h":64} |
| iPhone SE | webkit | 568x320 (landscape) | load-no-console-errors | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | load-no-failed-requests | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":48.699137369791664,"w":64,"h":64} |
| iPhone SE | webkit | 568x320 (landscape) | panel-sections-no-overlap | PASS | sections=3 |
| iPhone SE | webkit | 568x320 (landscape) | selected-in-clear-map | PASS | xy=(283,62) clearBottom=140 phone=true |
| iPhone SE | webkit | 568x320 (landscape) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone SE | webkit | 568x320 (landscape) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone SE | webkit | 568x320 (landscape) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone SE | webkit | 568x320 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone SE | webkit | 568x320 (landscape) | touch-drag-does-not-select | PASS | before=86 after=86 |
| iPhone SE | webkit | 568x320 (landscape) | search-falvey | PASS | count=2 |
| iPhone SE | webkit | 568x320 (landscape) | search-maggitti | PASS | count=1 |
| iPhone SE | webkit | 568x320 (landscape) | map-labels-present | PASS | labels=13 |
| iPhone SE | webkit | 568x320 (landscape) | search-no-results | PASS | count=0 |
| iPhone SE | webkit | 568x320 (landscape) | category-library | PASS | count=3 |
| iPhone SE | webkit | 568x320 (landscape) | route-computed | FAIL |  |
| iPhone SE | webkit | 568x320 (landscape) | route-steps-visible | FAIL |  |
| iPhone SE | webkit | 568x320 (landscape) | details-collapsed-on-route | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | clear-route | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | route-from-to-buttons | FAIL | buttons |
| iPhone SE | webkit | 568x320 (landscape) | panel-scroll | FAIL | panel-scroll not measurable |
| iPhone SE | webkit | 568x320 (landscape) | sheet-collapse | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | sheet-expand | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | no-horizontal-overflow | PASS | panel 534/534 |
| iPhone SE | webkit | 568x320 (landscape) | tap-target-sizes | PASS | bad=0/40 |
| iPhone SE | webkit | 568x320 (landscape) | controls-reachable-idle | PASS | idle |
| iPhone SE | webkit | 568x320 (landscape) | controls-reachable-selected | PASS | selected |
| iPhone SE | webkit | 568x320 (landscape) | details-first-after-select | PASS | first=details |
| iPhone SE | webkit | 568x320 (landscape) | controls-reachable-route | PASS | route |
| iPhone SE | webkit | 568x320 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":51.697998046875,"w":64,"h":64} |
| iPhone 15 | webkit | 393x659 (portrait) | load-no-console-errors | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | load-no-failed-requests | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":48.118815104166664,"w":64,"h":64} |
| iPhone 15 | webkit | 393x659 (portrait) | panel-sections-no-overlap | PASS | sections=3 |
| iPhone 15 | webkit | 393x659 (portrait) | selected-in-clear-map | PASS | xy=(195,168) clearBottom=344 phone=true |
| iPhone 15 | webkit | 393x659 (portrait) | touch-one-finger-drag | FAIL | viewProj unchanged |
| iPhone 15 | webkit | 393x659 (portrait) | touch-pinch-zoom | FAIL | viewProj unchanged |
| iPhone 15 | webkit | 393x659 (portrait) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone 15 | webkit | 393x659 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone 15 | webkit | 393x659 (portrait) | touch-drag-does-not-select | PASS | before=86 after=86 |
| iPhone 15 | webkit | 393x659 (portrait) | search-falvey | PASS | count=2 |
| iPhone 15 | webkit | 393x659 (portrait) | search-maggitti | PASS | count=1 |
| iPhone 15 | webkit | 393x659 (portrait) | map-labels-present | PASS | labels=5 |
| iPhone 15 | webkit | 393x659 (portrait) | search-no-results | PASS | count=0 |
| iPhone 15 | webkit | 393x659 (portrait) | category-library | PASS | count=3 |
| iPhone 15 | webkit | 393x659 (portrait) | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continue |
| iPhone 15 | webkit | 393x659 (portrait) | route-steps-visible | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | details-collapsed-on-route | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | clear-route | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and continu |
| iPhone 15 | webkit | 393x659 (portrait) | panel-scroll-collapse | FAIL | mouse.wheel: Mouse wheel is not supported in mobile WebKit |
| iPhone 15 | webkit | 393x659 (portrait) | no-horizontal-overflow | PASS | panel 359/359 |
| iPhone 15 | webkit | 393x659 (portrait) | tap-target-sizes | PASS | bad=0/40 |
| iPhone 15 | webkit | 393x659 (portrait) | controls-reachable-idle | PASS | idle |
| iPhone 15 | webkit | 393x659 (portrait) | controls-reachable-selected | PASS | selected |
| iPhone 15 | webkit | 393x659 (portrait) | details-first-after-select | PASS | first=details |
| iPhone 15 | webkit | 393x659 (portrait) | controls-reachable-route | PASS | route |
| iPhone 15 | webkit | 393x659 (portrait) | random-routes | PASS | ok=5 fail=0 |
| iPhone 15 | webkit | 393x659 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":48.389973958333336,"w":64,"h":64} |
| iPhone 15 | webkit | 659x393 (landscape) | load-no-console-errors | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | load-no-failed-requests | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":48.319986979166664,"w":64,"h":64} |
| iPhone 15 | webkit | 659x393 (landscape) | panel-sections-no-overlap | PASS | sections=3 |
| iPhone 15 | webkit | 659x393 (landscape) | selected-in-clear-map | PASS | xy=(328,72) clearBottom=164 phone=true |
| iPhone 15 | webkit | 659x393 (landscape) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone 15 | webkit | 659x393 (landscape) | touch-pinch-zoom | FAIL | viewProj unchanged |
| iPhone 15 | webkit | 659x393 (landscape) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone 15 | webkit | 659x393 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone 15 | webkit | 659x393 (landscape) | touch-drag-does-not-select | PASS | before=86 after=86 |
| iPhone 15 | webkit | 659x393 (landscape) | search-falvey | PASS | count=2 |
| iPhone 15 | webkit | 659x393 (landscape) | search-maggitti | PASS | count=1 |
| iPhone 15 | webkit | 659x393 (landscape) | map-labels-present | PASS | labels=16 |
| iPhone 15 | webkit | 659x393 (landscape) | search-no-results | PASS | count=0 |
| iPhone 15 | webkit | 659x393 (landscape) | category-library | PASS | count=3 |
| iPhone 15 | webkit | 659x393 (landscape) | route-computed | FAIL |  |
| iPhone 15 | webkit | 659x393 (landscape) | route-steps-visible | FAIL |  |
| iPhone 15 | webkit | 659x393 (landscape) | details-collapsed-on-route | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | clear-route | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | route-from-to-buttons | FAIL | buttons |
| iPhone 15 | webkit | 659x393 (landscape) | panel-scroll | FAIL | panel-scroll not measurable |
| iPhone 15 | webkit | 659x393 (landscape) | sheet-collapse | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | sheet-expand | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | no-horizontal-overflow | PASS | panel 625/625 |
| iPhone 15 | webkit | 659x393 (landscape) | tap-target-sizes | PASS | bad=0/40 |
| iPhone 15 | webkit | 659x393 (landscape) | controls-reachable-idle | PASS | idle |
| iPhone 15 | webkit | 659x393 (landscape) | controls-reachable-selected | PASS | selected |
| iPhone 15 | webkit | 659x393 (landscape) | details-first-after-select | PASS | first=details |
| iPhone 15 | webkit | 659x393 (landscape) | controls-reachable-route | PASS | route |
| iPhone 15 | webkit | 659x393 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":50.907470703125,"w":64,"h":64} |
| iPad (gen 7) | webkit | 810x1080 (portrait) | load-no-console-errors | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | load-no-failed-requests | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":47.859537760416664,"w":64,"h":64} |
| iPad (gen 7) | webkit | 810x1080 (portrait) | panel-sections-no-overlap | PASS | sections=3 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | selected-in-clear-map | PASS | xy=(404,253) clearBottom=563 phone=true |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-one-finger-drag | FAIL | viewProj unchanged |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-pinch-zoom | FAIL | viewProj unchanged |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-two-finger-pan | PASS | viewProj changed |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-drag-does-not-select | PASS | before=86 after=86 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | search-falvey | PASS | count=2 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | search-maggitti | PASS | count=1 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | map-labels-present | PASS | labels=7 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | search-no-results | PASS | count=0 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | category-library | PASS | count=3 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continue |
| iPad (gen 7) | webkit | 810x1080 (portrait) | route-steps-visible | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | details-collapsed-on-route | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | clear-route | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and continu |
| iPad (gen 7) | webkit | 810x1080 (portrait) | panel-scroll-collapse | FAIL | mouse.wheel: Mouse wheel is not supported in mobile WebKit |
| iPad (gen 7) | webkit | 810x1080 (portrait) | no-horizontal-overflow | PASS | panel 776/776 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | tap-target-sizes | PASS | bad=0/40 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | controls-reachable-idle | PASS | idle |
| iPad (gen 7) | webkit | 810x1080 (portrait) | controls-reachable-selected | PASS | selected |
| iPad (gen 7) | webkit | 810x1080 (portrait) | details-first-after-select | PASS | first=details |
| iPad (gen 7) | webkit | 810x1080 (portrait) | controls-reachable-route | PASS | route |
| iPad (gen 7) | webkit | 810x1080 (portrait) | random-routes | PASS | ok=5 fail=0 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":50.655517578125,"w":64,"h":64} |
| iPad (gen 7) | webkit | 1080x810 (landscape) | load-no-console-errors | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | load-no-failed-requests | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":48.001302083333336,"w":64,"h":64} |
| iPad (gen 7) | webkit | 1080x810 (landscape) | panel-sections-no-overlap | PASS | sections=3 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | selected-in-clear-map | PASS | xy=(400,387) clearBottom=760 phone=false |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-one-finger-drag | FAIL | viewProj unchanged |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-pinch-zoom | FAIL | viewProj unchanged |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-two-finger-pan | PASS | viewProj changed |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-drag-does-not-select | PASS | before=86 after=86 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | search-falvey | PASS | count=2 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | search-maggitti | PASS | count=1 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | map-labels-present | PASS | labels=15 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | search-no-results | PASS | count=0 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | category-library | PASS | count=3 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continue |
| iPad (gen 7) | webkit | 1080x810 (landscape) | route-steps-visible | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | details-collapsed-on-route | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | clear-route | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and continu |
| iPad (gen 7) | webkit | 1080x810 (landscape) | panel-scroll-collapse | FAIL | mouse.wheel: Mouse wheel is not supported in mobile WebKit |
| iPad (gen 7) | webkit | 1080x810 (landscape) | no-horizontal-overflow | PASS | panel 350/350 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | tap-target-sizes | PASS | bad=0/39 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | controls-reachable-idle | PASS | idle |
| iPad (gen 7) | webkit | 1080x810 (landscape) | controls-reachable-selected | PASS | selected |
| iPad (gen 7) | webkit | 1080x810 (landscape) | details-first-after-select | PASS | first=details |
| iPad (gen 7) | webkit | 1080x810 (landscape) | controls-reachable-route | PASS | route |
| iPad (gen 7) | webkit | 1080x810 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":50.79541015625,"w":64,"h":64} |
| Pixel 7 | chromium | 412x839 (portrait) | load-no-console-errors | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | load-no-failed-requests | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":50.053955078125,"w":64,"h":64} |
| Pixel 7 | chromium | 412x839 (portrait) | panel-sections-no-overlap | PASS | sections=3 |
| Pixel 7 | chromium | 412x839 (portrait) | selected-in-clear-map | PASS | xy=(205,204) clearBottom=437 phone=true |
| Pixel 7 | chromium | 412x839 (portrait) | touch-one-finger-drag | PASS | viewProj changed |
| Pixel 7 | chromium | 412x839 (portrait) | touch-pinch-zoom | PASS | viewProj changed |
| Pixel 7 | chromium | 412x839 (portrait) | touch-two-finger-pan | PASS | viewProj changed |
| Pixel 7 | chromium | 412x839 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| Pixel 7 | chromium | 412x839 (portrait) | touch-drag-does-not-select | PASS | before=86 after=86 |
| Pixel 7 | chromium | 412x839 (portrait) | search-falvey | PASS | count=2 |
| Pixel 7 | chromium | 412x839 (portrait) | search-maggitti | PASS | count=1 |
| Pixel 7 | chromium | 412x839 (portrait) | map-labels-present | PASS | labels=4 |
| Pixel 7 | chromium | 412x839 (portrait) | search-no-results | PASS | count=0 |
| Pixel 7 | chromium | 412x839 (portrait) | category-library | PASS | count=3 |
| Pixel 7 | chromium | 412x839 (portrait) | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continu |
| Pixel 7 | chromium | 412x839 (portrait) | route-steps-visible | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | details-collapsed-on-route | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | clear-route | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and contin |
| Pixel 7 | chromium | 412x839 (portrait) | panel-scroll | PASS | scroll 0→160 |
| Pixel 7 | chromium | 412x839 (portrait) | sheet-collapse | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | sheet-expand | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | no-horizontal-overflow | PASS | panel 378/378 |
| Pixel 7 | chromium | 412x839 (portrait) | tap-target-sizes | PASS | bad=0/40 |
| Pixel 7 | chromium | 412x839 (portrait) | controls-reachable-idle | PASS | idle |
| Pixel 7 | chromium | 412x839 (portrait) | controls-reachable-selected | PASS | selected |
| Pixel 7 | chromium | 412x839 (portrait) | details-first-after-select | PASS | first=details |
| Pixel 7 | chromium | 412x839 (portrait) | controls-reachable-route | PASS | route |
| Pixel 7 | chromium | 412x839 (portrait) | random-routes | PASS | ok=5 fail=0 |
| Pixel 7 | chromium | 412x839 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":49.021402994791664,"w":64,"h":64} |
| Pixel 7 | chromium | 839x412 (landscape) | load-no-console-errors | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | load-no-failed-requests | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":51.450602213541664,"w":64,"h":64} |
| Pixel 7 | chromium | 839x412 (landscape) | panel-sections-no-overlap | PASS | sections=3 |
| Pixel 7 | chromium | 839x412 (landscape) | selected-in-clear-map | PASS | xy=(418,84) clearBottom=196 phone=true |
| Pixel 7 | chromium | 839x412 (landscape) | touch-one-finger-drag | PASS | viewProj changed |
| Pixel 7 | chromium | 839x412 (landscape) | touch-pinch-zoom | PASS | viewProj changed |
| Pixel 7 | chromium | 839x412 (landscape) | touch-two-finger-pan | PASS | viewProj changed |
| Pixel 7 | chromium | 839x412 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| Pixel 7 | chromium | 839x412 (landscape) | touch-drag-does-not-select | PASS | before=86 after=86 |
| Pixel 7 | chromium | 839x412 (landscape) | search-falvey | PASS | count=2 |
| Pixel 7 | chromium | 839x412 (landscape) | search-maggitti | PASS | count=1 |
| Pixel 7 | chromium | 839x412 (landscape) | map-labels-present | PASS | labels=17 |
| Pixel 7 | chromium | 839x412 (landscape) | search-no-results | PASS | count=0 |
| Pixel 7 | chromium | 839x412 (landscape) | category-library | PASS | count=3 |
| Pixel 7 | chromium | 839x412 (landscape) | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continu |
| Pixel 7 | chromium | 839x412 (landscape) | route-steps-visible | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | details-collapsed-on-route | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | clear-route | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and contin |
| Pixel 7 | chromium | 839x412 (landscape) | panel-scroll | FAIL | panel-scroll not measurable |
| Pixel 7 | chromium | 839x412 (landscape) | sheet-collapse | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | sheet-expand | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | no-horizontal-overflow | PASS | panel 805/805 |
| Pixel 7 | chromium | 839x412 (landscape) | tap-target-sizes | PASS | bad=0/40 |
| Pixel 7 | chromium | 839x412 (landscape) | controls-reachable-idle | PASS | idle |
| Pixel 7 | chromium | 839x412 (landscape) | controls-reachable-selected | PASS | selected |
| Pixel 7 | chromium | 839x412 (landscape) | details-first-after-select | PASS | first=details |
| Pixel 7 | chromium | 839x412 (landscape) | controls-reachable-route | PASS | route |
| Pixel 7 | chromium | 839x412 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":50.329915364583336,"w":64,"h":64} |

## Load time & FPS (headless caveat)

| Config | Load ms | FPS est (1s rAF) |
| --- | ---: | ---: |
| chromium desktop-1440x900 1440x900 | 7292 | 2 |
| webkit desktop-1440x900 1440x900 | 3428 | 3 |
| firefox desktop-1440x900 1440x900 | 4347 | 6 |
| webkit iPhone SE 320x568 | 2711 | — |
| webkit iPhone SE 568x320 | 3052 | — |
| webkit iPhone 15 393x659 | 4274 | — |
| webkit iPhone 15 659x393 | 2159 | — |
| webkit iPad (gen 7) 810x1080 | 5707 | — |
| webkit iPad (gen 7) 1080x810 | 3306 | — |
| chromium Pixel 7 412x839 | 6982 | — |
| chromium Pixel 7 839x412 | 5053 | — |

## Touch input method

- **Chromium (Pixel / Android emulation):** CDP `Input.dispatchTouchEvent` for one-finger drag, pinch, and two-finger pan; `page.touchscreen.tap` for taps.
- **WebKit (iPhone / iPad):** dispatched `PointerEvent` for one-finger drag; dispatched `TouchEvent` for pinch and two-finger pan; `page.touchscreen.tap` for taps.

## Bugs found and fixed in this pass

- Phone CSS hid category + From/To/clear in selection and idle states — controls stay visible; details remain first after select.
- Harness no-op gesture checks replaced with real camera/selection/scroll assertions; UI driven via fill/selectOption/click/tap only.
- Falvey / Old Falvey / Picotte descriptions reworded to drop note-like and OpenStreetMap footprint wording; facts kept.

## Remaining issues

- Headless software GL FPS/load times are not representative of real GPU devices.
- Real iOS Safari / Chrome Android hardware not exercised — Playwright device descriptors only.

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
