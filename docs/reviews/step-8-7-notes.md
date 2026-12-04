# Step 8.7 notes: Phase 8 close

## Resume point

See "Resume point (final)" at the end of this file.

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

## The close

- Full e2e on ab462d3 (11:37 to 12:57): parallel projects 1,372 passed, 244 skipped, 1 failed (1.2 h); serial projects 76 passed, 19 skipped, 1
  failed; ended 12:57. Failures: (1) WebKit `study-edition.spec:233`: unhandled "Importing a module script failed" around a reload;
  (2) Firefox-serial `navigator.spec:279`: axe color-contrast on inspector panel elements (the panel still fading in). Each then passed
  3 of 3 alone. Phone coverage: the Pixel 7 tests inside the specs (Chromium); the config has no separate phone projects.
- ADDED to the flaky list: both of the above.
- Screenshots (screenshots/8.7, opened): c-map-view (words whole and wrapped, key green like the arrows, "Focused on: Alcohols");
  c-map-whole (all families at full strength); d-aldol-step-2-condensed (long arrow above the "+", head on the attacked carbon beside
  the C-CH3 bond); d-salts (ions side by side; KMnO4 as RDKit draws it); screen-focus-alcohols (the screen before: cut labels, blue key).

## Resume point (final, 2026-12-01 13:00)

master is green on `npm run check`; not deployed. Open: the d3 question; the touch of the aldol head on the C-CH3 bond for the reviewer;
one full e2e run from a quiet start, then deploy per RELEASE.md if the reviewer agrees; Phase 8 review (phase-8-close.md).

# 8.7b (2026-12-01, afternoon)

## Resume point (8.7b)

STOPPED after item C, as the prompt allows. Done: section 0, A, B1, B3, C. B2 stopped (question below). A FRESH SESSION does D, E, F,
G and the close (check, full e2e, screenshots in screenshots/8.7b, docs, deploy, push). Nothing after section 0 is pushed. Sizes against
START and the screenshots are for that session too, unless listed under "Checks" below.

## 8.7b A. One or two carbons are drawn Condensed

- RED 15:59:13 `npx vitest run tests/integration/chem-rdkit.test.ts` -> 1 failed (C=C skeletal was not the condensed drawing).
- Only the d3 lines of 483f939 were taken (`tooSmallForSkeletal`, `draw.ts`); the ungated ion spreading was left out.
- Mechanism steps are told apart by `atomPositions` (only step drawings ask for positions): no contract change.
- Subjects changed because the product changed (same assertions): `chem-modes` "modes differ" CCBr -> CCCBr; `label-size`
  ethanoic acid -> propanoic acid; `structures.spec` ethanol on the PCC card -> 2-methylpropan-2-ol on the CH3MgBr + propanone card
  ("CH3 and CH2 labels" -> "CH3 labels": the molecule has no CH2).
- Scroll boxes: RED 16:00:09 (equation-scheme, family-structure-size, step-drawing) -> 3 failed. All three drawing boxes now take the
  keyboard focus with the name "..., scrolls sideways" (the step drawing only while it does scroll).
- Pixel 7 species rows: reproduced with the three wip files in place (mechanism-editor.spec:200, 3 failed of 6). The rows DO stack
  (same positions in all 6 runs); the test read the two boxes one after the other while the page was still scrolling. FIXED in the test:
  one reading. 6 of 6 after, with the wip files still in place. No product change.

## 8.7b B1. Arrowheads that end on an atom

- RED 16:32:44 `npx vitest run tests/integration/mechanism-textbook.test.ts` -> 1 failed (condensed aldol step 2, arrow 2: 1.1 units).
- The head now comes through the widest free angle of the atom when that angle is on the tail's side, and the router counts the whole
  head (not only the tip) against the 3-unit gap. 126 mechanism tests pass.

## 8.7b B2. Salts: STOPPED, no code changed

Crowding score (0 passes) on RDKit's own layout; "spread" is the existing fallback.

