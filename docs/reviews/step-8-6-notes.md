# Step 8.6 notes: export pictures and print stylesheet

## Resume point

2026-11-30, PAUSED by the owner ("pause and save progress"). WAIT for the owner to say continue. Part A code committed LOCALLY (pause
point); NOT deployed, NOT pushed. `npm run check` green at default (4) workers: 872 files passed, 1 skipped; 9,308 tests passed, 1 skipped.
Three-engine round (2 workers, 41.7 min): 551 passed, 89 skipped, 2 FAILED, both WebKit, cause NOT yet looked at:
- `keyboard-walk.spec.ts:184` (List view on a large file): the "Key" dialog stayed open (expected 0, got 1). It is on the map toolbar,
  which gained a More item: check against the START code before calling it flaky.
- `study-edition.spec.ts:231`: page error "Cannot load .../worker-search-*.js due to access control checks" at kit.ts:80.
LEFT, in order:
1. Run both failures alone and on START (84440ab); fix or record.
2. The round did not include the serial projects: run navigator.spec and layout-guard.spec (chromium-serial) as touched.
3. Speed check; re-run export-picture + owner-picture-size, then OPEN and zoom each picture in screenshots/8.6 (they predate the size
   trim: re-check the family header and the copied arrow key). Pixel 7 card menu has no screenshot yet.
4. Fresh sizes (limit +650, owner's answer). PROGRESS "Step 8.6 Part A", PROJECT_STATE.
5. Commit, deploy per RELEASE.md (Study, live specs, Studio, Access check), push. Then Part B.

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
