# Mechanism authoring guide (for the content chat)

Read from the code on 2026-12-01 (schema version 3): `src/core/schema/mechanism.ts`, `src/core/mechanisms/sides.ts`,
`src/render/mechanism/step-model.ts`, `docs/VALIDATION_RULES.md`. If this guide and the schema disagree, the schema wins.
Every object is STRICT: an unknown field makes the record invalid. Nothing here is chemistry data.

## 1. The record

```
mechanism
  id               "mec_<body>" (body: lowercase letters, digits, "-"; keep the ID once chosen)
  kind             "mechanism"
  name             text (up to 300 characters)
  aliases          list of names (may be [])
  mechanismClasses list (up to 16) of { conceptId, certainty: "definite" | "probable" | "possible" }
  summary          optional rich text
  variants         list (up to 16), each:
    id             "mvr_<body>"
    label          e.g. "Base-catalysed"
    applicability  optional: when this pathway operates
    steps          ordered list (up to 200), see section 2
    rateLaw        optional text
    note           optional
  conceptIds       list of concept IDs (may be [])
  studyNotes, notes   optional
  tags             list (may be [])
  citations        list (may be [])
  provenance       { origin: "user" | "seed" | "import" | "legacy_import" | "generated", createdAt, updatedAt } (ISO date-times)
  review           { lifecycle: "draft" | "published", status: "unreviewed" | "review_required" | "verified", reasons: [],
                     confidence?: "low" | "medium" | "high", reviewedAt? }
```

New content should arrive as `status: "unreviewed"` or `"review_required"`. Only the owner marks a record verified.

A reaction points to a mechanism, never the reverse: `reaction.mechanismIds: ["mec_..."]`, and an outcome may name one variant with
`outcome.mechanism: { mechanismId, variantId? }`.

## 2. A step

```
id               "mst_<body>"
title            optional
stepKinds        list of: bond_formation, bond_cleavage, proton_transfer, nucleophilic_attack, electrophilic_attack,
                 leaving_group_departure, rearrangement, hydride_shift, alkyl_shift, radical_initiation, radical_propagation,
                 radical_termination, tautomerisation, addition, elimination, electron_transfer, coordination, other
description      optional rich text
species          list, each { role, label?, structure?, ref? } (at least one of ref, label, structure: MEC-002 is an ERROR)
bondsFormed      list of { atoms: [m, n], order?: 1 | 2 | 3, aromatic?, note? }
bondsBroken      the same shape
electronMovements list (up to 64), one per curved arrow, see section 4
isRateDetermining optional true/false (more than one per variant: MEC-004)
reversible       optional true/false (draws an equilibrium arrow)
stereochemicalEvent  optional text, e.g. "inversion"
note             optional
```

`role`: reactant, reagent, intermediate, transition_state, product, leaving_group, catalyst.
`structure`: { "format": "smiles" | "cxsmiles" | "molfile", "value": "..." }. Atom maps are written in SMILES; a molfile cannot carry
the arrows' map numbers ("No drawing").

## 3. Atom maps (the part that decides whether a step draws)

- Write a map number in brackets: `[CH2:3]`, `[O:5]`, `[H:2]`. Numbers 1 to 999.
- **One number is one atom across the whole step.** The oxygen that is 5 in a reactant is 5 in the product.
- A hydrogen that an arrow touches must be written as its own atom with a map: `[H:2][CH2:3]...`.
- Every atom that an arrow starts or ends on must be mapped, and must appear **exactly once on the "before" side**. Written on two
  before-side species, it is refused.
- Which side a species is drawn on:
  - reactant, reagent, catalyst: before.
  - product, leaving_group: after.
  - intermediate, transition_state: before only if it holds an atom of an arrow AND some atom of it is not already shown on the before
    side; else after.
- So a regenerated catalyst (for example hydroxide given back) must be role **product**, not catalyst: as a catalyst it is drawn before
  and its map number appears twice there. This happened in the owner's data (docs/reviews/mechanisms-survey.md).

What a student sees when a step cannot be drawn:

