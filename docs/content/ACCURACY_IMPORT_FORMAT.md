# Accuracy import format (schema version 4)

For the content chat. Write TYPED JSON, not prose tables. These are the exact shapes of the app's schema (`src/core/schema/applicability.ts`,
`no-reaction.ts`); unknown keys are refused. **No importer exists yet** (design step 4); nothing here can be loaded into the live app.

Ids: a limit id is `lim_<body>`, a fact id `nrf_<body>` (body: lowercase letters, digits, hyphens; never reused). All other ids are the
ids in the export. A book and page is a citation `{ "referenceId": "ref_…", "locator": "PDF p.22" }`; the book must be a `reference`
record of the export. Marks SURE / LIKELY / CHECK go in `review.reasons`, with `review.status` "review_required".

## 1. Limit (inside a general reaction: `applicability`, at most 32)

```json
{
  "reactionId": "rxn_haloalkane-cyanide",
  "applicability": {
    "limits": [
      {
        "id": "lim_cyanide-tertiary",
        "participantId": "prt_…",
        "when": { "classId": "cls_tertiary-haloalkanes" },
        "effect": "other_reaction",
        "insteadReactionId": "rxn_…",
        "note": "Cyanide acts as a base: elimination gives the alkene.",
        "source": [{ "referenceId": "ref_…", "locator": "PDF p.22" }]
      }
    ]
  }
}
```

- `when`: `{ "classId": … }` or `{ "smarts": …, "match": "present" | "absent" }` (SMARTS limits are stored but not enforced before step 9.3, design step 3).
- `effect`: `no_reaction` (only this one reads "does not react"), `other_reaction`, `other_product`.
- `condition` (optional text, "at room temperature"): such a limit warns but never hides a route.
- `"complete": true` beside `limits` ONLY when the list is the whole list. Leave it out otherwise.

## 2. "Does not react" fact (its own record)

```json
{
  "id": "nrf_chlorobenzene-aqueous-naoh",
  "kind": "no_reaction_fact",
  "reactant": { "kind": "species", "id": "spc_chlorobenzene" },
  "reagent": { "kind": "species", "id": "spc_…" },
  "condition": "ordinary temperature and pressure",
  "reason": "The C–Cl bond has partial double-bond character.",
  "tags": [],
  "citations": [{ "referenceId": "ref_…", "locator": "PDF pp.23–24" }],
  "provenance": { "origin": "import", "createdAt": "2026-12-07T00:00:00.000Z", "updatedAt": "2026-12-07T00:00:00.000Z" },
  "review": { "lifecycle": "draft", "status": "review_required", "reasons": ["SURE"] }
}
```

`reactant` is a species or a class; `reagent` a species, class or reagent.

## 3. Carbon change (inside a reaction: `carbonChange`)

```json
{
  "reactionId": "rxn_haloalkane-cyanide",
  "carbonChange": [{ "reactantParticipantId": "prt_…", "productId": "pdt_…", "delta": 1 }]
}
```

`delta` is product carbons minus reactant carbons for that pair, or `"unknown"` (the same as leaving the entry out).
