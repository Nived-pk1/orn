# Step 9.1: measurement only (2026-12-06; no fix made)
Laptop (16 cores, 16 GB, Windows 11), plugged in, no throttle, Node 24.21, Chromium 153 / Firefox 155 / WebKit 26.6 (Playwright).
Stress rows: `tests/measure/stress-tier.measure.ts`, 6 shapes, 3 fresh processes each; the figure is the MEDIAN of the 3
p99 values, worst shape shown. Worker code runs in Node (as the bench files do). Real data: the owner's 30 Nov export, read by
path in `real-data.measure.ts` and by File > Import in a throwaway Studio build; no test reads it, nothing of it is committed.

## A1 numbers (stress tier, 35,201 records, 10,000 reactions)
| Row | Budget | Worst shape p99 | Status |
|---|---|---|---|
| Commit, ordinary edit | 32 ms | 4.2 | ok |
| Undo + redo (one undo and one redo together) | 32 ms each | 28.2 (wide) | ok if each is half; the pair is under 32 |
| Commit, hub, 143 referrers (the largest any stress shape has) | 100 ms | 9.0 | ok; no stress shape reaches 500 referrers |
| Projection build (navigator, 400 anchors) | 32 ms | 37.8 (hub_explosion), 36.4 (duplicate_endpoint) | OVER |
| Scene build | 16 ms | 7.9 | ok |
| Layout of the overview (grid, ELK under it) | 600 ms, hard 2 s | 1,911 to 2,412 (hub_explosion 229) | OVER 600 ms in 5 of 6 shapes; over the 2 s limit in 2 |
| Search "reacti" (all prefix) | 100 ms | 172.9 (duplicate_endpoint), 158.8 (chain) | OVER in 3 shapes |
| Search "Reaction 41" (name prefix) | 100 ms | 258.3 (chain) | OVER in chain only |
| Search fuzzy "specias" | 100 ms | 21.2 | ok |
| Route search to the hub | 100 ms | 7.4 | ok |
| validateAll | 6 s | 1.52 s | ok |
| Import preview (parse, analysis, merge, validate; empty store) | 10 s | 6.7 s (dense) | ok |
| Export .orn.json | 4 s | 0.95 s | ok |
| Storable: export size vs caps | 50 MB, 200k records | 33.8 to 36.1 MB; 35,201 records | ok (72 % of the byte cap) |
| Boot, Chromium, empty store first load | cold 5 s | ready at 0.3 s | ok |
| Boot with the 34 MB stress data, reload (warm HTTP cache) | 3 s | ready at 2.6 s | ok, close |
| Long task over 100 ms during boot (stress data) | none | 5 tasks, worst 398 ms | OVER |
| Long task during the import (stress data) | none (structural) | 3 over 100 ms, worst 1,277 ms | OVER (an import; plan allows a documented exception) |
| Long task during pan/zoom, Shift-drag marquee, Shift-click | none over 100 ms | 0 over 50 ms (Chromium) | ok |
| Page heap after boot, Chromium (after forced GC) | 300 MB | 111 MB (stress), 39 MB (real export) | ok; workers' heaps are NOT in this figure |
| Node heap at the end of the stress script (all of the above in one process) | n/a | 555 to 685 MB | information |
Import into the app of the stress file: preview 1.9 s, apply 4.1 s (Chromium); Firefox preview 3.0 s, apply 6.8 s, reload ready 3.4 s
(just over 3 s); the Long Tasks API does not exist in Firefox, so "0" there means not observable. WebKit: boot 0.5 s, then the import
of the stress file did not finish inside 500 s (the script was cut off; not diagnosed; item 211 watch).
Caveat: the overview layout at the stress tier takes the grid path, which lays out the hubs with ELK first; the Node figure is the
worker code without the thread. The app's 2 s hard timeout would turn the 2,412 ms case into the fallback layout.

