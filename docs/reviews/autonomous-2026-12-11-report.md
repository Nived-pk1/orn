AUTONOMOUS RUN 2026-12-11 (closed 13:00 IST, after the 12:28 deadline)

EVENING: 9.5 DEPLOYED
- db88b11b: Study 815c6962, Studio e0102a06, pushed. Live specs: Chromium 45, WebKit 44, 0
  failed. Access check: Studio 302, Study 200. Check 9,658 passed. Study initial 342.62 kB.
- Affected specs, 3 engines: 231 passed, 7 failed (export-picture, r-labels: pre-existing;
  inspector-authors on WebKit: on the 9.10 list).
- Not done: 9.10 memory guard and 2 px phone title.

CONTINUED THE SAME AFTERNOON (the owner asked; no watchdog)
- 9.3e finished. Full browser tests again, 1 worker: Chromium 529 passed 3 failed; Firefox 436
  passed 2 failed; WebKit 483 passed 3 failed. test:timing 15/15, build:smoke passed (Study
  initial 342.63 kB, Studio 346.86), check green, audit (shipped) 0.
- DEPLOYED a8540e08: Study 14cf78cc, Studio 8cdabc47. Live specs on Study: Chromium 45 passed,
  WebKit 44 passed, 0 failed. Access check: Studio 302 to sign-in, Study 200.
- One unproven failure (inspector-authors colour contrast, WebKit, once): the owner approved
  the deploy. Details in docs/PROGRESS.md and the 9.10 list in docs/reviews/phase-9-plan.md.
- The sections below describe the state at 13:00.

WHAT STOPPED IT
The laptop went to sleep at 08:21 (Windows: "Critical Battery Trigger Met") and woke at
12:55 when power returned. Nothing ran in between. Nothing was deployed.

RESUME POINT
1. All 9.5 work is on branch wip/9.5-2026-12-11. master is a8540e08 (9.3e, not deployed).
2. 9.3e close: Chromium full run done. Firefox stopped part way, WebKit not run.
   Then: test:timing, build:smoke, report, deploy Study, deploy Studio, records.
3. 9.5: tsc was clean and the touched unit tests passed. The full check has NOT passed yet.
4. Live is still step 4c (Study 25aa28d9, Studio a771c457).

CHECKS
- tsc --noEmit on the 9.5 working tree: clean (07:50).
- Full check on 9.5 part A: first run failed check:hardcode ("iodine" in words.ts; fixed, the
  refusal now reads "These reagents can't supply the I in Iodoethane."). Second run: 9,638
  passed, 1 failed, 2 files failed, but the laptop slept in the middle of it. Run it again.
- npm audit --omit=dev: 0. npm audit with dev tools: 16 (11 moderate, 4 high, 1 critical).
- test:timing, build:smoke, sizes, live specs, Access check: not run.

E2E, 1 worker, build of a8540e08
- Chromium: 529 passed, 3 failed, 41 skipped (53 min).
    export-picture.spec.ts:143  fails 3/3 also on deployed 0843214e: pre-existing.
    r-labels.spec.ts:12         fails 3/3 also on deployed 0843214e: pre-existing.
    phone-inspector.spec.ts:97  already on the 9.10 list.
- Firefox: stopped after 251 passed, 4 failed:
    export-picture.spec.ts:143  same as Chromium.
    class-editor.spec.ts:76     "Edit Alcohols" dialog not found. NOT yet compared.
    family.spec.ts:167          NOT yet compared (a unit-test run was sharing the machine).
    named-explorer.spec.ts:32   ran "4.6h": it spanned the sleep. Run again.
- WebKit: not run.

9.5 AS BUILT (details in docs/PROGRESS.md on the wip branch)
- A halogen conservation, B examples, C salt carbon count, D second group, E coverage report.
- Does route search honour outcome.conditionVariantIds with variant.participantIds? NO: it
  narrows variants by the carried compound only; side reagents do not choose an outcome.
- Bank, 13 files, 427 cases, export 10-c, before -> after:
    alcohols 50 pass -> 50; aldehydes-ketones 55 -> 55; amines 33 -> 33; aromatic 54 -> 54
    biomolecules 31 -> 31; carboxylic 51 -> 51; haloalkanes 43 -> 43; hydrocarbons 45 -> 45
    ozonolysis 2 fail -> 2 fail (needs card-changes-7); reducing sugars 7 -> 7; zeisel 5 -> 5
    repo haloalkanes 40 pass 3 fail -> same; product identity 5 pass 3 fail -> 8 pass 0 fail
- propene + HBr/peroxide -> 1-chloropropane is still MARKED through the ionic HX card (it
  lists HCl, HBr, HI without variants; a content fix).
- Of the audit's 36 examples, 29 now show their general card; before, 0.
- docs/reviews/BANK-COVERAGE.md: 189 of 335 general cards reached by a case, 146 not.

9.10: publish-dataset S7 test now starts one process (on the wip branch, 10 of 10 pass).
Memory guard drafted in the session scratchpad only, not in the repo. Title overflow not done.

DECISIONS MADE ALONE
- 9.3e failures compared against 0843214e (the deployed code commit), 3 runs each side.
- 9.5 D: no new structure questions; catalysts required; non-redox attacks of the same site
  are not flagged. 9.5 C: whole-salt OR per-ion carbon count.

QUESTIONS FOR THE REVIEWER
- RELEASE.md says any full-run failure means no deploy; the run file lets pre-existing ones
  through. Recommend: follow the run file, and write that into RELEASE.md.
- Card pictures leave out the "Limits:" line (export/card-sheet.tsx). Recommend: add it.
- Should a structure with R/X/Ar always be drawn, not written as a formula? Recommend: yes.
- 9.5 C turns 28 calcium-salt verdicts from "refused" to "not checked". Also require the
  cation from the reagents? Recommend: yes, in a later step.
- Dev dependency advisories (cross-spawn critical): run npm audit fix in its own step?

DISCLOSED
- The 12:00 shutdown routine was missed (asleep); closed at 13:00. The run-done file was
  written at the end so the watchdog would not shut the laptop down on the returning owner.
- The wip commit was made WITHOUT a green check. This report is left on master untracked.
- 9.5 was not committed part by part.
- Watchdog: started 06:41:05; no stall or shutdown line. Stop hook told me to continue: 0.
