# Step 8.6 notes: export pictures and print stylesheet

## Resume point

2026-11-30: Part A CLOSED, deployed (Study 027cf764, Studio d7e90ab7) and pushed. STOPPED here by the owner: Part B runs in a new
terminal. The owner says "Run Part B of 8.6".

To run Part B:
- Read CLAUDE.md, docs/PROJECT_STATE.json, then `Claude outputs/ORN_SONNET_8.6_PROMPT.md` (STANDING RULES, Part B, PART B CLOSE, REPORT).
- START: git status clean, stash empty, HEAD = origin = the "Part A released" commit (docs only, over 35402f1) or later; else STOP.
- Fresh base sizes on that HEAD (build:smoke, scripts/initial-js-size.mjs, main CSS gzip, lazy chunks touched). Part B's initial JS
  limit is +200 bytes per edition (the +650 was for Part A only).
- Nothing of Part B is written. No print CSS exists.

For the REPORT, which covers both parts (Part A's part is not yet given to the owner): this file (A1 facts, plan, RED, P0 numbers,
sizes) and PROGRESS "Step 8.6 Part A" (checks, screenshot lines, disclosures, versions). Hashes: 84440ab (section 0), 0922640,
35402f1, then the release record. Also to disclose: the first full check after the pause failed one timing test
(search/palette/parse.test.ts), which passed alone and in the next full check.
REVIEW REQUIRED so far: the 500-card ceiling for "Whole page (SVG only)"; the open WebKit Key popover fault (older than this step).

Working notes: speed check = `node -e "let s=0;const t=Date.now();for(let i=0;i<3e8;i++)s+=i&7;console.log(Date.now()-t,s>0)"`
(limit 1.3 s; 1.22 s at the last run). Always name Playwright specs and --project. `npm run check | tail` exits 0 from the pipe: print
the check's own exit code. Some files are CRLF. screenshots/ is git-ignored.

## START (Part A)

- HEAD dbe4559 = origin, clean, stash empty. Section 0: 84440ab.
- Base (build:smoke on 84440ab): initial JS gzip (initial-js-size.mjs) Study 340,465 / Studio 344,571 (limit +200).
- Main CSS index-*.css 14,628 gzip. family-page 4,007 (Studio 4,039), navigator-canvas 41,005 (40,655), map-toolbar 2,751 (2,616),
  family-page.css 1,216, depictions-port Study 10,966, reaction-card-host 795, worker-chem 73,710.

## A1 facts

- Save a file: `src/features/data-exchange/download.ts` `downloadBlob` (object URL + hidden anchor). Features cannot import each other.
- No picture export and no print CSS exist. `src/render/export/` holds only .gitkeep (ARCHITECTURE: render owns image export;
  SECURITY.md:23: a builder that escapes text, no string concatenation).
- Map: `src/render/svg/scene-svg.tsx:56` one `<svg>` with a world `<g>`; colours and sizes come from CSS (`scene-svg.module.css`, `--map-k`
  written by `viewport-scene.tsx`). The legend is HTML (`arrow-key.tsx`, `navigator-legend.tsx`). Toolbar: `map-toolbar.tsx:132` More menu.
- Cards are HTML (`family-card.tsx`), schemes HTML plus small arrow SVGs. Cards have NO menu today. The family page is virtualised
  (`family-page.tsx:215`). `reaction-card-host.tsx` draws the same card on the other pages.
- Structure drawings: sanitised SVG text -> Blob -> object URL, shown as `<img>` (`src/app/window/navigator-port.ts:91`; never inlined).
  `connect-src 'self'` forbids fetching a blob: URL, so the export needs the Blob itself.
- Owner pictures: `src/app/window/owner-picture.ts` (swap in the depiction port; stored bytes behind the same createUrl).
- Fonts: `src/ui/design/index.ts:2-4`, IBM Plex Sans latin 400 and 600 and Plex Mono latin 400 only. Greek, many arrows and Unicode
  subscripts already come from the device's fonts on screen.
- CSP (`public/_headers`): `img-src 'self' blob: data:`; `font-src 'self'`; `style-src 'self'`; `connect-src 'self'`. No change needed.
- Theme: `tokens.css:9` `:root, [data-theme="light"]` (so a subtree can be light); the `--color-*` aliases (line 169) are on `:root` only.

## Plan (10 lines)

1. The export document is an SVG built with `createElementNS` and XMLSerializer from an OFF-SCREEN light-theme rendering of the same components.
2. `src/render/export`: pure DOM walker (boxes, text per word at its measured place, inline SVG with computed styles, images).
3. Drawings and pictures: `<image href="data:...">` from the Blob behind each object URL (a URL -> Blob map in the navigator port).
4. Presentation attributes only (no style attributes or classes), no script, no external reference.
5. Fonts: Plex Sans latin 400/600 embedded as data: @font-face (fetched from our own origin); stack ends in system-ui for other glyphs.
6. PNG: the SVG as an `<img>` from a blob URL, drawn on a 2x canvas, `toBlob`; a failure is said in the dialog.
7. Off-screen cards: current Structures mode and layout, no shrink (available width unbounded), waits for the drawings (bounded).
8. Map: a fresh `SceneSvg` off screen with the current marks; "This view" crops to the visible world, "Whole map" takes the bounds.
9. UI: card "..." menu, family page toolbar button, map toolbar More item; one small dialog. All in a lazy chunk under features/navigator.
10. Bounds: file name rule; family 60 cards / 16,000 px, then "whole page, SVG only" or "first part" with the count left out in the footer.

