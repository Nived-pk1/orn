# Step 9.3 design: applicability data, schema v4 (docs only; for the reviewer to approve BEFORE any schema change)

Written in the autonomous run of 2026-12-07. No code, no schema edit. Sources read: `src/core/schema/reaction.ts`,
`substances.ts`, `relationship.ts`, `dataset.ts` (CURRENT_SCHEMA_VERSION = 3), `docs/MIGRATION.md` §1-§3,
`docs/reviews/phase-9-plan.md` §G, and the content chat's files in `fable-work/accuracy/` (read only).
Amendment procedure of CLAUDE.md §7 applies: this file is step 1 (problem and smallest change).

## 0. Problem

A general reaction is written with a class ("alkyl halide + KCN gives a nitrile"). Nothing in the data says which members
of the class it does NOT fit (tertiary halides give an alkene), what happens instead, or that some pairs do not react at
all. `limitations` is free text, `caveat` says "this qualifies" and is never read by the engine. 9.2 therefore marks class
steps "not checked"; 9.3 makes the marks go away only where the data states the answer.

## 1. Smallest change: new optional fields, one new record-free structure, schema v4

Everything is optional, so v3 data is valid v4 data after the version bump (the migration changes only the number).

### (a) Limits on a general reaction

New optional field on `ReactionSchema` (general reactions only, rule: refine error if `scope: 'specific'`):

```
applicability?: {
  complete?: true,                       // the author states: these limits are the whole list
  limits: Array<{                        // max 32
    id: string,                          // local id inside the reaction (stable for edits and undo)
    participantId: ParticipantId,        // which reactant of THIS reaction the limit is about
    when: { classId: ClassId }                                   // "3-degree haloalkanes"
        | { smarts: string, match: 'present' | 'absent' },       // "has a beta-H": present
    effect: 'no_reaction' | 'other_reaction' | 'other_product',  // kinds from the brief
    insteadReactionId?: ReactionId,      // what happens instead, when it is a record
    note: RichText,                      // required: the reason, shown to the student
    condition?: RichText,                // "at room temperature" (limit holds only then)
    source?: Citation[]                  // book and page, as the content chat writes them
  }>
}
```

- Limits are by FAMILY (`classId`) or by STRUCTURE CONDITION (`smarts`). A SMARTS limit is never run by core: the chem
  worker answers (pattern, species) matches and the app passes the table in as data (as findings are passed today). A
  missing answer is NOT CHECKED, never "applies".
- `effect` answers plan open point 2: "elimination is major" with no elimination record is `other_reaction`, never shown
  as "does not react". Only `no_reaction` reads "does not react".
- `condition` answers "chlorobenzene + NaOH only at ordinary conditions".
- The limit's reactant may be OUTSIDE the reaction's reactant family only through (b), below.

Verdict (derived, never stored; one function in core used by route search, Precursors lists, family pages, map, inspector):
EXCLUDED (a limit matches) / APPLIES (named example by `instanceOfId`, stated participant, or `complete` with every limit
evaluated) / NOT CHECKED (everything else). Today every general step is NOT CHECKED; that stays the honest state.

### (b) "Does not react" as its own small record

For pairs outside any reaction's reactant family (ketone + Tollens' reagent, benzene + bromine water, phenol + NaHCO3).
New record kind `no_reaction_fact` (prefix `nrf_`, layer: chemistry, references point down only):

```
{ id, kind: 'no_reaction_fact',
  reactant: { speciesId } | { classId },      // the substance that does not react
  reagent:  { reagentId } | { speciesId } | { classId },
  condition?: RichText,                        // "ordinary temperature and pressure"
  reason: RichText, source?: Citation[],
  ...recordMetaShape }
```

Shown on the reagent page, the family page and in the route search as a refusal ("does not react: <reason>"). A new record
kind means a new id prefix, a `RECORD_KIND` entry, reference rows (`references.ts`: `reactant`, `reagent` are `detach`
targets so deleting a class never leaves a dangling fact), a dataset collection and the usual delete/undo commands. This is
the largest part of the schema change; the alternative (a limit with `effect: 'no_reaction'` and an `outsideFamily: true`
flag on a reaction) keeps one structure but hangs a fact about benzene on an unrelated reaction record. Recommendation: the
small record. The content chat's `no-reaction.md` has 21 facts, each already has pair, condition, reason, page, mark.

### (c) Carbon change per carried reactant to main product

