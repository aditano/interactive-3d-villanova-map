# Villanova map — cross-device testing

- **Commit tested:** `becf9eb2a1cc6fa5f800f34cb5e90ae8f5b1991e` (`becf9eb`)
- **Base URL:** `http://127.0.0.1:8790/interactive-3d-villanova-map/`
- **Date:** 2026-12-29T22:58:44.067Z
- **Harness:** `scripts/cross_device_test.mjs` (Playwright Chromium / Firefox / WebKit)

## Summary

Checks: **376 passed**, **0 failed** across 17 device/engine configurations.

Headless software rendering FPS/load times are **not representative** of real GPU devices.

## Matrix

| Device | Engine | Viewport | Check | Result | Detail |
| --- | --- | --- | --- | --- | --- |
| desktop-1280x800 | chromium | 1280x800 | load-no-console-errors | PASS |  |
| desktop-1280x800 | chromium | 1280x800 | load-no-failed-requests | PASS |  |
| desktop-1280x800 | chromium | 1280x800 | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":118.75602213541667,"w":64,"h" |
| desktop-1280x800 | chromium | 1280x800 | orbit-mouse-drag | PASS |  |
| desktop-1280x800 | chromium | 1280x800 | pan-shift-drag | PASS |  |
| desktop-1280x800 | chromium | 1280x800 | zoom-wheel | PASS |  |
| desktop-1280x800 | chromium | 1280x800 | drag-does-not-select | PASS |  |
| desktop-1280x800 | chromium | 1280x800 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1280x800 | chromium | 1280x800 | search-falvey | PASS | count=2 |
| desktop-1280x800 | chromium | 1280x800 | search-no-results | PASS | count=0 |
| desktop-1280x800 | chromium | 1280x800 | category-library | PASS | count=2 |
| desktop-1280x800 | chromium | 1280x800 | route-computed | PASS | Walking route

273 m · ~3 min

Head out and continue 36 m.
Turn left and continu |
| desktop-1280x800 | chromium | 1280x800 | route-steps-visible | PASS |  |
| desktop-1280x800 | chromium | 1280x800 | details-collapsed-on-route | PASS |  |
| desktop-1280x800 | chromium | 1280x800 | clear-route | PASS |  |
| desktop-1280x800 | chromium | 1280x800 | route-from-to-buttons | PASS | buttons Walking route

273 m · ~3 min

Head out and contin |
| desktop-1280x800 | chromium | 1280x800 | panel-scroll | PASS |  |
| desktop-1280x800 | chromium | 1280x800 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1280x800 | chromium | 1280x800 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1280x800 | chromium | 1280x800 | tap-target-sizes | PASS | bad=0/8 |
| desktop-1280x800 | chromium | 1280x800 | random-routes | PASS | ok=8 fail=0  |
| desktop-1280x800 | webkit | 1280x800 | load-no-console-errors | PASS |  |
| desktop-1280x800 | webkit | 1280x800 | load-no-failed-requests | PASS |  |
| desktop-1280x800 | webkit | 1280x800 | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":118.745849609375,"w":64,"h":6 |
| desktop-1280x800 | webkit | 1280x800 | orbit-mouse-drag | PASS |  |
| desktop-1280x800 | webkit | 1280x800 | pan-shift-drag | PASS |  |
| desktop-1280x800 | webkit | 1280x800 | zoom-wheel | PASS |  |
| desktop-1280x800 | webkit | 1280x800 | drag-does-not-select | PASS |  |
| desktop-1280x800 | webkit | 1280x800 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1280x800 | webkit | 1280x800 | search-falvey | PASS | count=2 |
| desktop-1280x800 | webkit | 1280x800 | search-no-results | PASS | count=0 |
| desktop-1280x800 | webkit | 1280x800 | category-library | PASS | count=2 |
| desktop-1280x800 | webkit | 1280x800 | route-computed | PASS | Walking route
273 m · ~3 min