## P0 facts

- Size today: `owner-picture.ts:23-29` `ownerDrawingSize` = computer drawing's height (1.5 to 8 bonds), width by ratio, at most 10 bonds;
  `owner-picture.ts:43` returns it as drawing units; `size-rule.ts:53` `sizeDrawing` then scales by the context standard.
- Contexts: `family-structure.tsx:27` (card, 28 px bond), `term-view.tsx:67` (equation 34 / hero 40).

## RED (Part A)

- 17:09 vitest picture-size + owner-picture -> 11 failed, 2 passed.
- 17:09:20-17:10:17 playwright owner-picture-size (chromium) -> 2 failed.
- 17:19:35 vitest render/export + navigator/export -> 4 files failed (modules missing).

## P0 numbers

- Before: the 47 x 95 test SVG showed 21 x 42 px on the desktop card; the wide PNG on a Pixel 7 was 189 px wide.
- After: at least 160 px tall on the card; nothing clipped (the picture covers its box's 1 px border only).

## Size (Part A)

- First build +930 Study / +833 Studio. Trimmed (one lazy chunk, no new shared-module splits): +612 / +498.
- Asked; the owner raised Part A's limit to +650 bytes. Part B keeps +200.
- Study breakdown at +612: card menu 277, P0 sizing 132, object URL -> Blob registry 75, the rest about 128.
- Final (build:smoke, as the base): initial JS Study 341,098 (+633) / Studio 345,073 (+502). Main CSS 14,663 (+35).
- Lazy: export-host 7,678 + CSS 559 (new); family-page 4,121 (+114; Studio 4,155, +116); navigator-canvas 41,114 (+109; Studio
  40,774, +119); map-toolbar 2,791 (+40; Studio 2,654, +38); family-page.css 1,216 (0); reaction-card-host 797 (+2);
  depictions-port 10,964 (-2); worker-chem 73,710 (0).

# Part B (2026-12-01, autonomous run)

## Start and base

HEAD 44b46db = origin after pushing the review record, clean, stash empty. Base (build:smoke on 44b46db): initial JS gzip Study 341,090 /
Studio 345,084 (limit +200). Main CSS 14,663. family-page 4,123 (Studio 4,151), navigator-canvas 41,112 (40,766), worker-chem 73,710.

## Facts

- The family page is virtualised (`family-page.tsx`): printed as it was, only the cards near the window would be on paper.
- Mechanism steps are drawn when near the window (`render/mechanism/use-step-drawing.ts`, IntersectionObserver).
- The map's view is a transform on the world `<g>` of an SVG with no view box (`render/viewport/viewport-scene.tsx`).
- Dark tokens: two blocks and `color-scheme` in `ui/design/tokens.css`. Views scroll inside their own containers; the shell is a grid at 100%.
- Drawings are made by the worker: nothing not yet drawn can be drawn inside the browser's `beforeprint` event.

## RED

- 07:35:37-07:39:23 playwright print.spec (chromium) -> 4 failed.
- 07:42:15 vitest render/print -> 1 file failed (module missing); 07:42:56 vitest print-list -> no tests (module missing).

## DECISIONS MADE ALONE

- Page margins left to the browser (no `mm` in `@page`): the CSS scale guard rejects them and no exception was added for it.
- The printed family list is bounded at 500 cards (the ceiling the reviewer accepted for "Whole page (SVG only)"), the rest counted on paper.
- Ctrl+P waits for drawings (at most 15 s) before opening the dialog; the browser's Print menu cannot be made to wait and says "Drawing…".
- Dark is wrapped in `@media screen` instead of repeating the light tokens for print.
- Filter fields are hidden with the other controls; the printed count line ("n of m") says that a list is a part.
- A converter for looking at the PDFs was written in the scratchpad (Windows' own PDF renderer); nothing added to the repo.
- "No card split" is tested as `break-inside: avoid` plus each block shorter than a page; page breaks were then checked by eye in the PDFs.

## Part B numbers and checks

See docs/PROGRESS.md "Step 8.6 Part B". A `rm -f` of scratchpad preview images was refused by the harness safety check; nothing was removed
by it and the step did not need it.

## Resume point (Part B)

2026-12-01 09:40: Part B CLOSED, deployed (Study 268ecfba, Studio 01cd7f2a) and pushed. Next: 8.7 (docs/reviews/step-8-7-notes.md).