New optional field per outcome pair, not per reaction (the plan notes that the count depends on which reactant is carried):
`carbonChange?: Array<{ reactantParticipantId, productId, delta: number | 'unknown' }>` on the reaction. Default (field
absent) = `unknown`. The chem worker's `carbonCount` is compared; a delta that cannot match REFUSES the route step
("cannot give this compound: carbon count"); `unknown` stays "not checked". `limits-haloalkanes.md` already states a delta
for each of its reactions (R-X to R-OH: 0, R-X to R-CN: +1).

### (d) Haloalkane sub-families as data

No schema change: new `class` records (methyl, primary, secondary, tertiary, allylic, benzylic, neopentyl, perhalo,
1,1,2,2-tetrahalo; plus methanoates from the ester area) with `generic.smarts` from `membership.md`. The reviewer tested the
nine SMARTS with the app's own RDKit on 622 species: all parse. ONE rule is added in the engine, not the data: a
sub-family's pattern membership ALSO requires membership of its parent family (`parentIds`), because "Primary haloalkanes"
alone also catches chloroethanoic acid, 3-chloropropanoic acid, bromopropanone, 2-chloroethanol and others. The other groups
those compounds carry are 9.5's job.
Structure conditions that are not classes ("has a beta-H") are `smarts` limits (a), not classes.

### (e) Families from structure: stated plus pattern matches, derived, never stored

A species' families = stated `classIds` UNION pattern matches (class `generic.smarts` AND parent membership, d). The union is
derived by the chem worker and held as findings-like data, never written to `classIds` (INV: derived is never canonical).
Rule (j) of 9.1 found 320 species with a matching pattern family that is not stated. Switched ON only after the owner reviews
the list of changes (the list is produced by a Studio report, species by family, with accept per row; accepting writes a
normal `classIds` edit through a command). Until then the derived families only feed the 9.5 "other groups" check and the
report, never the route search.

## 2. Schema version and migration (docs/MIGRATION.md §1-§3)

- `CURRENT_SCHEMA_VERSION` 3 to 4. Bump rule: new fields and a new record kind make a strict v3 reader reject v4 data.
- New step `src/core/migrations/steps/v3-to-v4.ts`: changes only `meta.schemaVersion`, and adds an empty `no_reaction_fact`
  collection (the dataset has one array per kind, `dataset.ts`). No record is touched, nothing is inferred (rule 2),
  nothing is dropped (rule 1). The step report lists no changed record.
- Frozen fixtures: `data/fixtures/schema/v3/` is never edited. Add `data/fixtures/schema/v4/` (minimal, maximal using every
  new field) and `data/fixtures/schema/v3/expected/` outputs for the v3 to v4 step. Tests: v1 to v4 chain, round-trip (P-03),
  undo of limit edit, an old reader refuses a v4 file with the explanation.
- New core tests: limit verdicts (EXCLUDED / APPLIES / NOT CHECKED) incl. `complete`, condition-decided limits, `effect`
  wording, carbon refusal and `unknown`, parent-membership rule, determinism, bounds (32 limits, traversal limits).
- Size: schema +0.5 kB initial (plan row 9.3); the Studio editor for limits is lazy.
- Rollback: no rollback below v4 once a v4 file is saved (state this in the release notes; the app keeps the
  `pre_migration` snapshot as it does today).

## 3. Importing the content chat's files (`fable-work/accuracy/`, read only here)

| File | What it is | Becomes | Needs a human check |
|---|---|---|---|
| `limits-haloalkanes.md` (45 reactions) | per reaction: DOES NOT APPLY TO, WHAT HAPPENS INSTEAD, CARBON CHANGE, WHAT IT IS, COMPLETE?, source, marks SURE / LIKELY / CHECK | `applicability.limits` (class limits to `when.classId`; structure conditions to `smarts`), `effect` from WHAT IT IS, `insteadReactionId` where the record id is named, `carbonChange` from CARBON CHANGE, `complete` from COMPLETE? | every CHECK; every "instead" without a record id; every limit whose class does not exist yet (needs (d) first) |
| `no-reaction.md` (21 facts) | table: pair, condition, reason, page, mark | `no_reaction_fact` records | items 20 and 21 (the author says they fold two ideas); pairs whose reactant is a class not yet in the data |
| `membership.md` | new sub-family classes with SMARTS; species whose families are missing | class records (d); proposed `classIds` additions (e) as a review list | every SMARTS is run on the owner's export first (the reviewer's test covers the nine haloalkane ones); every CHECK row |
| `fixes.md` | missing conditions, minor outcomes, written formulas (9 wrong, 13 none), exam scope | ordinary data edits made by the content chat, not by an importer | not part of 9.3 |
| `cases-haloalkanes.json` | test bank cases | already imported in 9.2 | none |

