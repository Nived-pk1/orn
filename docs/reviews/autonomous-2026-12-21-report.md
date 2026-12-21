# Autonomous run, Monday 21 Dec 2026

Developer: Claude. Times are the laptop clock. Instructions: `Claude outputs/ORN_SONNET_AUTONOMOUS_2026-12-21.md`.

## Setup (07:28)
Clean tree at 98329643. Watchdog started (`.git/orn-watchdog.log` shows the line).

## Part 1: release of 98329643
- Ruling 2 confirmed (only `tests/perf/route-search.bench.ts` calls a changed function). The 17 entries were read from the owner's
  pasted output, `C:\Users\nived\Downloads\Step 8.4d is closed and committed l.txt`. Rulings and entries are in PROGRESS.md; the
  0.05 ms sentence is in RELEASE.md.
- Publish (07:29): sha256 efbafef433c08370ee87ca472806faca1f1650b6d1284fd9498a1dfe82bbbec2, 5465 records, 5445 not verified, 47
  pictures, 0 errors (11 warnings), bank 587 of 589, the two failures are hal-r028 and cb-122. All as the reviewer's numbers.
  Also printed, not a gate: any compound 40 pass, 0 fail, 3 not runnable; must_distinguish 37 pass, 3 fail (dist-018, -028, -029).
- Checks: `check` green (10,153 tests), `build:smoke` passed (Study 330.32 kB), audit 0, full Chromium 545/41/0.
- **DEPLOYED** (08:09 to 08:37). Study fc886523-b804-42af-b455-1a1f6466db92; Studio 82d6c6d1-c5c9-481e-90af-47595924f7a3; data commit
  44df4644. Studio anonymous: 302 to Access; Study 200. Live: Chromium 45 passed, 1 failed, 11 skipped; WebKit 45 passed, 12 skipped.
- **Decision (for the reviewer):** the one failure was a stale spec, not the product (Study shows checked routes above the folded ones,
  so "Show all" can put a new checked route before them). Fixed the spec per RELEASE.md and re-ran it (7 of 7 live and local).
- Live data check: the served dataset hash is the published one; Arenes finds the Fittig card after "Show all found routes" (it is
  past the first 10); the two hidden features stay hidden.
- **Question 1:** on Study, Arenes' Fittig card is not among the first 10 routes. That follows the ruled order; is it what you want?

## M1: step 9.13, "Where it goes on the ring" (built, switch OFF, pushed, not deployed)
- Rules file copied byte for byte, sha256 37e86ad48a941f35db36107e7ac11f99e2396f12f2e138f998d48ee7eb81da73.
- Case file: **51 of 55 pass, 1 fail, 3 not runnable**, so the display is OFF in both editions.
  - eas-051 1-bromo-4-chlorobenzene, CONTENT: expects positions 2, 3, 5, 6; the rules file's note allows "all four" only for two
    identical groups. Not sure (no tie-breaker).
  - eas-007 1-phenylethanone, CODE: the name reader does not read this ketone ("the groups do not fit the structure").
  - eas-054 1-nitronaphthalene, CONTENT: name outside the reader; give a SMILES code as the compound.
  - eas-055 trimethyl(phenyl)silane, CONTENT: the same.
- Time per compound (188 aromatic compounds): median 2.7 ms, worst 20.6 ms; pattern asks median 48, worst 144.
- Screenshots `..\shots-r2a` (switch on by hand in a local build, then reverted); axe 0 violations on the new text.
- **Decisions:** `data/rules/eas-directing.applies.json` is mine (which cards and which side of them the table speaks about, and
  which row is asked with the ring carbon). Nothing is shown for a card about one compound, or for a compound that could also be the
  card's other reactant.
- **Self-review** found, and I fixed: the reagent's ring could be answered (benzoyl chloride); different groups of one row treated as
  identical (4-ethyltoluene; this also turned eas-051 from a wrong pass into the fail above); benzoate and thioesters read as
  ketones; a failed engine ask kept for good; an answer not refreshed after an edit; missing Check my answer display test.
  Not fixed (content): see Question 2. Rejected: none; an axe unit test was not added (axe was run in the browser; axe-core is not a
  unit-test dependency).
- **Question 2 (content chat):** rows eas-nhr and eas-nr2 also match sulfonamide, N-nitro, N-nitroso and thioamide N, as strong
  activators. They need exclusions or their own rows before the switch can go on.
- **Question 3 (content chat):** what should two different halogens para to each other give (eas-051)?
- Checks: `check` green (10,234 tests, 3 skipped); `build:smoke` passed; Study initial 330.32 to 330.39 kB gzip.
- Commit: `phase-9.13` on master (the commit that adds this line), pushed. Time 09:50.

## M2: step 9.9, Diagnostics part 2 (branch `wip/9.9-2026-12-21`, not deployed)
- Built: Snapshots and Storage (both editions), Performance and Status (Studio). Design: `docs/reviews/step-9-9-design.md`.
  Screenshots `..\shots-9-9`. Marks overhead: about 0.1 microsecond a sample (bench file run once).
- Checks: diagnostics specs green in Chromium and WebKit; `build:smoke` passed; initial file Study 330.39 to 330.65 kB gzip, Studio
  334.50 to 334.88 (Studio is now close to 335).
