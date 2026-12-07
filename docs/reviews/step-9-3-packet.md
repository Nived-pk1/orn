# Step 9.3c packet (2026-12-07): for the reviewer

Nothing is deployed and nothing is tagged. 9.3 is on `wip/9.3-2026-12-07`, not merged into master.

## 1. In short
- All rulings of the 9.3c prompt are built. The branch check is green: **902 files passed, 1 skipped; 9,481 tests passed, 1 skipped; 617 s**.
- Browser specs (26 files): Chromium 96 passed, 6 skipped. WebKit (1 worker) 88 passed, 14 skipped. Firefox 82 passed, 20 skipped. 0 failed.
- A version 4 file given to the live app is refused with a clear message. Saved version 3 data migrates by itself, with a backup first.
- **There is no clean rollback** (section 8).
- Five questions need your answer (section 10).

## 2. Changes since run 2
Master (check green 895 / 9,429): `197028f` review recorded, page lookup moved out of the address module; `4f725b3` publish runs the
accuracy bank in its own process. The second one fixes a real cause of red checks: since 9.2 every accepted publish started a second Node
process, and the publish tests passed their 5 s limit even with nothing beside the check. Run 2's "wait loop" explanation was incomplete.

Branch: `46bd526` master merged; `3f2133b` third product answer, conditional limit shown, delete dialog names the places; `ad1c4f1` lint;
`5372bb9` missing carbon test; `d6d2646` mutation suite restored; `8316176` verdicts in the direct list, Study fold, inspector view for
`no_reaction_fact`; `5ebe196` species inspector; `e93b666` examples read from the references index; `9804911` the product rule narrowed;
`977c3a8` carbon-free list and plan; `44d8f81` two display faults found on the screenshots.

Run 2 never ran the whole suite on this branch. Fixed here: no inspector view for `no_reaction_fact`, one fixture without the new
collection, six tests still expecting schema 3, the schema fingerprint.

Two faults only the screenshots showed, both fixed with a test first: in Study the limit words sat at the end of a one-line row and were cut
off (and behind "Show all"); in the direct list two sentences ran together. Cards with a limit now come first in Study (my addition).

## 3. RED lines
**Section 4** (first run: `8 failed | 19 passed (27)`):
- `× (a) the only example from this start gives another compound: the general route is removed and counted`
- `× (c) a minor outcome: kept, with the minor-product warning`
- `× a minor product, in exact words`, `× counts the ways the data says give something else`
- `× a conditional limit says its condition, what happens and why`
- view: `Unable to find an element with the text: Limit with concentrated acid: ...` and `... 1 way was left out: ...`

Cases (b), (d) and the esterification guard passed at once; breaks vii and viii below show they can fail.
Narrowing, seen red: `alternative reagents: ... says nothing about what the others give`: `expected 'other' to be 'not_checked'`.

**Section 6:** with the skip removed: `rxn_max-zz-limits scope: enum: specific should be accepted`. `reaction.scope` is out of
`PARENT_BOUND_ENUMS`; the one forbidden pairing is listed as expected-refused (`REFUSED_PAIRINGS`), and the two explicit tests are in
`src/core/schema/reaction-limits.test.ts` (each seen red against a changed refinement).

## 4. Deliberate breaks (section 5), run on the final rule over 88 verdict and route tests
| Break | Failed | First red test |
|---|---|---|
| i. reactant always applies | 9 | `direct-judge ... says what route search says for the same step` |
| ii. condition ignored | 2 | `direct-judge ... a conditional one with its condition` |
| iii. no examples | 6 | `direct-judge ... an example that gives something else is said` |
| iv. `some` instead of `every` | 1 | **stayed green at first**; test written, red: `expected 'refused' to be 'not_checked'` |
| v. product ignores the target | 6 | `direct-judge ... an example that gives something else is said` |
| vi. OTHER removed | 3 | the same |
| vii. examples from any start | 1 | `(d) an example from a different start changes nothing` |
| viii. narrowing removed | 2 | `alternative reagents ...` |

## 5. Section 8 results
**Search times**, 30 Nov export, 5 runs each, milliseconds (second of two rounds):