## Real data (30 Nov export, 622 species, 132 classes, 657 reactions; 0 records quarantined on parse)
- Import into the app: preview 0.86 s, apply 0.94 s; warm reload ready 0.7 s; heap 39 MB; one long task over 100 ms during import (162 ms).
- Route search, 5 runs each, default limits (maxSteps 5, maxRoutes 10, `timeBudgetMs` 12):
  2-Bromo-2-methylpropane to Nitriles 14, 12, 13, 13, 11 ms (5 routes, 364 explored, truncated: max_nodes, about 72 hidden);
  Propene to Propan-1-ol 11, 12, 12, 10, 10 ms (10 routes, 375 explored, max_nodes);
  Benzene to Aniline 10, 9, 9, 9, 9 ms (9 routes, 259 explored, max_nodes).
  The search is cheap. The DEFAULT TIME BUDGET IS 12 ms: the first search of a pair sits at or above it (14, 11, 10 ms), and a slower
  device or a cold start crosses it, which is the likely cause of "ran out of time" in 9.0. Not seen as a time truncation in Node here.
- Rule (b), stated beats inferred: of 2,247 (start species, class-level reaction) pairs where the species also has stated cards,
  221 would not be offered: 195 by the same general reaction (`instanceOfId`), 107 by the same reagent profile, 81 both. This
  is a forward-looking estimate from the data (not the Study move list itself); 186 species have a stated card, 205 reactions carry an
  `instanceOfId`, 331 are class-level reactions.
- Rule (j), families from structure (CHEM-007 with real RDKit, 622 species with a structure, none unchecked): 721 findings;
  320 species have a pattern-matched family that is not stated ("suggest add"); 2 species have a stated family the pattern rejects.
- Pointer path (item 206, pure part, Node): Shift-click step 0.001 ms; marquee of 40 moves 0.17 ms p99 at 400 nodes, 0.41 ms at 2,000
  nodes. The DOM and re-render part, in Chromium on the stress file: no long task over 50 ms for wheel zoom, drag pan, Shift-drag, Shift-click.

## The check
Full `npm run check` at default workers, HEAD 8979be3 (docs only above c7ba875): run 1 FAILED, 4 tests in 3 files
(phone-precursors-window x2, reactions-window, reactions-view "30 at a time" timed out at 5 s); run 2 FAILED, 3 tests in 3 files
(phone-precursors-window, reactions-window, review-grouping "Clear all filters" timed out at 5 s). The same four files pass alone
(43 of 43). Twice in a row: they are on the 9.1 list, not on a flaky list. Cause (read from the failures, not proven by a fix):
each fails at a lazy first render (`Unable to find role heading/region` after the 1 s wait, or a 5 s test timeout) while four
workers run 880 files and total import time is 850 to 870 s; the tests are budget-marginal under load (open item 11).

## MEASURE items (what 9.1 found; one `bench:compare` run, not a baseline; it flagged 87 of the entries as over +20 % of the stored baseline, most by 25 to 60 %, so this laptop ran slower than on 14 Oct; re-run before reading a single row)
- 3 Firefox layout: not reproduced alone; the stress overview layout is over 2 s in Node (above).
- 11 Tests near timeouts: see the check, above.
- 12 Dense overview, every hub expanded: p99 14.3 ms, 11.8 ms in the baseline, budget 16: inside, margin 1.7 ms.
- 20 Brotli: not measured (needs the live address; question 1).
- 44 Search documents resent: not separately measured; follower-search bench ran with the suite.
- 49 DerivedIndexes after replaceReferences on the hub: p99 229.6 ms (about 206 to 223 before). Ordinary edit 0.14 ms, hub record edit 0.13 ms.
- 51 ELK 400 nodes: bench "synthetic 400 / 800 with cycles" 539 ms (baseline 448), still over 300; the overview now uses the grid path.
- 66/67 Gate B and final exceptions: class-hub rename 10 to 11 ms (budget 16, ok); validateTouched of the hub 19.9 to 23 ms
  (review-status change 25 ms); replaceReferences on the 1,000-reaction hub 119.8 ms (was 216 ms); follower applyRemote of a hub edit
  108.5 ms (was 200 ms); with the validation replayed as data 44.3 ms.
- 109 Replica hub edit: 354.9 ms p99 in the worker code (was 448 ms mean).
- 113 prepareApply validating twice: not measured separately (the import-preview stage rows are in `bench:compare`).
- 126 Depiction cache redraw cost, 203, 211, 217 (Firefox font, WebKit crash, WebKit wasm "Load failed"): not seen in these runs; no
  console capture was built for them. WebKit's stress import not finishing is the only WebKit sign (above).
