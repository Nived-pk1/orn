# Steps 9.8 / 9.9 design notes: the five Diagnostics pages (docs only, no code)

Written in the autonomous run of 2026-12-07. Not a contract; the reviewer approves it before any code. Citations are to
repo docs; I did not read the code of the existing storage and snapshot services beyond their names, so every "exists" below
is a pointer for the implementing session to confirm.

## 0. Frame

- Plan rows (`docs/reviews/phase-9-plan.md`): 9.8 = the Diagnostics view, findings, quarantine (lazy +6 kB); 9.9 = snapshots,
  storage, performance marks (lazy +6 kB, "medium: deletes files").
- Access (reviewer answer 4 of 2026-12-04, PROGRESS): Studio shows all five pages; Study shows snapshots, storage and
  quarantine only. Study has no findings page (findings are authoring output) and no performance page.
- Everything is a lazy chunk, opened from one entry (UI_ARCHITECTURE). Initial JS is not touched (Phase 9 rule: +2.0 kB over
  the whole phase). The UI renders and edits; chemistry and storage logic stay in core, persistence and the services (CLAUDE.md §1.4).
- Every destructive action goes through a command or a service call with a confirm that names what is lost, is reported
  afterwards, and is never automatic ("nothing silent", PERSISTENCE §3.7 rule 2).

## 1. Findings (Studio only)

Shows: the derived findings of L1-L4 validation (`docs/VALIDATION_RULES.md`: ERROR, WARNING, INFO, with rule ids), grouped by
rule and by record kind, with a count per group, a link to the record, and the rule text. Findings are derived and never
stored (CLAUDE.md §1.1), so the page reads the findings projection; it holds no copy.
Does: filter by severity, rule, kind, review status; open the record in the inspector; "Mark verified / Needs review" in
bulk is the review queue's job (6.8b) and is NOT duplicated here. A species with no written formula (9.6) appears here.
Also lists "layout fallback" notices (PERSISTENCE §13: "ELK fails or exceeds 2 s: fallback layout; notice in Diagnostics";
PROGRESS Q7: `fallbackReason` `timeout` | `elk_error` | `engine_unavailable`).
Tests: component test with `data/fixtures/demo-invalid.orn.json` (TEST_STRATEGY: made for the diagnostics UI tests); e2e: open
a finding, land on its record; a Studio-only route check (Study build has no such route).

## 2. Quarantine (Studio and Study)

Shows: rows that failed L1 at boot or import and were moved out of `records` (PERSISTENCE §4 step 4; store `quarantine`: id,
issues, the full row), with the issues, kind, and the mass-rejection guard state (8.4s S6: more than 20 rows AND more than
2% opens read-only with `integrity_failure`; the page says so in words).
Does (plan item 74): per row, "Export row" (JSON download), "Restore" (re-validate; if it now passes, add back through one
command and remove the quarantine row in the same transaction), "Remove" (confirm, names the row). In read-only mode the
actions are disabled with the reason. Study gets the list and export (a student can send the file to the owner); Restore and
Remove are Studio-only unless the reviewer says otherwise (open point 1).
Tests: unit for restore (passes / still invalid / already exists), e2e for export and remove, read-only disabled state,
exact undo of a restore (INV: all changes through commands).

## 3. Snapshots (Studio and Study)

Shows: the stored snapshots (PERSISTENCE store `snapshots`: id, createdAt, reason, revision, schemaVersion, byteSize, note),
newest first, with reason in words (pre-import, pre-migration, periodic, manual), size, and the total they use.
Does: "Restore" (preview what changes, snapshot the current state first, then restore as the existing "Undo import" flow does,
PERSISTENCE §6), "Export" (download), "Delete" (confirm; a pre-migration snapshot of the current schema version is not
deletable while it is the only one; the page says why), "Keep" note edit. Nothing is deleted automatically from this page.
Tests: e2e per action in three engines (plan row 9.9 says "e2e per action"); a restore must offer exact undo or a new
pre-restore snapshot; a deleted snapshot disappears from the list and from the storage total.

## 4. Storage (Studio and Study)

Shows: `navigator.storage.estimate()` (usage, quota; plan item 141) and whether storage is persistent (PERSISTENCE §8:
`persist()` requested once after the first import), a breakdown by store (records, snapshots, asset blobs, derived cache,
quarantine) from the persistence layer, the count and size of orphan blobs (plan items 88 and 204), and the search-sync status
(item 133, "search index is up to date / building").
Does: "Request persistent storage" if not granted; "Remove unused picture files" = the orphan-blob sweep: it lists what would
go, asks to confirm, reports the bytes freed; PERSISTENCE §3.7 says blobs are never removed by a write path and the sweep is
a Diagnostics action, "reported and confirmed by the user, never automatic". Blobs referenced by any snapshot are NOT orphans
(a snapshot restore needs them): the sweep checks the records AND every snapshot (open point 2).
Quota: this page links to the quota sequence of PERSISTENCE §11 rather than repeating it.
Tests: estimate faked through an injected port; sweep never removes a blob a snapshot or record points at (property test:
random record and snapshot sets); confirm text names the count and bytes; clock and ids injected.