| Search | master | branch | Result, both |
|---|---|---|---|
| 2-Bromo-2-methylpropane → Nitriles | 19,16,15,16,14 | 18,16,16,16,15 | 2 routes, node limit |
| Propene → Propan-1-ol | 14,14,14,15,13 | 16,15,16,14,15 | 10 routes, complete |
| Benzene → Aniline | 15,14,14,15,14 | 14,14,14,14,14 | 6 routes, node limit |

**Why the rule was narrowed.** The ruling as written removed Benzene → Chlorobenzene → Aniline on the real data (6 routes became 3),
because the examples of arene halogenation are bromination and exhaustive chlorination. An example now counts against a target only if it
used everything the general reaction lists beside the compound. (Starting compound and target cases removed: 3,230 as written, 1,521 now.)
With this rule no route of these three searches is removed by it.

**The accuracy bank** on the same export: 39 pass, 4 fail (hal-028, 030, 036, 037, "not offered") on master and on the branch alike.

**Migration of your two real files** (24 Nov, version 2; 30 Nov, version 3), both to version 4: 4,969 records, every kind equal in count,
every record unchanged, export then import deep-equal, 0 quarantined.

**The live app given a version 4 file:** refused, nothing loaded: `NEWER_SCHEMA: Document schema version 4 is newer than this app supports
(3); open it read-only or update the app`.

**Firefox family-page test:** 10 of 10 passed with 1 worker, so it was not changed. **Import doc:** now names design step 3.

**Release sizes**, gzip, against the Phase 9 start (Study 341,458, Studio 345,438; allowance +2,000):

| | Study | Studio |
|---|---|---|
| master before the size fix | 343,037 (+1,579) | 346,926 (+1,488) |
| master after | 341,908 (+450) | 345,875 (+437) |
| branch | 342,636 (+1,178) | 346,500 (+1,062) |

