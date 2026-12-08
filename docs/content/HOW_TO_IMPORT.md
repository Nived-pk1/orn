# Getting the content chat's work into the app

All of this is in **Studio**: https://reaction-navigator-studio.organic-reaction-navigator.workers.dev

## 1. Import the files

1. First make a backup: **File → Export…**, keep the file.
2. **File → Import content (accuracy)…**
3. In the file chooser go to `fable-work\accuracy` and select the files together (hold Ctrl). Select `.json` files only; the `.md` files are
   notes and are not read.
4. Read the preview.
   - **"Nothing can be imported"**: nothing was changed. Press **Cancel** and give the content chat `CHECK-REPORT.md`.
   - Otherwise press **Import … records**.
5. Wrong result? Press the **Undo** arrow at the top straight away. One press removes the whole import. Undo is forgotten if you reload the
   page; after that use the backup.

**Today (8 Dec)** these four import together (163 records): `classes-aromatic.json`, `examples-alcohols.json`,
`examples-aromatic.json`, `no-reaction-alcohols.json`. Select all four at once: the aromatic examples need the compounds in the classes file.
The three `limits-…` files wait for the content chat: nine families it has only described in its notes, and one aromatic limit that points at
a reagent (`lim_halogenation-iodine-alone`). Importing the same file twice is refused.

New families arrive as drafts, so the preview shows many warnings "This published record refers to 1 draft record". They do not block.

**Not yet live:** the menu item appears in Studio only after the next deploy.

## 2. Read the review queue and approve

1. Left menu: **Review**.
2. Set **Tag** to `content-` followed by the date you imported (for example `content-2026-12-08`). Only that import is listed.
3. Read each row; "Reasons" shows SURE, LIKELY or CHECK. **Open in the inspector** shows the record.
4. For the ones that are right: tick them (or **Select all shown**), then **Mark verified**. Leave the CHECK ones until a teacher has seen
   them.

## 3. Publishing to Study

**Publishing is your choice. Until you do it, Study shows the small demo.** Nothing publishes by itself, importing and approving do not
publish, and there is no Publish button.

**What publishing does.** It puts a copy of one export file inside the public Study website. Everything in that file goes: every record,
your notes and the pictures. Anyone with the address can see it and download it, so check first that you may share what is in it (pictures or
text taken from books).

**What students then see.** A first-time visitor is offered "Load the study dataset" and gets your data instead of the demo. Someone who
already loaded an older version is asked "Load it" or "Later". Records you have not verified are shown too, with a small dot: "Not yet
reviewed" or "Needs checking". Their own copy stays in their browser; your Studio data is never touched.

**What the publishing check refuses.**
- Any record that is not verified, unless you accept the exact number of them on purpose.
- Any serious error in the data.
- A picture that is missing or damaged.

A refusal writes nothing.

**Today.** Run on your 7 December export, it refuses: **4,949 of 4,969 records are not verified** (none are verified; the other 20 are
layout and display settings, which have no review status). It gave no other reason.

**Before a first publish**, one thing in the app needs a change: "About this preview" still says the chemistry is a small demo.

When you want to publish: export as in step 4, with pictures **Inside the file**, then ask Claude Code "publish this export to Study" and give
it the file. (What it runs is in `docs/RELEASE.md`, "Publishing a dataset".)

## 4. Export a fresh file for the content chat

**File → Export…**, format `.orn.json`, everything, then **Export**. Give that file to the content chat, so that its next batch is written
against what is now in the app.

---

# Fixes to make by hand in Studio

The importer only adds. These are changes it cannot make. To open a record: press **Ctrl+K**, type its name, press Enter, then **Edit** in the
right-hand panel. **Save** when done.

## A. The two tert-butyl alcohol records (names swapped)

Keep **2-Methylpropan-2-ol**. Remove the other, which is wrongly named **Methylpropan-2-ol** and is used by no reaction.

1. Ctrl+K, type `Methylpropan-2-ol`, choose the one named exactly that (without "2-" in front), **Edit**.
2. At the bottom: **Merge into…**
3. Pick **2-Methylpropan-2-ol**, read what the dialog says it will do, then confirm with **Merge**.

## B. "Oxidation of tertiary alcohols (forcing conditions)" gives a ketone (wrong)

