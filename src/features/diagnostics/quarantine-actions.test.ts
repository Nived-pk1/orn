/**
 * Step 9.8 (reviewer rulings 2-4): Restore re-validates, adds the record through ONE command, waits until it is saved and only then deletes the quarantine
 * row; Undo removes the record and puts the same row back; an app stop in between leaves the row listed as "already in your data" (Export and Remove only);
 * a record that exists is never overwritten; a truncated row cannot be restored; every read-only mode blocks Restore and Remove, with the reason in words.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createCanonicalStore } from '@/core/commands';
import { deserializeDocument, documentToState } from '@/core/dataset';
import type { AnyRecord, CanonicalState } from '@/core/schema';
import type { QuarantineEntry, QuarantinePorts } from './contracts';
import { classify, createQuarantineActions } from './quarantine-actions';

const parsed = deserializeDocument(readFileSync(resolve(process.cwd(), 'data/fixtures/schema/v4/maximal-valid.orn.json'), 'utf8'));
if (!parsed.ok) throw new Error('the maximal fixture does not load');
const loaded = documentToState(parsed.document);
if (!loaded.ok) throw new Error('duplicate IDs in the maximal fixture');
const full: CanonicalState = loaded.state;

/** A concept nothing points at (a copy of a parentless one under a new ID): taking it out of the data and putting it back is a clean round trip. */
const target = { ...(Object.values(full.records.concept) as AnyRecord[]).find((c) => (c as unknown as { parentIds: string[] }).parentIds.length === 0), id: 'cpt_zz-quarantined' } as AnyRecord;
const without = (state: CanonicalState): CanonicalState => state;
const withIt = (state: CanonicalState): CanonicalState => ({ ...state, records: { ...state.records, concept: { ...state.records.concept, [target.id]: target } } }) as unknown as CanonicalState;
const rowOf = (raw: unknown, extra: Partial<QuarantineEntry> = {}): QuarantineEntry => ({ id: 'qtn_boot-1', createdAt: '2026-12-15T00:00:00.000Z', source: 'boot_integrity', claimedKind: 'concept', raw, issues: ['name: wrong'], ...extra });

interface Kit {
  readonly ports: QuarantinePorts;
  readonly rows: QuarantineEntry[];
  readonly counts: number[];
  readonly calls: string[];
  fail: { remove?: boolean; saved?: boolean; blocked?: string; canChange?: boolean };
}
function kit(rows: QuarantineEntry[], state = without(full)): Kit {
  const store = createCanonicalStore({ initial: state, revision: 0, validateInitial: false });
  const counts: number[] = [];
  const calls: string[] = [];
  const fail: Kit['fail'] = {};
  const ports: QuarantinePorts = {
    store,
    rows: {
      list: async () => [...rows],
      add: async (added) => {
        calls.push('add');
        for (const row of added) if (!rows.some((r) => r.id === row.id)) rows.push(row);
      },
      remove: async (id) => {
        calls.push('remove');
        if (fail.remove === true) throw new Error('the app stopped');
        rows.splice(rows.findIndex((r) => r.id === id), 1);
      },
    },
    saved: async () => {
      calls.push('saved');
      return fail.saved !== true;
    },
    blocked: () => fail.blocked,
    setCount: (n) => counts.push(n),
    get canChange() {
      return fail.canChange !== false;
    },
  };
  return { ports, rows, counts, calls, fail };
}

describe('classify', () => {
  it('a valid record that is not in the data is restorable; one that is in the data is "already in your data"; a broken one is invalid with the issues now', () => {
    expect(classify(rowOf(target), without(full)).kind).toBe('restorable');
    expect(classify(rowOf(target), withIt(full)).kind).toBe('already_in_data');
    const broken = classify(rowOf({ ...target, name: 7 }), without(full));
    expect(broken.kind).toBe('invalid');
    expect(broken.kind === 'invalid' && broken.issues.length > 0).toBe(true);
  });
  it('a cut-off import row, and a value with no kind or ID, cannot be restored', () => {
    expect(classify(rowOf('{"id":"cpt_x"', { rawTruncated: { originalChars: 90000 } }), without(full)).kind).toBe('truncated');
    expect(classify(rowOf(42), without(full)).kind).toBe('unreadable');
    expect(classify(rowOf({ id: 'cpt_zz', kind: 'nonsense' }), without(full)).kind).not.toBe('restorable');
  });
});

