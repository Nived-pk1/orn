RUN REPORT, autonomous run of 2026-12-07 (owner away until 16:00; plan to 15:45 IST)

WATCHDOG
  12/07/2026 07:36:43 watchdog started (stall limit 40 min, deadline 15:58)
  (the line above was already in .git/orn-watchdog.log when the run started; I touched
  .git/orn-heartbeat in every wait loop, at no time more than 10 minutes apart)

STOP HOOK
  It told me to continue many times during the long waits; I did not count them. Every time I
  re-read the run file and carried on.

ALL ITEMS FINISHED EARLY (about 10:40 IST), so the shutdown routine was run early.

TIMES OF FINISHED ITEMS (IST, approximate)
  9.2 section 0 (reviewer record, check runs) ....... about 07:50
  9.2 A, B, C ........................................ about 08:30
  9.2 close, deploy Study and Studio ................. 09:33
  9.3 design doc, 9.8 design notes (docs) ............ before 08:00
  9.6 written formula, deploy ........................ 10:34
  9.10a WebKit import diagnosis (docs) ............... 10:38

HASHES (master, all pushed)
  f176978 9.2 reviewer record, 9.3 and 9.8 design notes (docs)
  07c2e7b 9.2 A, B, C
  6975dd3 9.2 limits name linked records, dropped counts, shots script
  f7e2c94 9.2 docs (ADR-049 addendum 5, PROGRESS, plan row, notes)
  5549cda 9.2 deploy record
  13baa30 9.6 code
  cc3eb39, ef82458 9.6 notes and docs
  2f4accb 9.6 deploy record
  d2fa5b1 9.10a diagnosis (docs)
  (the commit of this report and the final state follow)

CHECK RESULTS (npm run check, 4 workers)
  9.1 failures re-run: 2 green runs, not reproduced (recorded as unproven)
  9.2 first full run: 2 red (replica.test.ts counts 3 to 2, subject changed); fixed
  9.2 final code: green (890 files / 9,408 tests, 600 s), green again after the docs commit (599 s)
  9.6 first run: 2 red (CHEM-010 now also found in two integration fixtures with no formula);
      tests changed (filter with a reason), a species-job rule list entry added
  9.6 final code: green (893 files / 9,420 tests, 606 s), green again after docs (603 s)
  npm audit --omit=dev: 0 vulnerabilities (9.2 and 9.6)

SIZES (release builds, gzip) vs the Phase 9 START (Study 341,458 / Studio 345,438)
  after 9.2: Study 341,543 (+85), Studio 345,470 (+32)
  after 9.6: Study 341,749 (+291), Studio 345.71 kB printed (about +270). Limit +2,000: inside.

TEST BANK (npm run accuracy, owner's 30 Nov export, 43 haloalkane cases)
  CLEAN 14, MARKED 28, WRONG 1, NOT RUNNABLE 0. WRONG id: hal-035 (a must_offer case that passes).
  Failing, on known-failing.json (max 4, may only shrink): hal-028 (the data names
  sodium cyanide, not potassium), hal-030, hal-036, hal-037 (no "aqueous" variant in the data).
  On the demo dataset inside check: CLEAN 4, NOT RUNNABLE 39.

ROUTE SEARCH TIMES (real data, 5 runs, 9.1 vs now, ms)
  2-Bromo-2-methylpropane to Nitriles: 14,12,13,13,11 (5 routes) vs 20,17,14,14,14 (2 routes)
  Propene to Propan-1-ol:              11,12,12,10,10 (10)       vs 14,15,13,12,12 (10)
  Benzene to Aniline:                  10,9,9,9,9 (9)            vs 12,13,11,11,12 (6)
  The searches stop on maxNodes 400, not on the 12 ms budget. No budget raised.

DEPLOYS
  9.2 (at f7e2c94): Study 70950189-145e-4c31-9c05-3565f2da0854
                    Studio 13ee5bc5-87b3-46fb-bb76-ee487791e742
  9.6 (at ef82458): Study 4ce7f32c-5c74-4a9e-8095-8c268830dfd7
                    Studio 9189ebf2-081d-420c-93be-c2c28aa00dc1
  Live specs (13 files by name), both deploys: Chromium 45 passed, 11 skipped, 0 failed; WebKit
    with
  one worker 44 passed, 12 skipped, 0 failed.
  Access check, both deploys: Studio answers 302 to cloudflareaccess.com; Study answers 200.
  Push: done after every commit.

SCREENSHOTS (git-ignored, read one by one)
  9.2: screenshots/9.2/ route-not-checked, card-limitations, koh-aqueous, koh-alcoholic, search-
    stopped-early
  9.6: screenshots/9.6/ kmno4, nabh4, kcn, h2so4: cards and inspector, light and dark. KMnO4
    hero typeset;
       KCN keeps its drawing because its species has no formula (the rule, and a CHEM-010
         finding in Studio).

9.10a RESULT
  Not a stall: about 15.5 ms per IndexedDB put in Playwright's WebKit; 35,201 records need about
    546 s, the
  script stopped at 500 s. Reproduced raw and in the app. No code change (fix changes the stored
    format).
  See docs/reviews/step-9-10a-webkit-import.md.

DECISIONS MADE ALONE (details in step-9-2-notes.md and step-9-6-notes.md)
  - 9.2: broader moves and moves beaten by a stated card are left out and counted, in words.
  - 9.2: the bank runner was written before its tests (no RED line; disclosed).
  - 9.2: 7 condition and 3 maxSteps fields added to the copied bank cases (listed in the notes).
  - 9.6: the 7.6 rule (one carbon, three heavy atoms) stays; 9.6 adds the salt rule on top.
  - 9.6: mechanism steps and editors untouched; CHEM-010 is INFO.
  - 9.6: tests whose subject changed were updated with a reason (rules.test count 9 to 10; two
    integration
    fixtures filter CHEM-010).

QUESTIONS FOR THE REVIEWER
  See "QUESTIONS" in docs/reviews/step-9-2-notes.md (node budget, route heading names the class
    not the chosen
  start, two identical-looking routes), step-9-6-notes.md (mechanism steps, the 7.6 rule),
    step-9-10a-webkit-import.md
  (paged record rows or real Safari first), and step-9-3-design.md / step-9-8-design.md (open
    points).

DISCLOSED
  - No limit, timeout, threshold or budget was raised. No test deleted, skipped or given a retry.
  - One Firefox e2e flake (precursor-explorer, 9 parallel workers) passed alone 6 of 6; not
    retried by config.
  - 9.1 check failures were not reproduced; no code was changed for them.
  - The 9 formulas written in the wrong order (H3N, BrH4N, H4N2, ClNO, H3NO, BaH2O2, BrLi,
    H3O2P, H3O3P) are
    for the content chat; I changed no data.

WIP BRANCHES
  None created today. (wip/8.7b-b2-2026-12-01 and wip/8.7d3-2026-12-01 are from the earlier run.)

RESUME POINT
  Nothing is half done. Next: the reviewer reads the notes; then 9.3 (after design approval),
    9.4, 9.5, 9.7 ...
  per docs/reviews/phase-9-plan.md. Worth doing first: the questions above.
