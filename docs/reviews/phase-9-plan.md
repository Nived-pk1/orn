# Phase 9 plan: performance hardening, PWA, diagnostics, and the accuracy track (step 9.0, 2026-12-04)
Planning only: no source change, no deploy. Waits for the reviewer. Figures marked "real data" are from the owner's export of
2026-11-30, read with `node` summaries and imported into a throwaway local browser; tests never read it.

## 0. Read this first (found while planning G4)
On the real data the Study edition offers family steps that cannot happen, and shows no limit on most pages:

- Route search from 2-bromo-2-methylpropane to Nitriles offers "Haloalkanes with cyanide to give nitriles" with only
  "Matched through a class: check that this compound fits." The heading says "from Haloalkanes", not the chosen compound.
- It also offers "Haloalkanes → Cyanohydrins" by "Haloalkanes with cyanide to give nitriles" and by "Hydrolysis of haloalkanes to
  alcohols": a reaction that makes a BROADER class (nitriles, alcohols) is counted as making any member class (step C3, ADR-049).
  These are wrong pathways. Their only extra words are "Check this step before relying on it." (`BROADER_CLASS_WARNING` has no words
  of its own in `core/graph/route/words.ts`).
- The reaction's own `limitations` text ("Tertiary haloalkanes mostly eliminate") is shown NOWHERE in Study: only under Studio's
  "For authors". 59 of 275 general reactions have this field.

Recommendation: fix what needs no schema change in step 9.2, before the service worker.

## A. The Definition of Done made testable (IMPLEMENTATION_PLAN section 3: three lines)
### A1. "Stress tier usable"
Meaning (PERFORMANCE_ARCHITECTURE §1): 5,000 entities, 10,000+ reactions, 30,000+ links "must stay usable and bounded, budgets may
degrade ≤ 2×". Data: `generateTier('stress', shape, seed)` (`src/test-support/generator.ts`), shapes chain, wide, dense, cyclic,
duplicate_endpoint, hub_explosion; navigator with `withNavigatorAnchors(state, 400)`. Judged by TEST_STRATEGY §6 (median p99 of 3
fresh processes; ordinary edits under 50 ms; structural edits may be documented exceptions).

| Check | Budget at stress (2 × §2) | Proof |
|---|---|---|
| Commit ordinary edit; undo/redo | 32 ms | bench |
| Commit, ≥ 500 referrers | 100 ms | bench |
| Projection build; scene build | 32 ms; 16 ms | bench |
| Layout (worker) | 600 ms, hard timeout 2 s → fallback | bench |
| Search query; route search | 100 ms; truncation said in words | bench, test |
| Validation (worker); import preview; export | 6 s; 10 s (10k reactions); 4 s | bench |
| Cold / warm boot, Chromium | 5 s / 3 s | Playwright trace |
| Main-thread long task during interaction | none over 100 ms | long-task observer |
| Heap after boot | under 300 MB | Chrome snapshot |
| Bounded | no silent cut (INV-22); render budget 400 / 800 | tests |
| Storable | the stress file passes the 50 MB / 200k record import caps, or say so | test |

Device: this laptop, plugged in, production build, no throttling, conditions recorded (question Q5). Firefox and WebKit boot are
reported and, from Phase 9, gated at the same numbers only if Q6 says so.

### A2. "PWA works offline after first load"
Docs: ADR-019, SECURITY §5 ("caches the app shell"), ARCHITECTURE §2.8 (no runtime network; fonts, WASM and workers are bundled).

- Cached (precache, list generated at build time): `/`, every JS and CSS chunk INCLUDING lazy ones, the four worker entries, ELK, the
  RDKit glue and WASM (7.3 MB raw, 2.4 MB gzip), fonts, icons, the manifest, and the bundled dataset asset (demo or published,
  already a hashed file under `/assets`). 182 files in Study today. The user's own data is in IndexedDB and is already offline.
  Never cached: cross-origin requests (there are none).
- "Offline ready" is said only after the whole list is cached. A partial install fails as a whole and says nothing is offline yet.
- Update flow: the new worker installs and WAITS; the page shows "A new version is ready" with Reload; Reload sends skipWaiting and
  reloads on `controllerchange`. Never skipWaiting by itself: an open tab keeps its old chunk set. `vite:preloadError` and a failed
  fire-and-forget load show the same notice (open item 4). Old caches are deleted on activate. Update check on tab focus.
- Way back: a `sw.js` that unregisters and clears caches, written and tested in the same step (a `wrangler rollback` alone does not
  reach a cached client). RELEASE.md gets the procedure; the schema-3 (later 4) floor stays.
- CSP: NO directive is added or widened. Registration of `/sw.js` is covered by `worker-src 'self' blob:`; the script by
  `script-src 'self'`; its fetches by `connect-src 'self'`; the manifest by `default-src 'self'`; icons by `img-src`.
- `_headers`: add only `/sw.js` → `Cache-Control: no-cache`. The service worker returns cached Response objects UNCHANGED, so each
  keeps its own CSP header; in particular the chem worker entry keeps its special policy (ADR-035) and nothing else gets
  'unsafe-eval'. Building a new Response would drop headers: forbidden, and tested.
