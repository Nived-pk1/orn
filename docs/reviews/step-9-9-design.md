# Step 9.9 design: Diagnostics part 2 (Snapshots, Storage, Performance, Status)

Written 21 Dec 2026 before the code. Spec: phase-9-plan §A3 and answer 4; step-9-8-design (the patterns followed here).
Built on `wip/9.9-2026-12-21`; not deployed before the reviewer.

## Pages and editions
| Tab | Study | Studio | Changes data |
|---|---|---|---|
| Snapshots | yes | yes | create, restore, delete |
| Storage | yes | yes | remove unused picture files, clear derived cache |
| Performance | no | yes | no |
| Status | no | yes | no |

Findings and Quarantine stay as built. Study therefore shows Snapshots, Storage and Quarantine. Performance and Status are listed in
`scripts/editor-modules.json`, so `check-edition` proves Study holds neither. The page is one lazy chunk and Performance and Status a
second, Studio-only one; the clean-ups' code in persistence loads when first used.

## Ports
The feature imports no persistence. `app/window/` gives each page a small port over the adapter, the flows and the status store. Writes
follow step 9.8: blocked in every mode that cannot write, with `blockedWords`; a session-only tab says nothing is saved there.

## Snapshots
List, newest first: reason in words, time, revision, size; total size. Mandatory reasons (`pre_import`, `pre_migration`,
`pre_restore`) have no Delete button and the row says why (PERSISTENCE §9).
- **Create**: `createSnapshot('manual', state, revision)`.
- **Restore** (destructive): confirm names reason and time, and says: "The data now is replaced. A snapshot of it is taken first, so you
  can restore that one. Undo and redo history is cleared." Runs `flows.restoreSnapshot`; every refusal is said.
- **Delete** (destructive): confirm names reason, time and size: "This cannot be undone."

## Storage
`navigator.storage.estimate()` usage and quota, `persisted()` as status gives it (unknown is said, not guessed), and the unverified
picture files (asset id and why), read only.
- **Remove unused picture files** (destructive): a file is unused only when no asset record in the live data, **no snapshot**, no
  quarantined row and no open editor session names its hash. A snapshot that cannot be read makes the sweep refuse ("cannot tell").
  Count and bytes shown first; confirm names them: "This cannot be undone." The list is worked out again inside the delete
  transaction for the live records; if the data moved since the count, nothing is removed and the count is shown again.
  Unverified rows are never removed (they may be the only copy).
- **Clear derived cache** (destructive, but rebuildable): count first; confirm: "It is made again as you use the app."

## Performance (Studio)
`performance.mark`/`measure` around commit, projection, layout and scene; a ring of the last 100 per name, read through a tiny
injected clock in `app`. Core is not touched (no clock there). Read only: count, median, p95, worst and the last values. A bench file
measures the cost of one mark pair.

## Status (Studio)
Layout notice, search state, crash suspected at boot, the event log (bounded; says how many entries were dropped). Read only.

## Tests
Unit and component per page; the sweep with a picture in use by the data, by a snapshot only, and by a quarantined row; an unreadable
snapshot; e2e per action in Chromium and WebKit; a Study e2e that finds exactly its three tabs; `demo-invalid` and a hostile import
(script text in names) shown as text.

## As built (21 Dec)
Differences from the text above: the sweep searches text for any 64-digit hash (so it can only keep too much), runs in the write
queue's order rather than inside one transaction, and is refused unless everything is saved, no import/restore/export is running and
nothing can be undone (an undone deletion could need the file). Snapshot, restore and delete are also refused while such an operation
runs. Unverified rows are listed and never removed.
