# Phase 8 close packet: Export and visual polish

Reviewer verdict 2026-12-04: PASSED (PROGRESS, Step 8.7)

Written by the implementing agent (autonomous run, 2026-12-01). Phase 8 WAITS for the human reviewer: nothing here marks it passed,
and nothing is tagged.

## What Phase 8 built

- Study inspector redesign, map focus and clean-up, one visual system, light and dark, phone layouts (8.1 to 8.4g).
- Core correctness (step C) and test speed (step T).
- Curved-arrow mechanism drawings, one size rule for structures, owner pictures (8.5 to 8.5h).
- Export pictures (SVG, PNG) from a card, a family page and the map; a print stylesheet (8.6).
- 8.7: the flaky list, export and map fixes, drawing fixes, CHEM-007's cap.

## 8.7c (2026-12-03): the current state

This section replaces the figures and states below it. Detail: step-8-7-notes.md, "8.7c".

| Line | Evidence now | State |
|---|---|---|
| Every view passes the screenshot QA list | walked over screenshots/8.7c | checks 1, 4, 7 now pass; check 2 NOT MET on the printed map |
| Card picture holds the card (snapshot) | export-picture.spec, three engines | passed |
| Full e2e, three engines | 8.7b run: 1,448 passed, 5 failed (accepted by the reviewer); no new full run (not asked) | affected specs passed |
| Size | initial JS against b7568fa, same stamp: Study -5 bytes, Studio -10 | within +0 |
| Deploy | 8.7b deployed 2026-12-03, 8.7c deployed 2026-12-04; live specs and Access check passed | done |
| B2 (salts) | dropped by the reviewer; Phase 9 owner question | dropped |

Phase 8 is NOT marked passed: it waits for the reviewer's look.

## 8.7b (2026-12-02): the earlier state

The tables below are the 8.7 state (ab462d3); this section replaces their figures. Detail: step-8-7-notes.md, "8.7b close".

| Line | Evidence now | State |
|---|---|---|
| Every view passes the screenshot QA list | docs/reviews/screenshot-qa-list.md, walked by eye | NOT MET: checks 1, 4, 7 fail; 2 not measured |
| Card picture holds the card (snapshot) | export-picture.spec "holds every text run of the card" | in the full run, passed |
| Full e2e, three engines | 1,448 passed, 5 failed | NOT CLEAN |
| Size limit +200 initial JS | Study +331, Studio +304 | NOT MET |

At 8.7b: not closed and not deployed.

## Definition of Done (IMPLEMENTATION_PLAN section 3, line by line)

| Line | Evidence | State |
|---|---|---|
| Exported SVG equals the on-screen scene (snapshot test) | The picture is made from the same components (UI_ARCHITECTURE 17). export-picture.spec holds the map picture against the screen: every box name, as many arrows (added 8.7). Not a pixel or DOM snapshot; card and family pictures are checked by their words and drawings. | MET IN PART: reviewer to say if a stricter snapshot is wanted |
| No a11y violations at "serious" or above | axe-screens.spec (every screen, light and dark) and axe checks in 80 spec files | In the full run (below): passed, but for the two intermittent failures |
| Study shows no author or developer wording | study-edition.spec ("no editing anywhere"), check-edition.mjs in build:smoke | In the full run (below): passed, but for the two intermittent failures |
| Every view passes the screenshot QA list | No list file named "screenshot QA list" exists in the repo. Each step's screenshots were opened and judged (screenshots/8.x, PROGRESS lines). | NOT PROVABLE as written: question for the reviewer |
| Motion respects reduced-motion | base.css rules (system and Settings); map-motion.spec; settings-window test | In the full run (below): passed, but for the two intermittent failures |
| Exports open in a browser | export-picture.spec opens the SVG and decodes the PNG in three engines | In the full run (below): passed, but for the two intermittent failures |

## Sizes (release builds)

Initial JS gzip: Study 341,147, Studio 345,129. Against the 8.7 start (341,105 / 345,090): +42 / +39 (limit +200). Main CSS
15,279 (0). Lazy: navigator-canvas 41,413 (Studio 41,106), export-host 7,919, chem worker 74,293 (+583).

## Checks and full e2e

`npm run check` on ab462d3: 878 files passed, 1 skipped; 9,330 tests passed, 1 skipped. `build:smoke` passed; audit: 0 vulnerabilities.

Full e2e (`npm run e2e`, 11:37 to 12:57, ab462d3): parallel projects 1,372 passed, 244 skipped, 1 failed (1.2 h); serial projects 76 passed, 19 skipped, 1
  failed; ended 12:57. Failures: (1) WebKit `study-edition.spec:233`: unhandled "Importing a module script failed" around a reload;
  (2) Firefox-serial `navigator.spec:279`: axe color-contrast on inspector panel elements (the panel still fading in). Each then passed
  3 of 3 alone. Phone coverage: the Pixel 7 tests inside the specs (Chromium); the config has no separate phone projects.

So the full run was NOT clean. By RELEASE.md no deploy follows without the reviewer's approval, and it was also at the 13:00 cut-off.

## Open items

- d3, "one or two carbons drawn Condensed in Skeletal": built, NOT on master (branch wip/8.7d3-2026-12-01); see step-8-7-notes
  QUESTIONS 1.
- Condensed aldol step 2: the "+" crossing is fixed and tested. "Touches the C-CH3 bond tip": the bond test allows an arrow near its own
  head; look at the screenshot.
- Phase 9 lazy lever: the equation scheme (about 4.6 KB in the entry chunk).
- Content and owner items: mechanisms with atom maps (docs/reviews/mechanisms-survey.md), family patterns
  (docs/reviews/family-patterns-chem007.md), the "Not in a family yet" box, sugar pictures.

## The flaky list as it stands

The table in docs/reviews/step-8-7-notes.md, section a, plus the two from the final run:
WebKit `study-edition.spec:233` (module import cut by a reload) and Firefox-serial `navigator.spec:279` (axe during the panel fade).

## Self-review

- Done as asked: flaky list, the three unit tests, Key popover Esc, blank PNG, map labels and fade and caption, legend colour, the
  "+" crossing, ions apart, CHEM-007.
- NOT done: d3 (small molecules Condensed in Skeletal). 8.7 is therefore not complete, and plan row 8.7 is not marked DONE.
- NOT deployed: the full run ended after the 13:00 deploy cut-off. Production still runs the 8.6 Part B release (f0f89aa).
- Tests changed with behaviour or added: export-picture (map words, fade, caption, held against the screen), the textbook test (plus
  signs), and the flaky specs (waits on state). No test was deleted or skipped, no timeout or threshold of a test was raised.
- The product bound MAX_CLASS_PROBES went from 100 to 500, as item e asked ("no family left unchecked").
- The red runs of the old test races (item a) were not repeated: they were proven by probes on 2026-11-28 to 11-30. lazy-tour could
  not be made to fail alone today.
- Screenshots opened: c-map-view (whole words wrapped, key arrow green like the arrows, "Focused on: Alcohols"), c-map-whole (every
  family at full strength), d-aldol-step-2-condensed (the long arrow passes above the "+"; its head still lands on the attacked
  carbon beside the C-CH3 bond), d-salts (MgBr2 and ZnI2 ions side by side; KMnO4 is RDKit's own cramped drawing, unchanged).