- No new dependency: a hand-written worker (about 100 lines) and a small Vite plugin for the list.
- Proof: e2e (Chromium; Firefox and WebKit where Playwright can, else recorded): load, wait for ready, `setOffline(true)`, reload,
  open every view, draw a structure, search, find a route, export. `csp.spec.ts` again with the worker active, including a served-
  header case. A two-build test: notice appears, Reload gives the new build, the old tab never mixes chunks.
  `check-build.mjs`: the precache list equals the files in the build.

### A3. "Diagnostics complete"
UI_ARCHITECTURE §2: "Diagnostics (findings, quarantine, snapshots, storage, performance) is a full-page view". `src/features/diagnostics`
is empty. Study has no status bar to open it from since 8.3 (only an own-data line), so it needs another door (Q4). All lazy, virtualised, axe-checked, changes via commands
or the existing services; every destructive action asks and says it cannot be undone.

| Page | Must show | Must do | Doc |
|---|---|---|---|
| Findings | L1-L4 findings by severity, rule, record | open the record | VALIDATION_RULES §2 |
| Quarantine | rows with issues, raw value (≤ 64 KB) | export; repair/restore | PERSISTENCE §4, §12 |
| Snapshots | list: reason, time, revision, size | create, restore, delete (mandatory kept) | PERSISTENCE §9, §11 |
| Storage | usage, quota, persisted; unverified blobs | remove unused blobs and cache | §3, §11 |
| Performance | last 100 samples: commit, projection, layout, scene | read only | PERF §5, §9 |
| (status) | layout fallbacks, search sync, crash suspected, event log | read only | PERF §5, §4 step 6 |

The `performance.mark` samples of PERF §9 do not exist yet and are built with the page. Proof: component tests per page, an e2e per
action, `demo-invalid` and a hostile import as data.

## B. Open items naming Phase 9 (40; number = index in PROJECT_STATE.openItems)
BUILD (12)
- 0: inorganic reagents as a written formula: 9.6.
- 1: map fits twice at start: 9.10.
- 2: printed map text small: 9.10.
- 4: "new version" notice, preload errors: 9.7.
- 5: code-sweep lines (printing words, text-transform, file splits, tests): 9.11.
- 74: quarantine repair/restore: 9.8.
- 88: orphan-blob sweep, user confirmed: 9.9.
- 133: show search sync status: 9.9.
- 141: storageEstimate: 9.9 (its depiction cache and derived tables: see 126, 49).
- 204: remove unused picture files (same action as 88): 9.9.
- 206: pointer-path bench (Shift-click, marquee): 9.1.
- 210: WebKit "ResizeObserver loop" as benign in the e2e helper, with a test: 9.11.

MEASURE FIRST (15, all in 9.1)
- 3: Firefox layout over 2 s under parallel load. 11: tests near their timeouts. 12: expanded dense overview at 16 ms.
- 20: brotli: first check what Workers static assets already serve. 44: search documents resent after warm boot.
- 49: DerivedIndexes apply after a hub edit (about 206 ms). 51: ELK 400 nodes over 300 ms (check what still uses ELK).
- 66: Gate B exceptions 1-4. 67: final exception list. 109: replica hub edit 448 ms. 113: prepareApply validates twice.
- 126: persistent depiction cache: measure redraw cost offline and after reload. 203: Firefox font download watch.
- 211: WebKit crash watch. 217: wasm "Load failed" on live WebKit watch (the precache may end it).

CLOSE AS STALE (10)
- 30: LOD thresholds for the fitted overview: the overview is now the arranged grid with marks in screen pixels (8.2b, 8.4b);
  `pipeline-arranged.test.ts` shows one grid ask, so the described view no longer exists.
- 48: its text says closed by the Gate E verdict. 78: says CLOSED (3.12). 90: says SUPERSEDED. 91: says CLOSED (5.10b).
- 102: says CLOSED. 147: closed by Gate E; the remaining candidate is in 141. 209: says CLOSED (7.1b).
- 212, 218: full-equation-group in Firefox: last timeout in the 7.6 run; none in 7.7, and PROGRESS records no later one.

MOVE (3)
- 10: drop old per-view "Only" fields: with the next persistence version step; none is planned in Phase 9.
- 104: narrow bench-budget title matching: Phase 10 (tooling, no user effect).
- 114: two-phase applyRemote: FUTURE (contract change; matters only in a follower tab during a structural hub edit).

## C. Steps (one Sonnet session each; recommended order)
Order: measure; stop showing wrong things (accuracy); then offline, Diagnostics, speed, close. Accuracy goes before the service
worker because the owner's rule is broken today, and a cache makes a wrong build stay longer.