**Routes on the branch.** "reactant" and "product" are the two answers; "no compound" means an earlier step named only a family.
```

### Propene -> Propan-1-ol: 10 routes, complete, dropped {"broader":49,"stated":0}
route 1 (folded in Study)
  1. Alkenes -> Propan-1-ol | Acid-catalysed hydration of alkenes [generic] | reactant: not_checked | product: not_checked
route 2 (folded in Study)
  1. Alkenes -> Propan-1-ol | Hydroboration–oxidation of alkenes [generic] | reactant: not_checked | product: not_checked
route 3 (folded in Study)
  1. Alkenes -> Propan-1-ol | Oxymercuration–demercuration of alkenes [generic] | reactant: not_checked | product: not_checked
route 4 (folded in Study)
  1. Alkenes -> Propan-1-ol | Alkene + conc. H₂SO₄, then water [generic] | reactant: not_checked | product: not_checked
route 5 (folded in Study)
  1. Alkenes -> Epoxides | Epoxidation of alkenes [generic] | reactant: not_checked | product: not checked
  2. Epoxides -> Propan-1-ol | Grignard reagents with epoxides give alcohols [generic] | reactant: no compound | product: not checked
route 6 (folded in Study)
  1. Alkenes -> Haloalkanes | Addition of hydrogen halides to alkenes [generic] | reactant: applies | product: not checked
  2. Haloalkanes -> Propan-1-ol | Hydrolysis of haloalkanes to alcohols [generic] | reactant: no compound | product: not checked
route 7 (folded in Study)
  1. Alkenes -> Haloalkanes | Addition of hydrogen halides to alkenes [generic] | reactant: applies | product: not checked
  2. Haloalkanes -> Propan-1-ol | Hydrolysis of haloalkanes to alcohols [generic] | reactant: no compound | product: not checked
route 8 (folded in Study)
  1. Alkenes -> Haloalkanes | Addition of hydrogen halides to alkenes [generic] | reactant: applies | product: not checked
  2. Haloalkanes -> Propan-1-ol | Haloalkanes with moist silver oxide [generic] | reactant: no compound | product: not checked
route 9 (folded in Study)
  1. Alkenes -> Haloalkanes | Addition of hydrogen halides to alkenes [generic] | reactant: applies | product: not checked
  2. Haloalkanes -> Propan-1-ol | Haloalkanes with moist silver oxide [generic] | reactant: no compound | product: not checked
route 10 (folded in Study)
  1. Alkenes -> Aldehydes | Hydroformylation (oxo reaction) of alkenes [generic] | reactant: not_checked | product: not checked
  2. Aldehydes -> Propan-1-ol | Reduction of aldehydes and ketones to alcohols [generic] | reactant: no compound | product: not checked

### 1-Bromopropane -> Propene: 10 routes, complete, dropped {"broader":115,"stated":0}
route 1 (folded in Study)
  1. Haloalkanes -> Propene | Dehydrohalogenation of haloalkanes [generic] | reactant: not_checked | product: not_checked
route 2 (folded in Study)
  1. Haloalkanes -> Propene | Dehydrohalogenation of haloalkanes [generic] | reactant: not_checked | product: not_checked
route 3 (folded in Study)
  1. Haloalkanes -> Alkynes | Higher alkynes from ethyne (Grignard route) [generic] | reactant: not_checked | product: not checked
  2. Alkynes -> Propene | Hydroboration of alkynes [generic] | reactant: no compound | product: not checked
route 4 (folded in Study)
  1. Haloalkanes -> Alkynes | Higher alkynes from ethyne (Grignard route) [generic] | reactant: not_checked | product: not checked
  2. Alkynes -> Propene | Partial reduction of alkynes to alkenes [generic] | reactant: no compound | product: not checked
route 5 (folded in Study)
  1. Haloalkanes -> Alkynes | Higher alkynes from ethyne (Grignard route) [generic] | reactant: not_checked | product: not checked
  2. Alkynes -> Propene | Partial reduction of alkynes to alkenes [generic] | reactant: no compound | product: not checked
route 6 (folded in Study)
  1. Haloalkanes -> Alcohols | Hydrolysis of haloalkanes to alcohols [generic] | reactant: not_checked | product: not checked
  2. Alcohols -> Propene | Dehydration of alcohols to alkenes [generic] | reactant: no compound | product: not checked
route 7 (folded in Study)
  1. Haloalkanes -> Esters | Haloalkanes with silver carboxylates give esters [generic] | reactant: not_checked | product: not checked
  2. Esters -> Propene | Pyrolysis of esters [generic] | reactant: no compound | product: not checked
route 8 (folded in Study)
  1. Haloalkanes -> Alcohols | Haloalkanes with moist silver oxide [generic] | reactant: not_checked | product: not checked
  2. Alcohols -> Propene | Dehydration of alcohols to alkenes [generic] | reactant: no compound | product: not checked
route 9 (folded in Study)
  1. Haloalkanes -> Alcohols | Hydrolysis of haloalkanes to alcohols [generic] | reactant: not_checked | product: not checked
  2. Alcohols -> Propene | Dehydration of alcohols to alkenes [generic] | reactant: no compound | product: not checked
route 10 (folded in Study)
  1. Haloalkanes -> Alcohols | Haloalkanes with moist silver oxide [generic] | reactant: not_checked | product: not checked
  2. Alcohols -> Propene | Dehydration of alcohols to alkenes [generic] | reactant: no compound | product: not checked

### Benzene -> Aniline: 6 routes, max_nodes, dropped {"broader":42,"stated":2}
route 1
  1. Benzene -> Nitrobenzene | Nitration of benzene [specific] | reactant: stated card | product: stated
  2. Nitrobenzene -> Aniline | Nitrobenzene to aniline by catalytic hydrogenation [specific] | reactant: stated card | product: stated
route 2
  1. Benzene -> Nitrobenzene | Nitration of benzene [specific] | reactant: stated card | product: stated
  2. Nitrobenzene -> Aniline | Nitrobenzene to aniline with Fe or Sn and HCl [specific] | reactant: stated card | product: stated
route 3 (folded in Study)
  1. Arenes -> Chlorobenzene | Halogenation of arenes [generic] | reactant: applies | product: not_checked
  2. Chlorobenzene -> Aniline | Chlorobenzene with sodamide (benzyne route to aniline) [specific] | reactant: stated card | product: stated
route 4 (folded in Study)
  1. Arenes -> Chlorobenzene | Halogenation of arenes [generic] | reactant: applies | product: not_checked
  2. Chlorobenzene -> Aniline | Chlorobenzene with sodamide (benzyne route to aniline) [specific] | reactant: stated card | product: stated
route 5 (folded in Study)
  1. Arenes -> Chlorobenzene | Halogenation of arenes [generic] | reactant: applies | product: not_checked
  2. Chlorobenzene -> Aniline | Chlorobenzene with sodamide (benzyne route to aniline) [specific] | reactant: stated card | product: stated
route 6
  1. Benzene -> Methylbenzene | Toluene from benzene (Friedel–Crafts methylation) [specific] | reactant: stated card | product: stated
  2. Methylbenzene -> Benzoic acid | Toluene to benzoic acid (KMnO₄) [specific] | reactant: stated card | product: stated
  3. Benzoic acid -> Aniline | Benzoic acid to aniline (Schmidt reaction) [specific] | reactant: stated card | product: stated
```

