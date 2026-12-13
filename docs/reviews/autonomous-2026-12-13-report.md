Autonomous run, 2026-12-13 (owner away until 13:00 IST)

RESUME POINT
Step 9.5e done and deployed. Step 9.10 Part A in progress: item 5 (memory guard), test written.

WATCHDOG
Started at the first attempt. Log line: "12/13/2026 07:57:06 watchdog started (stall limit
40 min, deadline 12:58)". Stop hook messages so far: 0.

FINISHED ITEMS
07:57  Watchdog started.
08:15  9.5e part A, commit 583545fc. Full check green (927 files, 9,688 tests, 3 skipped).
08:02  9.5e part B (content check), no content file changed.
08:57  9.5e part C: deployed.

9.5e PART B (export ORN-export-2026-12-12; there is no 12-b export)
card-changes-7.json   Ready: 0 problems, 3 records, 1 warning
card-changes-10.json  Ready: 0 problems, 15 records, 22 warnings (not yet in the export)
card-changes-9.json   Ready: 0 problems, 38 records, 32 warnings (needs the 9.5e Studio)
Import order: 7, 10, 9.
Cases that fail or cannot run after the three (all others pass, 21 case files):
  alc-050  asks for "Halohydrins"; the card gives its child "Bromohydrins". Passes as that.
  alc-114  names Methylmagnesium bromide; the card takes the family "Grignard reagents".
  am-103   names "Nitrous acid"; the card lists sodium nitrite. Passes with that.
  am-104   same as am-103.
  hal-107  cannot run: "Silver carboxylates" is a family, the bank wants a compound/reagent.
  ozo-001, ozo-002  fail on the export alone, pass after card-changes-7.
  am-105   passes.

CHECKS AND DEPLOY, 9.5e
Browser (import + editors, 3 engines, 1 worker): 121 passed, 38 skipped, 0 failed.
test:timing 15 of 15. npm audit --omit=dev: 0.
Study initial 343.23 kB gzip (before 343.24). Studio 347.16 kB.
Study e6dda7a9-3c6b-49f0-beea-198738d82866, Studio 36838c04-d844-4add-a1e0-18ac165f2314.
Live specs on Study: Chromium 45 passed, 11 skipped; WebKit 44 passed, 12 skipped.
Access: Studio unauthenticated 302 to cloudflareaccess.com; Study 200.

DECISIONS MADE ALONE
- A retargeted relationship keeps its review status and reasons (the prompt says review stays).
  The row's reasons are shown in the preview and not stored.
- newRelationships also accepts reverseKind, because reverse_of cannot be made without it.
- Vitest full check ran with 2 workers (allowed).

QUESTIONS FOR THE REVIEWER
- alc-050: should a search for a family count cards giving a child family? Recommend: leave the
  search, let the content chat write "Bromohydrins".
- am-103/104, alc-114, hal-107: content chat to reword the cases, or the bank to read a family
  as a reagent name (hal-107, alc-114). Recommend: reword the cases.

DISCLOSED
- npm run check took 15 min 30 s on this laptop (machine busy avg 16%, peak 34%).