| Words | Cause |
|---|---|
| No drawing: this step has no atom-mapped structures. | No species has a structure with map numbers. |
| No drawing: an electron movement names an atom that is not in this step's structures. | A map an arrow names is missing, or appears twice on the before side, or the same map is written twice in one structure. |
| Drawings need the structure tool, which did not load. | Not a content problem; press Retry. |
| No electron movements given for this step. | The step draws without curved arrows. |

Related checks: MEC-003 (arrows but no mapped structure, warning), CHEM-008 (a bond change or arrow uses a map not in the step, warning).

## 4. Curved arrows (electron movements)

Each movement: `{ from: site, to: site, electrons: 2 | 1 }` (2 = full arrow head, 1 = fishhook).
A site is one of:

- `{ "kind": "lone_pair", "atom": m }`
- `{ "kind": "bond", "atoms": [m, n] }` (also for a bond that does not exist yet: the head then ends on the atom being attacked)
- `{ "kind": "atom", "atom": m }`
- `{ "kind": "radical", "atom": m }`

Keep `bondsFormed` and `bondsBroken` in step with the arrows: they state the same change in words of bonds.

## 5. A full worked example (the demo's aldol, first step of its base-catalysed variant)

Copied from `data/seed/demo.orn.json` (not verified there; do not treat it as checked chemistry). The concept IDs it names must exist.

```json
{
  "id": "mec_aldol-ethanal",
  "kind": "mechanism",
  "name": "Aldol addition of ethanal",
  "aliases": [],
  "mechanismClasses": [
    {
      "conceptId": "cpt_adn",
      "certainty": "definite"
    }
  ],
  "summary": "A carbonyl compound with α-hydrogens adds, through its enol or enolate, to a second carbonyl group.",
  "variants": [
    {
      "id": "mvr_aldol-base",
      "label": "Base-catalysed",
      "applicability": "Dilute alkali, low temperature: the aldol is isolated.",
      "steps": [
        {
          "id": "mst_aldol-base-1",
          "title": "Hydroxide removes an α-hydrogen to give the enolate",
          "stepKinds": [
            "proton_transfer"
          ],
          "species": [
            {
              "role": "reagent",
              "label": "Hydroxide",
              "structure": {
                "format": "smiles",
                "value": "[OH-:1]"
              }
            },
            {
              "role": "reactant",
              "label": "Ethanal",
              "structure": {
                "format": "smiles",
                "value": "[H:2][CH2:3][CH:4]=[O:5]"
              }
            },
            {
              "role": "intermediate",
              "label": "Enolate",
              "structure": {
                "format": "smiles",
                "value": "[CH2:3]=[CH:4][O-:5]"
              }
            },
            {
              "role": "product",
              "label": "Water",
              "structure": {
                "format": "smiles",
                "value": "[H:2][OH:1]"
              }
            }
          ],
          "bondsFormed": [
            {
              "atoms": [
                1,
                2
              ],
              "order": 1
            }
          ],
          "bondsBroken": [
            {
              "atoms": [
                2,
                3
              ],
              "order": 1
            }
          ],
          "electronMovements": [
            {
              "from": {
                "kind": "lone_pair",
                "atom": 1
              },
              "to": {
                "kind": "bond",
                "atoms": [
                  1,
                  2
                ]
              },
              "electrons": 2
            },
            {
              "from": {
                "kind": "bond",
                "atoms": [
                  2,
                  3
                ]
              },
              "to": {
                "kind": "bond",
                "atoms": [
                  3,
                  4
                ]
              },
              "electrons": 2
            },
            {
              "from": {
                "kind": "bond",
                "atoms": [
                  4,
                  5
                ]
              },
              "to": {
                "kind": "lone_pair",
                "atom": 5
              },
              "electrons": 2
            }
          ],
          "reversible": true
        }
      ]
    }
  ],
  "conceptIds": [
    "cpt_alpha-hydrogen-acidity"
  ],
  "tags": [],
  "citations": [],
  "provenance": {
    "origin": "seed",
    "createdAt": "2026-09-26T00:00:00.000Z",
    "updatedAt": "2026-09-26T00:00:00.000Z"
  },
  "review": {
    "lifecycle": "published",
    "status": "review_required",
    "reasons": [
      "Mechanism steps and atom maps were entered by hand; verify before marking verified."
    ]
  }
}
```

