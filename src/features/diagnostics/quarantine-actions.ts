/**
 * The quarantine actions (step 9.8, reviewer rulings 2-4). RESTORE: re-validate the row now; add the record through ONE command; wait until it is
 * saved; only then delete the quarantine row. A stop between the last two leaves the record in the data AND the row listed, so the row says "already
 * in your data" and offers Export and Remove only; an existing record is never overwritten. UNDO (the global one too): when a record this page
 * restored is gone from the data again, the SAME row is put back. A cut-off row (`rawTruncated`) cannot be restored. Every action is blocked, with
 * the reason in words, in any read-only mode and in Study. No chemistry here: validation is the core's `validator`.
 */
import { RECORD_KINDS, type AnyRecord, type CanonicalState, type RecordKind } from '@/core/schema';
import { validator } from '@/core/validation';
import type { QuarantineEntry, QuarantinePorts } from './contracts';

const MAX_ISSUES = 20;

export type RowState =
  | { readonly kind: 'restorable'; readonly record: AnyRecord }
  | { readonly kind: 'already_in_data' }
  | { readonly kind: 'invalid'; readonly issues: readonly string[] }
  | { readonly kind: 'truncated' }
  | { readonly kind: 'unreadable'; readonly message: string };

export const TRUNCATED_WORDS = 'This copy is cut off, so it cannot be restored. The original file is needed.';
export const STUDY_WORDS = 'Restore and Remove are in Studio; here you can read the rows and export them.';

const isBag = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const kindOf = (raw: unknown): RecordKind | undefined => (isBag(raw) && typeof raw.kind === 'string' && (RECORD_KINDS as readonly string[]).includes(raw.kind) ? (raw.kind as RecordKind) : undefined);

/** What Restore would do with this row against this data, from the row alone and the live state (pure). */
export function classify(entry: QuarantineEntry, state: CanonicalState): RowState {
  if (entry.rawTruncated !== undefined) return { kind: 'truncated' };
  const kind = kindOf(entry.raw);
  if (kind === undefined || !isBag(entry.raw) || typeof entry.raw.id !== 'string') return { kind: 'unreadable', message: 'the stored value has no known kind or no ID, so there is nothing to put back' };
  if ((state.records[kind] as Record<string, unknown>)[entry.raw.id] !== undefined) return { kind: 'already_in_data' };
  const parsed = validator.parseRecord(kind, entry.raw);
  if (!parsed.ok) return { kind: 'invalid', issues: parsed.findings.slice(0, MAX_ISSUES).map((f) => `${f.path ?? '(record)'}: ${f.message}`) };
  return { kind: 'restorable', record: parsed.record };
}

export type ActionCode = 'blocked' | 'gone' | 'truncated' | 'unreadable' | 'already_in_data' | 'invalid' | 'refused' | 'not_saved' | 'row_not_removed';
export type ActionResult = { readonly ok: true; readonly message: string } | { readonly ok: false; readonly code: ActionCode; readonly message: string };

export interface RowView {
  readonly entry: QuarantineEntry;
  readonly state: RowState;
}

export interface QuarantineActions {
  /** False in Study: the page lists and exports only. */
  readonly canChange: boolean;
  /** Why Restore and Remove cannot run now (words), or undefined. */
  why(): string | undefined;
  entries(): Promise<readonly RowView[]>;
  restore(id: string): Promise<ActionResult>;
  remove(id: string): Promise<ActionResult>;
  /** Resolves when every row put back after an Undo has been written (tests, and the page before it re-reads). */
  settled(): Promise<void>;
  /** Stops watching the store. */
  dispose(): void;
}

export function createQuarantineActions(ports: QuarantinePorts): QuarantineActions {
  /** Records this page restored, with the row that was removed for each: the Undo watch puts the row back when the record is gone. */
  const restored = new Map<string, { readonly kind: RecordKind; readonly id: string; readonly entry: QuarantineEntry }>();
  let pending: Promise<void> = Promise.resolve();

  const why = (): string | undefined => (!ports.canChange ? STUDY_WORDS : ports.rows === undefined ? 'Nothing is saved in this session, so there is nothing to change here.' : ports.blocked());
  const count = async (): Promise<void> => {
    if (ports.rows !== undefined) ports.setCount((await ports.rows.list()).length);
  };

  const off = ports.store.subscribe(() => {
    const state = ports.store.getState();
    for (const [key, one] of restored) {
      if ((state.records[one.kind] as Record<string, unknown>)[one.id] !== undefined) continue;
      restored.delete(key);
      // the record this page restored is gone (Undo): the same row goes back, whole
      pending = pending.then(async () => {
        await ports.rows?.add([one.entry]);
        await count();
      });
    }
  });

  const find = async (id: string): Promise<QuarantineEntry | undefined> => (await ports.rows?.list())?.find((row) => row.id === id);

  return {
    canChange: ports.canChange,
    why,
    async entries() {
      const state = ports.store.getState();
      return ((await ports.rows?.list()) ?? []).map((entry) => ({ entry, state: classify(entry, state) }));
    },
    async restore(id) {
      const blocked = why();
      if (blocked !== undefined) return { ok: false, code: 'blocked', message: blocked };
      const entry = await find(id);
      if (entry === undefined) return { ok: false, code: 'gone', message: 'This row is not in the quarantine any more.' };
      const state = classify(entry, ports.store.getState());
      if (state.kind === 'truncated') return { ok: false, code: 'truncated', message: TRUNCATED_WORDS };
      if (state.kind === 'unreadable') return { ok: false, code: 'unreadable', message: `Cannot restore: ${state.message}.` };
      if (state.kind === 'already_in_data') return { ok: false, code: 'already_in_data', message: 'This record is already in your data, so nothing was put back. You can export the row or remove it.' };
      if (state.kind === 'invalid') return { ok: false, code: 'invalid', message: `Still invalid, so it stays here: ${state.issues.join('; ')}` };
      const record = state.record;
      const done = ports.store.dispatch({ label: `Restore ${record.kind} ${record.id} from the quarantine`, commands: [{ type: 'record.create', record }], selectionHint: [{ kind: record.kind, id: record.id } as never] });
      if (!done.ok) return { ok: false, code: 'refused', message: `The data does not accept it yet, so it stays here: ${done.error.message}${done.error.findings === undefined ? '' : ` (${done.error.findings.slice(0, 5).map((f) => f.message).join('; ')})`}` };
      // from here the record is in the data: Undo (any kind) puts the row back
      restored.set(`${record.kind}:${record.id}`, { kind: record.kind, id: record.id, entry });
      if (!(await ports.saved(ports.store.getRevision()))) return { ok: false, code: 'not_saved', message: 'The record is back in this tab but is not saved yet, so the row is kept here. Try again when saving works, or Undo.' };
      try {
        await ports.rows?.remove(id);
      } catch {
        return { ok: false, code: 'row_not_removed', message: 'The record is back and saved, but the row could not be deleted. It stays listed as "already in your data"; you can remove it.' };
      }
      await count();
      return { ok: true, message: `Restored ${record.id}. Undo puts the row back.` };
    },
    async remove(id) {
      const blocked = why();
      if (blocked !== undefined) return { ok: false, code: 'blocked', message: blocked };
      if ((await find(id)) === undefined) return { ok: false, code: 'gone', message: 'This row is not in the quarantine any more.' };
      try {
        await ports.rows?.remove(id);
      } catch {
        return { ok: false, code: 'refused', message: 'The row could not be deleted; nothing was changed.' };
      }
      await count();
      return { ok: true, message: 'Removed the row.' };
    },
    async settled() {
      await pending;
    },
    dispose: off,
  };
}
