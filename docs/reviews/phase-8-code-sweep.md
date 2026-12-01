# Phase 8 code sweep (read-only, 2026-12-01; findings only, nothing fixed)

Read: `src/render/export`, `src/features/navigator/export`, `src/render/mechanism`, `src/render/equation/size-rule.ts`,
`src/render/print`, `src/ui/structures`, `src/chem/rdkit/fragments.ts`. One line per finding: file:line, then a suggested fix.
Not every line of the geometry files was read (arrows, orient, route): they were checked for size and tests only.

## Likely bugs and weak spots

- `src/features/navigator/export/export-lazy.tsx:5` - if the export chunk fails to load, the lazy error reaches the view's error
  boundary and replaces the page; there is no "Retry". Fix: load it the way `lazy-view.tsx` does, with the words and Retry in the dialog.
- `src/features/navigator/export/use-picture.tsx:84` - the catch logs only "a picture could not be made"; the cause is lost. Fix: log the
  error's message with it.
- `src/render/export/dom-to-svg.ts:123` - `domShapes` recurses with no depth bound (CLAUDE.md section 3 names unbounded recursion). The
  sheets it walks are ours and shallow. Fix: a depth argument that reports `missing` past a limit.
- `src/render/export/svg-clone.ts:56` - the same for `cloneSvg`.
- `src/render/export/dom-to-svg.ts:60` - only `text-transform: uppercase` is honoured; `capitalize` or `lowercase` would print as written.
  Fix: apply all three, or a test that no exported sheet uses them.
- `src/render/export/fonts.ts:11` - both font files are fetched and encoded again on every save. Fix: keep the promise once it succeeds.
- `src/features/navigator/export/map-picture.tsx:68` - the arrow key is copied from the screen; if the on-screen key is not found the
  picture has none and nothing says so. Fix: report it through `missing`.
- `src/render/print/printing.ts:35` - the 15 s bound opens the print dialog with drawings still pending and no words of its own (the
  boxes say "Drawing..."). Fix, if wanted: a print-only line counting what was not ready.

## Size (over 300 lines, under the 400 limit)

- `src/render/mechanism/geometry/arrows.ts` (353). Split: anchors (where an arrow may start and end) from the arrow list.
- `src/render/viewport/viewport-scene.tsx` (320). Split: the print view box and the automatic fit into hooks.
- `src/render/mechanism/geometry/orient.ts` (299): at the edge.

## Missing colocated tests (covered, if at all, from elsewhere)

- `src/render/export/dom-to-svg.ts`, `svg-clone.ts`, `fonts.ts` - e2e (`export-picture.spec`) only; no unit test of word shapes,
  borders or the "missing picture" report.
- `src/features/navigator/export/`: `family-picture`, `family-sheet`, `card-picture`, `card-sheet`, `map-picture`, `use-picture` -
  e2e only.
- `src/render/mechanism/geometry/route.ts`, `vector.ts` - tested through `arrows.test` and the real-RDKit tests.
- `src/render/mechanism/use-step-drawing.ts` - through the component tests; no test of URL revoking on a replaced load.
- `src/chem/rdkit/fragments.ts` - `tests/integration/chem-ions.test.ts` only; the bad-block paths are untested.
- `src/ui/structures/control.tsx` - through window tests.
