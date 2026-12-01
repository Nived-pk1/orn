# Step 8.7 notes: Phase 8 close

## Resume point

2026-12-01 10:00: items a and b written, check running; then commit both, then c, d, e, close.

## Start

HEAD 17768d2 = origin, clean (8.6 closed). Release build sizes: initial JS gzip Study 341,105 / Studio 345,090 (limit for all of 8.7: +200
per edition; aim +0). Main CSS 15,279.

## DECISIONS MADE ALONE

## QUESTIONS FOR THE REVIEWER

## DISCLOSED

## a. The flaky list (each entry: fixed by cause, or kept with its reason)

| Entry | Cause and what was done |
|---|---|
| studio-edition.spec:15 | Test race: the frame replaces the boot title. FIXED: every title the page had is kept. |
| study-edition.spec:256 | Test race: the map counted after a fixed 500 ms. FIXED: settled map, then asked again until other data. |
| WebKit size-rule, size-rule-owner:50 | The virtual list replaces a row between find and scroll. FIXED: both again together (`show`). |
| WebKit precursor-explorer:172 | A fixed 1 s stood for the IndexedDB write. FIXED: waits for the saved row. |
| WebKit mechanism-drawing:30 | axe read colours during the view fade (probable cause). FIXED: waits until nothing animates. |
| unit lazy-tour (fails alone) | 50 ms sleep against a cold lazy import. FIXED: chunk loaded before; waits for the tour. |
| unit parse "grows linearly" | Wall-clock ratio. FIXED: counts the string work (fails with the input cap removed). |
| unit no-exam-name-in-product-strings | Parsed every source file. FIXED: only files that can hold the name (1.7 s -> 0.6 s). |
| WebKit arrows.spec:183 | NOT flaky: 3 of 3 fail. The Key popover ignores Esc in WebKit: fixed in item c. |
| WebKit app.spec:74, arrows.spec:152, csp | Passed 3 of 3 today. KEPT: pre-existing, cause not found. |
| Firefox app-essentials-b (:26, :39, :54) | KEPT: the layout worker misses its 2,000 ms limit under parallel load ("could not be drawn (UNAVAILABLE)"); a product limit, not raised. |
| Firefox equation:182, mechanism-drawing:134 | Passed 3 of 3 today. KEPT: failed once under load. |
| Firefox cold first double click (family-header-look) | Passed 3 of 3 today. KEPT: product cause not found. |
| WebKit worker "access control" (once) | KEPT: seen once, not reproduced. |
| unit review-grouping, exam-window, phone-precursors-window, publish-dataset | KEPT: 0.1 to 1.9 s each alone; they time out only under a loaded 4-worker run (CPU contention); lazy views are already loaded first. |

- Items a and b: e2e fixes ran in 3 engines (studio-edition, study-edition, precursor-explorer, mechanism-drawing, size-rule,
  size-rule-owner): 71 passed, 10 skipped. No red run of the old races today (they were proven by probes on 2026-11-28 to 11-30).
- lazy-tour passed alone today (3 of 3, fast machine): no red line for it.

## c. Export and map

- WebKit Key popover Esc: the listener was attached in a passive effect, after the popover showed. Now in the commit (`useLayoutEffect`).
  RED 10:11:58 key-popover.test (called 0 times). arrows.spec WebKit 15 of 15 (x3) after.
- Very large PNG: a canvas the engine cannot paint answers nothing; the dialog's NO_PNG words follow. RED 10:26:23 png.test 3 failed.
- Map export: whole words wrapped; whole map unfocused; "Focused on:" line. RED 10:13:17 chip-words 4 failed, export-picture e2e
  "no cut label". Under the screen's no-overlap rule a chip with no room still shows its number, as on screen.
- Legend: the "makes" sample was fixed blue while arrows take the focused family's tone (screen and export). RED 10:23:48 legend 2.
- 500-card cap now in the dialog's words (reviewer ruling 1). RED 10:28:11 bounds.test.