Head out and continue 36 m.
Turn left and continue |
| desktop-1280x800 | webkit | 1280x800 | route-steps-visible | PASS |  |
| desktop-1280x800 | webkit | 1280x800 | details-collapsed-on-route | PASS |  |
| desktop-1280x800 | webkit | 1280x800 | clear-route | PASS |  |
| desktop-1280x800 | webkit | 1280x800 | route-from-to-buttons | PASS | buttons Walking route
273 m · ~3 min

Head out and continu |
| desktop-1280x800 | webkit | 1280x800 | panel-scroll | PASS |  |
| desktop-1280x800 | webkit | 1280x800 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1280x800 | webkit | 1280x800 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1280x800 | webkit | 1280x800 | tap-target-sizes | PASS | bad=0/8 |
| desktop-1280x800 | webkit | 1280x800 | random-routes | PASS | ok=8 fail=0  |
| desktop-1280x800 | firefox | 1280x800 | load-no-console-errors | PASS |  |
| desktop-1280x800 | firefox | 1280x800 | load-no-failed-requests | PASS |  |
| desktop-1280x800 | firefox | 1280x800 | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":118.6533203125,"w":64,"h":64} |
| desktop-1280x800 | firefox | 1280x800 | orbit-mouse-drag | PASS |  |
| desktop-1280x800 | firefox | 1280x800 | pan-shift-drag | PASS |  |
| desktop-1280x800 | firefox | 1280x800 | zoom-wheel | PASS |  |
| desktop-1280x800 | firefox | 1280x800 | drag-does-not-select | PASS |  |
| desktop-1280x800 | firefox | 1280x800 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1280x800 | firefox | 1280x800 | search-falvey | PASS | count=2 |
| desktop-1280x800 | firefox | 1280x800 | search-no-results | PASS | count=0 |
| desktop-1280x800 | firefox | 1280x800 | category-library | PASS | count=2 |
| desktop-1280x800 | firefox | 1280x800 | route-computed | PASS | Walking route

273 m · ~3 min

Head out and continue 36 m.
Turn left and continu |
| desktop-1280x800 | firefox | 1280x800 | route-steps-visible | PASS |  |
| desktop-1280x800 | firefox | 1280x800 | details-collapsed-on-route | PASS |  |
| desktop-1280x800 | firefox | 1280x800 | clear-route | PASS |  |
| desktop-1280x800 | firefox | 1280x800 | route-from-to-buttons | PASS | buttons Walking route

273 m · ~3 min

Head out and contin |
| desktop-1280x800 | firefox | 1280x800 | panel-scroll | PASS |  |
| desktop-1280x800 | firefox | 1280x800 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1280x800 | firefox | 1280x800 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1280x800 | firefox | 1280x800 | tap-target-sizes | PASS | bad=0/8 |
| desktop-1280x800 | firefox | 1280x800 | random-routes | PASS | ok=8 fail=0  |
| desktop-1440x900 | chromium | 1440x900 | load-no-console-errors | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | load-no-failed-requests | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":118.05891927083333,"w":64,"h" |
| desktop-1440x900 | chromium | 1440x900 | orbit-mouse-drag | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | pan-shift-drag | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | zoom-wheel | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | drag-does-not-select | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1440x900 | chromium | 1440x900 | search-falvey | PASS | count=2 |
| desktop-1440x900 | chromium | 1440x900 | search-no-results | PASS | count=0 |
| desktop-1440x900 | chromium | 1440x900 | category-library | PASS | count=2 |
| desktop-1440x900 | chromium | 1440x900 | route-computed | PASS | Walking route

273 m · ~3 min

Head out and continue 36 m.
Turn left and continu |
| desktop-1440x900 | chromium | 1440x900 | route-steps-visible | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | details-collapsed-on-route | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | clear-route | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | route-from-to-buttons | PASS | buttons Walking route

273 m · ~3 min

