# Accuracy import format (schema version 4)

For the content chat. Write TYPED JSON, not prose tables: **Markdown files are not read.** These are the exact shapes the checker
(`npm run content:check`) and Studio's File → "Import content (accuracy)…" accept. Unknown keys are refused. If one entry anywhere is wrong,
**nothing is imported**.

Ids: lowercase letters, digits, hyphens after the prefix (at least two characters); never reused. `cls_` family, `spc_` compound, `rxn_`
reaction, `lim_` limit, `nrf_` "does not react" fact. Every other id must be in the export or new in the same batch. A book and page is a
citation `{ "referenceId": "ref_…", "locator": "PDF p.22" }`; the book must be a `reference` record of the export. Marks SURE / LIKELY /
CHECK go in `reasons` (or `review.reasons`).

## The file

One object. Every list is optional; any mix is allowed; files chosen together are one batch (a limit in one file may name a family in
another).

```json
{
  "schemaVersion": 4,
  "chapter": "haloalkanes-haloarenes",
  "note": "free text, not imported",
  "classes": [], "species": [], "memberships": [], "reactions": [],
  "limits": [], "carbonChange": [], "noReactionFacts": []
}
```

Also accepted: a file that is only a list of "does not react" facts (`[ {…}, {…} ]`). A `cases-*.json` test file is recognised and left out
(it belongs to the test bank, not the app). At most 32 files at once, 2 MB each.

## 1. New family (`classes`)

```json
{ "id": "cls_tertiary-haloalkanes", "name": "Tertiary haloalkanes", "parentIds": ["cls_haloalkanes"],
  "smarts": "[CX4]([F,Cl,Br,I])([#6])([#6])[#6]", "reasons": ["SURE"] }
```

`id`, `name`, `parentIds` (at least one) required; `smarts`, `description`, `citations`, `reasons` optional.
**The SMARTS adds no members.** It is only stored. List every member under `memberships`, or a limit on the family matches nothing.

## 2. Family membership (`memberships`)

```json
{ "speciesId": "spc_2-bromo-2-methylpropane", "add": ["cls_tertiary-haloalkanes"], "remove": [], "reasons": ["SURE"] }
```

Removing a family the compound is not in is a problem.

## 3. New compound (`species`)

```json
{ "id": "spc_butan-1-ol", "name": "Butan-1-ol", "smiles": "CCCCO", "classIds": ["cls_alcohols-primary"], "reasons": ["SURE"] }
```

`id`, `name`, `smiles`, `classIds` required; `speciesKind` (default `molecule`), `citations`, `reasons` optional. The formula and charge are
worked out from the SMILES. A SMILES that cannot be read is a problem.

## 4. Named example and other new reactions (`reactions`)

Whole reaction records, exactly as the export writes them. An example has `"scope": "specific"` and `instanceOfId`, which must be a general
reaction. **To count against a wrong product, an example must list every participant its general reaction lists beside the compound**
(reagents, catalysts, partners; spectators excepted). A general reaction that lists a family as a partner cannot be matched by one compound
of it. The check report names each example that does not qualify and what is missing.

**Known limit (kept on purpose; reviewer, 8 Dec).** When the partner is only a member of a family the general reaction lists (a bromination
example under a card that lists the halogens), the example does not count against other targets: a bromination example must not remove a
chlorination route. It still confirms its own products. The cure is data, not a looser rule: one general card per reagent set.

## 5. Limits (`limits`, one entry per general reaction)

```json
{
  "reactionId": "rxn_haloalkane-cyanide",
  "applicability": {
    "limits": [
      { "id": "lim_cyanide-tertiary", "participantId": "prt_…", "when": { "classId": "cls_tertiary-haloalkanes" },
        "effect": "other_reaction", "insteadReactionId": "rxn_…", "note": "Cyanide acts as a base: elimination gives the alkene.",
        "source": [{ "referenceId": "ref_…", "locator": "PDF p.22" }] }
    ]
  },
  "review": { "lifecycle": "draft", "status": "review_required", "reasons": ["lim_cyanide-tertiary: SURE"] }
}
```

- `participantId` is a reactant of that reaction.
- `when`: `{ "classId": … }` or `{ "smarts": …, "match": "present" | "absent" }`. **SMARTS limits are stored but not enforced yet**
  (design step 3): until then they neither hide a route nor warn.
- `effect`: `no_reaction` (only this one reads "does not react"), `other_reaction`, `other_product`.
  A `no_reaction_fact` means the pair gives NOTHING under that condition. If something else happens, write an `other_reaction` or `other_product` limit on the card instead.
  `other_product` only when the card's product family would let a wrong specific product through. If the family already rules it out, write no limit.
- `condition` (optional text, "at room temperature"): such a limit warns but never hides a route. Do not put a source note there.
- `"complete": true` beside `limits` ONLY when the list is the whole list.
- The limits are ADDED to the reaction's list (at most 32). A limit id already used is a problem, so the same file cannot be imported twice.
- `review` is optional. Only its `reasons` are used: they are added to the reaction's. The reaction keeps its lifecycle (a published
  reaction stays published) and becomes `review_required`.

## 6. Carbon change (`carbonChange`)

```json
{ "reactionId": "rxn_haloalkane-cyanide", "carbonChange": [{ "reactantParticipantId": "prt_…", "productId": "pdt_…", "delta": 1 }] }
```

`delta` is product carbons minus reactant carbons for that pair, or `"unknown"`. A different number for a pair already stated is a problem.

## 7. "Does not react" fact (`noReactionFacts`)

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

The checker WARNS (listed, never refused) when a fact's reactant is, or is a stated member of, the reactant of a card that uses the same reagent: "possible contradiction: <fact id> vs <reaction id>". The pair gives nothing according to the fact and something according to the card; one of them is wrong, or the card needs a limit.