| Step | Builds | Tests and proof | Size effect | Risk | Deploy |
|---|---|---|---|---|---|
| 9.1 | Measurement only: stress benches for A1, the 15 MEASURE items, boot, heap, long tasks, route search time on real-size data; item 206 bench. No fixes | numbers table, bench:compare | none | low | no |
| 9.2 DONE 2026-12-07 (07c2e7b, 6975dd3; notes step-9-2-notes.md) | Accuracy now (no schema): Study shows `limitations`; "not checked for this compound" on routes, direct lists, family pages; "not checked: makes some <class>" and "isomer not checked" on class-level steps (G5); broader-class moves leave the route list, counted in words; route names the chosen start; condition shown on steps (G7); test bank format, runner and publishing gate (G9) | bank on demo in check; script on real data; condition test; gate refusal test; screenshots; amend ADR-049 | initial +0, lazy +1-2 kB | medium: fewer routes | yes |
| 9.3 | Applicability data: schema v4, migration, frozen v3 fixtures, class limits, enforced in core; carbon change field and refusal (G5); Studio editor | P-03 real form, bank, INV tests | initial +0.5 kB (schema) | high: schema; no rollback below v4 | yes |
| 9.3b | "No reaction" facts on reagent and family pages (G6) | component, bank | lazy +1 kB | medium: a wrong "does not react" | yes |
| 9.4 | Structure-pattern limits: chem worker answers matches (derived, never stored), passed into projections as data | worker tests on real RDKit, bank | lazy +2 kB | high: new data flow, timing | yes |
| 9.5 | The rest of the molecule (G2) | bank cases, property test | lazy +1 kB | medium: false flags | yes |
| 9.6 DONE 2026-12-07 (13baa30; notes step-9-6-notes.md) | Written formula for no-carbon species (D) | unit, screenshots of cards, equation, hero | lazy +0.5 kB | low | yes |
| 9.7 | Service worker and "new version" notice (A2), item 4 | A2 proof list | initial +1 kB at most; sw.js ≤ 4 kB | high: stale clients | yes, alone |
| 9.7b | Pre-compressed brotli (reviewer, 14 Dec): a Worker script in front of the static assets serves brotli 11 files (RDKit wasm, scripts); about 690 kB less on first load | header tests (CSP, cache, content type unchanged), live specs | none | medium: the first Worker script; RELEASE.md says there is none | yes, alone, after 9.7 |
| 9.8 | Diagnostics A: the view, findings, quarantine | component, e2e | lazy +6 kB | low | yes |
| 9.9 | Diagnostics B: snapshots, storage, performance marks | e2e per action, marks overhead bench | lazy +6 kB | medium: deletes files | yes |
| 9.10 | Speed and map fixes chosen from 9.1 (and items 1, 2; and the 9.3d notes: route answers that differ between runs, the Pixel 7 empty map: step-9-3-steps-3-4-plan.md); the reviewer picks the list. Also (reviewer, 10 Dec): replace `bench:compare` at release with an A/B run (last deployed commit and the new commit back to back in one session; fail only if the new one is >20% worse than the old) | re-measure | may fall (lazy levers) | medium | yes |
| 9.10b | Exam versions 2027 (G8): content first, then JEE Main and JEE Advanced versions with exclusions marked | one scope test per exam | data only | low; waits for content | with the data |
| 9.11 | Close: items 5, 210, full e2e in three engines, A1-A3 line by line, packet | full run | report | low | yes if clean |

If 9.2 grows past one session, split it: "words and visibility" first, then the bank. Each step adds or updates its bench for any
hot path (global Definition of Done 7).

## D. Reagents with no carbon as a written formula (step 9.6; not built)
What the schema has (`src/core/schema/substances.ts`): `species.formula` ("User-entered formula", optional; CHEM-003 compares ATOM
COUNTS, so "NaBH4" passes) and `reagent.formulaText` (display formula, may hold a mixture such as "KMnO4 / H⁺").

| Count | Real data | Demo |
|---|---|---|
| Species with a structure and no carbon | 89 | 19 |
| ... with `species.formula` filled | 76 | 19 |
| ... of those, in computer (Hill) order, so wrong as written | 9 | 0 seen |
| ... without a formula | 13 | 0 |
| ... linked to a reagent with `formulaText` | 34 | 11 |
| Reagents with `formulaText` (all reagents) | 120 of 121 | 15 of 16 |

The 9: H3N, BrH4N, BaH2O2, H4N2, H3NO, H3O2P, H3O3P, BrLi, ClNO. The 13 without include LiAlH4, NaCl, KCl, KI, CuBr, HBF4. NaBH4
is not a species in the real data (only the mixture reagent "NaBH₄ / NaOH", with no species).

Proposal, smallest change: NO schema change. `species.formula` is the written formula; say so in DOMAIN_MODEL. A species is shown as
text when its `formula` is filled and that text holds no carbon atom (element C, not Cl, Ca, Cu, Co, Cr); otherwise the drawing, as
today. Never computed, never from the name, never from `formulaText`. Pure function in core, used by cards, equations and the
inspector hero; mechanism steps keep drawings. The content chat corrects the 9 and fills the 13; until then 9 show as written (Hill)
and 13 stay drawings, so the data fix lands before the deploy. KCN, CO2 and carbonates have carbon and stay drawings (Q8).

