# Step 9.5d: development-tool security advisories (12 Dec 2026)

The shipped app has none: `npm audit --omit=dev` reports 0.

## Before (`npm audit`): 16 (1 critical, 4 high, 11 moderate)

| package | severity | installed | pulled in by |
|---|---|---|---|
| @typescript-eslint/eslint-plugin | moderate | 8.70.1 | typescript-eslint (lint) |
| @typescript-eslint/parser | moderate | 8.70.1 | typescript-eslint (lint) |
| @typescript-eslint/type-utils | moderate | 8.70.1 | typescript-eslint (lint) |
| @typescript-eslint/typescript-estree | moderate | 8.70.1 | typescript-eslint (lint) |
| @typescript-eslint/utils | moderate | 8.70.1 | typescript-eslint (lint) |
| @vitest/coverage-v8 | moderate | 4.1.11 | direct (test:coverage) |
| @vitest/mocker | moderate | 4.1.11 | vitest (tests) |
| cross-spawn | critical | 7.0.6 | eslint (lint) |
| miniflare | high | 5.20261012.0-beta | wrangler (deploy) |
| minimatch | moderate | 10.2.6 | typescript-eslint (lint) |
| typescript-eslint | moderate | 8.70.1 | direct (lint) |
| undici | high | 7.29.1, 8.11.2 | wrangler > miniflare (deploy); jsdom (tests) |
| vite | high | 7.3.6 | direct (build, dev server); vitest |
| vitest | moderate | 4.1.11 | direct (tests) |
| wrangler | moderate | 4.151.0 | direct (deploy) |
| ws | high | 8.21.0 | wrangler > miniflare (deploy) |

## Step 2: `npm audit fix`, no `--force` (99057cb0, lockfile only): 16 -> 7 (3 high, 4 moderate)

Moved (all development only): vite 7.3.6 -> 7.3.8, the typescript-eslint family 8.70.1 -> 8.75.0, cross-spawn 7.0.6 -> 7.1.2 (the critical one),
undici (jsdom's) 8.11.2 -> 8.14.1, and their small dependencies (minimatch 10 -> 11 under typescript-estree).

## Step 3: what was left, and the two hand updates: 7 -> 0

| left after step 2 | fix | kind of update |
|---|---|---|
| vitest, @vitest/mocker, @vitest/coverage-v8 (moderate) | vitest and coverage-v8 4.1.11 -> 4.1.12 | patch of two direct dev dependencies (npm audit fix did not move them: they pin each other) |
| wrangler, miniflare, undici, ws (1 moderate, 3 high) | wrangler 4.151.0 -> 4.173.1 (exact pin kept) | minor of a direct dev dependency; the version `npm audit` itself names |

`--force` was not run and nothing needed a major update: vite stays 7, vitest 4, eslint 9, Playwright 1.63, wrangler 4.

To know about wrangler 4.173.1: it brings 45 new packages into the development tree (among them the `cloudflare` API client and its HTTP
helpers) and drops one; it asks for Node >= 22.19 (the project says >= 22; the owner's laptop has 24). `workerd`'s install script is still
not in `allowScripts` (it was not before either).

No package of the shipped app changed: in the lockfile every changed or added entry is a development one.