## 6. Carbon-free reactants (section 9)
Full list: `step-9-3-carbon-free-reactants.md`: 81 rows in 77 reactions (water 44, oxygen 10, hydrogen 7, ammonia 4, others 16). No data
changed. The step 3 plan now has the structural rule and its tests.

## 7. Screenshots (`screenshots/9.3c/`, git-ignored, each opened)
- `{desktop,pixel7}-fold-closed`, `-fold-open`: Propene → Propan-1-ol in Study.
- `{desktop,pixel7}-direct-list`, `-inspector`: on a throwaway copy of the real export with **two test limits** (the real data has none).
- `upgrade-2-update-to-v4`, `upgrade-3-rollback-to-v3`: the rehearsal of section 8.

## 8. Deploy plan, for your approval
**Rehearsed** (one browser profile, the two Study builds over the same published 30 Nov file):

| Visit | Stored version | Records | Snapshots | What the student sees |
|---|---|---|---|---|
| live app (v3), loads the data | 3 | 4,969 | pre_import | normal |
| branch app (v4) | 4 | 4,969 | pre_import, **pre_migration** | "1 data migration step ran at start-up." |
| back to the live app | 4 | 4,969 | unchanged | read-only, "saved by a newer version", **no records shown** |

**Backups.** The app writes a `pre_migration` snapshot before it migrates, and never prunes it. It lives in the same browser, so it does not
protect against cleared storage. Your own work in Studio needs a file: **File → Export, before Studio is updated**.

**Order.**
1. You approve. Merge the branch into master; check green; sizes.
2. Export from the live Studio and keep the file.
3. Deploy **Study** first: the side that reads upgrades before the side that can write version 4 files. Run the live specs. Open it in a
   browser that already holds data and see the migration line.
4. Deploy **Studio**. Compare record counts with the export of step 2.
5. **Roll forward only.** Putting the old build back hides every upgraded student's data until the new app returns (nothing is deleted).

The published dataset can stay version 3; the new app migrates it on load.

**Not rehearsed:** a student who has an old tab open while a new tab starts; Studio's own upgrade in a browser (same code path).

## 9. Limits of what you are approving
- The real data has no limits, no "does not react" facts and no carbon changes. Today students see the new words and the fold, not limits.
- Nothing in the app supplies carbon counts yet (design step 3), so the carbon rule never refuses in the app.
- The direct list and the species inspector judge only reactions that **name** the compound: of 275 general reactions, 39 name a species as
  a reactant and 4 as a main product. Family reactions of a compound are not listed there, so little is judged.
- In Study, every route of "Propene → Propan-1-ol" is under the fold, so the screen shows a count and nothing else until opened.
- In the browser the same search showed 9 or 10 routes ("It ran out of time"): the search's own time limit, which this work did not change.
- Seen, not investigated: on a Pixel 7, opening a species by its address shows an empty map behind the sheet. The old app's read-only screen
  also says "Use the writer tab", which does not help after a rollback.