## G. Accuracy track (steps 9.2 to 9.5; nothing built)
Rule: no impossible pathway is shown as possible. Counted on the 11-30 export: 657 reactions, 275 general, 59 with `limitations`,
15 caveats (7 general reactions targeted), 0 verified (all `review_required`); 124 of 132 classes have a membership pattern.
This takes row F.1 into Phase 9, widened. F.2 stays FUTURE.

### G1. Applicability as data the app enforces
What exists and why it is not enough:
- `caveat` with an `affected_substrate` class: says "this qualifies", not "excluded"; text is free. Enforcing it would be guessing.
- Outcomes: no substrate condition. Mechanism variant `applicability` and `reaction.limitations`: free text, never parsed.
- Class `generic.smarts` (CHEM-007): says membership only; the chem worker can already match it. Usable as the test, not the rule.

Smallest change (amendment procedure, schema v4, migration adds nothing to old records, frozen v3 fixtures, ADR):

```
reaction.applicability?: {            // general reactions only (new L2/L3 rules)
  complete?: true,                    // the author says: these limits are the whole list
  limits: [{ participantId,           // which reactant of the reaction
             when: { classId } | { smarts, match: 'present' | 'absent' },
             note,                    // "tertiary: elimination is major"
             insteadReactionId? }]    // what happens instead, if it is a record
}
```

`classId` covers "3-degree haloalkanes", "aryl and vinyl halides"; `smarts` covers needs an α-H, CH3CO, benzylic H, β-H, no α-H.

Verdict for (reaction, reactant, compound), derived, never stored:
- EXCLUDED: a limit matches. Not offered as a route or a "made from"; shown where asked as "does not apply: <note>".
- APPLIES: the compound is a named example (`instanceOfId`) or stated participant, or `complete` and every limit was evaluated.
- NOT CHECKED: anything else, including a class standing in for a compound, a pattern the engine could not run, and every reaction
  without `complete`. Shown as "not checked for this compound", never as fine.

Enforced in core, one function used by: route search (`route/moves.ts`), Precursors direct and byproduct lists, family pages (member
view and "made from" / "turns into" counts say what is excluded), the map's inferred arrows, the inspector. Class limits need only
the class graph (9.3). Patterns need RDKit, which core and the compute worker do not have: the app asks the chem worker for the
(pattern, species) matches and passes the table in as data, as findings are passed; a missing answer is NOT CHECKED (9.4).
On the real data every general step is NOT CHECKED until content states the limits. That is the honest state.

### G2. The rest of the molecule (9.5)
Proposal with no further schema change: a reagent "also attacks" a class when the data holds a reaction with that reagent (same
profile when one is named) whose reactant is that class. For a route step on a specific compound, every OTHER class of the compound
(stated `classIds`, plus pattern matches) is checked: found → the step is flagged "<reagent> also reacts with the <group> group" and
ranked below clean steps; LiAlH4 with an ester follows from the LiAlH4 ester reaction. Refuse (not only flag) when the step's own
product would not keep that group (Q9). Groups nobody listed and reactions missing from the data cannot be seen, so a step with no
flag stays "not checked" unless APPLIES; content adds the acid-base cases (Grignard with OH or COOH) as reactions. A class-level
intermediate has no other groups to check and says so.

### G3. Accuracy test bank (format and runner in 9.2; the chemistry cases come from the content chat, NOT from Sonnet)
- Where: `data/accuracy/<chapter>.cases.json`, strict zod schema in `src/test-support`, no schema or app change.
- A case: `{ id, from: "<name>", reagent?: "<name>", to: "<compound or family name>", expect: "must_offer" | "must_not_offer" |
  "must_warn", source: { book: "NCERT" | "Allen", page }, note? }`. Examples of the owner: tert-butyl bromide + KCN to a nitrile =
  must_not_offer; toluene to benzoic acid = must_offer; a 3-degree alcohol + PCC to an aldehyde = must_not_offer.
- Names resolve through the normal name index of the dataset under test. A name that does not resolve is NOT RUNNABLE, listed and
  counted, never a pass.
- Runs: `tests/accuracy/` inside `npm run check` on the demo (cases marked for it); `npm run accuracy -- <file>` on the owner's data
  prints pass, fail and not runnable. Tests never read the owner's file.
- Adding: the content chat writes cases with page numbers; a session adds them unchanged; a failing case is a finding for the
  reviewer, never edited to pass. A `known_failing` list holds reasons and may only shrink.

### G4. What a Study student sees today (screenshots/9.0, git-ignored; real data in a local Study build, 1280 x 900)
| Page | Words on a family-level step | Screenshot |
|---|---|---|
| Route found | "Matched through a class: check that this compound fits." | route-tert-butyl-bromide-to-nitriles |
| Route via a broader class | adds "Check this step before relying on it." | same |
| Precursors, Made directly from | NONE about substrates (an amber review dot) | precursors-nitriles-direct |
| Family page card | NONE about substrates (the same dot) | family-haloalkanes-cyanide-card |
| Inspector | "This has an open question. Check it with your textbook or teacher." | inspector-cyanide-reaction |

Plainly: on Precursors, family pages and the inspector a family-level step carries NO visible warning about which compounds it fits.
The dot and the inspector sentence are the review mark; they disappear when the record is verified. The map and reagent pages were
not screenshotted. The route search also said it "ran out of time" on this data (to 9.1).

