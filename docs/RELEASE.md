# RELEASE - the two hosted editions

There are two sites from one repo, both static: the production build served by Cloudflare Workers static assets. There is no Worker script, no
server code, no database and no account system in the app. Everything a visitor does stays in their browser (IndexedDB).

| | Study (public) | Studio (owner only) |
|---|---|---|
| What it is | the study site: no editing code at all (ADR-041) | the same app plus the editors; "Studio" marker, page title "ORN Studio" |
| Worker | `reaction-navigator` (today's URL) | `reaction-navigator-studio` |
| Config | `wrangler.jsonc` | `wrangler.studio.jsonc` |
| Build folder | `dist/` | `dist-studio/` |
| Build | `npm run build` (= `npm run build:study`) | `npm run build:studio` |
| Local preview | `npm run preview` (http://127.0.0.1:4173) | `npm run preview:studio` |
| Deploy | `npm run deploy:study` | `npm run deploy:studio` |
| Who may open it | everyone | only whom Cloudflare Access lets in (set in the dashboard, below) |

`wrangler` 4.151.0 is a dev dependency only; it is never shipped (docs/DEPENDENCIES.md). Headers and robots: `public/_headers` and
`public/robots.txt`, which Vite copies into each build folder (the same files for both editions).

## Build and check

1. `npm run check` is green and the change is committed.
2. `npm run build:smoke` builds BOTH editions and checks each one: `scripts/check-build.mjs` (CSP, workers, WASM, no eval, the demo or
   published dataset, lazy chunks, the `_headers` rules, `robots.txt`) and `scripts/check-edition.mjs` (the Study build contains NO editor
   module in any chunk, from the build's own module list `build-report/<edition>.json`; the Studio build contains them; both print the initial
   JS gzip; Study must stay at or under 335 kB and Studio at or under 350 kB (see "Size rule" below), and a Study module whose path holds
   `delete-host`, `merge-port`, `quick-entry`, `create-new` or `bulk-` fails the edition check even when `editor-modules.json` forgot it).
   It must pass before anything is deployed.
   **Size rule (reviewer, 14 Dec 2026):** a step may grow Study's initial file by up to 0.5 kB gzip, and reports the size before and after
   (same commit stamp). Study's initial file in total must stay under 335 kB gzip. This replaces "Study's first download must not grow".
3. `npm run check:speed` (the speed budgets: `test:timing`, then `bench:compare`). It waits for a quiet laptop (below 25% CPU for 30 s; it prints "Speed check: waiting for a quiet laptop"), never measures while the laptop is busy, and is never retried; a failed budget is reported to the reviewer, not raised (reviewer amendment, 2026-12-09). Run it at gates and before every deploy. `npm run check` does not run it.
   **At a release, the A/B benchmark replaces `bench:compare` (step 9.10, decided 10 Dec):** `npm run test:timing`, then
   `npm run bench:ab -- <deployed commit> HEAD` (`--runs 3` when a result is close). It is the release check while the stored bench baseline is old (reviewer, 14 Dec: regenerate the baseline in the next quiet session). It measures both commits back to back in one session,
   each from a git worktree outside the repo that uses this repo's `node_modules` (it stops if a commit's `package-lock.json` differs), and
   fails only if the new one is more than 20% worse on an entry. Run it on a quiet laptop.
   On this laptop `bench:ab` is run by the owner (Nived) in the owner's own terminal with Claude Code closed, because Claude Code stops it
   when memory is low (reviewer, 19 Dec).
   It takes one side at a time (worktree made, measured, removed; one benchmark process at a time) and logs the machine's peak memory for
   each pass (reviewer, 14 Dec).
   bench:ab: an entry also needs to be at least 0.05 ms slower to count as a failure; smaller differences are listed only (reviewer, 20 Dec).
4. `npm audit --omit=dev` and report its result in the row's notes (step 8.4s). Dependencies are not changed by the audit step itself:
   a finding is reported to the reviewer, who decides.

## Deploy again

1. `npx wrangler login` once per machine (a browser opens: choose Sign in with Google and click Allow).
2. Study: `npm run build`, then `npm run deploy:study`. Studio: `npm run build:studio`, then `npm run deploy:studio`. Each prints its URL. The
   URLs do not change between deploys.
3. Check Study: `curl -sI <url>/` and one `/assets/...` file and the chem worker file; then
   `ORN_BASE_URL=<url> npx playwright test tests/e2e/smoke.spec.ts tests/e2e/csp.spec.ts tests/e2e/phone.spec.ts`, and
   `tests/e2e/study-edition.spec.ts` (no editing UI on the live site). The live spec list, run by EXACT file names, one command per
   browser: smoke, csp, phone, phone-family, equation, phone-equation, structures, study-edition, study-explorers, reaction-explorer,
   precursor-explorer, since step 7.3b `chapters.spec.ts` (the Chapters view on the live Study site), and since step 7.3c `reagent-explorer.spec.ts` (the Reagents view over the demo imported as own data; `study-explorers.spec.ts` covers Reagents in Study with no editing control).
   Since step 8.5f the WebKit live specs run with ONE worker (`--workers=1`): with parallel workers they time out on loading; that is not a
   product failure.
   **Live-spec failures (step 8.4a, reviewer decision):** the live specs run after the Study deploy. If any fails: when the cause is a stale
   spec or helper (not the product), fix it, re-run the live specs in Chromium AND WebKit, and continue only when both are green; record it
   under REVIEW REQUIRED. When the cause is the product, STOP: do not deploy Studio, do not push, roll Study back to the previous Worker
   version (`npx wrangler rollback`), and report. (Since step 9.7: never past the first version with a service worker; see
   "The service worker and the way back".)
4. Check Studio, EVERY time (see "Access" below): an unauthenticated request must NOT get the app.
5. Every row close deploys BOTH editions, Study first, then Studio, and re-runs the live Access check (below) after EACH Studio deploy.
   Record both Worker versions in `docs/PROJECT_STATE.json` (`releasePreview` for Study, `studioPreview` for Studio). **A failure in the full e2e run blocks the deploy**
   (step 9.5c, reviewer, 11 Dec) UNLESS it is proven pre-existing (3 or more runs on the new commit and on the deployed commit, with the
   identical message) AND is on the 9.10 flaky list (`docs/reviews/phase-9-plan.md`) with its log line. A failure that is not proven needs the
   reviewer's (or the owner's) written approval, recorded in PROGRESS.
   **E2E policy (from step 8.3, to keep runs short):** each row closes with the AFFECTED specs in all 3 engines plus ONE full Chromium run (the Studio build, then study-edition, study-explorers and live-valid on the Study build). The full 3-engine run happens once, at the Phase 8 close (row 8.7).

