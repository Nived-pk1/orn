# Load-proof audit: tests that depend on wall-clock time (2026-12-09)

Goal (owner): the laptop can be used normally while a Sonnet run is going, and no correctness test fails because of that load. Rule (reviewer amendment, docs/TEST_STRATEGY.md §1): HANG GUARDS have one central value each; SPEED BUDGETS are unchanged and run only in `npm run check:speed`.
Method: syntax-tree scan of `src/` and `tests/` (not `tests/e2e`, not `tests/measure`, which are not run by `npm test`), plus counts by search for the Playwright side. Totals before the change: master 981f9d26, last green check 905 files / 9,512 tests (1 skipped).

## (a) Per-test timeout overrides
| Where | Found | Done |
|---|---|---|
| Vitest: trailing timeout argument on `it`/`test`/`beforeAll` as a number (`, 60_000)`, 30 s, 120 s, 180 s, 20 s) or a named constant (`THREAD_TEST_TIMEOUT_MS` 60/90/120 s in the nine real-thread files, `HEAVY_TIER_TIMEOUT`) | 104 (75 numbers, 29 constants) | 102 removed. 2 kept in `tests/integration/family-patterns-report.test.ts` (60 s `beforeAll`, 900 s `it`): the opt-in E4 report needs minutes and is not part of the check |
| Vitest: `vi.setConfig({ testTimeout })` at the top of a file (property tests, long lists, round trips) | 31 | 31 removed (the property `TIMEOUT_MS` is unused now) |
| Vitest: `{ timeout: N }` on `findBy*`, `waitFor`, `vi.waitFor` (N from 5 s to 30 s) | 18 | 14 removed (central 30 s); 4 `vi.waitFor` use `HANG_GUARD_WAIT` (no global switch exists for them) |
| Vitest: RPC call limits in `worker-crash-recovery.test.ts` (it ran the app's own `SEARCH_SPECS`, 2 s for a search; load-proof run 1 got `TIMEOUT` instead of `NOT_READY`) | 3 clients | `hangGuardSpecs()` (`src/test-support/loose-specs.ts`) lifts each method to the 30 s hang guard in this crash-recovery test only; the app's limits and the tests of the limits themselves are untouched |
| Vitest: setup file `beforeAll` 60 s (`window-setup.ts`) | 1 | removed |
| Vitest: the real-threads project's own `testTimeout` | 1 | removed (central 60 s) |
| Playwright: `test.setTimeout(...)` | 413 calls in 158 specs | NOT changed (see below) |

Central values now: Vitest `testTimeout` 60 s and `hookTimeout` 60 s (`vitest.config.ts`); Testing Library `asyncUtilTimeout` 30 s (`src/test-support/window-setup.ts`); `HANG_GUARD_WAIT` 30 s (`src/test-support/hang-guard.ts`); Playwright 120 s per test and 30 s per expect (already in `playwright.config.ts`). Test files before: see the PROGRESS entry (the numbers are taken from the green runs).

## (b) Assertions on a duration
| Test | Budget | Done |
|---|---|---|
| `src/core/graph/scope-cost.test.ts` (median of 5, 20 ms) | speed budget | moved whole to `tests/timing/scope-cost.test.ts` |
| `src/core/editing/review-find.test.ts` ("is fast with thousands of rows", 1.5 s) | speed budget | timed original in `tests/timing/moved-duration-budgets.test.ts`; the colocated test keeps the answer check, title without the time claim |
| `src/io/legacy-v6/normalize.test.ts` (20,000 reactions, 20 s) | speed budget | same |
| `src/layout/fallback/fallback.test.ts` (2,000 nodes, 1 s) | speed budget | same |
| `src/search/palette/parse.test.ts` (huge input, 200 ms) | speed budget | same |
| `tests/integration/layout-worker-threads.test.ts` (a busy loop of 8 s must be terminated: returns in under 7 s) | termination proof, 1 s margin | KEPT: it is the real-thread proof that the 2 s call limit works; load-proof run below |
| `tests/integration/chem-worker-threads.test.ts` (takes at least the call limit) | lower bound | kept: load can only lengthen it |
| `tests/timing/core-bounded-work.test.ts`, `gate-b-performance.test.ts` | speed budgets | already in `tests/timing`; now run by `check:speed` |
| Playwright specs with an elapsed or `toBeLessThan` time check | about 52 lines | NOT changed: live-spec timing assertions are speed budgets and stay where they are |

## (c) A result that depends on an app time budget
- Route search: `timeBudgetMs` 12 with the clock `performance.now` in the compute worker (`src/workers/compute/entry.ts`). In `src/` and `tests/` every unit and integration test passes no clock or an injected one, so those results never depended on time. The browser answers do: with the real clock the same search gave 8, then 10 routes (step 9.10). Now `countingClock()` (`src/test-support/counting-clock.ts`) and `src/core/graph/route/counting-clock.test.ts` (8 tests) prove: the same input gives the same answer on every run at six budgets, a tight budget still stops with `time_budget`, a roomy budget gives exactly what no clock gives, and a larger budget never finds fewer routes. The product is unchanged (the production clock and the 12 ms are untouched).
- Layout and chem handlers take a clock (11 test files pass `performance.now`), but only to report `ms` in the answer, never to decide it: no change needed.
- RPC call limits (layout 2 s, chem, engine load) are real timers: tested with fake timers except the two `*-worker-threads` files named in (b).
- STILL real-clock: every Playwright spec that searches routes in the browser (counts can differ run to run until step 9.10 decides on the product side).

## (d) End-to-end waits (Playwright)
`waitForTimeout` 225 calls, `{ timeout: N }` options 547 in 143 specs, `toPass` 27, `test.setTimeout` 413 in 158 specs. Not changed in this step: e2e is not part of `npm run check`, a full e2e run takes hours, and removing a raise above the central 120 s without a run could turn a passing live spec red. The central Playwright values were already 120 s and 30 s. Left for a step with a full e2e run: removing the scattered raises and replacing `waitForTimeout` with condition waits.
