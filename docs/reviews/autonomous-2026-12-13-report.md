Autonomous run, 2026-12-13 (owner away until 13:00 IST)

RESUME POINT
Step 9.5e done, deployed and pushed. Step 9.10 Part A: item 5, the initial-file item, the publish
gate, phone-chapters and the 2 px fix are on master (ff960f75) and pushed, NOT DEPLOYED.
To finish: (1) approve or refuse the deploy (question 1); if approved: build:smoke, deploy Study
then Studio, live specs, Access check. (2) bench:ab on wip/9.10-2026-12-13: run it end to end on a
quiet laptop, merge, regenerate the baseline once. (3) items 1 and 4.

WATCHDOG
Started at the first attempt: "12/13/2026 07:57:06 watchdog started (stall limit 40 min, deadline
12:58)". Stop hook messages: 0.

FINISHED ITEMS (commit; check)
08:15  9.5e A, 583545fc; check green, 9,688 tests
08:57  9.5e C, deployed; records 565626fa, pushed
09:17  9.10 item 5, 0f9fada9; check green, 9,694 tests
09:38  9.10 initial file, 84b0d05c; check green, 9,695 tests
09:55  9.10 publish gate, 13ad09d0; check green, 9,698 tests
09:56  9.10 phone-chapters (see Disclosed)
10:15  9.10 2 px fix, ff960f75; check green, 9,703 tests, 929 files

9.5e PART B (export ORN-export-2026-12-12; there is no 12-b export)
card-changes-7.json   Ready: 0 problems, 3 records, 1 warning
card-changes-10.json  Ready: 0 problems, 15 records, 22 warnings (not yet in the export)
card-changes-9.json   Ready: 0 problems, 38 records, 32 warnings (needs the 9.5e Studio: live now)
Import order: 7, 10, 9.
Cases that fail or cannot run after the three (all others pass, 21 chapter case files):
  alc-050  asks for "Halohydrins"; the card gives its child "Bromohydrins". Passes as that.
  alc-114  names Methylmagnesium bromide; the card takes the family "Grignard reagents".
  am-103   names "Nitrous acid"; the card lists sodium nitrite. Passes with that.
  am-104   same as am-103.
  hal-107  cannot run: "Silver carboxylates" is a family; the bank wants a compound or reagent.
  ozo-001, ozo-002  fail on the export alone, pass after card-changes-7.
  am-105   passes.
The repository bank's hal-028, 036, 037 (known failing) still fail.

E2E
9.5e: import + editor specs, 3 engines: 121 passed, 38 skipped, 0 failed. Live specs on Study:
Chromium 45 passed, 11 skipped; WebKit 44 passed, 12 skipped.
9.10 (ff960f75): full Chromium 532 passed, 1 failed, 40 skipped; affected specs in Firefox and
WebKit 36 passed, 16 skipped, 0 failed. Pre-existing: none proven. New on the flaky list:
full-equation-group.spec.ts:13 (log line in docs/reviews/phase-9-plan.md).

SIZES (Study initial, gzip)
Before today 343.24 kB; 9.5e 343.23; after 9.10's initial-file item 329.83 (Studio 333.87).

DEPLOY, ACCESS, PUSH
9.5e from 583545fc: Study e6dda7a9-3c6b-49f0-beea-198738d82866, Studio
36838c04-d844-4add-a1e0-18ac165f2314. Studio unauthenticated 302 to cloudflareaccess.com; Study
200. 9.10: not deployed. master and wip/9.10-2026-12-13 pushed.

DECISIONS MADE ALONE
- Retargeted relationships keep their review status; the reasons show in the preview only.
- newRelationships also takes reverseKind (reverse_of cannot be made without it).
- The initial-file fix is a bundler setting for src/features and src/render, with a build rule.
- The publish gate reads ../fable-work/accuracy when it is there; ORN_CASES_DIR replaces both
  folders (tests, e2e fixture build). The known-failing list does not exempt must_not_offer cases.
- phone-chapters needed leaveChapters, not loadDemoData: it has no demo button.
- bench:ab went to a wip branch because it has not run end to end.
- 9.10 not deployed (RELEASE.md: an unproven failure needs written approval).

QUESTIONS FOR THE REVIEWER
1. Approve deploying ff960f75 (or the records commit after it) despite the one unproven failure?
   Options: approve; or first change the spec to find the two cards again after each open.
   Recommendation: approve, and fix the spec in 9.10 Part B.
2. hal-107 now blocks any publish. Recommendation: the content chat names "Silver ethanoate"
   (or drops the reagent) in that case.
3. alc-050, alc-114, am-103, am-104: reword the cases (recommended), or change the bank/search?

DISCLOSED
- npm run check takes about 16 minutes on this laptop; it ran with 2 test workers.
- phone-chapters was committed on typecheck and lint only; the next full check covered it.
- The 380 px browser walk was not seen red (the two unit tests were).
- The bench:ab trial was stopped by killing my own process tree. Its two temporary git worktrees
  (in the system temp folder) were then removed, their node_modules links unlinked first; the
  repo's node_modules is intact (299 entries).
- A temporary vite.config.exp.ts and a temporary build in the temp folder were made to measure the
  size fix, then deleted.
- The content check wrote only CHECK-REPORT.md and IMPORT-LIST.md in fable-work/accuracy.
- The first final check (11:48) was RED: one test found tests/perf/.bench.lock, left by the
  benchmark run I killed. I deleted that file; the rerun was green (928 files, 9,700 tests,
  3 skipped; the bench:ab test file is on the wip branch).