- The full check takes longer than the tool's 600 s foreground limit, so it ran in the background with nothing else running.

## 10. Questions
1. Confirm the narrowing (section 5), or give another rule.
2. A target that is only a coproduct or byproduct is also worded "only as a minor product", as the ruling says "non-main". Different words?
3. Should the direct list and inspector also show the family reactions of a compound? (Recommended: yes, as a next step.)
4. Hydrogen: "the content chat changes only the over-the-arrow ones" cannot be read off the app: on the card 80 of 81 are over the arrow,
   in the full equation all 81 are on the left. Which view did you mean, or does the content chat decide per reaction?
5. Study's fold: keep it closed by default when it holds **every** route?

## 11. After the verdict (9.3d, 2026-12-07)
**Built, tests first.** Words by product role: minor, "alongside <main product>", by-product (`route-role-words.test.ts` walks the schema's
role list). A record that gives the target several ways is said by the best: main, then minor, coproduct, by-product. Study's fold: when it
holds every route it reads "None of these routes is checked for <start> yet. Show N unchecked routes"; with one route, "This route is not
checked for <start> yet. Show 1 unchecked route" (the singular is my wording); with no chosen start, no "for <start>".

**Examples whose conditions differ from every condition variant of their general reaction** (30 Nov export; no data changed). 205
`instanceOfId` examples; 142 state a structured condition, 63 state none and cannot be compared. Compared: medium, temperature (as numbers;
a word against a number is not counted), light, pressure, atmosphere, dryness, solvent character, activation. NOT compared: free-text
conditions and which reagents were used. No example states light or electrolysis that its general reaction never mentions.
- Toluene from heptane (catalytic reforming) (`rxn_heptane-to-toluene`) under "Aromatisation (reforming) of alkanes": clashes on temperature. Card: temperature 873 K. General: (stages): temperature 500 C; pressure 10 to 20 atm
- Benzene from hexane (catalytic reforming) (`rxn_hexane-to-benzene`) under "Aromatisation (reforming) of alkanes": clashes on temperature. Card: temperature 873 K. General: (stages): temperature 500 C; pressure 10 to 20 atm
- (R)-2-Bromobutane hydrolysed by the SN1 route (racemisation) (`rxn_r-2-bromobutane-sn1`) under "Hydrolysis of haloalkanes to alcohols": clashes on medium. Card: medium neutral; solventCharacter aqueous. General: (stages): medium basic; solventCharacter aqueous

The reviewer's own case: in this export `rxn_benzene-chlorine-addition` (chlorine, UV light) has **no** `instanceOfId`, so it is not filed
under arene halogenation. The content chat should check it in the current Studio data.

Screenshots (`screenshots/9.3d/`, git-ignored, each opened): `{desktop,pixel7}-fold-closed`, `-fold-open`.

## 12. Deployed (2026-12-07)
The top of this packet ("nothing is deployed") was true when it was written.

- Merged into master (2b303751). Check on the merged tree green: 903 files passed, 1 skipped; 9,487 tests passed, 1 skipped; 639 s. `npm audit --omit=dev`: 0.
- Release gzip: Study 342,634 bytes (+1,176 on the Phase 9 start), Studio 346,492 (+1,054).
- Owner's export before the update: `ORN-demo-dataset-2026-12-07.orn.json`, schema 3, 4,969 records (every kind equal to 30 Nov).
- DEPLOYED 2026-12-07 from 2b303751: Study e5a44640-789e-4299-9f3e-2ee210e47d6b, Studio 5851e535-39f0-4b7e-82d2-744f8a9b6cbb. Access: Studio 302 to cloudflareaccess.com, Study 200.
- Live specs on Study (13 files): Chromium 45 passed, 11 skipped; WebKit (1 worker) 44 passed, 12 skipped; 0 failed.
- Upgrade on a profile saved from the live Study before the deploy: schema 3 to 4, 305 records before and after, `pre_migration` snapshot, "1 data migration step ran at start-up." shown.
- Studio after the update (owner's second export, schema 4): all 4,969 records equal kind by kind and record by record to the export before; 47 pictures equal.
- Roll forward only from here (RELEASE.md).