## 5. Performance (Studio only)

Shows: the last 100 samples of the performance marks around commit, projection, layout and scene (PERFORMANCE_ARCHITECTURE
line ~169: "the Diagnostics > Performance panel shows the last 100 samples"), p50 / p95 / max per mark, and the budgets from
`check-bench-budgets` printed beside them (read from the budget table, never edited here).
Does: pause and clear; "Copy as text" for a bug report. No upload, no network.
Cost: marks must not slow the app; the plan's test is a "marks overhead bench" (bench budget file `scripts/check-bench-budgets`
gets an entry; budgets are not raised). Marks are bounded (ring buffer of 100 per mark) and use the injected clock.
Tests: ring buffer bounds, ordering, determinism with a fake clock; overhead bench; the Study build does not contain the chunk
(`check-edition` already guards edition differences; add the chunk name to its Study-must-not-contain list).

## 6. Loading and size

One lazy route `diagnostics` with five lazy tabs; nothing loads until opened (the same pattern as the other lazy hosts,
`reactions-host` etc.). Plan sizes: 9.8 lazy +6 kB, 9.9 lazy +6 kB; initial JS +0 apart from the nav entry (a label and a
lazy import, bytes in the tens). Study and Studio differ only by which tabs are registered (edition flag, as other editions
differ), so Study ships no findings or performance code. Phone: a select instead of a tab bar (as the Explore switch does).
Accessibility: each page has a heading, a table with captions, buttons with names that say the object ("Delete snapshot of
5 Dec, 3.2 MB"); axe in the e2e specs.

## 7. Open points for the reviewer (recommendation first)

1. Study: list and export only for quarantine; Restore and Remove Studio-only. Recommend yes.
2. Orphan sweep counts snapshot references as references. Recommend yes (otherwise a restore could lose pictures).
3. Pre-migration snapshot protection: not deletable while it is the only snapshot of the previous schema. Recommend yes.
4. Is "Request persistent storage" a button, or only text, given browsers decide by their own rules? Recommend text plus
   button only where `persisted()` is false and the browser can prompt.

## 8. As built (step 9.8, 15 Dec 2026; the reviewer's rulings 1-7 of 15 Dec win over the text above)

- **Route and door.** One lazy route `diagnostics` (mode group `door`: never drawn in the rail). The door is a row "Diagnostics" with a button "Open Diagnostics" on the Settings page, in both editions (the Settings chunk is already lazy: Study's initial file grew 0.16 kB, 330.14 to 330.30, same commit stamp). Tabs: Findings (Studio only: its modules are in `scripts/editor-modules.json`, so `check-edition` proves Study has none) and Quarantine (both). A select on a phone.
- **Restore (ruling 2).** `features/diagnostics/quarantine-actions.ts`: re-validate the row now (core `validator.parseRecord`) → add the record with ONE `record.create` command → wait until saved (`durabilityOf`: flush, then the save status at that revision) → only then delete the quarantine row → tell the status line the new count. A stop between the last two leaves the record in the data AND the row listed; the row then says "already in your data" and offers Export and Remove only. An existing record is never overwritten (same kind and ID, even a different value). Undo (the page's button or the global one) removes the record and a watch on the store puts the SAME row back (`rows.add`, an existing row is kept as it is). If the save did not happen the row is kept and the page says so.
- **Truncated rows (ruling 3).** `rawTruncated` rows: Restore is off ("This copy is cut off ... The original file is needed"); Export saves the copy with a note that it is cut off.
- **Read-only (ruling 4).** Restore and Remove are off in EVERY read-only mode (another tab is the writer, newer schema, integrity failure, failed migration, any other read-only reason, session only, boot not finished) with the reason in words (`app/window/diagnostics-ports.ts: blockedWords`); Export stays on. Study shows the list and Export only. The status line's "n records set aside" follows right after each action (`AppServices.setQuarantinedCount`).
- **Accuracy checks (ruling 5; Findings tab).** Only checks that already exist in `src`: possible contradictions (`io/accuracy/contradictions.ts`, handed to the page as a port because a feature cannot import io), limit conditions that repeat the card's own (`core/editing/limit-warnings.ts`), and limit patterns the chemistry engine cannot read (the editor's own `checkSmarts`). Left out, and said on the page: contradictions are listed without asking the engine about pattern limits (a pair only a pattern limit rules out can still appear); patterns beyond the first 200, or that the engine did not answer, or when it is absent, are counted as not checked. No script code was moved into the app. The review-queue duplicates and the 9.5b "machine-checked" results are not here (9.5b does not exist).
- **Not built / known gaps.** A session-only tab lists no quarantine rows (they live in memory only); the page says nothing can be changed there. The Findings tab lists at most 200 findings at a time and says how many there are. Layout notices show the last notice only (the status holds one).
