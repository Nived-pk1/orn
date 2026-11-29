# Organic Reaction Navigator

An offline-first knowledge system for JEE organic chemistry: species, classes, reagents, reactions with conditions and outcomes, mechanisms, exceptions, routes and a versioned syllabus — explored through derived graph views.

**Status:** see `docs/PROJECT_STATE.json` (current phase, gates, next step) and `docs/PROGRESS.md`.

## Quick start
```bash
nvm use            # Node 24 (.nvmrc; engines >=22)
npm install
npm run check      # typecheck, lint, boundaries, size, hardcode, tests
npm run dev        # http://localhost:5173
```
Serve builds over http(s) (`npm run build && npm run preview`); opening `index.html` from disk is not supported.

## Documentation
Start with `docs/ARCHITECTURE.md` (section map), then `docs/SONNET_HANDOFF.md` for implementation.
Rules for coding agents: `CLAUDE.md`. Current state: `docs/PROJECT_STATE.json`, `docs/PROGRESS.md`.

## Legacy
The single-file v6 app is a requirements reference only. Its data can be imported (Phase 3) via its "Export JSON" file; see `docs/MIGRATION.md §4`.

## Your own picture as a compound's drawing (Studio)

Use this for what the computer cannot draw, such as a Fischer projection or a Haworth ring. Each form is its own species, so one picture per species is enough.

1. Open the compound in the inspector, press **Edit**, open **Pictures**, press **Add picture** and choose a file: PNG, JPEG, WebP, GIF or SVG (at most 20 MB). An SVG should state its `width` and `height`. Write the alt text.
2. Press **Use as the drawing** on that picture. It is saved at once; **Undo** takes it back, and **Use the computer drawing** turns it off.

The picture then replaces the computer drawing on reaction cards, equations and the compound's page, marked “Owner’s picture”. Mechanism steps and the map keep the computer drawing. The app never checks the picture against the structure, so check it yourself; the Review page lists it. Export and import keep it, and the Study site shows it once it is in the published data. A tall, narrow picture comes out small on cards: a wide layout reads better there.
