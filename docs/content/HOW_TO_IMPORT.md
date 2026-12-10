# Getting the content chat's work into the app

All of this is in **Studio**: https://reaction-navigator-studio.organic-reaction-navigator.workers.dev

## 1. Import the files

1. First make a backup: **File → Export…**, keep the file.
2. **File → Import content (accuracy)…**
3. In the file chooser go to `fable-workaccuracy` and select the files together (hold Ctrl). Select `.json` files only, and **not** the
   ones whose names start with `cases-` (they are test questions). The `.md` files are notes and are not read.
4. Read the preview.
   - **"Nothing can be imported"**: nothing was changed. Press **Cancel** and give the content chat `CHECK-REPORT.md`.
   - Otherwise press **Import … records**.
5. Wrong result? Press the **Undo** arrow at the top straight away. One press removes the whole import. Undo is forgotten if you reload the
   page; after that use the backup.

**Today (8 Dec, midday)** all 13 content files import together: 399 records, no problems. That is every `.json` file except the four
`cases-` ones. Select them all at once: some need records that another file adds. Importing the same file twice is refused.

New families arrive as drafts, so the preview shows many warnings "This published record refers to 1 draft record". They do not block.

### Card changes (`card-changes.json`): import it on its own

Do this after the 16 files are in (they are).

1. **File → Export…**, keep the file.
2. Ask Claude Code to check `card-changes.json` against that file. Import only when the check says 0 problems.
3. **File → Import content (accuracy)…**, choose **only** `card-changes.json`.
4. Read the preview: for each change it lists what is written, moved, copied, deleted, and what is left **By hand**. "Old card to new cards"
   shows which cards replace each deleted one. If it says "Nothing can be imported", press **Cancel** and give the content chat the list.
5. A card you have **starred** cannot be deleted: open it, remove the star, and choose the file again.
6. Press **Import … records**. One press of **Undo** removes the whole import (until the page is reloaded).
7. Do the "By hand" lines in Studio, then review as below.

It also does what used to be hand fixes D and E.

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

# Small corrections by hand: limits, carbon change, "does not react"

You no longer need a new import file for these. Every save can be taken back with **Undo**.

## Add a limit

1. Press **Ctrl+K**, type the general card's name, press Enter, then **Edit** in the right-hand panel.
2. Open the section **Limits and carbon change** and press **Add a limit**.
3. **Reactant of the limit**: the reactant it is about.
4. **When**: "The compound is in a family" (type the family's name, press **Add**), or "The structure has a pattern" (type the SMARTS and
   choose present or absent; the app says if it cannot read the pattern).
5. **Effect**: No reaction, Other product, or Other reaction (then find the other card).
6. **Condition**: leave it **empty** for a hard rule (routes are left out). Any text makes it a warning only. If the app says the condition
   repeats the card's own condition, empty it.
7. **Note**: the reason, in words a student reads. Under **Source**, find the book and press **Add**; **Edit** on that line gives the page.
8. **Save**.

## Remove or change a limit

1. Open the card, **Edit**, section **Limits and carbon change**.
2. On the limit's line press **Edit** to change it, or **Remove** to delete it.
3. **Save**.

## Carbon change

Same section, below the limits: **Add a carbon change**, choose **From** (reactant) and **To** (product), type the carbons gained (negative:
lost) or tick **Unknown**, then **Save**.

## "Does not react"

Press **Ctrl+K**, type `New does-not-react fact`, press Enter (also: the button on the Workbench, and in a reagent's editor under **Does not
react**). Choose the substance, the reagent, a condition if there is one, the reason and the source, then **Save**. Use it only when NOTHING
happens; if something else happens, write a limit instead.

A file you imported before will now differ from your export in the entries you changed: the check says so ("frozen file"), which is expected.

---

# Fixes to make by hand in Studio

The importer cannot make these changes. (D and E are gone: the card-changes import does them.) To open a record: press **Ctrl+K**, type its name, press Enter, then **Edit** in the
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
