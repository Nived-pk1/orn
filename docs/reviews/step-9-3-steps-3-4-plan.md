# Step 9.3, design steps 3 and 4: short plan (docs only, 2026-12-07)

Both depend on 9.3 part 1 (branch `wip/9.3-2026-12-07`) being accepted. No code here.

## Step 3: the chem worker's answers (`ProjectionContext.chemFacts`)

What exists: `matchesSmarts(structure, smarts)` on the chem toolkit (`src/chem/contracts.ts`) and the carbon count behind the written-formula rule.

| File | Change |
|---|---|
| `src/workers/chem/applicability-table.ts` (new) | job: for the SMARTS of every limit and class pattern, and every species with a structure, answer yes/no; plus carbon counts. Bounded batches, cancellable; a parse failure is a finding, never "no match" |
| `src/app/services/chem-facts.ts` (new) | holds the table, keyed by structure hash and pattern (derived, in memory, never stored); serves `carbonOf` and `smartsMatch`; unanswered = undefined |
| `src/features/precursor-explorer/precursors-view.tsx` and its window port | pass `chemFacts` into the projection context |
| `src/core/applicability/membership.ts` (new) | a pattern family counts only when its parent family also holds (design 1d) |

Tests: the table on a hand-made set (match, no match, bad pattern, species without a structure); the parent rule (chloroethanoic acid is not a
"primary haloalkane" without the parent); determinism; the route search with and without the table; a timing line on the 30 Nov export (622
species) BEFORE it is switched on, because route search already stops on its node budget in 2 of 3 real searches.

### Carbon-free reactants in route search (reviewer ruling, 9.3c §9)

Route search carries a reactant with no carbon (hydrogen, water, oxygen) only when the student chose it as the start. Structural: it asks
`carbonOf`, never a name or an ID. No count (not answered yet, or no structure) leaves the search as it is today.

| File | Change |
|---|---|
| `src/core/graph/route/search.ts` | skip a carried-in species with `carbonOf === 0` unless it is in `startFrom` |

Tests, each seen RED: not carried when no start is chosen; not carried when another start is chosen; carried when it is the chosen start; an
unknown count changes nothing; a family reactant is never skipped. The list of affected data: `step-9-3-carbon-free-reactants.md`.

## Step 4: Studio (all lazy, Study unchanged)

| File | Change |
|---|---|
| `src/features/workbench/limits-section.tsx`, `limits-model.ts` | limits and carbon change inside the reaction editor, through the usual draft and commands (exact undo) |
| `src/features/workbench/no-reaction-form.tsx` | editor for `no_reaction_fact`; entry in `src/app/window/editor-entries.ts` and `form-kinds.ts` |
| `src/io/import-accuracy.ts` | reads the typed JSON of `docs/content/ACCURACY_IMPORT_FORMAT.md` (strict zod); every failure listed; every record `review_required` |
| `src/features/data-exchange/accuracy-report.tsx` | "families from structure" list, accept per row (a normal `classIds` edit) |
| `src/features/inspector` and the family and reagent pages | show "does not react: <reason>" |

Tests: editor round-trip and undo; import refuses unknown keys and dangling ids and imports nothing partly in silence; the Study build contains
none of the editor modules (`scripts/editor-modules.json`, `check-edition`).

## Also still open from design step 2

Verdicts are wired into route search only. Precursors direct lists, family pages, map and inspector still show a general reaction without a
verdict: they need a chosen compound to judge, which only the direct list and the inspector of a species have. Recommendation: wire those two,
and leave family pages and the map as they are (there is no compound to ask about).

## Notes from the 9.3d verdict (for step 9.10; not fixed now)
- **The same search can answer differently.** In the browser "Propene → Propan-1-ol" showed 9 or 10 routes because it stops on the TIME
  budget. Measure on the stress tier, then propose a fix that gives the same result on every run (for example a node budget that ends before
  the time budget on real data). This matters for step 3 too: the match table and carbon counts must not add time inside the search.
- **Pixel 7:** opening a species by its address shows an empty map behind the sheet.
- **Size:** about 820 bytes of the Phase 9 allowance remain for Study. Step 9.7 (service worker and new-version notice) must load lazily,
  apart from the registration line.

Family reactions of a compound in the direct list and inspector are step 9.3e: `step-9-3e-plan.md`.
