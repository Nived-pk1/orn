# Autonomous run, 2026-12-01 (run report)

## Watchdog and shutdown

- Watchdog started 07:31 (PID 24172), still running at 13:00. The script was already in .git from
  an earlier attempt but had not been
  started. Log at 13:00:
    12/01/2026 07:31:54 watchdog started
- Windows shutdown for 13:40 scheduled at 07:32 (exit 0).

## Finished items (commit time)

| Item | Time | Hash |
|---|---|---|
| Record the 8.6 Part A review (done before this session; pushed 07:33) | 07:30 | 44b46db |
| 8.6 Part B, print stylesheet | 09:09 | f0f89aa |
| 8.6 Part B released and recorded | 09:40 | 17768d2 |
| 8.7 a, flaky specs | 10:09 | 6aefb02 |
| 8.7 b, three unit tests | 10:09 | 2639e7d |
| 8.7 c, export and map | 10:42 | bcd0a2b |
| 8.7 d without d3 | 11:34 | 2194aef |
| 8.7 e, CHEM-007 | 11:34 | ab462d3 |
| Mechanism authoring guide | 11:37 | f43696e |
| Phase 8 code sweep | 11:40 | fbd883b |
| Phase 9 readiness (no boot times), Phase 8 close packet, this report | 13:00 | last commit |

## Sizes (release builds, initial JS gzip, Study / Studio)

- 8.6 Part B start 341,090 / 345,084. Released 341,105 / 345,090 (+15 / +6; limit +200). Main CSS
  14,663 to 15,279 (+616).
- 8.7 start 341,105 / 345,090. End 341,147 / 345,129 (+42 / +39; limit +200). Main CSS 15,279 (0).
  Chem worker 74,293 (+583).

## Checks and full e2e

- 8.6 Part B: check exit 0 on the final tree (874 files, 9,315 tests). 3-engine round 102 passed, 1
  intermittent. Full Chromium run
  530 passed, 41 skipped, 0 failed.
- 8.7: check exit 0 on ab462d3 (878 files, 9,330 tests). build:smoke passed; npm audit: 0
  vulnerabilities.
- 8.7 full e2e, three engines: parallel 1,372 passed, 244 skipped, 1 failed; serial 76 passed, 19
  skipped, 1 failed. Both failures
  passed 3 of 3 alone (WebKit study-edition:233; Firefox-serial navigator:279).

## Deploy and push

- 8.6 Part B deployed from f0f89aa: Study 268ecfba-f63c-4c20-9c7e-cd9bd78aa6d0, Studio
  01cd7f2a-a5ec-4f1a-b603-8e10febe41b6.
Live specs: Chromium 45 passed, 11 skipped (first run: 3 load timeouts); WebKit (one worker) 44
  passed, 12 skipped.
  Access check: Studio 302 to cloudflareaccess.com; Study 200.
- 8.7 NOT deployed: the full run ended 12:57 with 2 failures. Production runs 8.6 Part B.
- Pushed: master (all commits) and wip/8.7d3-2026-12-01.

## Screenshots

- screenshots/8.6/print-*: whole cards, headings with their cards, light from a dark screen, every
  mechanism step drawn, map on one
  landscape page. A stranded pathway heading was found there and fixed before the release.
- screenshots/8.7: c-map-view, c-map-whole, d-aldol-step-2-condensed, d-salts (one line each in
  step-8-7-notes).

## DECISIONS MADE ALONE

See step-8-6-notes.md (Part B) and step-8-7-notes.md. The ones that matter most:
- d3 parked on a branch rather than changing five specs and drawing layout under the deadline.
- CHEM-007 cap raised to 500 (what item e asks); requests to the worker unchanged in size.
- Existing tests whose stated behaviour changed were updated (listed in the notes); none deleted,
  skipped or loosened in time.
- Item c also fixed the key's colour and the dialog's 500-card words.

## QUESTIONS FOR THE REVIEWER

1. d3: apply "two carbons drawn Condensed" to cards, equations and hero only (recommended), or
   everywhere after fixing the mechanism
   scroll boxes' keyboard access and the editor's species rows? (step-8-7-notes, QUESTIONS 1.)
2. "Every view passes the screenshot QA list": there is no such list in the repo. Write one, or
   accept the per-step screenshots?
3. "Exported SVG equals the on-screen scene (snapshot test)": is the comparison added today (boxes
   and arrows) enough?
4. Deploy 8.7 after a clean full run?

## DISCLOSED

- 8.6 Part B: one check run's exit code was lost to my wrapper's time limit (the test summary was
  green; a later run exited 0).
- Print: "no card split" is tested as the CSS rule plus block heights, then checked by eye; Firefox
  and WebKit print is only
  emulated; filter fields do not print; the browser's Print menu cannot wait for drawings.
- Live Study specs: the first Chromium run had 3 timeouts; I judged them load, reran, and continued
  to Studio.
- 8.7 items a and b shared one check run; two docs commits had no check run.
- Probe specs and a throwaway test were written under tests/ and deleted; one used the full run's
  preview server while it ran.
- A harness safety check refused one `rm` of scratchpad preview images; nothing was removed and the
  step did not need it.
- Cold and warm boot were not measured (machine busy).
- The aldol arrow head still lands beside the C-CH3 bond; only the "+" crossing is fixed.

## Work in progress branch

wip/8.7d3-2026-12-01 (483f939): d3 built, its chem tests pass, five Chromium specs fail. It also
holds the older, ungated version
of the ion spreading: take only the d3 lines from it.

## Resume point

master clean and pushed; Phase 8 waits for the reviewer (docs/reviews/phase-8-close.md). Next:
answer question 1, one full e2e run,
deploy 8.7 per RELEASE.md. Phase 9 not started. Nothing tagged, no gate marked.
