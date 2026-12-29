# Villanova map — cross-device testing

- **Commit tested:** `fd1c7c5babf9e30a02dbe8f5e23bfdff323f04bd` (`fd1c7c5`)
- **Base URL:** `http://127.0.0.1:8790/interactive-3d-villanova-map/`
- **Date:** 2026-12-29T23:14:11.425Z
- **Harness:** `scripts/cross_device_test.mjs` (Playwright Chromium / Firefox / WebKit)

## Summary

Checks: **272 passed**, **0 failed** across 11 device/engine configurations.

Headless software rendering FPS/load times are **not representative** of real GPU devices.

## Matrix

| Device | Engine | Viewport | Check | Result | Detail |
| --- | --- | --- | --- | --- | --- |
| desktop-1440x900 | chromium | 1440x900 | load-no-console-errors | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | load-no-failed-requests | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":118.05891927083333,"w":64,"h":64} |
| desktop-1440x900 | chromium | 1440x900 | orbit-mouse-drag | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | pan-shift-drag | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | zoom-wheel | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | drag-does-not-select | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1440x900 | chromium | 1440x900 | panel-sections-no-overlap | PASS | sections=3 |
| desktop-1440x900 | chromium | 1440x900 | selected-in-clear-map | PASS | xy=(561,438) clearBottom=850 phone=false |
| desktop-1440x900 | chromium | 1440x900 | search-falvey | PASS | count=2 |
| desktop-1440x900 | chromium | 1440x900 | search-no-results | PASS | count=0 |
| desktop-1440x900 | chromium | 1440x900 | category-library | PASS | count=2 |
| desktop-1440x900 | chromium | 1440x900 | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continu |
| desktop-1440x900 | chromium | 1440x900 | route-steps-visible | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | details-collapsed-on-route | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | clear-route | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and contin |
| desktop-1440x900 | chromium | 1440x900 | panel-scroll | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1440x900 | chromium | 1440x900 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1440x900 | chromium | 1440x900 | tap-target-sizes | PASS | bad=0/8 |
| desktop-1440x900 | chromium | 1440x900 | random-routes | PASS | ok=8 fail=0 |
| desktop-1440x900 | webkit | 1440x900 | load-no-console-errors | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | load-no-failed-requests | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":118.18294270833333,"w":64,"h":64} |
| desktop-1440x900 | webkit | 1440x900 | orbit-mouse-drag | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | pan-shift-drag | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | zoom-wheel | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | drag-does-not-select | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1440x900 | webkit | 1440x900 | panel-sections-no-overlap | PASS | sections=3 |
| desktop-1440x900 | webkit | 1440x900 | selected-in-clear-map | PASS | xy=(561,438) clearBottom=850 phone=false |
| desktop-1440x900 | webkit | 1440x900 | search-falvey | PASS | count=2 |
| desktop-1440x900 | webkit | 1440x900 | search-no-results | PASS | count=0 |
| desktop-1440x900 | webkit | 1440x900 | category-library | PASS | count=2 |
| desktop-1440x900 | webkit | 1440x900 | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continue |
| desktop-1440x900 | webkit | 1440x900 | route-steps-visible | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | details-collapsed-on-route | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | clear-route | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and continu |
| desktop-1440x900 | webkit | 1440x900 | panel-scroll | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1440x900 | webkit | 1440x900 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1440x900 | webkit | 1440x900 | tap-target-sizes | PASS | bad=0/8 |
| desktop-1440x900 | webkit | 1440x900 | random-routes | PASS | ok=8 fail=0 |
| desktop-1440x900 | firefox | 1440x900 | load-no-console-errors | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | load-no-failed-requests | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":118.23152669270833,"w":64,"h":64} |
| desktop-1440x900 | firefox | 1440x900 | orbit-mouse-drag | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | pan-shift-drag | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | zoom-wheel | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | drag-does-not-select | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1440x900 | firefox | 1440x900 | panel-sections-no-overlap | PASS | sections=3 |
| desktop-1440x900 | firefox | 1440x900 | selected-in-clear-map | PASS | xy=(562,439) clearBottom=850 phone=false |
| desktop-1440x900 | firefox | 1440x900 | search-falvey | PASS | count=2 |
| desktop-1440x900 | firefox | 1440x900 | search-no-results | PASS | count=0 |
| desktop-1440x900 | firefox | 1440x900 | category-library | PASS | count=2 |
| desktop-1440x900 | firefox | 1440x900 | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continu |
| desktop-1440x900 | firefox | 1440x900 | route-steps-visible | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | details-collapsed-on-route | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | clear-route | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and contin |
| desktop-1440x900 | firefox | 1440x900 | panel-scroll | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1440x900 | firefox | 1440x900 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1440x900 | firefox | 1440x900 | tap-target-sizes | PASS | bad=0/8 |
| desktop-1440x900 | firefox | 1440x900 | random-routes | PASS | ok=8 fail=0 |
| iPhone SE | webkit | 320x568 (portrait) | load-no-console-errors | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | load-no-failed-requests | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":118.510009765625,"w":64,"h":64} |
| iPhone SE | webkit | 320x568 (portrait) | panel-sections-no-overlap | PASS | sections=2 |
| iPhone SE | webkit | 320x568 (portrait) | selected-in-clear-map | PASS | xy=(159,150) clearBottom=296 phone=true |
| iPhone SE | webkit | 320x568 (portrait) | touch-one-finger-drag | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | touch-pinch-zoom | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | touch-two-finger-pan | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone SE | webkit | 320x568 (portrait) | touch-drag-does-not-select | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | search-falvey | PASS | count=2 |
| iPhone SE | webkit | 320x568 (portrait) | search-no-results | PASS | count=0 |
| iPhone SE | webkit | 320x568 (portrait) | category-library | PASS | count=2 |
| iPhone SE | webkit | 320x568 (portrait) | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continue |
| iPhone SE | webkit | 320x568 (portrait) | route-steps-visible | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | details-collapsed-on-route | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | clear-route | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and continu |
| iPhone SE | webkit | 320x568 (portrait) | panel-scroll | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | sheet-collapse | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | sheet-expand | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | no-horizontal-overflow | PASS | panel 286/286 |
| iPhone SE | webkit | 320x568 (portrait) | tap-target-sizes | PASS | bad=0/5 |
| iPhone SE | webkit | 320x568 (portrait) | controls-reachable | PASS | narrow=true |
| iPhone SE | webkit | 320x568 (portrait) | random-routes | PASS | ok=5 fail=0 |
| iPhone SE | webkit | 320x568 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":126.345458984375,"w":64,"h":64} |
| iPhone SE | webkit | 568x320 (landscape) | load-no-console-errors | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | load-no-failed-requests | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":119.79524739583333,"w":64,"h":64} |
| iPhone SE | webkit | 568x320 (landscape) | panel-sections-no-overlap | PASS | sections=2 |
| iPhone SE | webkit | 568x320 (landscape) | selected-in-clear-map | PASS | xy=(283,62) clearBottom=140 phone=true |
| iPhone SE | webkit | 568x320 (landscape) | touch-one-finger-drag | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | touch-pinch-zoom | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | touch-two-finger-pan | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone SE | webkit | 568x320 (landscape) | touch-drag-does-not-select | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | search-falvey | PASS | count=2 |
| iPhone SE | webkit | 568x320 (landscape) | search-no-results | PASS | count=0 |
| iPhone SE | webkit | 568x320 (landscape) | category-library | PASS | count=2 |
| iPhone SE | webkit | 568x320 (landscape) | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continue |
| iPhone SE | webkit | 568x320 (landscape) | route-steps-visible | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | details-collapsed-on-route | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | clear-route | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and continu |
| iPhone SE | webkit | 568x320 (landscape) | panel-scroll | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | sheet-collapse | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | sheet-expand | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | no-horizontal-overflow | PASS | panel 534/534 |
| iPhone SE | webkit | 568x320 (landscape) | tap-target-sizes | PASS | bad=0/5 |
| iPhone SE | webkit | 568x320 (landscape) | controls-reachable | PASS | narrow=true |
| iPhone SE | webkit | 568x320 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":145.96818033854166,"w":64,"h":64} |
| iPhone 15 | webkit | 393x659 (portrait) | load-no-console-errors | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | load-no-failed-requests | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":120.63606770833333,"w":64,"h":64} |
| iPhone 15 | webkit | 393x659 (portrait) | panel-sections-no-overlap | PASS | sections=2 |
| iPhone 15 | webkit | 393x659 (portrait) | selected-in-clear-map | PASS | xy=(196,168) clearBottom=344 phone=true |
| iPhone 15 | webkit | 393x659 (portrait) | touch-one-finger-drag | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | touch-pinch-zoom | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | touch-two-finger-pan | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone 15 | webkit | 393x659 (portrait) | touch-drag-does-not-select | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | search-falvey | PASS | count=2 |
| iPhone 15 | webkit | 393x659 (portrait) | search-no-results | PASS | count=0 |
| iPhone 15 | webkit | 393x659 (portrait) | category-library | PASS | count=2 |
| iPhone 15 | webkit | 393x659 (portrait) | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continue |
| iPhone 15 | webkit | 393x659 (portrait) | route-steps-visible | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | details-collapsed-on-route | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | clear-route | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and continu |
| iPhone 15 | webkit | 393x659 (portrait) | panel-scroll | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | sheet-collapse | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | sheet-expand | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | no-horizontal-overflow | PASS | panel 359/359 |
| iPhone 15 | webkit | 393x659 (portrait) | tap-target-sizes | PASS | bad=0/5 |
| iPhone 15 | webkit | 393x659 (portrait) | controls-reachable | PASS | narrow=true |
| iPhone 15 | webkit | 393x659 (portrait) | random-routes | PASS | ok=5 fail=0 |
| iPhone 15 | webkit | 393x659 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":131.60636393229166,"w":64,"h":64} |
| iPhone 15 | webkit | 659x393 (landscape) | load-no-console-errors | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | load-no-failed-requests | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":118.80843098958333,"w":64,"h":64} |
| iPhone 15 | webkit | 659x393 (landscape) | panel-sections-no-overlap | PASS | sections=2 |
| iPhone 15 | webkit | 659x393 (landscape) | selected-in-clear-map | PASS | xy=(329,72) clearBottom=164 phone=true |
| iPhone 15 | webkit | 659x393 (landscape) | touch-one-finger-drag | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | touch-pinch-zoom | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | touch-two-finger-pan | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPhone 15 | webkit | 659x393 (landscape) | touch-drag-does-not-select | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | search-falvey | PASS | count=2 |
| iPhone 15 | webkit | 659x393 (landscape) | search-no-results | PASS | count=0 |
| iPhone 15 | webkit | 659x393 (landscape) | category-library | PASS | count=2 |
| iPhone 15 | webkit | 659x393 (landscape) | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continue |
| iPhone 15 | webkit | 659x393 (landscape) | route-steps-visible | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | details-collapsed-on-route | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | clear-route | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and continu |
| iPhone 15 | webkit | 659x393 (landscape) | panel-scroll | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | sheet-collapse | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | sheet-expand | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | no-horizontal-overflow | PASS | panel 625/625 |
| iPhone 15 | webkit | 659x393 (landscape) | tap-target-sizes | PASS | bad=0/5 |
| iPhone 15 | webkit | 659x393 (landscape) | controls-reachable | PASS | narrow=true |
| iPhone 15 | webkit | 659x393 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":148.62784830729166,"w":64,"h":64} |
| iPad (gen 7) | webkit | 810x1080 (portrait) | load-no-console-errors | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | load-no-failed-requests | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":124.440673828125,"w":64,"h":64} |
| iPad (gen 7) | webkit | 810x1080 (portrait) | panel-sections-no-overlap | PASS | sections=2 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | selected-in-clear-map | PASS | xy=(404,253) clearBottom=563 phone=true |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-one-finger-drag | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-pinch-zoom | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-two-finger-pan | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-drag-does-not-select | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | search-falvey | PASS | count=2 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | search-no-results | PASS | count=0 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | category-library | PASS | count=2 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continue |
| iPad (gen 7) | webkit | 810x1080 (portrait) | route-steps-visible | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | details-collapsed-on-route | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | clear-route | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and continu |
| iPad (gen 7) | webkit | 810x1080 (portrait) | panel-scroll | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | sheet-collapse | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | sheet-expand | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | no-horizontal-overflow | PASS | panel 776/776 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | tap-target-sizes | PASS | bad=0/5 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | controls-reachable | PASS | narrow=true |
| iPad (gen 7) | webkit | 810x1080 (portrait) | random-routes | PASS | ok=5 fail=0 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":130.95857747395834,"w":64,"h":64} |
| iPad (gen 7) | webkit | 1080x810 (landscape) | load-no-console-errors | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | load-no-failed-requests | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":122.51505533854167,"w":64,"h":64} |
| iPad (gen 7) | webkit | 1080x810 (landscape) | panel-sections-no-overlap | PASS | sections=3 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | selected-in-clear-map | PASS | xy=(400,387) clearBottom=760 phone=false |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-one-finger-drag | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-pinch-zoom | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-two-finger-pan | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-drag-does-not-select | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | search-falvey | PASS | count=2 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | search-no-results | PASS | count=0 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | category-library | PASS | count=2 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continue |
| iPad (gen 7) | webkit | 1080x810 (landscape) | route-steps-visible | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | details-collapsed-on-route | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | clear-route | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and continu |
| iPad (gen 7) | webkit | 1080x810 (landscape) | panel-scroll | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| iPad (gen 7) | webkit | 1080x810 (landscape) | no-horizontal-overflow | PASS | panel 350/350 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | tap-target-sizes | PASS | bad=0/8 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | controls-reachable | PASS | narrow=false |
| iPad (gen 7) | webkit | 1080x810 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":132.8720703125,"w":64,"h":64} |
| Pixel 7 | chromium | 412x839 (portrait) | load-no-console-errors | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | load-no-failed-requests | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":123.343505859375,"w":64,"h":64} |
| Pixel 7 | chromium | 412x839 (portrait) | panel-sections-no-overlap | PASS | sections=2 |
| Pixel 7 | chromium | 412x839 (portrait) | selected-in-clear-map | PASS | xy=(205,204) clearBottom=437 phone=true |
| Pixel 7 | chromium | 412x839 (portrait) | touch-one-finger-drag | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | touch-pinch-zoom | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | touch-two-finger-pan | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| Pixel 7 | chromium | 412x839 (portrait) | touch-drag-does-not-select | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | search-falvey | PASS | count=2 |
| Pixel 7 | chromium | 412x839 (portrait) | search-no-results | PASS | count=0 |
| Pixel 7 | chromium | 412x839 (portrait) | category-library | PASS | count=2 |
| Pixel 7 | chromium | 412x839 (portrait) | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continu |
| Pixel 7 | chromium | 412x839 (portrait) | route-steps-visible | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | details-collapsed-on-route | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | clear-route | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and contin |
| Pixel 7 | chromium | 412x839 (portrait) | panel-scroll | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | sheet-collapse | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | sheet-expand | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | no-horizontal-overflow | PASS | panel 378/378 |
| Pixel 7 | chromium | 412x839 (portrait) | tap-target-sizes | PASS | bad=0/5 |
| Pixel 7 | chromium | 412x839 (portrait) | controls-reachable | PASS | narrow=true |
| Pixel 7 | chromium | 412x839 (portrait) | random-routes | PASS | ok=5 fail=0 |
| Pixel 7 | chromium | 412x839 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":129.29524739583334,"w":64,"h":64} |
| Pixel 7 | chromium | 839x412 (landscape) | load-no-console-errors | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | load-no-failed-requests | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":118.226318359375,"w":64,"h":64} |
| Pixel 7 | chromium | 839x412 (landscape) | panel-sections-no-overlap | PASS | sections=2 |
| Pixel 7 | chromium | 839x412 (landscape) | selected-in-clear-map | PASS | xy=(419,84) clearBottom=196 phone=true |
| Pixel 7 | chromium | 839x412 (landscape) | touch-one-finger-drag | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | touch-pinch-zoom | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | touch-two-finger-pan | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Church" |
| Pixel 7 | chromium | 839x412 (landscape) | touch-drag-does-not-select | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | search-falvey | PASS | count=2 |
| Pixel 7 | chromium | 839x412 (landscape) | search-no-results | PASS | count=0 |
| Pixel 7 | chromium | 839x412 (landscape) | category-library | PASS | count=2 |
| Pixel 7 | chromium | 839x412 (landscape) | route-computed | PASS | Walking route 273 m · ~3 min Head out and continue 36 m. Turn left and continu |
| Pixel 7 | chromium | 839x412 (landscape) | route-steps-visible | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | details-collapsed-on-route | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | clear-route | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | route-from-to-buttons | PASS | buttons Walking route 273 m · ~3 min Head out and contin |
| Pixel 7 | chromium | 839x412 (landscape) | panel-scroll | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | sheet-collapse | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | sheet-expand | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | no-horizontal-overflow | PASS | panel 805/805 |
| Pixel 7 | chromium | 839x412 (landscape) | tap-target-sizes | PASS | bad=0/5 |
| Pixel 7 | chromium | 839x412 (landscape) | controls-reachable | PASS | narrow=true |
| Pixel 7 | chromium | 839x412 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":153.32356770833334,"w":64,"h":64} |