Head out and contin |
| desktop-1440x900 | chromium | 1440x900 | panel-scroll | PASS |  |
| desktop-1440x900 | chromium | 1440x900 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1440x900 | chromium | 1440x900 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1440x900 | chromium | 1440x900 | tap-target-sizes | PASS | bad=0/8 |
| desktop-1440x900 | chromium | 1440x900 | random-routes | PASS | ok=8 fail=0  |
| desktop-1440x900 | webkit | 1440x900 | load-no-console-errors | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | load-no-failed-requests | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":118.18294270833333,"w":64,"h" |
| desktop-1440x900 | webkit | 1440x900 | orbit-mouse-drag | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | pan-shift-drag | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | zoom-wheel | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | drag-does-not-select | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1440x900 | webkit | 1440x900 | search-falvey | PASS | count=2 |
| desktop-1440x900 | webkit | 1440x900 | search-no-results | PASS | count=0 |
| desktop-1440x900 | webkit | 1440x900 | category-library | PASS | count=2 |
| desktop-1440x900 | webkit | 1440x900 | route-computed | PASS | Walking route
273 m · ~3 min

Head out and continue 36 m.
Turn left and continue |
| desktop-1440x900 | webkit | 1440x900 | route-steps-visible | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | details-collapsed-on-route | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | clear-route | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | route-from-to-buttons | PASS | buttons Walking route
273 m · ~3 min

Head out and continu |
| desktop-1440x900 | webkit | 1440x900 | panel-scroll | PASS |  |
| desktop-1440x900 | webkit | 1440x900 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1440x900 | webkit | 1440x900 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1440x900 | webkit | 1440x900 | tap-target-sizes | PASS | bad=0/8 |
| desktop-1440x900 | webkit | 1440x900 | random-routes | PASS | ok=8 fail=0  |
| desktop-1440x900 | firefox | 1440x900 | load-no-console-errors | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | load-no-failed-requests | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":118.23152669270833,"w":64,"h" |
| desktop-1440x900 | firefox | 1440x900 | orbit-mouse-drag | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | pan-shift-drag | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | zoom-wheel | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | drag-does-not-select | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1440x900 | firefox | 1440x900 | search-falvey | PASS | count=2 |
| desktop-1440x900 | firefox | 1440x900 | search-no-results | PASS | count=0 |
| desktop-1440x900 | firefox | 1440x900 | category-library | PASS | count=2 |
| desktop-1440x900 | firefox | 1440x900 | route-computed | PASS | Walking route

273 m · ~3 min

Head out and continue 36 m.
Turn left and continu |
| desktop-1440x900 | firefox | 1440x900 | route-steps-visible | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | details-collapsed-on-route | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | clear-route | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | route-from-to-buttons | PASS | buttons Walking route

273 m · ~3 min

Head out and contin |
| desktop-1440x900 | firefox | 1440x900 | panel-scroll | PASS |  |
| desktop-1440x900 | firefox | 1440x900 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1440x900 | firefox | 1440x900 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1440x900 | firefox | 1440x900 | tap-target-sizes | PASS | bad=0/8 |
| desktop-1440x900 | firefox | 1440x900 | random-routes | PASS | ok=8 fail=0  |
| desktop-1920x1080 | chromium | 1920x1080 | load-no-console-errors | PASS |  |
| desktop-1920x1080 | chromium | 1920x1080 | load-no-failed-requests | PASS |  |
| desktop-1920x1080 | chromium | 1920x1080 | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":118.22159830729167,"w":64,"h" |
| desktop-1920x1080 | chromium | 1920x1080 | orbit-mouse-drag | PASS |  |
| desktop-1920x1080 | chromium | 1920x1080 | pan-shift-drag | PASS |  |
| desktop-1920x1080 | chromium | 1920x1080 | zoom-wheel | PASS |  |
| desktop-1920x1080 | chromium | 1920x1080 | drag-does-not-select | PASS |  |
| desktop-1920x1080 | chromium | 1920x1080 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1920x1080 | chromium | 1920x1080 | search-falvey | PASS | count=2 |
| desktop-1920x1080 | chromium | 1920x1080 | search-no-results | PASS | count=0 |
| desktop-1920x1080 | chromium | 1920x1080 | category-library | PASS | count=2 |
| desktop-1920x1080 | chromium | 1920x1080 | route-computed | PASS | Walking route

273 m · ~3 min

