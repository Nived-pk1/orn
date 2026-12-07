# Step 9.10a (diagnosis only): why the WebKit stress import did not finish in 500 s (2026-12-07, autonomous run)

Result: not a stall and not a new bug. It is the known WebKit cost of about 15 ms per IndexedDB put request
(PROGRESS, step 5.10b part 2W), and the stress file has 35,201 records, so the import needs about 9 minutes.
No code was changed. The fix is a persistence format change, so it needs the amendment procedure (CLAUDE.md section 7).

## Evidence (this session, Playwright WebKit 26.6 on Windows, persistent context, production build on 4173)

1. Raw IndexedDB, no app code (`tests/measure/webkit-idb-raw.measure.ts`, N puts of 1 KB in one transaction):
   - WebKit: 200 puts 3,126 ms; 2,000 puts 30,631 ms; 5,000 puts 76,596 ms; one put of 2 MB 23 ms.
   - Chromium: 8 / 64 / 186 ms; one put of 2 MB 17 ms.
   - WebKit is linear at 15.3 to 15.6 ms per put, whatever the size of the value. The cost is per request, not per byte.
2. In the app (`tests/measure/webkit-stall.measure.ts webkit 0.5 90 persistent`, 512 records):
   - Confirm to "Imported": 10.2 s. The one write transaction `readwrite [records, meta, assetBlobs]` took 7,938 ms
     (15.5 ms per record). `derivedCache` writes waited behind it (2,685 ms).
   - Every worker request was answered in under 110 ms. No IndexedDB transaction stayed open or aborted (the boot
     `snapshots` probe aborts the same way in Chromium). No page or worker error. The page kept time (21 heartbeats).
   - The dialog showed "Applying the records... 288 of 512" while it waited: the progress of step 5.11b works in WebKit.
3. Arithmetic for the stress file (35,201 records, `step-9-1-numbers.md`): 35,201 x 15.5 ms = about 546 s, plus the
   preview (16 to 20 s) and the derived cache write. The 9.1 script was cut off at 500 s, about one minute before the
   write would have ended. So "did not finish in 500 s" is consistent with the known rate and needs no other cause.

## Cause

Playwright's WebKit (Windows port) spends about 15 ms per `put` request inside one readwrite transaction. The app writes
one object-store row per canonical record (`src/persistence/write-slices.ts`: slices of 32 `bulkPut`, issued at once; this
only reports progress, it does not reduce the number of requests). Time is therefore linear in the number of records.
Real Safari (macOS, iOS) is a different build and may not show this; that was never measured (open item of 5.10b decision 3).

## Proposed fix (NOT built: it changes the stored format)

Write the records in fewer, larger values: pages of a few hundred records per row (for example 256), keyed by page. A
2 MB value costs 23 ms in the same WebKit, so 35,201 records in 138 pages would take a few seconds, not 9 minutes.
What it touches: the IndexedDB layout of the `records` store (Dexie version bump and an upgrade step that re-pages
existing rows), the read side (boot load, follower reads, single-record updates now rewrite a page or keep a small
"recent" store), snapshots, the write queue coalescing, and `docs/PERSISTENCE.md`. INV-20 and INV-21 (one transaction, no
partial state) stay true. This is a persistence-contract change, so it follows CLAUDE.md section 7 (problem, smallest change,
migration, docs, ADR) and needs the reviewer's approval first.

Cheaper options that need no format change, none of which fixes the time:
- Keep as is: the import is correct and shows "N of M" the whole time. For the stress shape in WebKit it is a long wait.
- Measure real Safari first (open item). If Safari is fast, this stays a Playwright-WebKit-on-Windows artifact and the
  stress runs in 9.1 only need a longer wait for that engine, or the non-persistent context the e2e suite uses.

## Why no fix today

The rule for this item: fix only if the cause is clear, the fix is local, needs no budget, timeout or schema change, and a
test proves it. The cause is clear, but the fix is not local: it changes what is stored. Findings only.

## QUESTION FOR THE REVIEWER

1. Approve a design note for paged record rows (recommended only if real Safari shows the same cost), or measure real
   Safari first? Recommendation: measure real Safari first; if it is fast, close the item as an engine artifact and let the
   stress script wait 15 minutes for WebKit.