- **Decisions:** no `contracts.ts` change (the clean-ups hang off the adapter). The sweep refuses while anything can be undone, is
  unsaved, or an import/restore/export runs. Restoring the empty copy taken before the first import shows the first-run screen.
- **Self-review** found, all fixed with tests: a failed save followed by the sweep could lose a picture; a restore that was not saved
  was called a success; the sweep parsed every snapshot twice on the main thread (now searches the text once per snapshot); a read
  failure showed "no snapshots"; clearing the cache left its size count; missing marks bench, hostile-data e2e and status test.
  Rejected: none. Left open: the sweep still inflates each snapshot on the main thread once per page visit.
- **Question 4:** with many large snapshots the sweep will pause the tab for some seconds. Should it move to the compute worker?

## M3: step 9.7, offline in Study and the "new version" notice (branch `wip/9.7-2026-12-21`, pushed, NOT deployed)
- A hand-written worker (`scripts/sw/sw.js`, 3,151 bytes built; no new dependency), `precache.json` with 207 files written at build
  time, the way back (`scripts/sw/kill.js`, RELEASE.md), `check-build` rule 10. No CSP directive added or widened.
- e2e over three real Study builds with the server stopped: Chromium, Firefox and WebKit pass. The other Study specs (56, 4 skipped)
  pass with service workers blocked, which the Playwright config now does for every spec but this one.
- **Decisions:** the file list is a separate `precache.json` so that `sw.js` stays under 4 kB; the version also covers `sw.js` and
  `_headers`; the previous version's cache is kept (spec says "old caches deleted on activate": the one before is kept, or an open old
  tab loses its files, which "an old tab never mixes chunks" forbids); a browser that refuses the worker gets a console line, no notice;
  the CSP check with a worker active is in the offline spec, since `csp.spec.ts` runs on Studio, which has no worker.
- **Self-review** found, and I fixed: the kill build would have reloaded every visitor in a loop; RELEASE.md was wrong that a rollback
  to before 9.7 removes the worker (it never does); a change to `sw.js` or `_headers` alone kept the cache name; Reload in one tab
  took the files of another old tab; a first-visit tab could say "ready" over "new version"; activate could delete an install under
  way; PROJECT_STATE.json was not updated. Rejected: none.
- Study initial 330.39 to 330.57 kB gzip.
- **Question 5 (reviewer):** after the first deploy with 9.7, Study must never be rolled back to an earlier Worker version. If a live
  check fails on that deploy, the way is the kill build or a forward fix. Please confirm before the deploy.
- Checks: `check` green (10,253 tests, 3 skipped), `build:smoke` passed. The check took 16 minutes this time (the laptop, not the tests: 911 s of test time at 15% load). Time 11:55.

## Reserve R1 to R4 (on master, pushed, not deployed)
- R1: bench:ab fails an entry only if it is also at least 0.05 ms slower; smaller ones are printed. Benchmark not run.
- R2: "Makes X, a kind of Y." is inside its card, under the name (cards and compact rows).
- R3: route search says when longer routes were not searched, also with 10 or fewer routes, and never claims "No route within N
  steps" after a search that stopped early; the reason is now also announced to screen readers.
- R4: "Don't confuse with" on the family page's cards (Studio only, as in the inspector).
- **Self-review** (one round over the four) found, and I fixed: the "within N steps" claim after a budget stop; the stop not announced;
  the new block drawn into exported pictures; a reaction outside the chosen exam named without a mark. Rejected: "found routes beyond
  200 are not counted": the line says only how many are listed and that more may exist, which is true, and the cap is older than this.
- Note: the Report's M2 and M3 sections are copied here from their branches, so master's report is complete. Merging those branches
  will conflict in this file, PROGRESS.md and editor-modules or config files only where noted; keep master's report.

- Checks: `check` green (10,242 tests, 3 skipped), `build:smoke` passed, Study initial 330.39 to 330.40 kB, affected e2e 28 passed 4 skipped (Chromium, before the review fixes). Time 12:31.

## QUESTIONS FOR THE REVIEWER (all in one place)
1. On Study, Arenes' Fittig card is not among the first 10 routes (the ruled order). Is that what you want?
2. Content chat: rows eas-nhr and eas-nr2 also match sulfonamide, N-nitro, N-nitroso and thioamide N as strong activators. They need
   exclusions or their own rows before the R2a switch can go on.
3. Content chat: what should two different halogens para to each other give (eas-051)? eas-054 and eas-055 need SMILES codes.
4. Should the unused-picture sweep (9.9 Storage page) move to the compute worker?
5. After the first deploy with 9.7, Study must never be rolled back to an earlier Worker version; the way back is the kill build or a
   forward fix. Please confirm before that deploy.

## End of run
- Part 1 deployed; M1, M2, M3 and R1 to R4 done; nothing on a list was stopped or left unreached.
- Branches: `master` (M1, reserve), `wip/9.9-2026-12-21` (M2), `wip/9.7-2026-12-21` (M3), all pushed. M2 and M3 each branch from
  master after M1, so merging them will need hand work in PROGRESS.md, PROJECT_STATE.json, this report, and possibly
  `vite.config.ts`, `playwright.config.ts` and `src/app/main.tsx`.
