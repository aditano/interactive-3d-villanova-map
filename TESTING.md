# Villanova map — cross-device testing

- **Commit tested:** `d5587174bc50856e32b94c4a161cfcad3b3c2824` (`d558717`)
- **Base URL:** `http://127.0.0.1:8790/interactive-3d-villanova-map/?quality=low`
- **Date:** 2026-12-30T13:00:29.006Z
- **Harness:** `scripts/cross_device_test.mjs` (Playwright Chromium / Firefox / WebKit)

## Summary

Checks: **325 passed**, **5 failed** across 11 device/engine configurations.

Headless software rendering FPS/load times are **not representative** of real GPU devices.

## Matrix

| Device | Engine | Viewport | Check | Result | Detail |
| --- | --- | --- | --- | --- | --- |
| desktop-1440x900 | chromium | 1440x900 | load-no-console-errors | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | load-no-failed-requests | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":101.94270833333333,"w":64,"h":64} |
| desktop-1440x900 | chromium | 1440x900 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1440x900 | chromium | 1440x900 | pan-shift-drag | PASS | viewProj changed |
| desktop-1440x900 | chromium | 1440x900 | zoom-wheel | PASS | viewProj changed |
| desktop-1440x900 | chromium | 1440x900 | drag-does-not-select | PASS | before=86 after=86 h2=1 |
| desktop-1440x900 | chromium | 1440x900 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1440x900 | chromium | 1440x900 | panel-sections-no-overlap | PASS | sections=3 |
| desktop-1440x900 | chromium | 1440x900 | selected-in-clear-map | PASS | xy=(537,424) clearBottom=900 phone=false |
| desktop-1440x900 | chromium | 1440x900 | search-falvey | PASS | count=2 |
| desktop-1440x900 | chromium | 1440x900 | search-maggitti | PASS | count=1 |
| desktop-1440x900 | chromium | 1440x900 | map-labels-present | PASS | labels=15 |
| desktop-1440x900 | chromium | 1440x900 | search-no-results | PASS | count=0 |
| desktop-1440x900 | chromium | 1440x900 | category-library | PASS | count=3 |
| desktop-1440x900 | chromium | 1440x900 | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continu |
| desktop-1440x900 | chromium | 1440x900 | route-steps-visible | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | details-collapsed-on-route | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | clear-route | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and contin |
| desktop-1440x900 | chromium | 1440x900 | panel-scroll | FAIL | scroll 0→0 |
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
| desktop-1440x900 | webkit | 1440x900 | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":102.85685221354167,"w":64,"h":64} |
| desktop-1440x900 | webkit | 1440x900 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1440x900 | webkit | 1440x900 | pan-shift-drag | PASS | viewProj changed |
| desktop-1440x900 | webkit | 1440x900 | zoom-wheel | PASS | viewProj changed |
| desktop-1440x900 | webkit | 1440x900 | drag-does-not-select | PASS | before=86 after=86 h2=1 |
| desktop-1440x900 | webkit | 1440x900 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1440x900 | webkit | 1440x900 | panel-sections-no-overlap | PASS | sections=3 |
| desktop-1440x900 | webkit | 1440x900 | selected-in-clear-map | PASS | xy=(537,424) clearBottom=900 phone=false |
| desktop-1440x900 | webkit | 1440x900 | search-falvey | PASS | count=2 |
| desktop-1440x900 | webkit | 1440x900 | search-maggitti | PASS | count=1 |
| desktop-1440x900 | webkit | 1440x900 | map-labels-present | PASS | labels=15 |
| desktop-1440x900 | webkit | 1440x900 | search-no-results | PASS | count=0 |
| desktop-1440x900 | webkit | 1440x900 | category-library | PASS | count=3 |
| desktop-1440x900 | webkit | 1440x900 | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continue |
| desktop-1440x900 | webkit | 1440x900 | route-steps-visible | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | details-collapsed-on-route | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | clear-route | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and continu |
| desktop-1440x900 | webkit | 1440x900 | panel-scroll | FAIL | scroll 0→0 |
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
| desktop-1440x900 | firefox | 1440x900 | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":103.45499674479167,"w":64,"h":64} |
| desktop-1440x900 | firefox | 1440x900 | orbit-mouse-drag | PASS | viewProj changed |
| desktop-1440x900 | firefox | 1440x900 | pan-shift-drag | PASS | viewProj changed |
| desktop-1440x900 | firefox | 1440x900 | zoom-wheel | PASS | viewProj changed |
| desktop-1440x900 | firefox | 1440x900 | drag-does-not-select | PASS | before=86 after=86 h2=1 |
| desktop-1440x900 | firefox | 1440x900 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1440x900 | firefox | 1440x900 | panel-sections-no-overlap | PASS | sections=3 |
| desktop-1440x900 | firefox | 1440x900 | selected-in-clear-map | PASS | xy=(537,424) clearBottom=900 phone=false |
| desktop-1440x900 | firefox | 1440x900 | search-falvey | PASS | count=2 |
| desktop-1440x900 | firefox | 1440x900 | search-maggitti | PASS | count=1 |
| desktop-1440x900 | firefox | 1440x900 | map-labels-present | PASS | labels=15 |
| desktop-1440x900 | firefox | 1440x900 | search-no-results | PASS | count=0 |
| desktop-1440x900 | firefox | 1440x900 | category-library | PASS | count=3 |
| desktop-1440x900 | firefox | 1440x900 | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continu |
| desktop-1440x900 | firefox | 1440x900 | route-steps-visible | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | details-collapsed-on-route | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | clear-route | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and contin |
| desktop-1440x900 | firefox | 1440x900 | panel-scroll | FAIL | scroll 0→0 |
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
| iPhone SE | webkit | 320x568 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":103.168212890625,"w":64,"h":64} |
| iPhone SE | webkit | 320x568 (portrait) | panel-sections-no-overlap | PASS | sections=3 |
| iPhone SE | webkit | 320x568 (portrait) | selected-in-clear-map | PASS | xy=(160,103) clearBottom=284 phone=true |
| iPhone SE | webkit | 320x568 (portrait) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone SE | webkit | 320x568 (portrait) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone SE | webkit | 320x568 (portrait) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone SE | webkit | 320x568 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone SE | webkit | 320x568 (portrait) | touch-drag-does-not-select | PASS | before=86 after=86 |
| iPhone SE | webkit | 320x568 (portrait) | search-falvey | PASS | count=2 |
| iPhone SE | webkit | 320x568 (portrait) | search-maggitti | PASS | count=1 |
| iPhone SE | webkit | 320x568 (portrait) | map-labels-present | PASS | labels=2 |
| iPhone SE | webkit | 320x568 (portrait) | search-no-results | PASS | count=0 |
| iPhone SE | webkit | 320x568 (portrait) | category-library | PASS | count=3 |
| iPhone SE | webkit | 320x568 (portrait) | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continue |
| iPhone SE | webkit | 320x568 (portrait) | route-steps-visible | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | details-collapsed-on-route | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | clear-route | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and continu |
| iPhone SE | webkit | 320x568 (portrait) | panel-scroll | PASS | scroll 0→160 |
| iPhone SE | webkit | 320x568 (portrait) | sheet-collapse | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | sheet-expand | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | no-horizontal-overflow | PASS | panel 304/304 |
| iPhone SE | webkit | 320x568 (portrait) | tap-target-sizes | PASS | bad=0/40 |
| iPhone SE | webkit | 320x568 (portrait) | controls-reachable-idle | PASS | idle |
| iPhone SE | webkit | 320x568 (portrait) | controls-reachable-selected | PASS | selected |
| iPhone SE | webkit | 320x568 (portrait) | details-first-after-select | PASS | first=details |
| iPhone SE | webkit | 320x568 (portrait) | controls-reachable-route | PASS | route |
| iPhone SE | webkit | 320x568 (portrait) | random-routes | PASS | ok=5 fail=0 |
| iPhone SE | webkit | 320x568 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":113.314208984375,"w":64,"h":64} |
| iPhone SE | webkit | 568x320 (landscape) | load-no-console-errors | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | load-no-failed-requests | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":108.01424153645833,"w":64,"h":64} |
| iPhone SE | webkit | 568x320 (landscape) | panel-sections-no-overlap | PASS | sections=3 |
| iPhone SE | webkit | 568x320 (landscape) | selected-in-clear-map | PASS | xy=(284,58) clearBottom=136 phone=true |
| iPhone SE | webkit | 568x320 (landscape) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone SE | webkit | 568x320 (landscape) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone SE | webkit | 568x320 (landscape) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone SE | webkit | 568x320 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone SE | webkit | 568x320 (landscape) | touch-drag-does-not-select | PASS | before=86 after=86 |
| iPhone SE | webkit | 568x320 (landscape) | search-falvey | PASS | count=2 |
| iPhone SE | webkit | 568x320 (landscape) | search-maggitti | PASS | count=1 |
| iPhone SE | webkit | 568x320 (landscape) | map-labels-present | PASS | labels=11 |
| iPhone SE | webkit | 568x320 (landscape) | search-no-results | PASS | count=0 |
| iPhone SE | webkit | 568x320 (landscape) | category-library | PASS | count=3 |
| iPhone SE | webkit | 568x320 (landscape) | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continue |
| iPhone SE | webkit | 568x320 (landscape) | route-steps-visible | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | details-collapsed-on-route | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | clear-route | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and continu |
| iPhone SE | webkit | 568x320 (landscape) | panel-scroll | PASS | scroll 0→160 |
| iPhone SE | webkit | 568x320 (landscape) | sheet-collapse | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | sheet-expand | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | no-horizontal-overflow | PASS | panel 552/552 |
| iPhone SE | webkit | 568x320 (landscape) | tap-target-sizes | PASS | bad=0/40 |
| iPhone SE | webkit | 568x320 (landscape) | controls-reachable-idle | PASS | idle |
| iPhone SE | webkit | 568x320 (landscape) | controls-reachable-selected | PASS | selected |
| iPhone SE | webkit | 568x320 (landscape) | details-first-after-select | PASS | first=details |
| iPhone SE | webkit | 568x320 (landscape) | controls-reachable-route | PASS | route |
| iPhone SE | webkit | 568x320 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":95.79996744791667,"w":64,"h":64} |
| iPhone 15 | webkit | 393x659 (portrait) | load-no-console-errors | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | load-no-failed-requests | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":105.056396484375,"w":64,"h":64} |
| iPhone 15 | webkit | 393x659 (portrait) | panel-sections-no-overlap | PASS | sections=3 |
| iPhone 15 | webkit | 393x659 (portrait) | selected-in-clear-map | PASS | xy=(196,119) clearBottom=332 phone=true |
| iPhone 15 | webkit | 393x659 (portrait) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone 15 | webkit | 393x659 (portrait) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone 15 | webkit | 393x659 (portrait) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone 15 | webkit | 393x659 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone 15 | webkit | 393x659 (portrait) | touch-drag-does-not-select | PASS | before=86 after=86 |
| iPhone 15 | webkit | 393x659 (portrait) | search-falvey | PASS | count=2 |
| iPhone 15 | webkit | 393x659 (portrait) | search-maggitti | PASS | count=1 |
| iPhone 15 | webkit | 393x659 (portrait) | map-labels-present | PASS | labels=2 |
| iPhone 15 | webkit | 393x659 (portrait) | search-no-results | PASS | count=0 |
| iPhone 15 | webkit | 393x659 (portrait) | category-library | PASS | count=3 |
| iPhone 15 | webkit | 393x659 (portrait) | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continue |
| iPhone 15 | webkit | 393x659 (portrait) | route-steps-visible | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | details-collapsed-on-route | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | clear-route | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and continu |
| iPhone 15 | webkit | 393x659 (portrait) | panel-scroll | PASS | scroll 0→160 |
| iPhone 15 | webkit | 393x659 (portrait) | sheet-collapse | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | sheet-expand | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | no-horizontal-overflow | PASS | panel 377/377 |
| iPhone 15 | webkit | 393x659 (portrait) | tap-target-sizes | PASS | bad=0/40 |
| iPhone 15 | webkit | 393x659 (portrait) | controls-reachable-idle | PASS | idle |
| iPhone 15 | webkit | 393x659 (portrait) | controls-reachable-selected | PASS | selected |
| iPhone 15 | webkit | 393x659 (portrait) | details-first-after-select | PASS | first=details |
| iPhone 15 | webkit | 393x659 (portrait) | controls-reachable-route | PASS | route |
| iPhone 15 | webkit | 393x659 (portrait) | random-routes | PASS | ok=5 fail=0 |
| iPhone 15 | webkit | 393x659 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":105.4150390625,"w":64,"h":64} |
| iPhone 15 | webkit | 659x393 (landscape) | load-no-console-errors | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | load-no-failed-requests | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":107.2568359375,"w":64,"h":64} |
| iPhone 15 | webkit | 659x393 (landscape) | panel-sections-no-overlap | PASS | sections=3 |
| iPhone 15 | webkit | 659x393 (landscape) | selected-in-clear-map | PASS | xy=(329,71) clearBottom=170 phone=true |
| iPhone 15 | webkit | 659x393 (landscape) | touch-one-finger-drag | PASS | viewProj changed |
| iPhone 15 | webkit | 659x393 (landscape) | touch-pinch-zoom | PASS | viewProj changed |
| iPhone 15 | webkit | 659x393 (landscape) | touch-two-finger-pan | PASS | viewProj changed |
| iPhone 15 | webkit | 659x393 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone 15 | webkit | 659x393 (landscape) | touch-drag-does-not-select | PASS | before=86 after=86 |
| iPhone 15 | webkit | 659x393 (landscape) | search-falvey | PASS | count=2 |
| iPhone 15 | webkit | 659x393 (landscape) | search-maggitti | PASS | count=1 |
| iPhone 15 | webkit | 659x393 (landscape) | map-labels-present | PASS | labels=11 |
| iPhone 15 | webkit | 659x393 (landscape) | search-no-results | PASS | count=0 |
| iPhone 15 | webkit | 659x393 (landscape) | category-library | PASS | count=3 |
| iPhone 15 | webkit | 659x393 (landscape) | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continue |
| iPhone 15 | webkit | 659x393 (landscape) | route-steps-visible | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | details-collapsed-on-route | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | clear-route | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and continu |
| iPhone 15 | webkit | 659x393 (landscape) | panel-scroll | PASS | scroll 0→160 |
| iPhone 15 | webkit | 659x393 (landscape) | sheet-collapse | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | sheet-expand | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | no-horizontal-overflow | PASS | panel 643/643 |
| iPhone 15 | webkit | 659x393 (landscape) | tap-target-sizes | PASS | bad=0/40 |
| iPhone 15 | webkit | 659x393 (landscape) | controls-reachable-idle | PASS | idle |
| iPhone 15 | webkit | 659x393 (landscape) | controls-reachable-selected | PASS | selected |
| iPhone 15 | webkit | 659x393 (landscape) | details-first-after-select | PASS | first=details |
| iPhone 15 | webkit | 659x393 (landscape) | controls-reachable-route | PASS | route |
| iPhone 15 | webkit | 659x393 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":96.53019205729167,"w":64,"h":64} |
| iPad (gen 7) | webkit | 810x1080 (portrait) | load-no-console-errors | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | load-no-failed-requests | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":108.69840494791667,"w":64,"h":64} |
| iPad (gen 7) | webkit | 810x1080 (portrait) | panel-sections-no-overlap | PASS | sections=3 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | selected-in-clear-map | PASS | xy=(405,196) clearBottom=550 phone=true |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-one-finger-drag | PASS | viewProj changed |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-pinch-zoom | PASS | viewProj changed |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-two-finger-pan | PASS | viewProj changed |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-drag-does-not-select | PASS | before=86 after=86 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | search-falvey | PASS | count=2 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | search-maggitti | PASS | count=1 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | map-labels-present | PASS | labels=4 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | search-no-results | PASS | count=0 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | category-library | PASS | count=3 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continue |
| iPad (gen 7) | webkit | 810x1080 (portrait) | route-steps-visible | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | details-collapsed-on-route | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | clear-route | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and continu |
| iPad (gen 7) | webkit | 810x1080 (portrait) | panel-scroll | PASS | scroll 0→160 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | sheet-collapse | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | sheet-expand | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | no-horizontal-overflow | PASS | panel 794/794 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | tap-target-sizes | PASS | bad=0/40 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | controls-reachable-idle | PASS | idle |
| iPad (gen 7) | webkit | 810x1080 (portrait) | controls-reachable-selected | PASS | selected |
| iPad (gen 7) | webkit | 810x1080 (portrait) | details-first-after-select | PASS | first=details |
| iPad (gen 7) | webkit | 810x1080 (portrait) | controls-reachable-route | PASS | route |
| iPad (gen 7) | webkit | 810x1080 (portrait) | random-routes | PASS | ok=5 fail=0 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":121.831787109375,"w":64,"h":64} |
| iPad (gen 7) | webkit | 1080x810 (landscape) | load-no-console-errors | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | load-no-failed-requests | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":107.602294921875,"w":64,"h":64} |
| iPad (gen 7) | webkit | 1080x810 (landscape) | panel-sections-no-overlap | PASS | sections=3 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | selected-in-clear-map | PASS | xy=(377,377) clearBottom=810 phone=false |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-one-finger-drag | PASS | viewProj changed |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-pinch-zoom | PASS | viewProj changed |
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
| iPad (gen 7) | webkit | 1080x810 (landscape) | panel-scroll | PASS | scroll 0→87 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| iPad (gen 7) | webkit | 1080x810 (landscape) | no-horizontal-overflow | PASS | panel 350/350 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | tap-target-sizes | PASS | bad=0/39 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | controls-reachable-idle | PASS | idle |
| iPad (gen 7) | webkit | 1080x810 (landscape) | controls-reachable-selected | PASS | selected |
| iPad (gen 7) | webkit | 1080x810 (landscape) | details-first-after-select | PASS | first=details |
| iPad (gen 7) | webkit | 1080x810 (landscape) | controls-reachable-route | PASS | route |
| iPad (gen 7) | webkit | 1080x810 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":98.10880533854167,"w":64,"h":64} |
| Pixel 7 | chromium | 412x839 (portrait) | load-no-console-errors | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | load-no-failed-requests | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":107.78824869791667,"w":64,"h":64} |
| Pixel 7 | chromium | 412x839 (portrait) | panel-sections-no-overlap | PASS | sections=3 |
| Pixel 7 | chromium | 412x839 (portrait) | selected-in-clear-map | PASS | xy=(206,152) clearBottom=425 phone=true |
| Pixel 7 | chromium | 412x839 (portrait) | touch-one-finger-drag | PASS | viewProj changed |
| Pixel 7 | chromium | 412x839 (portrait) | touch-pinch-zoom | FAIL | viewProj unchanged |
| Pixel 7 | chromium | 412x839 (portrait) | touch-two-finger-pan | FAIL | viewProj unchanged |
| Pixel 7 | chromium | 412x839 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| Pixel 7 | chromium | 412x839 (portrait) | touch-drag-does-not-select | PASS | before=86 after=86 |
| Pixel 7 | chromium | 412x839 (portrait) | search-falvey | PASS | count=2 |
| Pixel 7 | chromium | 412x839 (portrait) | search-maggitti | PASS | count=1 |
| Pixel 7 | chromium | 412x839 (portrait) | map-labels-present | PASS | labels=2 |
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
| Pixel 7 | chromium | 412x839 (portrait) | no-horizontal-overflow | PASS | panel 396/396 |
| Pixel 7 | chromium | 412x839 (portrait) | tap-target-sizes | PASS | bad=0/40 |
| Pixel 7 | chromium | 412x839 (portrait) | controls-reachable-idle | PASS | idle |
| Pixel 7 | chromium | 412x839 (portrait) | controls-reachable-selected | PASS | selected |
| Pixel 7 | chromium | 412x839 (portrait) | details-first-after-select | PASS | first=details |
| Pixel 7 | chromium | 412x839 (portrait) | controls-reachable-route | PASS | route |
| Pixel 7 | chromium | 412x839 (portrait) | random-routes | PASS | ok=5 fail=0 |
| Pixel 7 | chromium | 412x839 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":112.624267578125,"w":64,"h":64} |
| Pixel 7 | chromium | 839x412 (landscape) | load-no-console-errors | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | load-no-failed-requests | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":109.67569986979167,"w":64,"h":64} |
| Pixel 7 | chromium | 839x412 (landscape) | panel-sections-no-overlap | PASS | sections=3 |
| Pixel 7 | chromium | 839x412 (landscape) | selected-in-clear-map | PASS | xy=(419,75) clearBottom=178 phone=true |
| Pixel 7 | chromium | 839x412 (landscape) | touch-one-finger-drag | PASS | viewProj changed |
| Pixel 7 | chromium | 839x412 (landscape) | touch-pinch-zoom | PASS | viewProj changed |
| Pixel 7 | chromium | 839x412 (landscape) | touch-two-finger-pan | PASS | viewProj changed |
| Pixel 7 | chromium | 839x412 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| Pixel 7 | chromium | 839x412 (landscape) | touch-drag-does-not-select | PASS | before=86 after=86 |
| Pixel 7 | chromium | 839x412 (landscape) | search-falvey | PASS | count=2 |
| Pixel 7 | chromium | 839x412 (landscape) | search-maggitti | PASS | count=1 |
| Pixel 7 | chromium | 839x412 (landscape) | map-labels-present | PASS | labels=13 |
| Pixel 7 | chromium | 839x412 (landscape) | search-no-results | PASS | count=0 |
| Pixel 7 | chromium | 839x412 (landscape) | category-library | PASS | count=3 |
| Pixel 7 | chromium | 839x412 (landscape) | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continu |
| Pixel 7 | chromium | 839x412 (landscape) | route-steps-visible | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | details-collapsed-on-route | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | clear-route | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and contin |
| Pixel 7 | chromium | 839x412 (landscape) | panel-scroll | PASS | scroll 0→160 |
| Pixel 7 | chromium | 839x412 (landscape) | sheet-collapse | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | sheet-expand | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | no-horizontal-overflow | PASS | panel 823/823 |
| Pixel 7 | chromium | 839x412 (landscape) | tap-target-sizes | PASS | bad=0/40 |
| Pixel 7 | chromium | 839x412 (landscape) | controls-reachable-idle | PASS | idle |
| Pixel 7 | chromium | 839x412 (landscape) | controls-reachable-selected | PASS | selected |
| Pixel 7 | chromium | 839x412 (landscape) | details-first-after-select | PASS | first=details |
| Pixel 7 | chromium | 839x412 (landscape) | controls-reachable-route | PASS | route |
| Pixel 7 | chromium | 839x412 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":98.42667643229167,"w":64,"h":64} |

## Load time & FPS (headless caveat)

| Config | Load ms | FPS est (1s rAF) |
| --- | ---: | ---: |
| chromium desktop-1440x900 1440x900 | 9617 | 3 |
| webkit desktop-1440x900 1440x900 | 4988 | 38 |
| firefox desktop-1440x900 1440x900 | 9499 | 3 |
| webkit iPhone SE 320x568 | 27895 | — |
| webkit iPhone SE 568x320 | 23394 | — |
| webkit iPhone 15 393x659 | 4108 | — |
| webkit iPhone 15 659x393 | 4373 | — |
| webkit iPad (gen 7) 810x1080 | 5487 | — |
| webkit iPad (gen 7) 1080x810 | 5243 | — |
| chromium Pixel 7 412x839 | 4918 | — |
| chromium Pixel 7 839x412 | 4514 | — |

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