Head out and continue 36 m.
Turn left and continu |
| desktop-1920x1080 | chromium | 1920x1080 | route-steps-visible | PASS |  |
| desktop-1920x1080 | chromium | 1920x1080 | details-collapsed-on-route | PASS |  |
| desktop-1920x1080 | chromium | 1920x1080 | clear-route | PASS |  |
| desktop-1920x1080 | chromium | 1920x1080 | route-from-to-buttons | PASS | buttons Walking route

273 m · ~3 min

Head out and contin |
| desktop-1920x1080 | chromium | 1920x1080 | panel-scroll | PASS |  |
| desktop-1920x1080 | chromium | 1920x1080 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1920x1080 | chromium | 1920x1080 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1920x1080 | chromium | 1920x1080 | tap-target-sizes | PASS | bad=0/8 |
| desktop-1920x1080 | chromium | 1920x1080 | random-routes | PASS | ok=8 fail=0  |
| desktop-1920x1080 | webkit | 1920x1080 | load-no-console-errors | PASS |  |
| desktop-1920x1080 | webkit | 1920x1080 | load-no-failed-requests | PASS |  |
| desktop-1920x1080 | webkit | 1920x1080 | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":118.21402994791667,"w":64,"h" |
| desktop-1920x1080 | webkit | 1920x1080 | orbit-mouse-drag | PASS |  |
| desktop-1920x1080 | webkit | 1920x1080 | pan-shift-drag | PASS |  |
| desktop-1920x1080 | webkit | 1920x1080 | zoom-wheel | PASS |  |
| desktop-1920x1080 | webkit | 1920x1080 | drag-does-not-select | PASS |  |
| desktop-1920x1080 | webkit | 1920x1080 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1920x1080 | webkit | 1920x1080 | search-falvey | PASS | count=2 |
| desktop-1920x1080 | webkit | 1920x1080 | search-no-results | PASS | count=0 |
| desktop-1920x1080 | webkit | 1920x1080 | category-library | PASS | count=2 |
| desktop-1920x1080 | webkit | 1920x1080 | route-computed | PASS | Walking route
273 m · ~3 min

Head out and continue 36 m.
Turn left and continue |
| desktop-1920x1080 | webkit | 1920x1080 | route-steps-visible | PASS |  |
| desktop-1920x1080 | webkit | 1920x1080 | details-collapsed-on-route | PASS |  |
| desktop-1920x1080 | webkit | 1920x1080 | clear-route | PASS |  |
| desktop-1920x1080 | webkit | 1920x1080 | route-from-to-buttons | PASS | buttons Walking route
273 m · ~3 min

Head out and continu |
| desktop-1920x1080 | webkit | 1920x1080 | panel-scroll | PASS |  |
| desktop-1920x1080 | webkit | 1920x1080 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1920x1080 | webkit | 1920x1080 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1920x1080 | webkit | 1920x1080 | tap-target-sizes | PASS | bad=0/8 |
| desktop-1920x1080 | webkit | 1920x1080 | random-routes | PASS | ok=8 fail=0  |
| desktop-1920x1080 | firefox | 1920x1080 | load-no-console-errors | PASS |  |
| desktop-1920x1080 | firefox | 1920x1080 | load-no-failed-requests | PASS |  |
| desktop-1920x1080 | firefox | 1920x1080 | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":118.12939453125,"w":64,"h":64 |
| desktop-1920x1080 | firefox | 1920x1080 | orbit-mouse-drag | PASS |  |
| desktop-1920x1080 | firefox | 1920x1080 | pan-shift-drag | PASS |  |
| desktop-1920x1080 | firefox | 1920x1080 | zoom-wheel | PASS |  |
| desktop-1920x1080 | firefox | 1920x1080 | drag-does-not-select | PASS |  |
| desktop-1920x1080 | firefox | 1920x1080 | scene-click-selects-building | PASS | selected="St. Thomas of Villanova Church" |
| desktop-1920x1080 | firefox | 1920x1080 | search-falvey | PASS | count=2 |
| desktop-1920x1080 | firefox | 1920x1080 | search-no-results | PASS | count=0 |
| desktop-1920x1080 | firefox | 1920x1080 | category-library | PASS | count=2 |
| desktop-1920x1080 | firefox | 1920x1080 | route-computed | PASS | Walking route