Import mechanism: a Studio-only "Import accuracy file" action reading a typed JSON (zod, strict) produced by a small script
from the content chat's tables, not by parsing the markdown prose (prose is not a contract). Every imported limit or fact
carries `review.status = review_required` with the mark (SURE / LIKELY / CHECK) in the reason; nothing becomes verified by
import. A mapping failure is a value (`{ ok: false }`) listed in the report, never skipped (rule: nothing silent).

## 4. Order of work inside 9.3 (proposal)

1. Core: schema fields, `no_reaction_fact`, refine rules, ids/references, v3-to-v4 step, fixtures, tests (red first).
2. Core: verdict function and carbon rule, wired into route moves, Precursors, family pages, map, inspector (replacing the
   9.2 "not checked" for APPLIES and the hiding for EXCLUDED).
3. Chem worker: (pattern, species) match table with parent-membership; NOT CHECKED when no answer.
4. Studio: limits editor, no-reaction facts, import action, derived-families report (lazy).
5. Gate: `publish-dataset` starts to REFUSE (plan G9), with `known_failing` exempting only listed cases.

## 5. Open points for the reviewer (my recommendation first)

1. Small record `no_reaction_fact` (recommended) or a flag on limits?
2. `known_failing` and the gate: exempt listed cases, shrink-only (recommended).
3. `smarts` limits run in the chem worker only; before 9.4 they are NOT CHECKED. Accept that 9.3 enforces class limits only
   (as the plan says) and SMARTS limits arrive with 9.4?
4. `condition` on a limit is free text; should it later link to a condition variant id? (Recommend: later, not in v4.)
5. Is the cap of 32 limits per reaction enough? The largest block in `limits-haloalkanes.md` has 8 entries.

## Addendum (2026-12-07 13:30, reviewer): TWO verdicts, not one

Section 1(a)'s APPLIES is about the REACTANT only; it does not say which PRODUCT forms. With `complete` and no limit matching propene,
"Propene to Propan-1-ol by acid hydration" would read as fine, which is wrong (it gives propan-2-ol). So:

- reactant verdict: EXCLUDED / APPLIES / NOT CHECKED (as above);
- product verdict, for a step between a family and a NAMED target: STATED (a stated card or a named example links this start and this
  target), REFUSED (the carbon count cannot match) or NOT CHECKED.

A step is shown as plain fact ONLY if the reactant verdict is APPLIES and the product verdict is STATED. APPLIES with the product NOT
CHECKED reads "Fits <start>; which product forms is not checked."

Choices made while building (for the reviewer to confirm):
- STATED needs the reaction itself, or a card that is an `instanceOfId` example of it, to link the pair. A card of ANOTHER reaction making
  the same product does not state what THIS reaction gives.
- A matching limit that has a `condition` never hides a route (the app cannot judge free text): the step stays NOT CHECKED.
- Carbon refuses only when every way the reaction could give the target states a number and none fits.
- `no_reaction_fact` uses the app's usual typed references (`{kind, id}`) and `citations`, not `{speciesId}` and `source`; deleting a
  substance it names deletes the fact (cascade, shown in the delete preview): a fact about nothing cannot be kept.

## Addendum 2 (2026-12-07, step 9.3c; reviewer): a third product answer, "the data says otherwise"

It extends rule b (stated beats inferred). The records that speak for a start compound are the reaction itself when written for it, and its
`instanceOfId` examples that take it. If one gives the target as a main product (not a minor or trace outcome): STATED. If it is given only
otherwise: the route is kept and says so by role (9.3d): "Gives <target> only as a minor product." (the main product of a minor or trace
outcome), "Gives <target> alongside <main product>." (coproduct) or "Gives <target> only as a by-product." If those records exist and none
gives the target: OTHER, the route is removed and counted. A record that makes a FAMILY containing the target says nothing either way.

Narrowing, confirmed by the reviewer (2026-12-07 evening): an example counts AGAINST a target only if it used everything the general reaction lists beside the carried
compound (reactants, reagents, catalysts, solvents; not spectators). Without it the real data removes benzene to chlorobenzene (the examples
of arene halogenation are bromination and exhaustive chlorination) and "ethanoic acid + ethanol" removes the way to methyl ethanoate.

A matching limit with a `condition` is shown on the step: "Limit <condition>: <compound> <does not react | reacts in another way | gives a
different product>. <note>".