describe('restore', () => {
  it('adds the record with one command, waits until it is saved, and only then deletes the row; the count follows', async () => {
    const k = kit([rowOf(target)]);
    const actions = createQuarantineActions(k.ports);
    const done = await actions.restore('qtn_boot-1');
    expect(done.ok).toBe(true);
    expect(k.ports.store.getState().records.concept[target.id as never]).toEqual(target);
    expect(k.calls).toEqual(['saved', 'remove']); // saved BEFORE the row goes
    expect(k.rows).toEqual([]);
    expect(k.counts).toEqual([0]);
    expect(k.ports.store.historyLabels().undo).toHaveLength(1); // ONE command
  });

  it('Undo removes the record and puts the SAME row back (also when the global Undo is used)', async () => {
    const row = rowOf(target);
    const k = kit([row]);
    const actions = createQuarantineActions(k.ports);
    await actions.restore('qtn_boot-1');
    const undone = k.ports.store.undo();
    expect(undone, JSON.stringify(undone)).toMatchObject({ ok: true }); // the global Undo, not a page button
    await actions.settled();
    expect(k.ports.store.getState().records.concept[target.id as never]).toBeUndefined();
    expect(k.rows).toEqual([row]);
    expect(k.counts.at(-1)).toBe(1);
  });

  it('a stop between the add and the delete leaves the row listed as "already in your data": Restore refuses and nothing is overwritten', async () => {
    const k = kit([rowOf(target)]);
    k.fail.remove = true;
    const actions = createQuarantineActions(k.ports);
    const done = await actions.restore('qtn_boot-1');
    expect(done.ok).toBe(false);
    expect(!done.ok && done.code).toBe('row_not_removed');
    expect(k.rows).toHaveLength(1);
    // the next visit: the record is in the data, the row is still there
    const after = await createQuarantineActions(k.ports).entries();
    expect(after[0]?.state.kind).toBe('already_in_data');
    const again = await createQuarantineActions(k.ports).restore('qtn_boot-1');
    expect(again).toMatchObject({ ok: false, code: 'already_in_data' });
    expect(k.ports.store.getState().records.concept[target.id as never]).toEqual(target);
    // Export and Remove still work
    k.fail.remove = false;
    expect((await createQuarantineActions(k.ports).remove('qtn_boot-1')).ok).toBe(true);
    expect(k.rows).toEqual([]);
  });

  it('when the save did not happen the row is kept (the record is only in memory)', async () => {
    const k = kit([rowOf(target)]);
    k.fail.saved = true;
    const done = await createQuarantineActions(k.ports).restore('qtn_boot-1');
    expect(done).toMatchObject({ ok: false, code: 'not_saved' });
    expect(k.rows).toHaveLength(1);
  });

  it('never overwrites a record that exists, even a different one under the same ID', async () => {
    const other = { ...target, name: 'Another' } as AnyRecord;
    const k = kit([rowOf(other)], withIt(full));
    const done = await createQuarantineActions(k.ports).restore('qtn_boot-1');
    expect(done).toMatchObject({ ok: false, code: 'already_in_data' });
    expect(k.ports.store.getState().records.concept[target.id as never]).toEqual(target);
  });

  it('a still-invalid row, and a cut-off one, are refused in words and kept', async () => {
    const k = kit([rowOf({ ...target, name: 7 }), rowOf('{"id"', { id: 'qtn_import-2', source: 'import', rawTruncated: { originalChars: 70000 } })]);
    const actions = createQuarantineActions(k.ports);
    expect(await actions.restore('qtn_boot-1')).toMatchObject({ ok: false, code: 'invalid' });
    const cut = await actions.restore('qtn_import-2');
    expect(cut).toMatchObject({ ok: false, code: 'truncated' });
    expect(!cut.ok && cut.message).toMatch(/original file/i);
    expect(k.rows).toHaveLength(2);
  });

  it('a record the data rejects now (a reference to nothing) is refused with the store\'s own words, and the row stays', async () => {
    const dangling = { ...target, parentIds: ['cpt_does-not-exist'] };
    const k = kit([rowOf(dangling)]);
    const done = await createQuarantineActions(k.ports).restore('qtn_boot-1');
    expect(done).toMatchObject({ ok: false, code: 'refused' });
    expect(k.rows).toHaveLength(1);
    expect(k.ports.store.getState().records.concept[target.id as never]).toBeUndefined();
  });
});

describe('read-only modes and Study', () => {
  it.each(['Another tab of this app is the one that saves; this tab is read-only.', 'The data was written by a newer version of the app.', 'Most of the stored records did not fit this version: nothing was changed.'])('%s: Restore and Remove are blocked with that reason, and nothing changes', async (reason) => {
    const k = kit([rowOf(target)]);
    k.fail.blocked = reason;
    const actions = createQuarantineActions(k.ports);
    expect(await actions.restore('qtn_boot-1')).toMatchObject({ ok: false, code: 'blocked', message: reason });
    expect(await actions.remove('qtn_boot-1')).toMatchObject({ ok: false, code: 'blocked', message: reason });
    expect(actions.why()).toBe(reason);
    expect(k.rows).toHaveLength(1);
    expect(k.counts).toEqual([]);
  });
  it('Study lists and exports only', async () => {
    const k = kit([rowOf(target)]);
    k.fail.canChange = false;
    const actions = createQuarantineActions(k.ports);
    expect(actions.why()).toMatch(/Studio/);
    expect(await actions.restore('qtn_boot-1')).toMatchObject({ ok: false, code: 'blocked' });
  });
});

describe('remove', () => {
  it('deletes the row and the count follows; a second remove says it is gone', async () => {
    const k = kit([rowOf(target)]);
    const actions = createQuarantineActions(k.ports);
    expect((await actions.remove('qtn_boot-1')).ok).toBe(true);
    expect(k.counts).toEqual([0]);
    expect(await actions.remove('qtn_boot-1')).toMatchObject({ ok: false, code: 'gone' });
  });
});