273 m · ~3 min

Head out and continue 36 m.
Turn left and continu |
| desktop-1920x1080 | firefox | 1920x1080 | route-steps-visible | PASS |  |
| desktop-1920x1080 | firefox | 1920x1080 | details-collapsed-on-route | PASS |  |
| desktop-1920x1080 | firefox | 1920x1080 | clear-route | PASS |  |
| desktop-1920x1080 | firefox | 1920x1080 | route-from-to-buttons | PASS | buttons Walking route

273 m · ~3 min

Head out and contin |
| desktop-1920x1080 | firefox | 1920x1080 | panel-scroll | PASS |  |
| desktop-1920x1080 | firefox | 1920x1080 | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| desktop-1920x1080 | firefox | 1920x1080 | no-horizontal-overflow | PASS | panel 350/350 |
| desktop-1920x1080 | firefox | 1920x1080 | tap-target-sizes | PASS | bad=0/8 |
| desktop-1920x1080 | firefox | 1920x1080 | random-routes | PASS | ok=8 fail=0  |
| iPhone SE | webkit | 320x568 (portrait) | load-no-console-errors | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | load-no-failed-requests | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":117.95572916666667,"w":64,"h" |
| iPhone SE | webkit | 320x568 (portrait) | touch-one-finger-drag | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | touch-pinch-zoom | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | touch-two-finger-pan | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Churc |
| iPhone SE | webkit | 320x568 (portrait) | touch-drag-does-not-select | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | search-falvey | PASS | count=2 |
| iPhone SE | webkit | 320x568 (portrait) | search-no-results | PASS | count=0 |
| iPhone SE | webkit | 320x568 (portrait) | category-library | PASS | count=2 |
| iPhone SE | webkit | 320x568 (portrait) | route-computed | PASS | Walking route
273 m · ~3 min

Head out and continue 36 m.
Turn left and continue |
| iPhone SE | webkit | 320x568 (portrait) | route-steps-visible | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | details-collapsed-on-route | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | clear-route | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | route-from-to-buttons | PASS | buttons Walking route
273 m · ~3 min

Head out and continu |
| iPhone SE | webkit | 320x568 (portrait) | panel-scroll | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | sheet-collapse | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | sheet-expand | PASS |  |
| iPhone SE | webkit | 320x568 (portrait) | no-horizontal-overflow | PASS | panel 286/286 |
| iPhone SE | webkit | 320x568 (portrait) | tap-target-sizes | PASS | bad=0/5 |
| iPhone SE | webkit | 320x568 (portrait) | controls-reachable | PASS | narrow=true |
| iPhone SE | webkit | 320x568 (portrait) | random-routes | PASS | ok=5 fail=0  |
| iPhone SE | webkit | 320x568 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":111.38346354166667,"w":64,"h" |
| iPhone SE | webkit | 568x320 (landscape) | load-no-console-errors | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | load-no-failed-requests | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":119.79524739583333,"w":64,"h" |
| iPhone SE | webkit | 568x320 (landscape) | touch-one-finger-drag | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | touch-pinch-zoom | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | touch-two-finger-pan | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Churc |
| iPhone SE | webkit | 568x320 (landscape) | touch-drag-does-not-select | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | search-falvey | PASS | count=2 |
| iPhone SE | webkit | 568x320 (landscape) | search-no-results | PASS | count=0 |
| iPhone SE | webkit | 568x320 (landscape) | category-library | PASS | count=2 |
| iPhone SE | webkit | 568x320 (landscape) | route-computed | PASS | Walking route
273 m · ~3 min

Head out and continue 36 m.
Turn left and continue |
| iPhone SE | webkit | 568x320 (landscape) | route-steps-visible | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | details-collapsed-on-route | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | clear-route | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | route-from-to-buttons | PASS | buttons Walking route
273 m · ~3 min