### G5. Product identity at the target (step 9.2; the largest hole)
`backwardMovesInto` walks a SPECIFIC target up to its classes and takes any reaction that makes the class; the search then fills the
class reactant with the named start by membership. Nothing checks that the product made from THAT start is THAT target
(`route-generic-product.test.ts`: ethene, "alkenes give alcohols", ethanol). With propene as the start the same move offers propene to
ethanol (wrong carbon count) and propene to propan-1-ol by acid hydration (wrong isomer).
- A class-level step between two named compounds is NEVER shown as fine: "not checked: this makes some <class>; whether it is <target>
  is not checked", unless a stated card links the two (9.2).
- Carbon count: the chem worker already returns `carbonCount` (`src/chem/contracts.ts`). A general reaction states how it changes the
  count of its carried reactant (`0`, `+1`, `-1`, `unknown`). Counts that cannot match: the route is REFUSED; any `unknown` step: it stays
  "not checked". WHERE IT LIVES: no existing field can hold it (`ReactionSchema` is strict; a tag would be meaning hidden in free text),
  so it goes into schema v4 and the check is built in 9.3. It depends on which reactant is carried and which product is made, so the
  field is per (reactant, product), not one number per reaction.
- Isomer, position and stereo are not tracked by family steps. A route reaching a named target through any class-level step says
  "which isomer forms is not checked" (9.2).
- Bank examples (the content chat writes the real list): propene to ethanol in one step, must_not_offer; propene to propan-1-ol by acid
  hydration, must_not_offer.
- FUTURE, not planned: reaction templates run by RDKit could compute the actual product.

### G6. "No reaction" facts (step 9.3b)
JEE asks what does NOT react: ketone with Tollens' reagent, aromatic aldehyde with Fehling's, 3-degree alcohol with acidified
dichromate, benzene with bromine water, chlorobenzene with aqueous NaOH at room temperature, phenol with NaHCO3. Today a student finds
nothing, which reads as "not in the app". A limit with no `insteadReactionId` is shown on the reagent's page and the family's page as
"does not react: <note>". See open point 2 below.

### G7. Conditions decide the product (step 9.2)
154 to 156 of 657 reactions carry no condition parameter or variant (counting method differs; 27 of the 154 also have no reagent). The
data has condition-decided pairs (aqueous vs alcoholic KOH; ethanol with conc. H2SO4 at 413 K vs 443 K; bromine water vs bromine in
CS2; one equivalent vs excess). A route step must show the condition variant that gives the chosen product. Today the step's arrow text
is that of the card group holding the chosen outcome (`precursor-explorer/model.ts`, `arrowPartsOf`), falling back to the first group;
the step's `conditionVariantIds` are not read, and no test was found. 9.2 adds the test and fixes what it finds. Filling the missing
conditions is content work.

### G8. Exam scope accuracy (step 9.10b)
All four exam versions are "provisional"; JEE Advanced has no `exam_relevance` rows (scope comes only from topics); the owner sits JEE
Main 2027. From the official 2026 syllabi, as read by the reviewer (unchanged for 2027 by the reports the reviewer found): JEE Main has
no Polymers and no Chemistry in Everyday Life; JEE Advanced keeps both, and EXCLUDES the benzyne mechanism, cine substitution, and R,S
and E,Z naming (the data has 5 benzyne records and E/Z cards). Step: content makes JEE Main 2027 and JEE Advanced 2027 versions with
these exclusions marked (topic coverage `excluded`, `exam_relevance` `outside`: existing fields), then one scope test per exam.

### G9. Publishing gate (step 9.2)
The bank runs on the dataset students get: `publish-dataset` refuses when any must_not_offer case fails or any case is not runnable, and
prints the list. See open points 1 and 3.

### Open points found in step 9.0b (for the reviewer; nothing decided)
1. The gate and the bank cannot pass as planned. Family steps nobody checked are still shown (answer 1), so a route marked "not
   checked" is still offered. propene to propan-1-ol by acid hydration then fails must_not_offer: its carbon count matches, and a G1 limit
   is on the REACTANT, so excluding propene would also remove the right product, propan-2-ol. Proposal: define must_not_offer as "no
   route, or only after the owner's yes: shown and marked", or add a per-(reactant, product) exclusion to schema v4.
2. A limit with no `insteadReactionId` does not mean "does not react": "3-degree: elimination is major" with no elimination record would
   be shown as no reaction. Proposal: v4 states it explicitly (`effect: 'no_reaction' | 'other'`). Also, ketone with Tollens' or benzene
   with bromine water is outside the reaction's reactant family, so v4 must allow such a limit; "at room temperature" needs a condition
   on the limit, or chlorobenzene reads as never reacting with NaOH.
3. The gate in 9.2 would refuse every publish of a dataset that has such cases until 9.3 (enforcement) and the content limits exist,
   including publishes that only fix other errors. Proposal: print-only in 9.2, refusing from 9.3; say whether `known_failing` (G3)
   exempts a case.