Never rename either Worker (`name` in the config file) and never change a URL: a new name is a new site at a new address, and the old address
would keep serving the old build until it is deleted by hand.

Try it locally first: `npm run build`, then `npx wrangler dev` (http://127.0.0.1:8787) serves `dist/` with the same `_headers`; for Studio
`npx wrangler dev -c wrangler.studio.jsonc`.

## Never roll Study back below data schema 3 (reviewer, 2026-11-30)

Schema 3 is live on Study since step 8.5h. A visitor's stored data has been migrated; a build that knows only schema 2 or lower would open
it read-only. Never `wrangler rollback` Study (or Studio) to a Worker version older than 8.5h Part C (Study 83f96c60): fix forward instead.
This limits the rollback in "Deploy again" step 3.

## Never roll back below data schema 4 (reviewer, 2026-12-07)

Schema 4 is live on both sites since step 9.3 (Study e5a44640, Studio 5851e535). A build older than these opens migrated data read-only and
shows no records: never `wrangler rollback` past them; fix forward.

## The service worker and the way back (step 9.7, Study only)

From the first deploy with step 9.7, a Study visitor's browser keeps the whole app (`precache.json`) and opens it without a connection.
A new deploy is picked up when the tab is opened or looked at again; the visitor presses Reload, or gets it after closing every tab.

- **Never `wrangler rollback` Study past the first version deployed with step 9.7.** An older version has no `/sw.js`; a 404 there only
  makes the browser's update check fail, it does not remove the worker, so every visitor with the app cached would keep the version you
  meant to withdraw, for as long as `/sw.js` is missing. This limits the rollback in "Deploy again" and in the deploy steps above: on the
  first 9.7 deploy, if a live check fails, deploy the kill build (below) or fix forward. Rolling back between two versions that both have
  a `sw.js` is fine; visitors pick it up as they would a new release.
- **Way back (if the worker itself is at fault):** build and deploy Study with `ORN_SW=kill` (bash: `ORN_SW=kill npm run build`, then
  the deploy step above; PowerShell: `$env:ORN_SW='kill'; npm run build`). Its `sw.js` takes over at once, deletes the app's caches,
  unregisters itself and reloads the open tabs. The visitor's own data (IndexedDB) is not touched. Keep it deployed for several days
  (a browser must visit once), then deploy a normal build again only with a fixed worker.
- The data-schema floor below is unchanged: never go back past schema 4.

## Access (Studio)

Studio is protected by Cloudflare Access in front of the Worker; the app holds no secret and checks no identity. The user does every dashboard
step (nothing here needs credentials beyond the `wrangler` login), once:

1. Cloudflare dashboard, Zero Trust, Access: add an Access policy to the Worker `reaction-navigator-studio` ONLY, allowing the owner's
   sign-in (an email one-time PIN or the Google account; the address is typed in the dashboard and is never written into this repo). Access
   covers the Worker's workers.dev address, its routes, custom domains and preview URLs, and is enforced before a request reaches the Worker
   (a static-assets-only Worker too). Since step 8.4s `wrangler.studio.jsonc` also says `"preview_urls": false`, so no per-version preview
   address exists for Studio at all; the Access check below covers both (the main address is protected, and a preview address must not answer).
2. NEVER attach a policy to "all Workers" and never to `reaction-navigator`: the public site must stay public.

After EVERY Studio deploy, check it (the Wrangler output must not list a preview URL either):
`curl -sI https://reaction-navigator-studio.<account>.workers.dev/` must answer a redirect to a `cloudflareaccess.com` sign-in (or 401 / 403),
never the app (no `200` with the app's HTML); and `curl -sI https://reaction-navigator.<account>.workers.dev/` must still answer `200`.

## Publishing a dataset (first version: no server, no Publish button)

The Study site ships ONE dataset: the published one if there is one, else the bundled demo. Publishing goes only through the repo.

1. In Studio, export the data you want to publish: `.orn.json` with the pictures embedded ("Inside the file"), or an `.ornpkg`.
2. `npm run publish:dataset -- <file>`. It runs the SAME import pipeline in Node (parse, envelope, L1-L3 validation, assets with magic bytes
   and SHA-256), refuses on any L1 ERROR or any rejected asset or a missing file, prints the counts and the findings, then copies the file to
   `data/published/` (`dataset.orn.json` or `dataset.ornpkg`) with `manifest.json` (`sha256`, `publishedAt`, record counts). A refusal writes nothing
   and leaves the previous dataset as it was.
   **Accuracy gate (step 9.10):** before anything is written the bank runs on the file, from `data/accuracy/` and, when it is there,
   `../fable-work/accuracy/` (the content chat's chapter cases). It **refuses** when a `must_not_offer` case fails or any case cannot run,
   and names each one; a failing `must_offer` case is printed only. `ORN_CASES_DIR` names another folder instead. `ORN_NOW` (an ISO time) sets the published time for a repeatable manifest.
   **Review gate (step 8.4s):** every run counts the records whose review status is not `verified`, per kind, and prints the count. It
   refuses while the count is above 0, unless it is run with `--allow-unreviewed N` where N is the EXACT count printed (a wrong N refuses
   too, so an old command line cannot let new unreviewed records through). Verify the chemistry in Studio first; use the flag only on purpose.
3. Commit `data/published/`, `npm run build:smoke`, then `npm run deploy:study`.
4. A visitor's first run offers "Load the study dataset" (the demo words when nothing is published). A visitor who loaded an earlier version
   is told at their next visit: "A newer version of the study dataset is available. Load it ..." with "Load it" (the existing replace import,
   with its pre-import snapshot and Undo import) and "Later" (asked again next visit). Studio NEVER shows this notice: the owner's working
   copy is never replaced by a prompt.

## Take it down

`npx wrangler delete` removes the Study site; `npx wrangler delete -c wrangler.studio.jsonc` removes Studio. Nothing else holds data: the
visitors' data is in their own browsers and is not touched.

## What each header does

`public/_headers` has three groups of rules.

- `/*` (every response):
  - `Content-Security-Policy`: the page policy of docs/SECURITY.md section 4 plus `frame-ancestors 'none'` (a header-only directive: nobody
    can put the app in a frame). No `'unsafe-eval'`.
  - `X-Robots-Tag: noindex, nofollow`: search engines are asked not to list the preview (with `robots.txt`, which disallows everything).
  - `X-Content-Type-Options: nosniff`: the browser does not guess a file's type.
  - `Referrer-Policy: no-referrer`: no address is sent to other sites.
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`: those features are off.
  - `Cross-Origin-Opener-Policy: same-origin`: the page shares no window group with other sites.
- `/assets/worker-chem-*.js` (the chem worker entry alone): starts with `! Content-Security-Policy`, which removes the policy inherited
  from `/*`, then the same policy with `'unsafe-eval'` added to `script-src` and nothing else. RDKit's glue calls `new Function`, which
  only this worker may do (ADR-035; docs/SECURITY.md section 4).
- `/assets/*` is cached for a year (`immutable`: the file names carry a hash); `/` and `/index.html` are `no-cache`, so a new deploy is
  seen at the next visit.

`scripts/check-build.mjs` (rule 9) fails the build if any of this drifts: the `/*` policy must equal the page's `<meta>` policy plus
`frame-ancestors 'none'`; the chem worker rule must match that one file and no other; no other rule may allow `'unsafe-eval'`.

## The account

The Cloudflare account signs in with Google, so Google 2-Step Verification protects it. Keep 2-Step Verification on for that Google
account. Whoever can sign in can deploy or delete either site and change the Access policy.

## Backup (GitHub, private)

The remote `origin` is the private repository https://github.com/Nived-pk1/orn.git. At the END of every step, after its last
commit, run `git push origin master` and `git push origin --tags`. Never force-push. The repository stays private: the source
must not be public.