Head out and continu |
| iPhone SE | webkit | 568x320 (landscape) | panel-scroll | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | sheet-collapse | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | sheet-expand | PASS |  |
| iPhone SE | webkit | 568x320 (landscape) | no-horizontal-overflow | PASS | panel 534/534 |
| iPhone SE | webkit | 568x320 (landscape) | tap-target-sizes | PASS | bad=0/5 |
| iPhone SE | webkit | 568x320 (landscape) | controls-reachable | PASS | narrow=true |
| iPhone SE | webkit | 568x320 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":138.47998046875,"w":64,"h":64 |
| iPhone 15 | webkit | 393x659 (portrait) | load-no-console-errors | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | load-no-failed-requests | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":119.058837890625,"w":64,"h":6 |
| iPhone 15 | webkit | 393x659 (portrait) | touch-one-finger-drag | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | touch-pinch-zoom | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | touch-two-finger-pan | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Churc |
| iPhone 15 | webkit | 393x659 (portrait) | touch-drag-does-not-select | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | search-falvey | PASS | count=2 |
| iPhone 15 | webkit | 393x659 (portrait) | search-no-results | PASS | count=0 |
| iPhone 15 | webkit | 393x659 (portrait) | category-library | PASS | count=2 |
| iPhone 15 | webkit | 393x659 (portrait) | route-computed | PASS | Walking route
273 m · ~3 min

Head out and continue 36 m.
Turn left and continue |
| iPhone 15 | webkit | 393x659 (portrait) | route-steps-visible | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | details-collapsed-on-route | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | clear-route | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | route-from-to-buttons | PASS | buttons Walking route
273 m · ~3 min

Head out and continu |
| iPhone 15 | webkit | 393x659 (portrait) | panel-scroll | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | sheet-collapse | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | sheet-expand | PASS |  |
| iPhone 15 | webkit | 393x659 (portrait) | no-horizontal-overflow | PASS | panel 359/359 |
| iPhone 15 | webkit | 393x659 (portrait) | tap-target-sizes | PASS | bad=0/5 |
| iPhone 15 | webkit | 393x659 (portrait) | controls-reachable | PASS | narrow=true |
| iPhone 15 | webkit | 393x659 (portrait) | random-routes | PASS | ok=5 fail=0  |
| iPhone 15 | webkit | 393x659 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":111.46476236979167,"w":64,"h" |
| iPhone 15 | webkit | 659x393 (landscape) | load-no-console-errors | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | load-no-failed-requests | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":118.80843098958333,"w":64,"h" |
| iPhone 15 | webkit | 659x393 (landscape) | touch-one-finger-drag | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | touch-pinch-zoom | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | touch-two-finger-pan | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Churc |
| iPhone 15 | webkit | 659x393 (landscape) | touch-drag-does-not-select | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | search-falvey | PASS | count=2 |
| iPhone 15 | webkit | 659x393 (landscape) | search-no-results | PASS | count=0 |
| iPhone 15 | webkit | 659x393 (landscape) | category-library | PASS | count=2 |
| iPhone 15 | webkit | 659x393 (landscape) | route-computed | PASS | Walking route
273 m · ~3 min

Head out and continue 36 m.
Turn left and continue |
| iPhone 15 | webkit | 659x393 (landscape) | route-steps-visible | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | details-collapsed-on-route | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | clear-route | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | route-from-to-buttons | PASS | buttons Walking route
273 m · ~3 min

Head out and continu |
| iPhone 15 | webkit | 659x393 (landscape) | panel-scroll | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | sheet-collapse | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | sheet-expand | PASS |  |
| iPhone 15 | webkit | 659x393 (landscape) | no-horizontal-overflow | PASS | panel 625/625 |
| iPhone 15 | webkit | 659x393 (landscape) | tap-target-sizes | PASS | bad=0/5 |
| iPhone 15 | webkit | 659x393 (landscape) | controls-reachable | PASS | narrow=true |
| iPhone 15 | webkit | 659x393 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":141.08919270833334,"w":64,"h" |
| iPad (gen 7) | webkit | 810x1080 (portrait) | load-no-console-errors | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | load-no-failed-requests | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":124.20540364583333,"w":64,"h" |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-one-finger-drag | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-pinch-zoom | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-two-finger-pan | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Churc |
| iPad (gen 7) | webkit | 810x1080 (portrait) | touch-drag-does-not-select | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | search-falvey | PASS | count=2 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | search-no-results | PASS | count=0 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | category-library | PASS | count=2 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | route-computed | PASS | Walking route
273 m · ~3 min

