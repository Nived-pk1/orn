# Step 9.3, design step 3: packet for the reviewer (2026-12-09)

Branch `wip/9.3-step3-2026-12-08`. NOT deployed, NOT merged. Master is at 981f9d26 (the 4a deploy). No schema change (`CURRENT_SCHEMA_VERSION` 4).

## What changed
- **Facts as data.** Route search runs in the compute worker, which has no RDKit. The main thread asks the chem worker for carbon counts and SMARTS answers (`src/workers/chem/applicability-table.ts`, batches of 64, cached by structure and pattern, at most 20,000 pattern questions) and sends them inside the query (`RouteQuery.chemFacts`). Facts are derived: never stored, never exported.
- **Core** (`src/core/applicability/facts.ts`, `membership.ts`): `chemFactsOf`, `factNeedsOf`, `holdsClass`. A limit written as a family matches a compound by stated membership, or by its pattern when EVERY parent family also holds (depth 8). Families by pattern are used to match limits only; they never add a route move.
- **Rules** (`route/search.ts`, `words.ts`): a missing answer is NOT CHECKED, never EXCLUDED and never a match; an unreadable pattern is a listed problem; an unavailable engine says NOT CHECKED; a carried reactant with no carbon is skipped unless it is the exact start the student chose.
- **Screen** (`app/window/route-facts.ts`, `precursors-host.tsx`, `precursor-explorer`): the search waits for the facts, sends them, and shows the notes above the direct list. The species inspector is not wired (the plan names the Precursors view only).
- **Test bank and content check** run with real RDKit (`test-support/bank-facts.ts`); the report has a "with structure checks" column.
- **Content checker (added 2026-12-09, owner request):** a limit whose condition repeats the card's own condition (a variant label, the stage label, a stage or variant qualifier or text; equal after ignoring case and punctuation) is a WARNING, listed, never refused. None of the current files does.
- Amendment records: PROGRESS "Amendments (2026-12-09, step 9.3 step 3)", ADR-051 addendum 4, GRAPH_SEMANTICS §9.

## RED lines (new tests failing before the code)
`route-facts.test.ts` 5 of 12 (`expected 'applies' to be 'excluded'`, `expected 'applies' to be 'not_checked'`, `expected undefined to be 'other_reaction'` ...); `applicability-table.test.ts` 6 of 6 against a stub (`Error: not built`); `chem-facts-rdkit.test.ts` 2 of 5 with the old `search.ts`, 3 failed under a deliberate break (a missing answer read as a match); `precursors-facts.test.tsx` 2 of 2; `accuracy-bank.test.ts` `expected +0 to be 1`; the new checker warning: written with the test, passes (23 of 23 in `src/io/accuracy`).

## Test bank (pass / fail / not runnable), content files of 9 December 12:58 (444 records, 1 problem: see below)
| Chapter | export alone | with content, no structure checks | with content + step 3 |
|---|---|---|---|
| alcohols | 50/0/0 | 49/1/0 | 49/1/0 |
| aldehydes-ketones | 46/4/5 | 51/4/0 | 51/4/0 |
| aromatic | 37/5/13 | 54/1/0 | 54/1/0 |
| carboxylic-acids | 50/1/0 | 50/1/0 | 50/1/0 |
| haloalkanes | 43/0/0 | 43/0/0 | 43/0/0 |

The middle column is the branch with no facts, which by construction is master's behaviour (a query without `chemFacts` is unchanged). Pass counts do not move: step 3 changes WHAT IS SAID about routes. Routes asked about, "not offered" / "only as not checked" before then after: alcohols 25/5 → 26/4; aldehydes-ketones 29/24 → 29/24; aromatic 21/10 → 21/10; carboxylic acids 24/10 → 26/8; haloalkanes 12/30 → 18/24. Six more routes are now named as not offered instead of "not checked"; none is lost.

## Timings
- Node, no clock, 5 runs, two rounds (ms), master vs branch: 2-Bromo-2-methylpropane → Nitriles 16-18 vs 17-19 (master 2 routes; branch 0 routes, 2 excluded, with the content); Propene → Propan-1-ol 16-18 vs 16-18 (10 routes, complete); Benzene → Aniline 16-20 vs 16-18 (10 routes, node limit).
- Facts, first build in Node: about 345-395 ms (includes an index build), 83 kB, 2 ms to copy to a worker. Real data: 652 carbon counts, 67 patterns, 2,895 answers, 0 unreadable.
- REAL BROWSER (Chromium, production Studio build, real workers, the 7 Dec export, 4,969 records; content NOT imported, see below): the three searches took 96, 95 and 96 ms for the first search and 102, 112 and 105 ms for the second (button press to result, including the page's own wait), 0 page errors, 0 console errors. Route counts equal master's (2, 10, 10). With the app's 12 ms clock the first two end on "ran out of time" as on master (known, step 9.10).
- NOT done: the same run with the content imported. The importer refuses the 16 content files (below).

## Sizes (`npm run build:smoke` passed)
Study 342,645 bytes gzip (budget 360 kB), Studio 346,652 (budget 365 kB). Study's initial script equals the live 2b303751 build with the commit stamp and file hashes blanked (1,061,942 characters, 0 differ): the rule "Study's initial download must not grow" holds. The lazy table copies the batch size (`FACTS_BATCH`) and a test holds it equal to `MAX_CHECK_BATCH`.

## Found in the content (not fixed; the content chat owns it)
`limits-haloalkanes.json` gives two limits the same ID, `lim_dehydrohalogenation-no-beta-h` (lines 1259 and 1293, both under the dehydrohalogenation reaction). The importer refuses the whole set (16 files). The checker had listed it as "1 problem" and I wrongly put it down to `card-changes.json`; that was my error. `IMPORT-LIST.md` now says do not import yet.

## Decisions I took myself
1. Carbon counts for every species with a structure; pattern answers only for compounds a limit can be asked about.
2. Families by pattern count in LIMIT matching only (design 1e).
3. With two parent families, BOTH must hold.
4. A carbon-free carried reactant is skipped without a "dropped" count; only the exact chosen species counts as chosen.
5. The facts travel inside the query (`RouteQuery.chemFacts`), an additive optional field (ADR-051 addendum 4).
6. The species inspector is not wired to the facts.
7. `FACTS_BATCH` copies `MAX_CHECK_BATCH` (Study's initial script exports nothing new).
8. The repeated-condition warning compares for equality only (no partial match), to avoid false warnings.

## Open for the reviewer
- Correction to PROGRESS "Step 4a close, part 2": its bank counts were measured on the export WITHOUT the content. With the content: see the table above.
- Review of the notes for later (step 4b card-changes importer; publish wording and verification strategy): docs/reviews/phase-9-plan.md, "Notes for later".
- After the content fix: re-run the browser check with the content imported; then deploy is the reviewer's call.