Reading it: hydroxide (map 1) takes hydrogen 2 from the methyl carbon 3 of ethanal `[H:2][CH2:3][CH:4]=[O:5]`; three arrows: lone pair
on 1 to the new bond 1-2; bond 2-3 to bond 3-4; bond 4-5 to a lone pair on 5. The enolate is role intermediate and is drawn after,
because every atom of it is already shown before.

## 6. Importing

1. Put the records in an `.orn.json` file with the same envelope as an export: `format: "orn.dataset"`, `schemaVersion: 3`,
   `exportedAt`, `exportScope`, `generator`, `meta`, and `records: { "mechanism": [ ... ] }`. The simplest safe way is to export from
   Studio first and keep its envelope.
2. In Studio: File, Import, choose the file. In the preview choose **Merge** (adds to what is there; where a record exists in both, you
   choose). Never "Replace all" for a part file.
3. Read the findings, then Confirm. "Undo import" brings the previous data back.
4. Link reactions to the new mechanism in the same file (`reaction.mechanismIds`) or in Studio.

## 7. How the owner checks a drawing

1. Open Mechanisms, open the mechanism.
2. For each step: is there a drawing? If not, read the words and fix the cause (section 3).
3. Each arrow starts at the electrons you meant and ends where they go. No arrow over a letter, bond or "+".
4. Check charges and that the after side is what you expect. Look once in Skeletal and once in Condensed.
5. Check the step titles, "slow step" and "reversible" marks.
6. Only then mark the record verified.

## 8. Mechanisms JEE Main and Advanced need: LIST TO CONFIRM

Names only, proposed by the implementing agent from general syllabus knowledge. NOT checked against the official syllabus and NOT
chemistry data: the owner or the content chat confirms, adds and removes.

| Mechanism | Reactions it explains (examples) |
|---|---|
| SN1 | tertiary and benzylic halides with water or alcohols; Lucas test; alcohols with HX |
| SN2 | primary halides with OH-, CN-, alkoxide (Williamson), ammonia |
| E1 | acid dehydration of alcohols |
| E2 | dehydrohalogenation with alcoholic KOH (Saytzeff, Hofmann) |
| E1cB | dehydration of beta-hydroxy carbonyl compounds |
| Electrophilic addition to alkenes | HX (Markovnikov), water with acid, halogens, halohydrin |
| Free-radical addition | HBr with peroxide |
| Free-radical substitution | halogenation of alkanes and at benzylic or allylic carbon |
| Electrophilic aromatic substitution | nitration, halogenation, sulfonation, Friedel-Crafts alkylation and acylation |
| Nucleophilic aromatic substitution (addition-elimination; benzyne) | activated aryl halides; chlorobenzene with NaNH2 |
| Nucleophilic addition to carbonyls | HCN, bisulfite, Grignard, acetal formation, imine and oxime formation |
| Nucleophilic acyl substitution | esterification, ester hydrolysis, acyl chlorides and anhydrides |
| Aldol addition and condensation | aldol, crossed aldol |
| Claisen condensation | esters with alkoxide |
| Cannizzaro | aldehydes without alpha-hydrogen |
| Haloform | methyl ketones and ethanol with halogen and base |
| Carbocation rearrangement (hydride, alkyl shift) | dehydration and SN1 with rearranged products |
| Pinacol rearrangement | 1,2-diols with acid |
| Beckmann rearrangement | oximes to amides |
| Hofmann bromamide degradation | amides to amines |
| Curtius and Schmidt | acyl azides, acids with HN3 |
| Baeyer-Villiger oxidation | ketones with peracids |
| Reimer-Tiemann | phenol with chloroform and base |
| Kolbe-Schmitt | phenoxide with carbon dioxide |
| Diazotisation and coupling | aromatic amines with nitrous acid; azo dyes |
| Hydroboration-oxidation | anti-Markovnikov hydration |
| Ozonolysis | cleavage of alkenes |
