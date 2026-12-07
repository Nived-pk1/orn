# Step 9.6 notes: written formula for species with no carbon, or a salt with one (2026-12-07, autonomous run)

## Resume point
Code committed (13baa30), check green once on it (893 files / 9,420 tests, 606 s). Left: a second green check, deploy
(Study then Studio), live specs, Access check, record versions. Screenshots taken (screenshots/9.6/, git-ignored).

## What was built
- Core rule (data only, no names): `writtenFormulaRule(speciesKind, carbonCount)` in `src/core/graph/equation-term.ts`:
  no carbon, or `salt` with exactly one carbon. `termRepresentationOf` uses it. The carbon count is the chem worker's fact.
  `TermSubstance.speciesKind` is new (optional); `createDescriber.substanceOf` fills it.
- Cards: `Structure` (family-structure.tsx) asks the same function through `FamilyEnv.substanceOf`; the formula is typeset
  with the box formula; no drawing is requested for it. Equations already went through `termRepresentationOf`.
- Inspector hero of a species: `SpeciesHero` in study-hero.tsx (formula line, `data-hero-formula`, no drawing).
- A species under the rule with NO `formula` keeps its drawing and gets finding CHEM-010 (INFO, worker rule, Studio):
  "This species has no written formula ...". Plumbing: `SpeciesCheckRequest.speciesKind`, wire, `SPECIES_RULES`,
  catalogue, `EXTERNAL_RULES`, VALIDATION_RULES.md row. Not a schema change.
- Never computed, never from a name: the text shown is `species.formula` as entered.

## DECISIONS MADE ALONE
1. The older rule of 7.6 (one carbon and at most 3 heavy atoms: CH3OH, CO2, HCN) stays as it was, so no existing card or
   equation changes for non-salts. The 9.6 rule is added on top. Reason: the prompt did not ask to remove it.
2. Mechanism steps and editors were not touched (they keep their own use of `termRepresentationOf`, which already
   wrote small species as formulas since 7.6; I did not change that). If the owner wants drawings there, that is a change of 7.6.
3. CHEM-010 is INFO, not WARNING: there are about 13 such species and a warning would crowd Studio. Reason in the row.
4. Existing tests whose subject changed: rules.test (nine rules to ten), chem-checks.test and l4-service.test (fixtures
   without formulas now also get CHEM-010; they filter it out and say why). No test was weakened or removed.

## Observations
- Potassium cyanide: its species has no `formula` (the reagent page header shows KCN from the reagent's `formulaText`), so
  the hero keeps the drawing (K+ and N#C-) and CHEM-010 will list it. This is the rule working; the content chat adds the formula.
- The line under the title of the inspector ("KMnO4") is the older plain text line, not typeset; not changed here.
- The 9 species with formulas written in the wrong order (Hill order from a tool; the content chat fixes data):
  H3N, BrH4N, H4N2, ClNO, H3NO, BaH2O2, BrLi, H3O2P, H3O3P. 13 salts or acids have no formula; Studio lists them as CHEM-010
  once the chem worker has run.

## Screenshots (Study, real data, local build, light and dark; each opened and read)
- kmno4-cards / kmno4-inspector: card equations show KMnO4 typeset in the arrow text; the species hero is "KMnO4" typeset (light, dark).
- nabh4-cards, h2so4-cards: reagent pages with formulas typeset in the arrows and cards (light, dark).
- kcn-inspector: hero keeps the drawing because the species has no formula (see above).
- Counts printed by the script (formula boxes / drawings in the cards): kmno4 12/17, nabh4 2/4, kcn 0/8, h2so4 2/6.

## Sizes (release builds, gzip, exact bytes where counted)
Study 341,749 (Phase 9 START 341,458: +291). Studio 345.71 kB printed (START 345,438: about +270). The rule is under +2.0 kB
for the whole phase so far (9.2: +85 / +32, 9.6: about +206 / +240 on top).

## QUESTIONS FOR THE REVIEWER
1. Should mechanism steps go back to drawings for small species (the prompt says they keep drawings; since 7.6 they write
   formulas)? Recommend: leave as is, they read well.
2. Should the 7.6 rule (CH3OH, CO2 as text) be dropped so only the 9.6 rule decides? Recommend: no, it would redraw
   methanol and carbon dioxide on every card.