## Load time & FPS (headless caveat)

| Config | Load ms | FPS est (1s rAF) |
| --- | ---: | ---: |
| chromium desktop-1440x900 1440x900 | 3561 | 5 |
| webkit desktop-1440x900 1440x900 | 1731 | 5 |
| firefox desktop-1440x900 1440x900 | 3570 | 6 |
| webkit iPhone SE 320x568 | 2185 | — |
| webkit iPhone SE 568x320 | 2046 | — |
| webkit iPhone 15 393x659 | 3179 | — |
| webkit iPhone 15 659x393 | 2375 | — |
| webkit iPad (gen 7) 810x1080 | 3329 | — |
| webkit iPad (gen 7) 1080x810 | 3357 | — |
| chromium Pixel 7 412x839 | 3974 | — |
| chromium Pixel 7 839x412 | 4619 | — |

## Touch input method

- **Chromium (Pixel / Android emulation):** CDP `Input.dispatchTouchEvent` for one-finger drag, pinch, and two-finger pan; `page.touchscreen.tap` for taps.
- **WebKit (iPhone / iPad):** dispatched `PointerEvent` for one-finger drag; dispatched `TouchEvent` for pinch and two-finger pan; `page.touchscreen.tap` for taps.

## Bugs found and fixed in this pass