| Salt | Skeletal | Condensed | Full |
|---|---|---|---|
| NaOH | 0 | 0 | 0 |
| KOH | 0 | 0 | 0 |
| KMnO4 | 1 (short bond); spread still 1 | 0 | 0 |
| K2Cr2O7 | 0 (spread would be 1) | 0 | 0 |
| NaBH4 | 1 (labels); spread 0 | 1; spread 0 | 0 |
| LiAlH4 | 0 | 0 | 0 |

- KMnO4 Skeletal fails and the existing fallback does not fix it: the item says STOP and ask.
- NaOH and KOH pass the check although their labels touch (it counts only real overlap), so making it the gate alone would stop
  spreading them and break `chem-ions` (labels keep 6 units of air).
- A bond through an atom's OWN minus sign (NaOH Full) or through "Mn" is never counted: a label's own bonds are left out.

## 8.7b B3. Lone-pair dots beside a minus

- Measured on every demo step: the smallest gap between a dot and a minus sign is 3.22 px in Skeletal and 2.38 px in Condensed at the
  mechanism standard (at least 2 asked). No source change. The new test was never red; it guards the gap.

## 8.7b C. Map export and map print

- C3 RED 17:03:53 print.spec "the map prints" -> 1 failed (Arenes, Diazonium salts, Phenols not on the paper). Cause: in print the hidden
  controls changed the map's insets, the map was fitted again (scale 0.68 -> 0.79) inside the frozen view box. FIXED in
  `viewport-scene.tsx`. Also: no focus ring on the printed map; its drawing is at most 150 mm high (was 165) for the foot.
- C2 RED 17:05:28 map-caption.test (no module) and export-picture "a family page and the map" -> 1 failed.
- C1 RED 17:10:38 chip-notes.test -> 4 failed.
- Looking at the pictures found two faults in the first C1 build, both fixed: heads are drawn up to 1.6 x larger in map units when zoomed
  out (the first room kept was too small), and bare footnote numbers read as reaction counts (now "[1]").
- Tests changed because the behaviour changed: export-picture "Focused on: Alcohols" -> "Arrows: links of Alcohols" (now also expected on
  "Whole map"); chip-words "a box leaves room for one line": the chip is now numbered, not dropped.
- On the demo's "This view" the H2SO4 arrow to Alkenes has no free place even for a mark; it is listed under the picture.

## 8.7b QUESTIONS