4. `data/published/` is absent in this checkout, so a Study build from it ships the demo; the gate first matters at the first publish.

## E. Size baseline (one `build:smoke` at 5742f60, 2026-12-04; gzip bytes)
| | Study | Studio |
|---|---|---|
| Initial JS (budget 360,000 / 365,000) | 341,458 | 345,438 |
| Main CSS | 15,316 | 15,316 |
| Lazy JS, without workers and rdkit glue / chunks of lazy JS | 722,276 / 102 | 848,087 / 138 |
| Lazy CSS | 24,736 | 30,567 |

Largest lazy (Study): RDKit WASM 2,396,042; elk 439,079; worker-compute 121,212; worker-chem 75,264; worker-search 46,690;
navigator-canvas 42,456; import-inprocess 31,450; rdkit-glue 22,344; views-other 21,229; flows-core 19,128. Studio editor-host 60,473.
(The 8.7 figures 341,147 / 345,129 carry another commit stamp.)

Rule proposed: initial JS may grow at most 2.0 kB gzip over this baseline across the whole phase (360 / 365 kB stay the hard
budgets); new UI is lazy; each step reports before and after with the SAME commit stamp; a step over +0.5 kB says why. The lazy
levers of `phase-9-readiness.md` (equation about 4.9 kB, unused zod JSON-schema code about 7.3 kB) are looked at in 9.10.

## F. Questions (with a recommendation)
Answered by the reviewer, 2026-12-04 (docs/PROGRESS.md "Step 9.0", reviewer block). Question 8 is still the owner's.
1. (Owner) Before 9.3, a family step nobody checked: show it, marked "not checked for this compound", or hide it? Recommend show
   and mark; hiding would empty the route search, since 0 reactions are checked.
2. (Owner) Broader-class moves (alcohols counted as cyanohydrins): remove from routes in 9.2? Recommend yes, with a count "n leads
   left out: not checked for this family". Some right ones go too, until 9.3 lets a reaction state them.
3. (Owner) Who writes limits and verifies, and which chapters first? Recommend the content chat, haloalkanes and alcohols first,
   with bank cases in the same delivery. The app cannot be more accurate than this.
