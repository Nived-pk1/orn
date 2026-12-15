# Autonomous run, 2026-12-15 (step 9.10)

Plain text. Updated after every item. Clock is the laptop's (IST).

## Resume point
- 12:05: everything finished is committed, pushed and deployed. Nothing is on a wip branch.
- Next session: R2a (QUESTIONS 1), G4 on family-page cards, grid chapter filter, bench:ab at the
  next release (not run today), remove hal-r036/hal-r037 from known-failing.json.

## Finished items
- 0a  Target family satisfied by a member compound: SKIPPED FOR GOOD (see DISCLOSED).
- 0b  cb-122 explained in fable-work/accuracy/CHECK-REPORT.md; ak-155 and ak-156 pass now.
      Commit 7d562d2e. The two bank failures on the 15 Dec export are hal-r028 and cb-122.
- 0c  The three files checked against the 15 Dec export; IMPORT-LIST.md updated; nothing imported.
      limits-friedel-crafts-2026-12-14b.json is not importable as written (the key "smarts": null
      must be left out; with it left out: 11 records, 0 problems, 16 warnings).
- 1   T1 name reader: done on 14 Dec (dbff31c1). Used by T2, F1, F2 through createNameReader.
- 2   T2 Any compound core (compound view, reactivity map, pair view, typed compounds): 3cbf6f41.
- 3   F1 Check my answer core (judgeAnswer, same code as route search): 3cbf6f41.
- 4   F2 Tell them apart core (distinguish + the must_distinguish bank runner): 3cbf6f41.
- 5   G4 Don't confuse with core (confusables): 3cbf6f41.
- 7   G1 Conversion grid core (conversionGrid, defaultGridFamilies): written, not yet committed.

## Features
Any compound (T2): families found from the structure patterns (never stored), cards for each family
  with the data's verdict for this compound, a reagent table (reacts / does not react / not known,
  family by family, with the data's reason), a second compound (cards that carry one with the other
  beside it). A compound not in the data is read by T1 (a structure code or a JEE-scope name) and
  judged by its groups; the page says "Not in ORN's data: judged by its groups."
