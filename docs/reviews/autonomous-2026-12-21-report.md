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
