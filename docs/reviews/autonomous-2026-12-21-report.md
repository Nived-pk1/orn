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

## M3: step 9.7, offline in Study and the "new version" notice (branch `wip/9.7-2026-12-21`, pushed, NOT deployed)
- M2's section of this report is on its own branch (`wip/9.9-2026-12-21`); this branch starts from master after M1.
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
