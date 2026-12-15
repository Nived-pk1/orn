// @vitest-environment jsdom
/** Step 9.8: the Quarantine page: the list with issues and the raw value (at most 64 KB shown), Export everywhere, Restore and Remove with their rules. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createCanonicalStore } from '@/core/commands';
import { deserializeDocument, documentToState } from '@/core/dataset';
import type { AnyRecord, CanonicalState } from '@/core/schema';
import { fakeLayout } from '@/test-support/inspector-kit';
import { stubDialog } from '@/test-support/window-kit';
import type { QuarantineEntry, QuarantinePorts } from './contracts';
import { createQuarantineActions } from './quarantine-actions';
import { QuarantineView, RAW_SHOWN_CHARS } from './quarantine-view';

afterEach(cleanup);
beforeAll(fakeLayout);
beforeAll(stubDialog);

const parsed = deserializeDocument(readFileSync(resolve(process.cwd(), 'data/fixtures/schema/v4/maximal-valid.orn.json'), 'utf8'));
if (!parsed.ok) throw new Error('fixture');
const loaded = documentToState(parsed.document);
if (!loaded.ok) throw new Error('fixture ids');
const full: CanonicalState = loaded.state;
const concept = { ...(Object.values(full.records.concept) as AnyRecord[]).find((c) => (c as unknown as { parentIds: string[] }).parentIds.length === 0), id: 'cpt_zz-quarantined' } as AnyRecord;
const row = (extra: Partial<QuarantineEntry> = {}): QuarantineEntry => ({ id: 'qtn_boot-aa', createdAt: '2026-12-15T10:00:00.000Z', source: 'boot_integrity', claimedKind: 'concept', raw: concept, issues: ['name: Expected string'], ...extra });

function show(rows: QuarantineEntry[], over: { blocked?: string; canChange?: boolean; state?: CanonicalState } = {}) {
  const store = createCanonicalStore({ initial: over.state ?? full, revision: 0, validateInitial: false });
  const counts: number[] = [];
  const ports: QuarantinePorts = {
    store,
    rows: { list: async () => [...rows], add: async (added) => void rows.push(...added.filter((a) => !rows.some((r) => r.id === a.id))), remove: async (id) => void rows.splice(rows.findIndex((r) => r.id === id), 1) },
    saved: async () => true,
    blocked: () => over.blocked,
    setCount: (n) => counts.push(n),
    canChange: over.canChange ?? true,
  };
  const actions = createQuarantineActions(ports);
  const exported: { name: string; text: string }[] = [];
  render(<QuarantineView actions={actions} exportRow={(name, text) => exported.push({ name, text })} undo={() => void store.undo()} />);
  return { rows, counts, exported, store, actions };
}
const item = async (name: RegExp) => within(await screen.findByRole('listitem', { name }));

describe('Quarantine page', () => {
  it('lists a row with its kind, ID, issues and raw value, and says it can be restored now', async () => {
    show([row()]);
    const li = await item(/cpt_zz-quarantined/);
    expect(li.getByText(/name: Expected string/)).toBeTruthy();
    expect(li.getByText(/Can be restored now/)).toBeTruthy();
    fireEvent.click(li.getByRole('button', { name: /Raw value/ }));
    expect(li.getByText(/"conceptKind"/)).toBeTruthy();
  });

  it('shows at most 64 KB of a long raw value and says how much there is', async () => {
    const long = 'x'.repeat(RAW_SHOWN_CHARS + 500);
    show([row({ raw: { id: 'cpt_zz-long', kind: 'concept', blob: long } })]);
    const li = await item(/cpt_zz-long/);
    fireEvent.click(li.getByRole('button', { name: /Raw value/ }));
    expect(li.getByText(/Showing the first 65,536 characters of/)).toBeTruthy();
    expect(li.getByTestId('raw-value').textContent?.length).toBeLessThanOrEqual(RAW_SHOWN_CHARS);
  });

  it('Export row saves the whole row as a file, named after it', async () => {
    const k = show([row()]);
    fireEvent.click((await item(/cpt_zz-quarantined/)).getByRole('button', { name: /Export row/ }));
    expect(k.exported).toHaveLength(1);
    expect(k.exported[0]?.name).toMatch(/^quarantine-.*\.json$/);
    expect(JSON.parse(k.exported[0]?.text as string).row.raw).toEqual(concept);
  });

  it('Restore adds the record, the row leaves the list, the words say so, and Undo brings the row back', async () => {
    const k = show([row()], { state: full });
    fireEvent.click((await item(/cpt_zz-quarantined/)).getByRole('button', { name: /^Restore/ }));
    expect(await screen.findByText(/Restored cpt_zz-quarantined/)).toBeTruthy();
    expect(k.store.getState().records.concept['cpt_zz-quarantined' as never]).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('listitem', { name: /cpt_zz-quarantined/ })).toBeNull());
    expect(k.counts.at(-1)).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(await screen.findByRole('listitem', { name: /cpt_zz-quarantined/ })).toBeTruthy();
    expect(k.store.getState().records.concept['cpt_zz-quarantined' as never]).toBeUndefined();
    expect(k.counts.at(-1)).toBe(1);
  });

  it('Remove asks first, names the row, and does nothing on Cancel', async () => {
    const k = show([row()]);
    fireEvent.click((await item(/cpt_zz-quarantined/)).getByRole('button', { name: /^Remove/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Remove the quarantine row for concept cpt_zz-quarantined/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(k.rows).toHaveLength(1);
    fireEvent.click((await item(/cpt_zz-quarantined/)).getByRole('button', { name: /^Remove/ }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /^Remove row/ }));
    await waitFor(() => expect(k.rows).toHaveLength(0));
    expect(k.counts.at(-1)).toBe(0);
  });

  it('in a read-only mode Restore and Remove are off with the reason in words; Export still works', async () => {
    const reason = 'Another tab of this app is the one that saves; this tab is read-only.';
    const k = show([row()], { blocked: reason });
    expect((await screen.findByRole('note')).textContent).toContain(reason);
    const li = await item(/cpt_zz-quarantined/);
    for (const name of [/^Restore/, /^Remove/]) {
      const button = li.getByRole('button', { name });
      expect(button.getAttribute('aria-disabled')).toBe('true');
      fireEvent.click(button);
    }
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(k.rows).toHaveLength(1);
    fireEvent.click(li.getByRole('button', { name: /Export row/ }));
    expect(k.exported).toHaveLength(1);
  });

  it('a cut-off row: Restore is off ("the original file is needed") and the page says the copy is cut off', async () => {
    show([row({ id: 'qtn_import-bb', source: 'import', raw: '{"id":"cpt_zz-cut","kind":"concept"', rawTruncated: { originalChars: 90000 } })]);
    const li = await item(/Import row|qtn_import-bb|unnamed/i);
    expect(li.getByRole('button', { name: /^Restore/ }).getAttribute('aria-disabled')).toBe('true');
    expect(li.getAllByText(/original file is needed/i).length).toBeGreaterThan(0);
    expect(li.getAllByText(/cut off/i).length).toBeGreaterThan(0);
  });

  it('a row whose record is already in the data: Restore is off and says so; Export and Remove stay on', async () => {
    show([row()], { state: { ...full, records: { ...full.records, concept: { ...full.records.concept, [concept.id]: concept } } } as unknown as CanonicalState });
    const li = await item(/cpt_zz-quarantined/);
    expect(li.getAllByText(/already in your data/i).length).toBeGreaterThan(0);
    expect(li.getByRole('button', { name: /^Restore/ }).getAttribute('aria-disabled')).toBe('true');
    expect(li.getByRole('button', { name: /Export row/ }).getAttribute('aria-disabled')).toBeNull();
    expect(li.getByRole('button', { name: /^Remove/ }).getAttribute('aria-disabled')).toBeNull();
  });

  it('Study: the rows and Export only; Restore and Remove are not offered', async () => {
    show([row()], { canChange: false });
    const li = await item(/cpt_zz-quarantined/);
    expect(li.queryByRole('button', { name: /^Restore/ })).toBeNull();
    expect(li.queryByRole('button', { name: /^Remove/ })).toBeNull();
    expect(li.getByRole('button', { name: /Export row/ })).toBeTruthy();
  });

  it('says so when nothing is set aside', async () => {
    show([]);
    expect(await screen.findByText(/Nothing is set aside/)).toBeTruthy();
  });
});
void vi;
