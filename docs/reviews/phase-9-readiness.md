# Phase 9 readiness (2026-12-01; numbers only, nothing edited)

Study edition, release build of master at `ab462d3`, measured in the scratchpad.

## Entry chunk

- Initial JS gzip, release build (`scripts/initial-js-size.mjs`): Study 341,147, Studio 345,129.
- The measuring build (same source, its own output folder) gives an entry chunk of 339,009 gzip, 1,053,046 minified.
- Share by rendered bytes (after tree shaking, before minifying; 2,295,255 in all), largest first:
  react-dom 28.5 %, zod 11.9 %, src/app/window 4.8 %, dexie 4.3 %, src/core/validation 4.0 %, src/app/services 2.6 %,
  src/core/schema 2.5 %, @tanstack/virtual-core 2.2 %, features/navigator 2.1 %, ui/state 1.9 %, features/data-exchange 1.8 %,
  fflate 1.8 %.

## Candidate lazy levers (each one's own code, minified alone and gzipped)

These are estimates of what could leave the entry, NOT promised savings: library files are taken whole (no tree shaking), so
library figures are upper bounds; shared dependencies and the loading code a split needs are not counted.

| Candidate | Files in the entry | gzip bytes | Note |
|---|---|---|---|
| src/render/equation | 12 | 4,960 | the equation scheme's real share (earlier estimate "about 4.6 KB") |
| zod JSON-schema code | 2 | 7,297 | no `toJSONSchema` call found in src: check why it is bundled |
| fflate | 1 | up to 12,351 | used for packages and import/export |
| @tanstack/virtual-core | 3 | up to 7,800 | the lists |
| features/data-exchange | 9 | 9,817 | import and export screens |
| core/validation | 22 | 17,155 | needed at commit: risky to defer |
| dexie | 2 | up to 32,450 | needed at boot |
| zod (all) | 18 | up to 39,492 | needed at boot for data |
| radix, floating-ui | 40 | up to 36,612 | menus and tooltips of the first screen |

## Largest lazy chunks (gzip)

| Chunk | gzip | Largest modules |
|---|---|---|
| navigator-canvas | 40,779 | navigator-canvas, d3 zoom and colour |
| import-inprocess | 31,448 | the legacy v6 importer |
| views-other | 21,036 | inspector views (reaction, knowledge, mechanism) |
| flows-core | 19,020 | import service, legacy parsers |
| palette layer | 11,400 | the command palette |

(The chem worker and the RDKit WASM are separate: worker-chem 74,293 gzip.)

## Cold and warm boot

NOT MEASURED: the machine was running the full e2e suite for the rest of the run, so any boot time would have been wrong. Measure
on an idle machine.
