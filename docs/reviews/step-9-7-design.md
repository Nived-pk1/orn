# Step 9.7 design: offline (PWA) and the "new version" notice

Written 21 Dec 2026 before the code. Spec: phase-9-plan §A2 and answer 7. Built on `wip/9.7-2026-12-21`; not deployed before the reviewer.

## Who gets what
| | Study | Studio |
|---|---|---|
| Service worker, "offline ready", "new version" | yes | no (a cached shell would open without the Access sign-in) |
| "A part of the app could not be loaded. Reload" | yes | yes |

## Files
- `scripts/sw/sw.js`: the worker, hand written, no dependency, at most 4 kB. `scripts/sw/kill.js`: the way back.
- A small plugin in `vite.config.ts` (Study only) writes, after the build, `dist/precache.json` (every served file: `/`, all assets,
  icons; not `_headers`, `robots.txt`, `sw.js`, itself) and `dist/sw.js` with the version: a hash of every listed file. The list is a
  separate file so that `sw.js` stays small; the version inside `sw.js` is what makes the browser see a new build.
- `scripts/check-build.mjs`: the list equals the files in the build; `sw.js` is at most 4 kB; Studio holds neither file.

## The worker
- **Install:** read the list (never from a cache); refuse it if its version is not the worker's own; `addAll` every file (all or
  nothing); check that the cached `/` is the listed one (a deploy in the middle would otherwise mix builds). On any failure the cache is
  deleted and the install fails: nothing is offline.
- **Waiting:** a new worker waits. It takes over only on the message `skip-waiting`, sent by the Reload button, or when every tab is closed.
- **Activate:** keep the cache of the version that was at work (marked `/__active__`), delete older ones, claim the open pages. A tab
  still on the old version gets its hashed files from that kept cache, since the server no longer has them.
- **Fetch:** same-origin GET only. A navigation to `/` or `/index.html` answers the cached `/`; a listed file answers from the cache;
  everything else goes to the network. Cached responses are returned as they are (their headers with them, ADR-035).

## The page
`src/app/offline/`: a small installer in the initial file and a panel loaded right at start (so it is in memory when a later load fails).
It registers the worker after the app is drawn, says "Ready to use without a connection" once (first install), "could not be saved" if
that install fails, "A new version is ready" with Reload, and, on `vite:preloadError`, that a part could not be loaded. It asks for an
update when the tab is looked at again. A tab that did not ask and finds itself taken over shows the same "new version" notice; it is
never reloaded by itself.

## Way back
`ORN_SW=kill` builds `sw.js` from `kill.js`: it takes over at once, deletes the `orn-` caches, unregisters and reloads the open tabs
(only if there was a cache, and the kill build's page does not register: otherwise it would reload for ever).
RELEASE.md has the procedure. The rollback floor of schema 4 is unchanged.

## CSP and headers
No directive is added or widened. `_headers` gains only `/sw.js` -> `Cache-Control: no-cache`.

## Tests
The worker's rules in Node with fake caches (install all-or-nothing, version and index checks, the same Response object comes back,
kill); the panel's words; `check-build`; e2e with its own static server over two real Study builds: ready, server gone, reload, open
every view, draw, search, route, export; the update notice, Reload, the old tab; the kill build. Offline is shown by stopping the server,
so it works in every engine that runs a service worker under Playwright.
