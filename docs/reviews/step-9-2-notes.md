# Step 9.2 notes (autonomous run 2026-12-07)

## Resume point
A, B, C done and committed (07c2e7b, 6975dd3). Affected e2e specs in 3 engines: 50 passed, 6 skipped, 1 Firefox failure (a 90 s wait in the
demo-open helper under 9 parallel workers; the spec passes alone in Firefox, 6 of 6). Screenshots in screenshots/9.2/. Sizes: Study 341,543
(+85), Studio 345,470 (+32). Left: second consecutive `npm run check`, deploy (Study then Studio), live specs, Access check, record versions.

## DECISIONS MADE ALONE
- Broader-family moves and "beaten by a stated card" moves are filtered in `search.ts` (not in `backwardMovesInto`), so other users of
  `backwardMovesInto` (Precursors "continue from") are unchanged.
- Rule (b) match: a stated move from species S beats an inferred class move from S's class when the stated reaction's `instanceOfId` is the
  general reaction OR both take the same other participants (same reagent profile) and make the same product.
- `FoundRouteStep.matchedThrough` and `RouteSearchResult.dropped` are optional additions to a core contract (ADR-049 amendment, below).
- Words: "Not checked for this compound: this step is written for the family <name>." (A2); "The search stopped early, so more routes may
  exist. ..." (A6); dropped lines "n ways were left out: ..." (A3/A4).
- Limitations are shown as plain text (`richTextPlain`, new in core/text) under "Limits:" on every card and on every route step.
- `condition` in a case matches the step's variant labels, the names of the participants those variants hold and the reaction name.
- `known-failing.json` holds `maxCount` (it may only shrink); a NOT RUNNABLE case is counted and printed, not a product failure.

## Amendment (core contract, optional fields only; no schema change)
`FoundRouteStep.matchedThrough?: RecordRef` and `RouteSearchResult.dropped?: { broader, stated }` in `src/core/graph/contracts.ts`.
Reason: A2 needs the family a class-level step went through; A3/A4 must say what was left out (nothing silent). `FamilyCard.limitations?`
(plain words) for A1.

## Tests whose subject changed (each stays as strong)
- demo routes ethanol -> propan-2-ol and ethanol -> ethanoic acid: the third / fourth (inferred generic) route is now beaten by ethanol's own
  stated card (A4), so 3 -> 2 and 4 -> 3 routes; each now also asserts `dropped.stated >= 1` and that the generic route is absent.
- "3 routes found" -> "2 routes found" in precursors-view, phone/desktop window, route-search service and the e2e specs that read it; the
  "Save as route" button counts follow (one unsaved of two).
- words test: the class-level words now read "Not checked for this compound..."; the time-budget text now starts "The search stopped early".
- search.test.ts 'unknown target': the result now also carries `dropped: { broader: 0, stated: 0 }`.

## Changes to the content chat's file (data/accuracy/cases-haloalkanes.json; `fable-work` untouched)
maxSteps 1 on hal-014, hal-015, hal-016 (notes say "no one-step route"). `condition` on: hal-027 aqueous, hal-029 alcoholic, hal-030 aqueous,
hal-031 alcoholic, hal-036 aqueous, hal-037 aqueous, hal-043 alcoholic (their notes name the KOH medium). Nothing else changed; expectations,
sources and notes are as written. Key order and indentation differ (re-serialised).

## Part C: owner's 30 Nov export (read only, `npm run accuracy`)
43 cases: CLEAN 14, MARKED 28, WRONG 1, NOT RUNNABLE 0. WRONG: hal-035 (CCl4 + SbF3 -> Freon-12, a must_offer case: it IS offered as
fine, so it passes). Failing: hal-028, hal-030, hal-036, hal-037 (must_offer, not offered with the stated reagent/condition: the data card
names sodium cyanide, and no card has an "aqueous" variant). They are on known-failing.json with the reason.
Route searches (5 runs each, default limits, ms): before (9.1) / after:
- 2-Bromo-2-methylpropane -> Nitriles: 14,12,13,13,11 (5 routes) / 20,17,14,14,14 (2 routes), max_nodes both times
- Propene -> Propan-1-ol: 11,12,12,10,10 (10 routes) / 14,15,13,12,12 (10 routes), max_nodes before, none after
- Benzene -> Aniline: 10,9,9,9,9 (9 routes) / 12,13,11,11,12 (6 routes), max_nodes both times
The searches stop on `maxNodes` 400 (not the 12 ms time budget). They are now SAID to stop early. Proposal for the reviewer: do not raise
anything yet; first see how many nodes the stated-beats-inferred and broader filters would save if applied BEFORE counting nodes (today a
dropped move is still met once).

## QUESTIONS FOR THE REVIEWER
1. Route search still ends on `maxNodes` 400 for 2 of 3 real searches. Proposal: count dropped moves out of the node budget (no new number).
2. A route is headed "1 step from Alkenes" / "from Haloalkanes" when the student chose Propene / 1-Bromopropane (the plan says "route names
   the chosen start"; not in the 9.2 prompt, so not done). Recommend: show the chosen start in the heading, the class in the step.
3. Two routes to Propene read identically ("alc. KOH / NaOEt / NaNH2"): two outcomes of one reaction. Recommend: fold routes that differ only
   by outcome row. 9.10.
4. A5: the step's own variant text was already right in the cases tested (outcome-keyed card group); the test is new and green on its first
   run. The `groups[0]` fallback (saved routes with no outcome id) is unchanged.
