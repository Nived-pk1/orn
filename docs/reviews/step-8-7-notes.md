# Step 8.7 notes: Phase 8 close

## Resume point

2026-12-01 11:25: a, b, c committed and pushed; d (without d3) and e under check; then commit, full 3-engine run, close packet.

## Start

HEAD 17768d2 = origin, clean (8.6 closed). Release build sizes: initial JS gzip Study 341,105 / Studio 345,090 (limit for all of 8.7: +200
per edition; aim +0). Main CSS 15,279.

## DECISIONS MADE ALONE

- d3 (one or two carbons drawn Condensed) parked on a branch instead of changing five browser specs and the drawings' layout
  under the deploy deadline.
- CHEM-007 cap raised to 500 total (asked by the item: no family left unchecked), batches unchanged.
- Map export chips: where whole words have no free place they show the number, as on screen (no overlap rule kept).
- The legend sample takes the arrows' tone (ink when mixed) on screen too, not only in the picture.
- Item c also added the 500-card cap words (reviewer ruling 1 of 8.6 Part A).
- Items a and b were checked by one `npm run check` run and committed separately.

## QUESTIONS FOR THE REVIEWER

1. d3, "in Skeletal, at most two carbons is drawn Condensed" is NOT shipped. It is built and its chem tests pass on branch
   `wip/8.7d3-2026-12-01` (483f939), but the full Chromium run on it had 5 failures (525 passed, 41 skipped):
   (a) structures.spec:61 and :95 (a live spec) use ethanol, which then looks Condensed in Skeletal already; they need another molecule;
   (b) inspector-views.spec:43 and phone-pages.spec:61: axe "scrollable-region-focusable": the wider mechanism drawings scroll and the
       scroll box takes no keyboard focus (a real defect that the change exposes);
   (c) mechanism-editor.spec:200 (Pixel 7): the species rows no longer stack.
   Options: A. apply the rule to cards, equations and the inspector hero only, mechanisms stay as they are; B. apply it everywhere and
   fix (b) and (c) first. Recommendation: A (arrows on bonds are readable in a mechanism; the complaint was a bare "=" on a card).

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
- Small molecules (d3): NOT on master. See QUESTIONS 1.

## e. CHEM-007

- The cap per species is now 500 (was 100); requests to the worker stay in batches of at most MAX_CHECK_BATCH (64), so "bounded" is: at
  most 500 probes per species, 8 requests; more is still reported as not compared. RED 10:52:56 plan-species.test.
- A first full check on d and e failed 1 test (11:22): condensed-bonds, [K+].[O-][Mn](=O)(=O)=O at 11.7 px (floor 12): the first version
  moved every disconnected species. Now the parts are moved only when two labels of RDKit's own drawing touch; what read well is unchanged.
- The Phase 8 DoD "export equals the scene": export-picture.spec now holds the map picture against the screen (every box, as many arrows).
