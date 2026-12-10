// @vitest-environment jsdom
/** Step 9.3e: the species inspector's "General reactions of its families" (Study folds the unchecked ones; Studio lists all). */
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { AnyRecord, CanonicalState, RecordRef } from '@/core/schema';
import { chemClass, cl, reaction, species } from '@/test-support/graph-state';
import { fakeLayout, inspectorRig, maximalState, preloadViews } from '@/test-support/inspector-kit';
import { StudyChromeProvider, studyChrome } from '@/ui/study-chrome';
import { Inspector } from './inspector';

afterEach(cleanup);
beforeAll(fakeLayout);
beforeAll(preloadViews);

const halides = chemClass('halides', 'Alkyl halides', 'compound_class');
const tbu = species('tbu', 'tert-Butyl bromide', { classes: ['halides'] });
const general = reaction({ slug: 'sn', name: 'Cyanide substitution', scope: 'generic', participants: [{ ref: cl('halides'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('halides') }] }] });

function stateWith(...records: AnyRecord[]): CanonicalState {
  const state = maximalState();
  const tables = Object.fromEntries(Object.entries(state.records).map(([kind, table]) => [kind, { ...table }])) as unknown as Record<string, Record<string, AnyRecord>>;
  for (const record of records) (tables[record.kind] as Record<string, AnyRecord>)[record.id] = record;
  return { ...state, records: tables as unknown as CanonicalState['records'] };
}

const NAME = 'General reactions of its families';
async function open(edition: 'study' | 'studio') {
  const rig = inspectorRig(stateWith(halides, tbu, general), { studyView: true });
  render(
    <StudyChromeProvider value={studyChrome(edition, { ownData: false } as never)}>
      <Inspector ports={rig.ports} host={rig.host} />
    </StudyChromeProvider>,
  );
  act(() => rig.inspector.getState().open({ kind: 'species', id: tbu.id } as RecordRef));
  return screen.findByRole('region', { name: NAME });
}

describe('general reactions of the families of a species', () => {
  it('Study: the unchecked ones are under one closed line', async () => {
    const block = await open('study');
    const summary = within(block).getByText('This reaction is not checked for tert-Butyl bromide yet. Show 1 unchecked reaction');
    expect((summary.closest('details') as HTMLDetailsElement).open).toBe(false);
  });

  it('Studio: listed open, with the arrow line and the words', async () => {
    const block = await open('studio');
    expect(block.querySelector('details')).toBeNull();
    const list = within(block).getByRole('list', { name: NAME });
    expect(within(list).getByRole('button', { name: 'Cyanide substitution' })).toBeTruthy();
    expect(list.textContent).toContain('Alkyl halides → Alkyl halides');
  });
});