A pair the card's own limits already exclude is NOT listed (the same verdict as route search, so only pairs a student could really see are left). A family fact is left out only when every member of the family is excluded. A limit with a `condition` only warns, so its pair is still listed.

## What the importer changes in what you wrote

Every written record becomes `review_required` (whatever the file says) and gets the tag `content-<date of the import>`, which the review
queue filters by. A new record has origin `import` and the time of the import. New families and
compounds are `draft`.

## 8. Card changes (`card-changes-1`; step 4b)

A second kind of file, for what the shapes above cannot do: split a card, add cards with their limits, move examples, retarget a limit, add
condition variants. Same menu, same preview, all or nothing, one Undo. Every written or changed record becomes `review_required`.

```json
{ "schemaVersion": "card-changes-1", "note": "…",
  "prerequisites": { "newClasses": [], "memberships": [], "newSpecies": [], "newReagents": [] },
  "changes": [], "newExamples": [], "noReactionFacts": [], "newRecords": [], "limitRetargets": [], "retiredCards": [], "droppedLimits": [],
  "relationshipRetargets": [], "newRelationships": [] }
```

- **Prerequisites** are written first. A new family may have `"parentIds": []` and `"smarts": null`. A reagent is
  `{ "id": "rgt_…", "name", "formulaText"?, "families": [], "classIds"?, "description"?, "reasons"? }`.
- **`"op": "split"`**: `id`, `oldCardId`, `retireOldCard`, `newCards` (whole reaction records), `movedExamples`
  (`{ exampleId, toCardId, note? }`, only to this change's new cards, or `"toCardId": null`), `limits` (section 5), `carbonChange` (section 6),
  `droppedLimits` (`{ limitId, why }`), `note`.
- **`"op": "add"`**: the same without `oldCardId`. `newCards` may be empty, and `movedExamples` may then give an example an existing general card.
- **`"toCardId": null`** (any change) makes the example parentless: its `instanceOfId` is cleared. The preview lists it as "to no general card".
- **`newRecords`**: complete `exam_relevance` and `topic_mapping` records, written as the export writes them, for the file's own new cards. Each
  `target` must be a card or a family (`reaction` or `class`) that is in the file or in the app; anything else is refused. They are written
  `review_required`. No other kind of record is accepted here.
- **`"op": "add-variants"`**: `{ id, op, reactionId, variants: [whole condition variants, ids `cvr_…`], reasons?, note? }`. The reasons are
  added to the card's review reasons.
- **`limitRetargets`**: `{ file?, reactionId, limitId, "field": "insteadReactionId", from, to }`. The limit may be in this file or in the app;
  `from` must be what it points at now.
- **`relationshipRetargets`** (step 9.5e): `{ relationshipId, from?, to?, reasons }`. Moves an existing relationship's end(s) to another
  record (`from` and `to` are record ids; give one or both), in the same import and BEFORE old cards are retired. The type, note, tags,
  citations and review status of the relationship stay as they are. The reasons are shown in the preview and are not stored.
- **`newRelationships`** (step 9.5e): `{ id, type, from: { kind, id }, to: { kind, id }, note?, reverseKind?, reasons }`, written
  `review_required` like every imported record. `reverseKind` belongs to `reverse_of` only, which needs it.
- Both go through the app's own relationship rules: an end kind the type does not allow (REL-001), a self-link (REL-002), a missing or
  unwanted reverse kind (REL-004) and a cycle of an acyclic type (REL-005) refuse the whole file; a duplicate (REL-003) or a microscopic
  reverse of an irreversible reaction (REL-006) is a warning, as in the app. One Undo takes them back with everything else.
- **`retiredCards`**, when written, must be exactly the cards the splits retire.
- Words only, read by nobody: `note`, `inventedFields`, `notSplit`, `alcoholSplitsNotDone`, `parentlessNotMoved`, `prerequisites.alsoNeeded`.
- Any other key is a problem, named with its path.

**Retiring a card** (`"retireOldCard": true`) DELETES it (there is no "retired" state). Before that:
- its exam relevance and topic mappings are copied to EVERY new card of the change, then the originals are deleted;
- anything else that still names it **refuses the import**, naming the record: an example not moved, a limit elsewhere not retargeted, a
  relationship, caveat, route, picture or scheme, or a starred record;
- a `[[id]]` text link to the old card, in a note already in the app or in a new card of the file, is NOT a refusal: it is replaced by a link
  to every new card of the change (`[[a]], [[b]]`, a label kept on each), listed in the preview, and the record becomes `review_required`;
- a limit of the old card that no new card has (same ID, or the ID with a suffix) is a warning, unless `droppedLimits` names it.

An ID in the file that exists already is a problem, except what is moved, retargeted or given variants, and a limit ID taken over from a card
that this same file retires. Order of writing: prerequisites, new cards, limits, moves and retargets (limits, then relationships), new relationships, copies, variants, deletions.

The preview and `CHECK-REPORT.md` list, per change, what is written, moved, copied, deleted and left to do by hand, and the map from each old
card to its new ones.

## 9. An imported file is frozen

A content file that has been imported is not edited again. Later changes go through `card-changes.json` or a new file. The checker WARNS when
the export holds some entries of a file and others differ, or are missing (a hand fix made in Studio shows here too).

## What it cannot do

Merge two records, delete anything but the cards a split retires (and their copied exam relevance and topic mappings), change an existing
reaction's roles, products or conditions beyond added variants, edit notes (beyond replacing the text links to a retired card), or rename. Those are fixes made by hand in Studio
(`HOW_TO_IMPORT.md`).