1. Open it, **Edit**.
2. Under Outcomes: **Edit** outcome 1.
3. On the product **Ketones**: **Remove**.
4. On the product **Carboxylic acids**: choose the role **Main**.
5. **Save**.

## C. Sulfuric acid and alumina are catalysts (marked LIKELY)

In **Dehydration of alcohols to alkenes**: Edit → participant **Sulfuric acid** → **Edit** → Role: **catalyst** → Save.
In **Dehydration of alcohols to ethers**: the same for **Sulfuric acid** and for **Alumina**.

## D. Ether cleavage by HX: an aryl ether gives a phenol, not an alcohol

Open **Cleavage of ethers by hydrogen halides** → Edit. Press **Add outcome**; in "Find a product" add **Haloalkanes** (role Main) and
**Phenols** (role Coproduct). Save.

## E. Conditions that decide the product (from `fixes.md` section 1)

For each: open the reaction → Edit → **Add variant** → type the words as the label → Save.

| Reaction (its ID) | Condition to type | Mark |
|---|---|---|
| `rxn_haloalkane-cyanide` | Ethanolic KCN or NaCN, heat | LIKELY |
| `rxn_haloalkane-hydrolysis` | Aqueous KOH, warm | SURE |
| `rxn_haloalkane-silver-oxide-water` | Moist Ag₂O, warm | LIKELY |
| `rxn_haloalkane-polyhalogenation` | Cl₂, UV light; excess Cl₂ gives CCl₄ | SURE |
| `rxn_swarts` | Heat with AgF, Hg₂F₂, CoF₂ or SbF₃ | SURE |
| `rxn_grignard-protonolysis` | Dry ether, then the proton source | SURE |
| `rxn_amine-alkylation` | Excess R–X gives the quaternary salt; excess amine mainly the secondary amine | LIKELY |
| `rxn_corey-house` | Dry ether, low temperature | CHECK |
| `rxn_haloalkane-silver-carboxylate` | Warm, inert solvent | CHECK |
| `rxn_alpha-omega-dihalide-zinc`, `rxn_gem-dihalide-zinc` | Zn, heat | LIKELY |

## F. Formulas written in the wrong order, or missing

Open the compound → Edit → **Formula** → type → Save.

- Wrong order: Ammonia `NH3`, Ammonium bromide `NH4Br`, Hydrazine `N2H4`, Nitrosyl chloride `NOCl`, Hydroxylamine `NH2OH`, Barium hydroxide
  `Ba(OH)2`, Lithium bromide `LiBr`, Hypophosphorous acid `H3PO2`, Phosphorous acid `H3PO3`.
- Missing: Ammonium chloride `NH4Cl`, Potassium chloride `KCl`, Potassium iodide `KI`, Potassium cyanide `KCN`, Sodium chloride `NaCl`,
  Sodium bromide `NaBr`, Sodium cyanide `NaCN`, Sodium carbonate `Na2CO3`, Lithium aluminium hydride `LiAlH4`, Copper(I) bromide `CuBr`,
  Copper(I) cyanide `CuCN`, Sodium tetrafluoroborate `NaBF4`, Fluoroboric acid `HBF4`, Copper `Cu`, Iron `Fe`, Nickel `Ni`, Tin `Sn`.

## G. Benzyne is outside the exams

For each of `cpt_benzyne`, `spc_benzyne`, `rxn_chlorobenzene-sodamide`, `tmp_benzyne-reactive-intermediates`, and for each of **JEE Main**
and **JEE Advanced**: Ctrl+K → **New exam relevance** → choose the exam → find the target record → Scope: **Outside the syllabus** → Save. For CBSE
Class 12 the reaction is done already; add the other three. `fixes.md` marks the JEE Main part CHECK.

## Decide before touching (no clicks given)

- Whether acetals should stay a sub-family of Ethers (`membership-alcohols.md` B7).
- Whether "Hydrolysis of ethers" stays for JEE (`fixes-alcohols.md` 1.5, CHECK).
- Widening the Williamson reagent to phenoxides, and new general cards (`fixes-alcohols.md` 1.7 and 1.8).
- Missing minor products (`fixes.md` section 2).

Family memberships in `membership.md` and `membership-alcohols.md` are **not** hand work: the content chat can send them as `memberships` in a
file, and the importer applies them.