Head out and continue 36 m.
Turn left and continue |
| iPad (gen 7) | webkit | 810x1080 (portrait) | route-steps-visible | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | details-collapsed-on-route | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | clear-route | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | route-from-to-buttons | PASS | buttons Walking route
273 m · ~3 min

Head out and continu |
| iPad (gen 7) | webkit | 810x1080 (portrait) | panel-scroll | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | sheet-collapse | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | sheet-expand | PASS |  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | no-horizontal-overflow | PASS | panel 776/776 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | tap-target-sizes | PASS | bad=0/5 |
| iPad (gen 7) | webkit | 810x1080 (portrait) | controls-reachable | PASS | narrow=true |
| iPad (gen 7) | webkit | 810x1080 (portrait) | random-routes | PASS | ok=5 fail=0  |
| iPad (gen 7) | webkit | 810x1080 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":107.90055338541667,"w":64,"h" |
| iPad (gen 7) | webkit | 1080x810 (landscape) | load-no-console-errors | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | load-no-failed-requests | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":122.51505533854167,"w":64,"h" |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-one-finger-drag | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-pinch-zoom | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-two-finger-pan | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Churc |
| iPad (gen 7) | webkit | 1080x810 (landscape) | touch-drag-does-not-select | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | search-falvey | PASS | count=2 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | search-no-results | PASS | count=0 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | category-library | PASS | count=2 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | route-computed | PASS | Walking route
273 m · ~3 min

Head out and continue 36 m.
Turn left and continue |
| iPad (gen 7) | webkit | 1080x810 (landscape) | route-steps-visible | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | details-collapsed-on-route | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | clear-route | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | route-from-to-buttons | PASS | buttons Walking route
273 m · ~3 min

Head out and continu |
| iPad (gen 7) | webkit | 1080x810 (landscape) | panel-scroll | PASS |  |
| iPad (gen 7) | webkit | 1080x810 (landscape) | sheet-collapse | PASS | n/a — desktop panel layout at this width |
| iPad (gen 7) | webkit | 1080x810 (landscape) | no-horizontal-overflow | PASS | panel 350/350 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | tap-target-sizes | PASS | bad=0/8 |
| iPad (gen 7) | webkit | 1080x810 (landscape) | controls-reachable | PASS | narrow=false |
| iPad (gen 7) | webkit | 1080x810 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":136.04239908854166,"w":64,"h" |
| Pixel 7 | chromium | 412x839 (portrait) | load-no-console-errors | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | load-no-failed-requests | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":122.34122721354167,"w":64,"h" |
| Pixel 7 | chromium | 412x839 (portrait) | touch-one-finger-drag | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | touch-pinch-zoom | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | touch-two-finger-pan | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Churc |
| Pixel 7 | chromium | 412x839 (portrait) | touch-drag-does-not-select | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | search-falvey | PASS | count=2 |
| Pixel 7 | chromium | 412x839 (portrait) | search-no-results | PASS | count=0 |
| Pixel 7 | chromium | 412x839 (portrait) | category-library | PASS | count=2 |
| Pixel 7 | chromium | 412x839 (portrait) | route-computed | PASS | Walking route

273 m · ~3 min

Head out and continue 36 m.
Turn left and continu |
| Pixel 7 | chromium | 412x839 (portrait) | route-steps-visible | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | details-collapsed-on-route | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | clear-route | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | route-from-to-buttons | PASS | buttons Walking route

273 m · ~3 min

