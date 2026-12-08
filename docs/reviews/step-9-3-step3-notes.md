# Step 9.3 design step 3: resume notes (paused 2026-12-08, early afternoon, at the owner's request)

Prompt: `Claude outputs/ORN_SONNET_9.3-step3_PROMPT.md`. Branch: `wip/9.3-step3-2026-12-08`. Nothing deployed; master is untouched at 981f9d26.

## Done
- §0 record: written, committed on the BRANCH (3f276e44), NOT yet on master. On master its check was red (2 of 9,513, 1,132 s: node on
  the efficiency cores with another window in front). To finish: cherry-pick 3f276e44 to master, green check, push.
- §1: `fable-work/accuracy/IMPORT-LIST.md` written (13 files).
- §2 built and committed: facts table (`src/workers/chem/applicability-table.ts`), core (`applicability/facts.ts`, `membership.ts`), query
  field `RouteQuery.chemFacts`, carbon-free rule, precursors screen (`app/window/route-facts.ts`, `use-route-facts.ts`), bank and
  content check (`test-support/bank-facts.ts`, scripts).
- Sizes (`build:smoke` passed): Study 342,645 bytes gzip, Studio 346,652. Study's initial script equals the live 2b303751 build with commit
  stamp and file hashes blanked (1,061,942 characters, 0 differ).

## RED lines seen
- `route-facts.test.ts`: 5 of 12 (`expected [ { …(3) } ] to deeply equal []`, `expected 'applies' to be 'excluded'`, `expected 'applies' to
  be 'not_checked'`, `expected undefined to be 'other_reaction'`, `expected [ 'spc_alkene-a', 'spc_gas-a' ] to deeply equal [ 'spc_alkene-a' ]`).
- `applicability-table.test.ts`: 6 of 6 against a stub (`Error: not built`).
- `chem-facts-rdkit.test.ts` with the old `search.ts`: 2 of 5. Deliberate break (a missing answer read as a match): 3 failed, among them
  the unreadable-pattern and worker-unavailable cases.
- `precursors-facts.test.tsx`: 2 of 2. `accuracy-bank.test.ts`: `expected +0 to be 1`.

## Timings (export 7 Dec + content snapshot 13:40, 5 runs, 2 rounds, ms)
| Search | master | branch | Result |
|---|---|---|---|
| 2-Bromo-2-methylpropane → Nitriles | 16-18 | 17-19 | master 2 routes; branch 0 (excluded 2); node limit |
| Propene → Propan-1-ol | 16-18 | 16-18 | 10 routes, complete, both |
| Benzene → Aniline | 16-20 | 16-18 | 10 routes, node limit, both |

With the app's real 12 ms clock all three end on `time_budget` on master and branch (known, step 9.10).
Facts in Node: first build about 345-395 ms (includes an index build), 83 kB of data, 2 ms to copy to a worker. NOT yet timed in a browser.

## Bank, pass / fail / not runnable
The content folder is changing (new files 13:34). On the files of 13:34:
| Chapter | export alone | with content (before step 3) | with content + step 3 |
|---|---|---|---|
| alcohols | 50/0/0 | 49/1/0 | 49/1/0 |
| aldehydes-ketones | 46/4/5 | 51/4/0 | 51/4/0 |
| aromatic | 37/5/13 | 54/1/0 | 54/1/0 |
| haloalkanes | 43/0/0 | 43/0/0 | 43/0/0 |

On the earlier files (13:25) step 3 turned 5 routes from "not checked" to "not offered" (alc-023, ald-017, hal-002, 003, 004); redo that
count (CHECK-REPORT.md has the lines "routes asked about").
"Before step 3" here is the branch run without facts; confirm once against master's `content:check` on the same files.
Correction for the record: the counts in PROGRESS "Step 4a close, part 2" were on the export WITHOUT the content.

## Decisions I took myself (for the packet)
1. Carbon counts for every species with a structure; pattern answers only for compounds a limit can be asked about.
2. Families by pattern count in LIMIT matching only; they never create a route move (design 1e).
3. With two parents, BOTH must hold.
4. A carbon-free carried reactant is skipped without a "dropped" count; only the exact chosen species counts as chosen.
5. The facts travel inside the query (`RouteQuery.chemFacts`).
6. The species inspector is not wired to the facts (the plan lists the precursors view only).
7. `FACTS_BATCH` copies `MAX_CHECK_BATCH` so Study's initial script exports nothing new; a test holds them equal.

## Left
1. Browser check on Studio with the real worker (import export + content, search the three; time the first search; no page errors).
2. Amendment record (CLAUDE.md §7: contracts changed, no schema change): PROGRESS "Amendments", ADR-051 addendum, GRAPH_SEMANTICS §9.
3. "Notes for later" into the steps 3-4 plan (step 4b card changes: `fable-work/accuracy/card-changes.json` is its spec; publish wording
   and verification strategy).
4. PROGRESS, PROJECT_STATE, packet `docs/reviews/step-9-3-step3-packet.md`.
5. Full check green on the branch, with the terminal window IN FRONT. Push the branch. 10-line summary. Stop; no deploy.
6. IMPORT-LIST.md: refresh the counts (13:34 files: same 13 names, 381 records, 0 problems) and add `card-changes.json` under "not for the
   importer" (selecting it blocks the whole import).