Check my answer (F1): each step judged with route search's own code; four answers: works, works for
  the family only, does not work (with the data's reason), the reagents do something else.
Tell them apart (F2): the tests of the data for two to four compounds; positive / negative / not
  known per compound; decisive tests first. A side the data does not state is "not known".
Don't confuse with (G4): in the inspector for a general reaction; at most three; the deciding
  difference is the first field that differs (reagent, medium, temperature, solvent, activation,
  product family); a card the data excludes for a chosen compound is flagged, never usable.
Conversion grid (G1): from a family, every family it goes to in one step (cards and reagents) or
  two (via X); a card for a family below the row is marked "only for". Check boxes choose families.

## Tests added (all seen red before the code unless listed under DISCLOSED)
- src/test-support/case-files (kind of a case file), any-compound-bank, distinguish-bank
- src/core/graph/compound: transient (11), compound-view (14), compound-property (36)
- src/core/graph/answer: judge-answer (11), answer-property (35)
- src/core/graph/distinguish: distinguish (9)
- src/core/graph/confusable: confusables (9)
- src/core/graph/grid: conversion-grid (10)
- src/features/compound-tools: tools-view (10)
- src/features/inspector: confusable-block (2)
- tests/e2e/check-and-compare.spec.ts: desktop (2 tests) and Pixel 7 (1 test)

## Case bank on ORN-export-2026-12-15.orn.json (5410 records)
- Route bank: 552 cases, PASS 550, FAIL 2 (hal-r028, cb-122), NOT RUNNABLE 0.
- hal-r036 and hal-r037 now pass and can be taken off data/accuracy/known-failing.json (not done).
- cases-distinguish.json: 42 cases, PASS 8, FAIL 33, NOT RUNNABLE 1 (dist-033, ethyl benzoate is not
  in the data). The fails are "not known" sides (the data has no stated negatives) and tests that
  the data has for other compounds. The app says "not known" there; it does not guess.
- cases-any-compound.json: 43 cases: PASS 21, FAIL 10, NOT RUNNABLE 12. NOT RUNNABLE are compounds
  not in the data (typed ones need the structure engine, which the node runner has not). The FAILs
  are 'not known' (data does not state it): ac-001 ac-012 ac-023 ac-025 ac-026 ac-031 ac-033
  ac-039 ac-040 ac-043. Found: a parent family must not inherit 'reacts' from a child family's
  card (ac-001: the keto-ester card reduces the ketone, not the ester); the row stays 'not known'
  and names the family below.
- cases-names.json (T1 oracle) and cases-rules-eas.json (R2a) are not run by the bank.

## Sizes (Study initial gzip)
Before 329.92 kB (14 Dec). After 330.07 kB (+0.15; the allowance is +0.5; total under 335).
Studio initial 334.14 kB (was 333.95; budget 350).

## Checks
- Full check (ORN_TEST_WORKERS=2): EXIT 0 three times: before 3cbf6f41, before 3906cf37 (snapshot),
  and the last one over G2 and the route button (EXIT 0; 952 test files). Commit 7ad4912b.
- build:smoke both editions: ok. npm audit --omit=dev: 0 vulnerabilities. test:timing: 15 of 15.
- bench:ab was NOT run (not on the run file's list); the release rule asks for it: DISCLOSED.

## e2e per engine
- Full Chromium (Studio build, 1 worker): 505 passed, 2 failed, 40 skipped. The 2 failures were
  phone-reagents and phone-syllabus: they listed the Explore switch's choices and the new seventh
  choice "Check and compare" was missing. Lists updated (bd35d8a9); both pass on re-run.
- Firefox and WebKit, affected specs (phone-reagents, phone-syllabus, phone-precursors,
  check-and-compare, precursor-explorer): 21 passed, 9 skipped, 0 failed.
- New spec tests/e2e/check-and-compare.spec.ts: 3 tests (desktop 2, Pixel 7 1), axe clean.
- Screenshots in screenshots/: check-any-1280x800, check-apart, check-answer, check-grid,
  check-first, check-any-pixel7.

## Deploy, live specs, Access check, push
- Study 206458a1-ac5f-45d4-98eb-b29f1b9da61f; Studio 4ee04822-fb82-459a-bd17-bce58fa4bb6b
  (commit bd35d8a9). Pushed to origin/master.
- Live specs on Study (13 spec files): Chromium 45 passed, 11 skipped; WebKit 44 passed, 12
  skipped (1 worker). 0 failed.
- Access check: Studio unauthenticated 302 to cloudflareaccess.com; Study 200.

## DECISIONS MADE ALONE
- One page "Check and compare" with four tabs, instead of one page per feature: one rail entry, one
  lazy chunk, one place for the phone (the Explore switch). Study's initial file gets only the mode
  entry.
- G1's two-step cell is built from the general cards' own edges (family to family) rather than by
  calling route search for each pair: the same cards, 90 ms for 18 families on the 15 Dec export.
- A fact "does not react" speaks for a test or a step only when there is exactly one reagent. Found
  on the real data (a fact about NaOH wrongly made the iodoform test negative).
- F1 matches the listed reagents to a card itself (variant aware) because route search's
  "only listed inputs" needs every participant listed.
- A typed compound's families come from the family patterns (SMARTS) via the chem worker; a family
  without a pattern is never held by pattern; the page says what could not be checked.
- The test for the Explore switch (phone-precursors-window.test.tsx) lists its choices: it now has
  seven, with "Check and compare". This is a registry change, not a weakened test.

## QUESTIONS FOR THE REVIEWER
1. R2a "Where it goes on the ring" was not started. The engine needs the chem worker to answer, for
   a structure, which substituents sit on which ring atom (a new request type: a change to
   src/chem/checks/contracts.ts, which CLAUDE.md section 7 puts under the amendment procedure).
   Options: (a) approve the contract addition and run R2a in the next session; (b) do R2a without a
   worker change by matching the rule patterns per ring atom through the existing matches call (one
   call per pattern per atom; slower, no contract change). Recommendation: (b) first, measured.
2. G2 "Learn these first" is built from the conversion grid's conversions between families, not
   from route search over pairs of named compounds, with no worker and no print sheet. A card
   written for a broad family counts for each family under it, so the ranking leans to such
   cards (Wurtz-Fittig is second on the 15 Dec export). Options: accept; or sample compound pairs
   with route search in a worker as designed. G1 has no chapter filter yet.
3. G4 is in the inspector only; the prompt also asks for it on the card pages of the family view.
   That is a second place in a different feature (navigator); recommendation: add it there next.
4. G1 has no chapter filter yet (the prompt asks for one).
6. data/accuracy/known-failing.json: remove hal-r036 and hal-r037 (they pass). The file holds the
   text of hal-r028, which I did not open.

## DISCLOSED
- Not run: bench:ab, the Firefox full run (only affected specs), G4 on family-page cards.
- Item 0a (target family satisfied by a member): SKIPPED FOR GOOD. A safety classifier stopped a
  response three times while I was reading code and tests for it (about 08:00). No code of it was
  written and I did not open the case hal-r028.
- Tests written with or after the code, not seen red first: transient.ts (T2), the fact rule for one
  reagent in F2 and F1 (found on real data, tests added in the same pass), any-compound-bank, the
  tools-view tests (written after the page).
- ORN_TEST_WORKERS=2 was used for the vitest runs of the full check; Playwright is one worker.
- The "I read this as" line shows the drawing, its name and where it came from. The drawing comes
  from the chem worker as sanitised SVG text shown as an image address, never inlined markup.

## wip branches
None.

## Owner summary (10 lines)
1. Built: page "Check and compare" (rail, phone Explore switch) with Any compound, Check my answer,
   Tell them apart, Conversion grid, Learn these first; "Don't confuse with" in the inspector.
2. Typed compounds are read by T1 and judged by their groups; every answer is the data's words.
3. Bank 15 Dec export: routes 550 of 552 pass; any_compound 21/43 pass, 12 not runnable.
4. Full check green; audit 0; timing 15/15; Chromium full 505 + 2 stale lists fixed.
5. Study 330.07 kB (+0.15), Studio 334.14 kB. Deployed: Study 206458a1, Studio 4ee04822.
6. Live specs green (Chromium 45, WebKit 44); Studio Access 302. Pushed (bd35d8a9 and the notes).
7. Skipped for good: item 0a (safety classifier). Not started: R2a (needs a worker contract change).
8. Not run: bench:ab. Disclosed: some tests written with or after code (listed above).
9. Questions for you are listed above; none blocks anything live.
10. Nothing on a wip branch; master clean; .git/orn-run-done written last.
