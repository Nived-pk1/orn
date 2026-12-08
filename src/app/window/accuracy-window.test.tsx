// @vitest-environment jsdom
/**
 * Step 4a through the real window (Studio): File, "Import content (accuracy)...", several files at once, the preview, Import as ONE history
 * step that one Undo removes exactly; with any problem the preview lists it and nothing can be imported. Records are picked by shape.
 */
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { NoReactionFact } from '@/core/schema';
import { demoState } from '@/test-support/app-boot-kit';
import { fakeLayout } from '@/test-support/inspector-kit';
import { fakeApp, renderWithApp, stubDialog, type FakeApp } from '@/test-support/window-kit';

beforeAll(async () => {
  await import('./editors-controller');
  await import('./accuracy-host');
  await import('@/features/accuracy-import');
  await import('@/io/accuracy');
  stubDialog();
  fakeLayout();
  globalThis.ResizeObserver ??= class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
  const proto = Element.prototype as unknown as { scrollIntoView?: () => void; hasPointerCapture?: () => boolean; releasePointerCapture?: () => void };
  proto.scrollIntoView ??= () => undefined;
  proto.hasPointerCapture ??= () => false;
  proto.releasePointerCapture ??= () => undefined;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const facts = (app: FakeApp, ...ids: string[]): string => {
  const state = app.store.getState();
  const [speciesId] = Object.keys(state.records.species).sort();
  const [reagentId] = Object.keys(state.records.reagent).sort();
  return JSON.stringify(
    ids.map((id) => ({
      id,
      kind: 'no_reaction_fact',
      reactant: { kind: 'species', id: speciesId },
      reagent: { kind: 'reagent', id: reagentId },
      reason: 'Because.',
      tags: [],
      citations: [],
      provenance: { origin: 'import', createdAt: '2026-12-08T00:00:00.000Z', updatedAt: '2026-12-08T00:00:00.000Z' },
      review: { lifecycle: 'draft', status: 'review_required', reasons: ['SURE'] },
    })),
  );
};
const stored = (app: FakeApp): NoReactionFact[] => Object.values(app.store.getState().records.no_reaction_fact);

async function choose(app: FakeApp, ...files: readonly [string, string][]): Promise<HTMLElement> {
  renderWithApp(app);
  const input = await screen.findByLabelText('Choose content files');
  expect(input.hasAttribute('multiple')).toBe(true);
  act(() => void fireEvent.change(input, { target: { files: files.map(([name, text]) => new File([text], name, { type: 'application/json' })) } }));
  return await screen.findByRole('dialog', { name: 'Import content (accuracy)' });
}

describe('Import content (accuracy)', () => {
  it('is in the File menu', async () => {
    renderWithApp(fakeApp({ state: demoState() }));
    await screen.findByLabelText('Choose content files');
    fireEvent.pointerDown(screen.getByRole('button', { name: 'File' }), { button: 0, ctrlKey: false });
    expect(await screen.findByRole('menuitem', { name: 'Import content (accuracy)...' })).toBeTruthy();
  });

  it('previews, imports everything as one step, and one Undo removes it exactly', async () => {
    const app = fakeApp({ state: demoState() });
    const before = app.store.getState().records;
    const dialog = await choose(app, ['a.json', facts(app, 'nrf_first')], ['b.json', facts(app, 'nrf_second')]);
    const rows = await within(dialog).findByRole('list', { name: 'Would be added or changed' });
    expect(within(rows).getAllByRole('listitem')).toHaveLength(2);
    expect(stored(app)).toEqual([]); // nothing has changed yet
    fireEvent.click(within(dialog).getByRole('button', { name: 'Import 2 records' }));
    await waitFor(() => expect(stored(app)).toHaveLength(2));
    expect(stored(app).map((f) => f.review.status)).toEqual(['review_required', 'review_required']);
    expect(app.store.historyLabels().undo).toEqual(['import content from 2 files']);
    expect(await within(dialog).findByText(/Imported 2 records/)).toBeTruthy();
    act(() => void app.store.undo());
    expect(app.store.getState().records).toEqual(before);
  });

  it('with any problem lists it and offers no import', async () => {
    const app = fakeApp({ state: demoState() });
    const dialog = await choose(app, ['good.json', facts(app, 'nrf_first')], ['bad.json', '{"schemaVersion":4,"surprise":1}']);
    const problems = await within(dialog).findByRole('list', { name: 'Problems' });
    expect(problems.textContent).toContain('bad.json');
    expect(problems.textContent).toContain('surprise');
    expect(within(dialog).getByText(/Nothing can be imported/)).toBeTruthy();
    expect(within(dialog).queryByRole('button', { name: /^Import/ })).toBeNull();
    expect(stored(app)).toEqual([]);
  });
});