4. (Reviewer) Who gets Diagnostics? Recommend all five in Studio; Study gets Snapshots, Storage and Quarantine only, reached from
   Settings (a student's own data), with no findings or performance pages.
5. (Reviewer) Stress "device": this laptop unthrottled? Recommend yes, plus one boot and map try on the owner's weakest device,
   reported only.
6. (Reviewer) Gate Firefox and WebKit boot from Phase 9? Recommend report until 9.1 gives numbers, then decide.
7. (Owner) Service worker in Studio too? Recommend Study only: Studio sits behind Cloudflare Access, and a cached shell would open
   without the sign-in. Studio still gets the "new version" notice on load errors.
8. (Owner) Written formula only for no-carbon species, so KCN and Na2CO3 stay drawings? Recommend yes in 9.6, as decided.
9. (Owner) Another group the reagent attacks: flag or refuse? Recommend refuse in routes when the target does not keep the group,
   else flag.
10. (Reviewer) Is the 2 × allowance meant for the 50 ms long-task row too (100 ms at stress)? Recommend yes.
11. (Reviewer) Approve the order (accuracy before the service worker) and the size rule?

## Notes for later (added 2026-12-09, after design step 3)

**Step 4b: the card-changes importer (plan only, nothing built).** Spec: `fable-work/accuracy/card-changes.json` (schema tag `card-changes-1`; not an importer file today, and selecting it blocks the whole content import). It holds 35 changes (a card split into one card per reagent set, or an added card), 21 retired cards, 1 new example, 1 "does not react" fact, 1 limit retarget (`insteadReactionId`), and prerequisites (new classes with SMARTS). Proposed operation: one new importer file kind that is planned like the others (all or nothing, every written record `review_required`, one undo). A split writes the new cards, then points limits and examples at them (the retarget list), and retires the old card (lifecycle, never deleted). The plan shows, per change, what is written, retired and retargeted, and refuses on any dangling reference. Open for the reviewer: whether a retired card keeps its identifier in saved routes and exam mappings.

**Step 4b, built 2026-12-10.** As described in ADR-051 addendum 5 and `docs/content/ACCURACY_IMPORT_FORMAT.md` §8; it deletes the old card after moving every referrer (there is no retired lifecycle).

**Before the first publish to Study.** (1) The "About this preview" wording still calls the chemistry a small demo and must change with the publish. (2) The gate refuses on unverified records (4,949 of 4,969 on the 7 Dec export): the reviewer decides between verifying in batches, or publishing with `--allow-unreviewed N` and the exact count. Proposed verification strategy: verify by chapter, in the order the bank passes (haloalkanes, alcohols, carboxylic acids, aldehydes and ketones, aromatic), a chapter being verified only when its cases all pass and the owner has read its "needs checking" list. Decision pending.

**Content checker.** It now warns (listed, not refused) when a limit's condition repeats the card's own condition; today no file does. A duplicate limit ID within one card is a refusal (found 2026-12-09 in `limits-haloalkanes.json`: `lim_dehydrohalogenation-no-beta-h` twice).

## Rules of step 9.10 (reviewer, 14 Dec 2026)
- Size: a step may grow Study's initial file by up to 0.5 kB gzip (report it); the total must stay under 335 kB gzip. It replaces "must not grow".
- The boot long tasks (9.1 item 2) are an accepted exception for Phase 9.
- Brotli (9.10 item 8) is its own step, 9.7b, after 9.7. Not now.
- The stored bench baseline is regenerated in the next quiet session; `bench:ab` is the release check until then.

## Flaky tests for step 9.10 (added 2026-12-09)
- `tests/integration/publish-dataset.test.ts` > "the review gate: unverified records with no flag are refused with the count; a wrong N refuses; the exact N accepts (S7)". It starts the publish script three times inside the default 5,000 ms. Log line (full check on `wip/9.3-step3-2026-12-08`, 4 workers, first run): `Error: Test timed out in 5000ms.` at `tests/integration/publish-dataset.test.ts:79:3`, after `× ... (S7) 5028ms`. Passed alone twice (10 of 10 each time); the second full run was green; the branch does not touch the test or the script. The 5,000 ms is not changed. Step 9.10 decides whether the test needs a fixed cost instead of three process starts.
- Live specs on Study, Chromium with default workers (9.3 4c release, 10 Dec): `tests/e2e/chapters.spec.ts` > "the open chapter and its filter come back after a reload (uiState)": the first screen did not settle in 90 s after own data was imported (`kit.ts` `leaveChapters`); then 6 of 6 alone. The same kind of failure on the 9.3 step 3 release (`chapters`, `phone-family`, 3 workers).
- `tests/e2e/phone.spec.ts` > Pixel 7 "first-run, families, more, map, legend, arrow, family, reaction sheet, search", stop 9 (reaction-peek): "Ethanol → EthanalPCC" scrollWidth 380 > clientWidth 378. Intermittent (1 of 5, and 3 of 10 on the older version 5198308b). It is a real 2 px layout fault, not load: fix the layout, do not only retry.
- `tests/e2e/phone-inspector.spec.ts:97` (Chromium, Pixel 7) "peek, full, go-next rows, 44 px, reduced motion": the reaction peek's compact equation is 1 px wider than its box, intermittently. Log line (2026-12-10): `Error: the hero equation at the peek (row, 2 terms)` ... `"term  overflows the hero (249..396 in 17..395)"` (hero-geometry.ts:77). With 1 worker: the previous commit 4a7fdbe3 failed 4 of 10 (and passed 3 of 3 once), step 9.3e's 93ae3f79 failed 2 of 3. So it predates 9.3e; the same fault as the 2 px peek overflow recorded on 4c. A product layout fault, not load; not changed in 9.3e.
- `tests/e2e/inspector-authors.spec.ts:9` (WebKit): once in a full run, `serious color-contrast` on `#_r_4s_ > div > button`; not seen again in 35 runs or more on either version. Likely axe reading a button during its colour transition (not proven).
- `tests/e2e/generic-examples.spec.ts:10` (WebKit): fails when it is the first spec of the worker (4 of 4 on 0843214e and on 93ae3f79); passes inside the full run.
- Removed 11 Dec (step 9.5c), both fixed in the product with the tests unchanged: `export-picture.spec.ts:143` (73a54f10, the card picture has its "Limits:" block) and `r-labels.spec.ts:12` (2392cd48, a structure with an attachment point is always drawn).
- Not a flaky test, for the same step (reviewer, 11 Dec): `npm run publish:dataset` only PRINTS the accuracy bank and does not refuse on a failed `must_not_offer` case or a case that cannot run; it also reads only `data/accuracy/`, not the chapter case files. Until it refuses, the results are read by hand before every publish.
- Added 12 Dec (step 9.5c), for step 9.10 (reviewer): (1) move out of Study's initial file what the first screen does not need: `core/graph/equation-term.ts` (the attachment-point check, about 0.2 kB gzip) is the one module of 9.5c in the initial file besides the About text; the element check and the card-picture code are already lazy. (2) The publish script must refuse (not only print) when a `must_not_offer` case fails or a case cannot run, and should read the chapter case files too. (3) `phone-chapters.spec.ts` fails against a Study site that ships real data (it clicks "Load demo dataset"); give it `loadDemoData`. (4) Content items to the content chat: calcium salts listed as carboxylic acids; reagents with no composition (sodium metal, Benedict's, Fehling's, Tollens', NBS).
- Added 12 Dec (step 9.5d, full run on bdc1aec7, 1 worker), NOT proven pre-existing. Firefox, a family page does not open after a double click on the map (also seen 10 Dec), 4 tests; their files then passed 2 of 2 alone (8 of 8): `narrow-width.spec.ts:31` (700 x 800) log `waiting for getByRole('region', { name: 'Family page: Alcohols' })`; `outcome-groups.spec.ts:66` and `:84` log `waiting for getByRole('region', { name: /^Family page: Aldehydes/ })` / `/^Family page: Alcohols/` (`openFamily`, line 19); `reaction-conditions.spec.ts:21` log `waiting for getByRole('region', { name: /^Family page/ })`.
- Added 12 Dec (step 9.5d), NOT proven pre-existing: `species-editor.spec.ts:28` (WebKit): `getByRole('dialog', { name: 'Edit Alcohols' })` not found, once in the full run; then 3 of 3 alone (4 of 4 tests).
- Added 13 Dec (step 9.10 A), NOT proven pre-existing, blocks the 9.10 deploy: `full-equation-group.spec.ts:13` (Chromium), once in the full run on ff960f75 (532 passed, 1 failed): `Test timeout of 300000ms exceeded`, then `locator.scrollIntoViewIfNeeded ... waiting for getByRole('article').filter({ has: getByRole('heading', { name: /^Propene \+ HBr$/, level: 4 }) }).nth(1)`. The second card left the virtual list after the first one opened its full equation. Then 3 of 3 alone, 10 of 10 under `load-sim` (Chromium), and passed in Firefox and WebKit. Likely the test: it finds two cards after a number of 300 px scroll steps that depends on render speed, then assumes both stay mounted.
- Added 13 Dec (step 9.10 A, item 1), NOT proven pre-existing, holds that deploy: `print.spec.ts:100` (Chromium) "a family page prints whole": `expect((await pdf(page, 'family-letter', 'Letter')).length).toBeGreaterThanOrEqual(2)`, `Expected: >= 2, Received: 1` (print.spec.ts:121). Once in the affected-spec run (106 passed, 1 failed, 22 skipped), once in 4 runs alone, then 10 of 10 passed; 10 of 10 passed on the deployed b2d0945d. Likely a race: the second PDF is taken after the first one's print ends, before the whole list is drawn again (not proven). **Fixed the same day:** a late print-media event, an app fault (`render/print/printing.ts`); 30 of 30 after. Off the flaky list.
- Added 14 Dec (reviewer, 13 Dec night), speed, step 9.10: **WebKit's first search on a page takes about 10.8 s** (the same on the deployed build b2d0945d and on 56e7b2b9; Chromium 1.4 s, Firefox 2.0 s). It is the structure facts (the chemistry engine loading and answering) before the search, not the search itself.
- Added 14 Dec (reviewer, 13 Dec night), map, step 9.10: **something briefly shows the other zoom level on the phone map.** In the live test of 13 Dec (`phone.spec.ts`, Pixel 7 walk) the scale read when the names first showed was 0.879, and Fit then gave 0.797; 18 probed runs read 0.797 from the first read. The test now waits for two equal reads; what draws 0.879 for a moment is not known. **Part of the 9.10 map-fit item (reviewer, 14 Dec).** Seen again on 14 Dec on the live release from 1312abcb (`phone.spec.ts`, Pixel 7 walk, Chromium): the first view read 0.87942 in two reads 500 ms apart, then after a pinch in, a pinch out and Fit the scale was 0.79746 (difference 0.08196; "Fit is the floor again"). 1 failure in 11 live walks; 10 of 10 passed right after. So the longer wait does not always cover it.
- Added 14 Dec (step 9.10 A deploy run), **PRE-EXISTING** (also on the deployed 56e7b2b9): `app-essentials.spec.ts:224` (Chromium) "the not-found screen, light and dark": `Error: expect(locator).toBeVisible() failed ... getByText('This page does not exist.') ... element(s) not found`. Alone: 2 of 3 on 6d894b78-and-later, 5 of 6 on 56e7b2b9. Likely the test sets `location.hash` before the app listens (not proven).
- Added 14 Dec, **PRE-EXISTING** (also on 56e7b2b9): `phone-outcome-groups.spec.ts:64` (Pixel 7) "the E2 card": `Error: the two tiles are side by side in one row ... Expected: < 4, Received: 41`. 1 of 20 on both commits under `load-sim`, once in the full run. The test reads the three boxes in three round trips; a late scroll or picture between reads would do this (not proven).
- Added 14 Dec, **PRE-EXISTING** (also on 56e7b2b9): `record-pictures.spec.ts:86` (WebKit) "add a picture to a concept": `Error: expect(locator).toBeVisible() failed ... getByRole('dialog', { name: 'Edit Carbocation stability' }) ... element(s) not found` (`openEditor`, line 53: the editor does not open after "Edit"). New commit 1 in the affected run then 2 of 10; deployed 56e7b2b9 0 of 10, then 4 of 30. The same kind as `species-editor.spec.ts:28`: a lazy editor window not opening in WebKit; not explained.
- 14 Dec, `phone-outcome-groups.spec.ts:64`: the three boxes are now read in one call; 40 of 40 under `load-sim` (before: 19 of 20 on both commits). Watch.
- 14 Dec, `app-essentials.spec.ts:224`: cause is in the app, not the test (read from the code, not proven by a unit test): `AddressGate` writes `#/<view>` at once but listens only when the lazy address code arrives (idle, up to 2 s); an address changed in between is ignored and overwritten (`fromBoot` skips the first carry). A state wait in the test did not help (6 of 15 failed). Fix needs a few bytes in Study's entry chunk: reviewer's decision.