1. B2: may the crowding check be tightened (air between labels; an atom's own charge sign and wide labels against its own bonds), or do
   NaOH, KOH and KMnO4 stay as they are?
2. C1: footnotes are written "[1]", not "1" as in the prompt, because chips already show bare reaction counts. Keep?
3. A: a species with NO carbon stays skeletal (there is nothing to label), although the prompt says "at most 2 carbons". Keep?

## 8.7b DECISIONS MADE ALONE and DISCLOSED

- Mechanism drawings are told apart by `atomPositions`. A step species whose position table is refused in a step without arrows is asked
  without positions and so follows the card rule (one or two carbons Condensed).
- The caption replaces "Focused on:" (one line for export and print).
- No contract change: the footnote fields ride on the chip object inside the navigator; `ARROW_SIZE` is now exported by render/svg.
- `mechanism-editor.spec` Pixel 7: a test race, fixed in the test; the rows did stack.

## 8.7b flaky, seen once and passing alone (not added to the accepted list)

- Firefox `inspector-views.spec:43` (3.0 min timeout in a 3-engine round; passed alone).
- Firefox `mechanism-drawing.spec:180` (34 s, in a 5-spec round; 5 of 5 alone).
- Chromium `print.spec` family page (1 PDF page instead of 2 or more, once; 4 of 4 alone). Worth a look in item E: it may be a real
  "printed before drawn" case.

## 8.7b Checks at the stop (after item C, 3f805de)

- `npm run check` (default workers): 880 files passed, 1 skipped; 9,350 tests passed, 1 skipped; lint 0 errors, 4 warnings.
- `build:smoke` passed for both editions.
- Sizes from the `build:smoke` builds, against the START figures recorded for ab462d3 (START was not rebuilt in this session): initial JS
  gzip Study 341,250 (+103), Studio 345,231 (+102), limit +200; main CSS 15,316 (+37, print rules); chem worker 74,398 (+105);
  export-host 8,050 Study / 8,047 Studio (no START figure recorded: the fresh session measures it).
- Browser specs run in three engines during the work: structures, export-picture, print, mechanism editor/drawing/pictures, arrows,
  inspector-views, phone-pages. No full run.

## 8.7b resume (2026-12-01 evening, prompt ORN_SONNET_8.7b_RESUME.md)

Start: HEAD a193b30, clean, stash empty; five commits pushed; reviewer answers recorded and pushed. +200 initial JS counted from ab462d3
(Study 341,147, Studio 345,129). Export-host START (a193b30, build:smoke): Study 8,050, Studio 8,047.

### B2 after the reviewer's answer 1: STOPPED by its own guard

- RED 17:50:21 crowding.test -> 3 failed. With the change, 451 chemistry tests passed, `chem-ions` unchanged.
- Guard (687 species with a structure, demo + real data; bond 28, 34, 40; three modes; drawn through the app's chem adapter by a
  scratch script, not through File > Import): 19 species change, 2 of them NOT expected:
  real `spc_3-hydroxy-2-methylbutanal`, `spc_3-hydroxy-2-methylpentanal`, Full at 28 px. Cause: rule (a): two labels 4.4 units apart
  (under 6), so Full counts as crowded and takes the other layout.
- Not on master. Kept on the local branch `wip/8.7b-b2-2026-12-01`. List: `docs/reviews/step-8-7b-b2-guard.txt`.

## 8.7b resume: answer 3 (no carbon is Condensed too)

- RED 17:51:45 chem-rdkit -> 1 failed (water and the others drew skeletal). After: `src` and `tests/integration` 8,901 passed, 1 skipped.
- B2 table again. The app now draws these salts Condensed in Skeletal, so the Skeletal column IS the Condensed one.

| Salt | current check (master): Skeletal=Condensed / Full | tightened check (branch): Skeletal=Condensed / Full |
|---|---|---|
| NaOH | 0 / 0 | 1, spread 0 / 0 |
| KOH | 0 / 0 | 1, spread 0 / 0 |
| KMnO4 | 0 / 0 | 3, spread 1 (bond) / 1 |
| K2Cr2O7 | 0 / 0 | 2, spread 1 (bond) / 1 |
| NaBH4 | 1, spread 0 / 0 | 1, spread 0 / 0 |
| LiAlH4 | 0 / 0 | 0 / 0 |

- With the tightened rule (b), KMnO4 and K2Cr2O7 still fail after the existing fallback: a second reason B2 stays stopped.

## 8.7b D. Code sweep items

- RED 18:11:30 `npx vitest run src/render/export src/features/navigator/export` -> 7 failed.
- Both walks stop at 64 levels and report "a part nested too deep" (the file is then not saved); export code that cannot load says so
  in its dialog with Retry; the failure log carries the cause; fonts are kept once fetched; a map with arrows and no key is reported.
- The other sweep lines are on the Phase 9 list in PROJECT_STATE.

## 8.7b E. The two full-run failures, and the one-page printout

- Firefox-serial `navigator.spec:279`: axe waited only for animations already running; the panel arriving after that was still fading.
  The test now waits for the panel's heading, then until nothing animates. 8 of 8 on `firefox-serial`.
- WebKit `study-edition.spec:233`: REPRODUCED (three workers, repeat 15; passes with one worker). `page.reload()` cuts off lazy chunks and
  the chem worker still being fetched; WebKit reports the cut import (Vite's preload helper) as an unhandled rejection of the page that is
  going away. **Can a real student hit it?** Not this one with anything to see: the page is being left. The related case IS real: an open
  tab after a deploy asks for chunk names that are gone. A lazy view then shows its failure words, but several fire-and-forget loads
  (full map, zoom to selection, chain reveal, map chips, owner picture) would just do nothing. Phase 9 item ("new version" notice). The
  test now waits until nothing is being fetched before each reload: 15 of 15 with three workers.
- Print: YES, printing can start before the drawings are in. (1) The browser's own Print menu cannot be made to wait. (2) Equation and
  inspector drawings on their way were not marked pending, so Ctrl+P did not wait for them either. Neither said anything on paper beyond
  the box. FIXED: both are marked; a page taken with drawings pending carries "Some drawings are still loading". RED 18:31:30 -> 6 failed.
  The single one-page family PDF was NOT reproduced and its cause is not proven (the test switches print emulation off just before
  `page.pdf`, so a late media event could bring the screen list back).

## 8.7b G. CHEM-007

- RED 18:51:10 plan-species.test -> 1 failed (a listed class past the bound was not probed). Listed classes are probed first now.
- Timing (speed check 0.11 s; the worker's own check code run in Node by a scratch script, not through the Studio UI; 622 species with a
  structure; batches of 32):
  - The owner file `ORN-real-data-2026-11-24` AS IT IS holds NO class pattern: 0 probes at either cap, 0.07 s.
  - With the 124 patterns of `FAMILY-PATTERNS.orn.json` laid over its families: cap 100 = 2.43 s (62,200 probes), cap 500 = 2.96 s
    (77,128 probes). Three rounds each, within 0.01 s.
- There is no budget for this check (bench entry `budgetMs: null`), so none is passed. It runs in the chem worker.

## 8.7b F. QA list and card snapshot

- `docs/reviews/screenshot-qa-list.md`: 14 checks.
- `export-picture.spec` "holds every text run of the card": title, status words, names, conditions, "major", 2 drawings. It passed the
  first time it ran (a guard, no red line).

## 8.7b resume point (PAUSED by the owner, 2026-12-01 evening). READ THIS FIRST

Done and committed: section 0, A, A2 (no carbon is Condensed), B1, B3, C, D, E, F, G. `npm run check` green on a89b154: 884 files
passed, 1 skipped; 9,365 tests passed, 1 skipped; lint 0 errors, 4 warnings. B2 stays stopped (its guard; branch
`wip/8.7b-b2-2026-12-01`, local only; list in `step-8-7b-b2-guard.txt`).

NOT done, in this order (the CLOSE):
1. ONE full 3-engine e2e run (`npm run e2e`, about 80 min, quiet laptop). One was started and STOPPED about 2 minutes in: it counts
   for nothing (its "Target crashed" and 0 ms failures are the stop).
2. Screenshots in `screenshots/8.7b/`: copy `Claude outputs/8.7b-resume/zz-shots.spec.ts` to `tests/e2e/`, run in Chromium (never
   run yet: expect to adjust selectors), delete it after. It covers small molecules on cards light and dark, aldol steps 1 and 2 in
   Skeletal and Condensed, the salts in three modes in the inspector. Map export view and whole and the map print page come from
   export-picture.spec and print.spec (they write to screenshots/8.6/); the Pixel 7 editor from mechanism-editor.spec. OPEN and ZOOM
   each, one line each, then walk `screenshot-qa-list.md` in these notes.
3. Sizes (build:smoke) against ab462d3: initial JS Study 341,147 / Studio 345,129 (+200 limit; at a193b30 it was +103 / +102); main CSS
   15,279; chem worker 74,293; export-host START a193b30 Study 8,050 / Studio 8,047. NOT measured since a193b30.
4. Docs: PROGRESS, plan row 8.7 (B2 open: say so), PROJECT_STATE, `phase-8-close.md` (DoD table: QA list line, card snapshot).
5. Deploy per RELEASE.md (Study, live specs Chromium + WebKit with exact paths, WebKit one worker, Studio, Access check), push. A full
   run with failures outside the flaky list means NO deploy without the reviewer. Do NOT tag, do NOT mark Phase 8 passed.
6. Report as the prompt says, plus the guard 1 list of B2.

## 8.7b close (2026-12-02): run, pictures, sizes done; NOT deployed, NOT pushed. READ THIS FIRST

Tree before: b1bbb03, clean. Speed check 0.12 s.

### Full e2e (`npm run e2e`, 15:49 to 17:10, b1bbb03): NOT clean
Parallel projects: 1,374 passed, 244 skipped, 2 failed (1.2 h). Serial: 74 passed, 19 skipped, 3 failed.

1. `navigator.spec` "axe: nothing serious on the navigator screen", all three serial projects. CAUSE: item E put its wait in the wrong
   test. The 1 Dec failure was "axe: nothing serious with a hub selected" (then line 279); the wait went into this one, where nothing is
   selected, so the inspector heading never appears. Item E's "8 of 8" did not show what it claimed. FIXED (test only): the wait moved to
   the hub-selected test. Both tests, three serial projects, repeat 4: 24 passed.
2. Firefox `arrangement.spec:136`: alone, 1 of 5 failed the same way. The page was still the map with "Aldehydes -> Alcohols" selected:
   the double click on the Alcohols box landed on an arrow (as in 8.5d). Moving map is a guess, not proven. Not on the flaky list. No change.
3. Firefox `mechanism-drawing.spec:180` (the editor dialog did not open in 30 s): 5 of 5 alone. Seen once in 8.7b before. Not on the list.

By RELEASE.md: no deploy until the reviewer approves.

### Sizes (build:smoke): LIMIT PASSED
| | START | now | change |
|---|---|---|---|
| initial JS Study (ab462d3) | 341,147 | 341,478 | **+331** (limit +200) |
| initial JS Studio (ab462d3) | 345,129 | 345,433 | **+304** (limit +200) |
| main CSS (ab462d3) | 15,279 | 15,316 | +37 |
| chem worker (ab462d3) | 74,293 | 74,394 | +101 |
| export-host Study (a193b30) | 8,050 | 8,219 | +169 |
| export-host Studio (a193b30) | 8,047 | 8,218 | +171 |

At a193b30 initial JS was +103 / +102, so the rest came after it (not measured per commit). No change made: ask first.

### Checks
`npm run check` (4 workers): 884 files passed, 1 skipped; 9,365 tests passed, 1 skipped; lint 0 errors, 4 warnings. `build:smoke` passed;
`npm audit --omit=dev`: 0 vulnerabilities. (A first run stopped on lint errors in a helper script under `Claude outputs`; renamed.)

### Screenshots (opened; `screenshots/8.7b/`, map and print from the full run in `screenshots/8.6/`)
- a-ethene-ethanol light/dark: ethene and ethanol Condensed; ethene's LOWER bond line runs into the left "2" (zoomed, light).
- a-iodoform light/dark: three separate I labels; paper behind drawings in dark.
- b-aldol step 1 and 2, Skeletal and Condensed: arrowheads end clear (retaken without the import toast).
- s-salts, three modes: NaOH/KOH ions apart; KMnO4 bonds crowd "Mn"; B- and Al- Full bonds run at the minus (B2, open).
- export-map-view: chips off arrowheads, "[1]" to "[3]" and the unmarked H2SO4 listed. export-map-whole: all boxes full, caption.
- print-map.pdf: all boxes, "No family selected: boxes only".
- print-map-selected.pdf: words CUT ("Acidified pota…", "CH3MgBr, Dieth…"); a blue frame round the map (looks like the focus ring);
  "aq. KOH" sits against Alcohols over the arrowhead.
- phone-mechanism-editor-pixel7: fields fit; the species rows are not in the picture.
- Not captured: a card or inspector of iodoform on the print PDF was not re-judged.

### QA list walk (by eye)
1 FAIL (print map, family selected). 2 NOT MEASURED (printed map's small text looks well under 11 px). 3 pass. 4 FAIL (ethene card;
B2 salts). 5 pass. 6 pass. 7 FAIL (print map, family selected). 8 pass. 9, 10, 11, 12, 13: not judged from pictures (specs in the full
run). 14 pass for captions; the "still loading" line was not pictured.

### Open, in order
Reviewer: (a) deploy approval or not; (b) the size limit; (c) ethene subscript; (d) printed map with a selection; (e) arrangement:136 and
mechanism-drawing:180; (f) B2. Then deploy per RELEASE.md and push.

# 8.7c (2026-12-03, prompt ORN_SONNET_8.7c_PROMPT.md)

Start: b7568fa, clean, stash empty. Section 0: pushed; reviewer's record (84e4281); b7568fa deployed (4d28a50).

## 8.7c A. Printed map with a family selected

- RED 17:35:18 `playwright test print.spec.ts --project=chromium -g "family chosen"` -> 1 failed (box-shadow: the focus ring).
- RED 17:37:56 same, soft assertions -> 1 failed: ring; "CH3MgBr, Dieth…" and "Acidified pota…"; aq. KOH only "1"; six chips over heads.
- FIX: while printing the canvas draws `map.at(scale, true)` (the picture export's chips); footnotes in the print foot; `footnotesOf`
  takes the scene and marks; print.css drops the ring's box-shadow. GREEN 17:40:39 print.spec (map tests) 2 passed; map-selected 1 page.
- The earlier test "the map prints" never focused the map, so the ring (a box-shadow, not an outline) was not covered.

## 8.7c B. Ethene's bond and the subscript

- Measured first: RDKit leaves 3.2 units everywhere but at the offset line of a C=C at a terminal "CH2" (ethene -2.1 to 0.8, propene
  1.8, but-1-ene 0.4). "Standard gap" taken as 3 units (the curved arrows' GAP), euclidean from each glyph box.
- RED 17:55:14 `vitest run subscript-bonds.test.ts` -> 4 failed, 1 passed (the equal-lines guard).
- FIX: `chem/rdkit/clear-subscripts.ts`, called for a condensed drawing only, atoms whose label has a subscript only. GREEN 17:55:46.
- 1,199 drawings fingerprinted before and after (demo and awkward set, 3 modes, 4 standards, with positions at 44): only ethene,
  propene and but-1-ene changed (Condensed; ethene also as drawn in Skeletal). All are condensed labels with subscripts: no STOP.


## 8.7c C. Firefox arrangement.spec:136

- CAUSE: the TEST clicked while the map still moved. The map is fitted once without the lazy toolbar and again when it arrives: the boxes
  move up 38 px (box y 345 to 307, 1280 x 800). A double click begun before that: the first click hits Alcohols at y 365, the second,
  at the same point, hits the arrow Aldehydes to Alcohols below the moved box.
- EVIDENCE (Firefox): 20 instrumented runs, 5 failed, each with exactly those two pointerdown targets and box positions. 12 loads with NO
  click: 2 caught the same jump about 20 ms after the toolbar appeared, so no click causes it.
- NOT a hit-testing fault: on a still map, with each of the 15 families selected, the middle of 225 boxes hit its own box, 0 missed.
- RED 18:11:35 `arrangement.spec:136 --project=firefox --repeat-each=20` -> 2 failed, 18 passed. FIX (test only): toolbar visible, then
  `viewSettled`. After: 18:15 39 of 40 (the one: the app did not load in 90 s, before the test reached the map); 18:18 40 of 40.
- DISCLOSED: a person could meet the same jump in the first moment after the map appears (longer on a slow connection, since the toolbar
  is its own chunk). Not changed here.

## 8.7c A, second part: a count with no room was dropped silently

- Found in the 8.7c print picture (inspector open): one "2" chip of the Aldehydes pair was gone, not listed. The picture export too.
- RED 18:56:30 chip-notes.test -> 1 failed; print.spec "family chosen" -> "Expected >= 10, Received 9".
- FIX: `resolveChips` (whole) lists it: "Not marked on the arrow from A to B: 2 reactions". Footnotes sit side by side under the key
  (one per row pushed the print to 2 pages). print.spec three engines 15 passed; export-picture three engines 12 passed.
- Also: `footnoteLines` moved to `map-chips.ts` (an import of `map-caption` from the export chunk made a new chunk, +12 bytes initial).

## 8.7c close: affected specs

- 18:33 print, structures, arrangement, export-picture, three engines: 54 passed. mechanism-drawing:180 x 5 per engine: 15 passed.
- Later reruns after code changes: Firefox export-picture:174 failed once (load), then 12 of 12; Firefox arrangement:45 failed once
  (load), then the spec 7 of 7 with one worker. Cause of both: "layout did not answer within 2000 ms" and neither did the fallback (a
  known load behaviour, step T); the app says the navigator could not be drawn. Nothing in 8.7c touches layout.

## 8.7c screenshots (opened; `screenshots/8.7c/`)

- print-map-selected.png (A4, inspector closed): whole words, "[1] aq. KOH" listed, no blue frame, nothing on a head or box.
- print-map-selected-inspector.png (A4, inspector open): "[1]" to "[3]", two "Not marked" lines, one page; box text is small.
- export-map-view.png: the same words and the "2 reactions" line.
- ethene-card-light.png / -dark.png: both bond lines end clear of the "2" and are equal; paper behind the drawings in dark.

## 8.7c QA list walk (by eye, these pictures)

1 pass. 2 FAIL (printed map box text about 6 to 10 px; unchanged since 8.6). 3 pass. 4 pass. 5 pass. 6 pass. 7 pass. 8 pass.
9 not judged (Studio pictures; the live study-edition spec covers it). 10, 11, 13 not judged from pictures. 12 faded families are very
light on paper (the focus fade). 14 pass.

## 8.7c RESUME POINT (2026-12-03, saved at the owner's request). READ THIS FIRST

Done: section 0 (8.7b deployed: Study b35b05fc, Studio dd931bef, from b7568fa); A (20152bc); B (24d2274); C (831e6ec); the A second
part, docs (PROGRESS, plan row 8.7 DONE, PROJECT_STATE, phase-8-close.md) and these notes (the commit holding this text).
Left, in order:
1. `npm run build:smoke`; sizes against b7568fa (b7568fa: Study 341,462, Studio 345,436 initial JS gzip; 8.7b close: main CSS 15,316,
   chem worker 74,394, export-host 8,219 / 8,218); `npm audit --omit=dev`. With one fixed commit stamp, before the last chip-words
   change: Study 341,467 = b7568fa's; Studio 345,424 against 345,422 (+2, no initial module changed).
   Modules grown a193b30 -> b7568fa, initial (source bytes before minify): export-lazy.tsx +1,209, plan-species.ts +134,
   term-view.tsx +20 (initial gzip +229 Study, +206 Studio). Lazy: printing.ts +668, map-picture.tsx +220, svg-clone.ts +164,
   fonts.ts +146, dom-to-svg.ts +95, depiction.tsx +78, use-picture.tsx +67.
2. Add the sizes to these notes and PROGRESS, commit, push.
3. Deploy per docs/RELEASE.md (Study, live specs Chromium + WebKit with exact paths, WebKit one worker, Studio, Access check), record
   both versions, push. Do NOT tag, do NOT mark Phase 8 passed.
4. The report as the prompt says (`Claude outputs/ORN_SONNET_8.7c_PROMPT.md`).

Saved with this commit: `npm run check` green (885 files passed, 1 skipped; 9,371 tests passed, 1 skipped; 0 lint errors, 4 warnings).
The live spec list for the deploy is in `Claude outputs/8.7c-resume/live-specs.txt`. Commits since 4d28a50 are not pushed.

## 8.7c close: sizes and audit (2026-12-04, on 96cd546)

- `build:smoke` passed. Initial JS gzip: Study 341.46 kB (line 346), Studio 345.44 kB (line 350). `npm audit --omit=dev`: 0.
- Exact bytes, b7568fa and 96cd546 both built from `git archive` outside git (same "unknown" commit stamp):
  | | b7568fa | 96cd546 | change |
  |---|---|---|---|
  | Study initial JS | 341,463 | 341,458 | -5 |
  | Studio initial JS | 345,431 | 345,421 | -10 |
  | main CSS | 15,316 | 15,316 | 0 |
  | chem worker (lazy) | 74,394 | 75,264 | +870 (`clear-subscripts.ts`) |
  | export-host Study / Studio (lazy) | 8,220 / 8,217 | 8,077 / 8,075 | -143 / -142 |
- The +0 limit on initial JS holds.
- Modules grown a193b30 -> b7568fa, initial (source bytes before minify): `export-lazy.tsx` +1,209, `plan-species.ts` +134,
  `term-view.tsx` +20. Lazy: `printing.ts` +668, `map-picture.tsx` +220, `svg-clone.ts` +164, `fonts.ts` +146,
  `dom-to-svg.ts` +95, `depiction.tsx` +78, `use-picture.tsx` +67.

## 8.7c deployed (2026-12-04). The resume point above is finished

Study e671de22, Studio 9054027e, from bbbb060. Live specs: Chromium 45 passed, 11 skipped; WebKit one worker 44 passed, 12 skipped.
Access check passed. Not tagged; Phase 8 not marked passed.
