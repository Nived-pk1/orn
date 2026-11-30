# Step 8.5h notes: phone label floor, double bonds, mechanisms, owner pictures

## Resume point

2026-11-30: DONE. The release below is finished (see PROGRESS "Step 8.5h Part C"). NEXT: 8.6. The list below is history.

2026-11-29 (latest), PAUSED by the owner ("continue tomorrow"). Part C code done and committed (7449c8b); checks and the full Chromium run green; Study DEPLOYED (83f96c60); Studio NOT deployed; NOT pushed. Record: PROGRESS "Step 8.5h Part C". LEFT, in order:
1. Speed check, then the live specs on Study in WebKit again, whole (`ORN_BASE_URL=<Study url>`, the 13 files of RELEASE.md, `--workers=1`). Chromium is done (45 passed, 11 skipped).
2. If green: `npm run build:studio`, `npm run deploy:studio`, the Access check (302 for Studio, 200 for Study, no preview URL).
3. PROGRESS (live and deploy lines), PROJECT_STATE (both versions, nextStep 8.6), plan row 8.5h DONE, flaky list add WebKit `size-rule-owner.spec:50`.
4. Commit, `git push origin master`, then the report (plain text, lines under 100 characters).

2026-11-29: PART C started (C0 to C3, then B4).

2026-11-28 (latest): Part B (B1-B3) deployed (Study 8aa98702, Studio 79a22ee2) and pushed; see PROGRESS "Step 8.5h Part B close". NEXT: PART C in a fresh session. The paragraph and list below are history.

2026-11-28, PAUSED by the owner during Part B. B0-B3 committed locally, NOT deployed, NOT pushed. B4 NOT built: STOP, the size limit (core alone Study +202 against +200; see PROGRESS "Step 8.5h Part B"). It needs the owner's / reviewer's decision.

On resume:
1. Firefox + WebKit round (2 workers): `npx playwright test mechanism- structures family full- paper-surfaces equation size-rule phone- axe-screens app-essentials export import --project=firefox --project=webkit --workers=2`.
2. Screenshots: `npx playwright test step-8-5h-shots --project=review -g "Part B"` (names `after-b-*` in screenshots/8.5h/); open each, one line each in PROGRESS. Restore any other screenshot a run rewrote.
3. PROGRESS, PROJECT_STATE (nextStep still points at Part B), then report and ask: raise or restructure the size limit for B4, and whether B1-B3 deploy on their own.

Part B facts: base 4ca94fe Study 340,100 / Studio 344,207; after B1-B3 340,151 / 344,222. B3: 618 clean, 4 fallbacks (P4O10 new; its condensed fallback is worse than the refused Full drawing: REVIEW REQUIRED). `npm run check` green 9,245; full Chromium 484 + 31, 2 load failures that pass repeated.
B4 design thought of so far (not built): optional `attachedTo[].asDrawing` (layer 4 points down to the species), schema 3, 2-to-3 step, one review-queue rule.

## START (2026-11-28)

- Laptop restarted by the owner before this step (last boot 2026-11-28 07:37:43).
- git status clean, stash empty, HEAD = 4b81fb6, equal to upstream. No app port in use.
- Prompt: Claude outputs/ORN_SONNET_8.5h_PROMPT.md.

## Part A facts

- Base initial JS gzip: Study 340,090 / Studio 344,186 (limit +200); worker-chem 72,970.
- RED (07:47-07:48): double-bonds + crowding 9 failed; mechanism-textbook 9 failed; Pixel 7 specs 2 failed (36-73 % shown). Logs in scratchpad.
- A3 cause: add_hs() molblock marks double bonds "either" (flag 3). A1 cause: family-scheme.module.css phone tile rules. A2 cause: 8.5g turn cost 2 per 30 degrees.

## Part C START (2026-11-29)

- NOT restarted for Part C (last boot 2026-11-28 07:37:43); the owner was asked and said "go ahead now". Speed check before each Playwright run.
- git status clean, stash empty, HEAD = 14962f4, equal to upstream. No app port in use.
- Part C base initial JS gzip: Study 340,156 / Studio 344,252 (limit +1,000). Chunks (gzip): worker-chem 73,405; mechanisms-host Study 4,651 / Studio 4,781; Study depictions-port 10,964; Studio step-drawing 10,646, mechanism-pictures 10,051.
