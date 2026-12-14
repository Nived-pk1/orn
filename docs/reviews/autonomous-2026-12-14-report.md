Autonomous run, 2026-12-14 (06:30 to 14:00 IST). Sonnet; reviewer Opus. Owner away.

KEEP-AWAKE
  Started. .git/orn-watchdog.log: "12/14/2026 06:18:31 keep-awake started (no shutdown; logs
  stalls over 40 min; ends 14:05)".
  Stop hook told me to continue: 0 times so far.

FINISHED
  06:38  1a family reagents          f5bdf69c  check green (930 files, 9,715 tests, 3 skipped)
  06:54  1b no two cases with one id 3b884466  check green (930 files, 9,717 tests, 3 skipped)
  06:54  1e two notes on the 9.10 list 6d894b78 (documents only)
  All checks use ORN_TEST_WORKERS=2 (allowed since 9.5c).

CASE BANK, 13 Dec export, 519 cases (repository + fable-work), before and after item 1a
  before: PASS 505, FAIL 11, NOT RUNNABLE 3.  after: PASS 513, FAIL 6, NOT RUNNABLE 0.
  Cannot run -> pass: alc-123, alc-129, alc-131.
  Fail -> pass: ak-131, ak-132, am-115, hal-107, nc-106.
  Pass, but "not offered" -> "offered, marked": aro-008, aro-011, aro-014, aro-016.
  Still failing (all must_offer): hal-028, hal-036, hal-037 (the repository's, now hal-r028,
  hal-r036, hal-r037, known), am-103, am-104, cb-111.
  Nothing went from pass to fail. (hal-r028/36/37 printed as "now pass" before 1b only because
  two cases shared each id.)

BRIEF NOTE FOR THE CONTENT CHAT (from 1a)
  aro-008/011/014/016: the general Friedel-Crafts card offers, marked "not checked", products the
  books say do not form (n-propyl-, isobutyl-, neopentylbenzene). The app already offered them
  without the "only the listed" box; now it offers them with the box too, and the bank sees them.
  The cases pass because they are not strict. A limit on the card would remove them.

DECISIONS MADE ALONE
  - 1a: the case bank also reads a family's own name as a reagent ("Alcohols"), or three cases
    could not run at all and a publish would be refused.
  - 1a: a family match never counts the compound the route carries into the step as its own reagent.
  - 1a: "family" includes a second reactant written as a family (the Grignard cards), not only
    participants with the role "reagent": the test the reviewer named needs it.
  - 1a: the chemistry engine is now also asked the patterns of families a card takes: 83 -> 119
    patterns, 3,219 -> 5,020 questions, 466 -> 561 ms in Node on the 13 Dec data. No verdict in the
    bank changes because of the extra questions.
  - 1b: the repository's case file shares ALL 43 haloalkane ids with the content chat's copy, not
    only three. Renamed all 43 of the repository's to hal-r001..hal-r043 (with the known-failing
    list). Renaming only three would have made every publish refuse on the other 40.

BENCH:AB (item 1d), first end-to-end run, 56e7b2b9 (deployed) against 6a1c3155, 1 pass a side
  Ran end to end: 248 entries, about 44 min per pass, worktrees removed. EXIT 1, 4 entries over 20%:
    replaceState with the thread's findings (design dense)     p99 244.1 -> 297.2 ms (+21.8%)
    replaceReferences on the 1,000-reaction hub (writer side)  p99 125.2 -> 188.1 ms (+50.2%)
    every document built, indexes ready (main thread)          p99  41.6 ->  55.7 ms (+33.9%)
    full index build (worker)                                  p99  70.4 -> 100.7 ms (+43.1%)
  The two commits differ only in src/core/applicability/facts.ts, src/core/graph/** and
  src/test-support/accuracy-bank.ts. None of the four operations runs any of them.

  CHECKED with 3 alternating passes a side of the three bench files concerned (09:15), medians:
    replaceState +3.3%, replaceReferences hub -1.5%, documents built/indexes ready -18.4%,
    full index build +9.1%. None is over 20%: the first result was single-pass noise.
    One OTHER informal entry read +20.9% in this second run (loadSerialized, warm boot: A 58.6,
    60.7, 125.8; B 73.6, 73.4, 59.4; unchanged code, A's own spread is larger than the gap).

PART B, ITEMS THAT NEED NO NEW MEASUREMENT
  Item 7, WebKit stress import "not finishing" (item 211): DOCUMENTED EXCEPTION.
    Already diagnosed in step 5.10b part 2W (PROGRESS, 2026-10-13): the import is not stuck, it is
    linear and slow. Raw IndexedDB with no app code costs about 15 ms per put in Playwright's
    Windows WebKit (200 puts 3.1 s, 5,000 puts 77 s); Chromium 10 to 244 ms for the same. The
    stress file has 35,201 records, so about 9 minutes, which is why 9.1's 500 s was not enough.
    The apply now says its progress. Not fixed here: the remedy (fewer, larger stored values) is a
    persistence layout change with a migration, so it needs the amendment procedure. Real Safari
    is still unmeasured (open item since 10-14).
  Item 8, Brotli (item 20): written up, not fixed.
    The live site compresses on the fly. Measured 14 Dec on the Study site:
      RDKit wasm  served br 2,338,851 B, gzip 2,391,131 B; pre-built brotli 11 is 1,704,350 B
      index.js    served br   333,827 B, gzip   329,595 B; pre-built brotli 11 is   280,361 B
    So about 634 kB (wasm) and 49 kB (first script) could be saved. Workers static assets have no
    option to serve a pre-compressed file; it needs a Worker script in front of the assets
    (RELEASE.md says there is none) with its own headers. DOCUMENTED EXCEPTION until then.

DEPLOY GATE FOR ITEM 1 (tree c6d08025 plus documents)
  check green (931 files, 9,721 tests, 3 skipped); build:smoke passed; npm audit --omit=dev: 0;
  test:timing 15 of 15. Study initial 329.86 kB gzip (329.90 before), Studio 333.91.
  e2e Chromium full, 1 worker: 531 passed, 2 failed, 41 skipped (42.6 min).
  Both failures PRE-EXISTING (identical message on the deployed 56e7b2b9), now on the 9.10 list:
    app-essentials.spec.ts:224 not-found screen: new 3 of 4 failed, deployed 5 of 6.
    phone-outcome-groups.spec.ts:64 tiles "Received: 41": new 1 of 20, deployed 1 of 20 (load-sim).
  e2e affected specs (33 files), Firefox + WebKit, 1 worker: 223 passed, 1 failed, 64 skipped.
    record-pictures.spec.ts:86 (WebKit, editor window does not open): PRE-EXISTING too,
    new 3 of 11, deployed 4 of 40. On the 9.10 list.

DEPLOY (11:50), from 13cc9cb0, pushed
  Study  675a139c-035d-41b4-8f4a-1b4f6fa87b5b
  Studio ed7c53a8-d8fe-48ee-bec0-0b52b07697b9
  Live specs on Study, 1 worker: Chromium 46 passed, 12 skipped; WebKit 45 passed, 13 skipped.
  Access: Studio unauthenticated 302 to cloudflareaccess.com; Study 200. No publish.

QUESTIONS FOR THE REVIEWER
  (filled as they come)

DISCLOSED
  (filled as they come)

RESUME POINT
  1d (bench:ab) running; then 1c, the deploy of item 1, Part B.