Head out and contin |
| Pixel 7 | chromium | 412x839 (portrait) | panel-scroll | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | sheet-collapse | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | sheet-expand | PASS |  |
| Pixel 7 | chromium | 412x839 (portrait) | no-horizontal-overflow | PASS | panel 378/378 |
| Pixel 7 | chromium | 412x839 (portrait) | tap-target-sizes | PASS | bad=0/5 |
| Pixel 7 | chromium | 412x839 (portrait) | controls-reachable | PASS | narrow=true |
| Pixel 7 | chromium | 412x839 (portrait) | random-routes | PASS | ok=5 fail=0  |
| Pixel 7 | chromium | 412x839 (portrait) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":111.708740234375,"w":64,"h":6 |
| Pixel 7 | chromium | 839x412 (landscape) | load-no-console-errors | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | load-no-failed-requests | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | webgl-nonblank | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":118.226318359375,"w":64,"h":6 |
| Pixel 7 | chromium | 839x412 (landscape) | touch-one-finger-drag | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | touch-pinch-zoom | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | touch-two-finger-pan | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | touch-tap-selects-building | PASS | after-scene="St. Thomas of Villanova Church" list="St. Thomas of Villanova Churc |
| Pixel 7 | chromium | 839x412 (landscape) | touch-drag-does-not-select | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | search-falvey | PASS | count=2 |
| Pixel 7 | chromium | 839x412 (landscape) | search-no-results | PASS | count=0 |
| Pixel 7 | chromium | 839x412 (landscape) | category-library | PASS | count=2 |
| Pixel 7 | chromium | 839x412 (landscape) | route-computed | PASS | Walking route

273 m · ~3 min

Head out and continue 36 m.
Turn left and continu |
| Pixel 7 | chromium | 839x412 (landscape) | route-steps-visible | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | details-collapsed-on-route | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | clear-route | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | route-from-to-buttons | PASS | buttons Walking route

273 m · ~3 min

Head out and contin |
| Pixel 7 | chromium | 839x412 (landscape) | panel-scroll | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | sheet-collapse | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | sheet-expand | PASS |  |
| Pixel 7 | chromium | 839x412 (landscape) | no-horizontal-overflow | PASS | panel 805/805 |
| Pixel 7 | chromium | 839x412 (landscape) | tap-target-sizes | PASS | bad=0/5 |
| Pixel 7 | chromium | 839x412 (landscape) | controls-reachable | PASS | narrow=true |
| Pixel 7 | chromium | 839x412 (landscape) | orientation-rotate-still-renders | PASS | {"ok":true,"via":"readPixels","nonzero":4096,"avg":137.23225911458334,"w":64,"h" |

## Load time & FPS (headless caveat)

| Config | Load ms | FPS est (1s rAF) |
| --- | ---: | ---: |
| chromium desktop-1280x800 1280x800 | 2124 | 9 |
| webkit desktop-1280x800 1280x800 | 1937 | 7 |
| firefox desktop-1280x800 1280x800 | 2233 | 12 |
| chromium desktop-1440x900 1440x900 | 2243 | 7 |
| webkit desktop-1440x900 1440x900 | 1510 | 7 |
| firefox desktop-1440x900 1440x900 | 2183 | 8 |
| chromium desktop-1920x1080 1920x1080 | 5145 | 5 |
| webkit desktop-1920x1080 1920x1080 | 1784 | 4 |
| firefox desktop-1920x1080 1920x1080 | 2919 | 7 |
| webkit iPhone SE 320x568 | 1423 | — |
| webkit iPhone SE 568x320 | 1541 | — |
| webkit iPhone 15 393x659 | 1471 | — |
| webkit iPhone 15 659x393 | 1777 | — |
| webkit iPad (gen 7) 810x1080 | 2278 | — |
| webkit iPad (gen 7) 1080x810 | 1983 | — |
| chromium Pixel 7 412x839 | 2811 | — |
| chromium Pixel 7 839x412 | 2453 | — |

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
- `test_iphone.png` — iPhone SE portrait (WebKit)
- `test_ipad.png` — iPad portrait (WebKit)
- `test_android.png` — Pixel portrait (Chromium)
