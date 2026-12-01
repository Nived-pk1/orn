# Step 8.7 notes: Phase 8 close

## Resume point

2026-12-01 10:00: items a and b written, check running; then commit both, then c, d, e, close.

## Start

HEAD 17768d2 = origin, clean (8.6 closed). Release build sizes: initial JS gzip Study 341,105 / Studio 345,090 (limit for all of 8.7: +200
per edition; aim +0). Main CSS 15,279.

## DECISIONS MADE ALONE

- Small-molecule rule applies to fixed-scale (textbook) drawings and to 1 or 2 carbons: no carbon means nothing to label; editor previews
  are not student screens, and the plain drawing of every demo species stays equal to RDKit's own (an existing test).
- CHEM-007 cap raised to 500 total (asked by the item: no family left unchecked), batches unchanged.
- Map export chips: where whole words have no free place they show the number, as on screen (no overlap rule kept).
- The legend sample takes the arrows' tone (ink when mixed) on screen too, not only in the picture.
- Item c also added the 500-card cap words (reviewer ruling 1 of 8.6 Part A).
- Items a and b were checked by one `npm run check` run and committed separately.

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

## d. Drawings

- "+": RED 10:43:47 textbook test (Condensed aldol step 2, arrow 2 over the "+", 11 samples). The before side's "+" are router obstacles.
- Ions: RED 10:48:50 chem-ions.test (labels touching in all three modes; ZnI2 left the picture). `chem/rdkit/fragments.ts`.
- Small molecules: RED 10:45:03 chem-rdkit "step 8.7" (ethene skeletal was not the condensed drawing).
- Tests CHANGED because the behaviour they stated changed (not weakened): chem-positions fixtures of two-carbon molecules now expect the
  carbon labels (positions still checked against the drawing); its atom-order molecule got a third carbon; chem-modes "modes differ" uses
  CCCBr instead of CCBr.

## e. CHEM-007

- The cap per species is now 500 (was 100); requests to the worker stay in batches of at most MAX_CHECK_BATCH (64), so "bounded" is: at
  most 500 probes per species, 8 requests; more is still reported as not compared. RED 10:52:56 plan-species.test.