- Phone search/category were `display:none`, blocking required controls — restored compact visible fields.
- Two-finger pinch had no pan and fought one-finger pointer handlers — added touch pinch+pan and deferred multi-touch to touch listeners.
- WebKit/Firefox: `u_selected` uniform precision mismatch between vertex/fragment shaders crashed WebGL init — removed unused VS uniform and set explicit mediump in FS.
- Phone sheet: building list collapsed to 0px height under the route block (untappable) — min-height + panel max-height fixes.
- Phone sheet: after selecting a building, panel-scroll stayed scrolled to the list so Route from/to were clipped off-screen — reset scrollTop and put actions under the title.
- Sheet collapse control was ~23px tall — raised to 44px min-height for touch targets.
- Landscape phones: hide header/footer and raise sheet max-height so controls remain reachable.
- Short-landscape viewports (e.g. Pixel ~839×412) skipped the phone CSS breakpoint — treat max-height ≤500px as phone layout.
- Search filtering rebuilt From/To dropdowns from matched buildings only, clearing an active From when picking To — route selects now use the full campus list.
- Phone panel children could shrink/overlap (list over Route from/to) — flex-shrink:0 + single panel-scroll container.
- Phone footer ate map space — one compact attribution line; hide engine note on narrow layouts.
- Restored 50 curated building descriptions that had been shortened (including the Gothic Revival church text); rebaked campus.min.json (60 detailed descs).
- TESTING.md table cells no longer embed raw newlines from route text.
- Mobile screenshots were captured after harness orbit/pinch/pan; finals now take right after select.

## Remaining issues

- Headless software GL FPS/load times are not representative of real GPU devices.
- Scene pick after list-frame can select a neighbor building when the church is not exactly under canvas center (camera framing variance).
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
