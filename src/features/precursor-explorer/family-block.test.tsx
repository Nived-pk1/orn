// @vitest-environment jsdom
/** Step 9.3e: "General reactions that may make X" under the direct list, with the refused ones apart and Study's fold. */
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { emptyRecordTables, type AnyRecord, type CanonicalState, type Reaction } from '@/core/schema';
import { demoState } from '@/test-support/app-boot-kit';
import { chemClass, cl, reaction, sp, species } from '@/test-support/graph-state';
import { rxnId } from '@/test-support/demo/reaction-kit';
import { setup } from '@/test-support/precursors-view-kit';

afterEach(cleanup);

const general = (slug: string, name: string, from: string, to: string) =>
  reaction({ slug, name, scope: 'generic', participants: [{ ref: cl(from), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl(to) }] }] });
const records: AnyRecord[] = [
  chemClass('halides', 'Alkyl halides', 'compound_class'),
  chemClass('tertiary', 'Tertiary halides', 'compound_class', { parents: ['halides'] }),
  chemClass('nitriles', 'Nitriles', 'compound_class'),
  species('tbu', 'tert-Butyl bromide', { classes: ['tertiary'] }),
  species('mecn', 'Ethanenitrile', { classes: ['nitriles'] }),
];
const substitution = general('sn', 'Cyanide substitution', 'halides', 'nitriles');
const limited = { ...substitution, applicability: { limits: [{ id: 'lim_sn', participantId: substitution.participants[0]?.id ?? '', when: { classId: 'cls_tertiary' }, effect: 'other_reaction', insteadReactionId: rxnId('elim'), note: 'Eliminates.' }] } } as unknown as Reaction;
const elimination = general('elim', 'Elimination', 'tertiary', 'nitriles');
function stateOf(...list: AnyRecord[]): CanonicalState {
  const tables = emptyRecordTables() as unknown as Record<string, Record<string, AnyRecord>>;
  for (const record of list) (tables[record.kind] as Record<string, AnyRecord>)[record.id] = record;
  return { meta: demoState().meta, records: tables as unknown as CanonicalState['records'] };
}
const NAME = 'General reactions that may make Ethanenitrile';
const open = (edition: 'study' | 'studio', start: readonly ReturnType<typeof sp>[], ...extra: AnyRecord[]) => {
  const rig = setup({ target: sp('mecn'), startFrom: start, maxSteps: 1 } as never, { state: stateOf(...records, ...extra), edition });
  return { ...rig, block: () => screen.getByRole('region', { name: NAME }) };
};

describe('general reactions that may make the target', () => {
  it('Studio: listed open, with the arrow line and the words of an unchecked product', () => {
    const { block } = open('studio', [], substitution);
    const list = within(block()).getByRole('list', { name: NAME });
    expect(within(list).getByRole('button', { name: 'Cyanide substitution' })).toBeTruthy();
    expect(list.textContent).toContain('Alkyl halides');
    expect(list.textContent).toContain('Nitriles');
    expect(within(list).getByText('General reaction making Nitriles. Not checked for a particular compound: which product forms is not checked.')).toBeTruthy();
    expect(block().querySelector('details')).toBeNull();
  });

  it('Study: the unchecked ones are under one closed line that explains itself, even when it holds them all', () => {
    const { block } = open('study', [], substitution);
    const summary = within(block()).getByText('This reaction is not checked yet. Show 1 unchecked reaction');
    expect(summary.tagName).toBe('SUMMARY');
    expect((summary.closest('details') as HTMLDetailsElement).open).toBe(false);
  });

  it('a refused one is apart in a closed section with its reason and what happens instead', () => {
    const { block, select } = open('studio', [sp('tbu')], limited, elimination);
    const summary = within(block()).getByText("Doesn't work for tert-Butyl bromide (1)");
    const details = summary.closest('details') as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(within(details).getByText('The data says this reaction does not fit tert-Butyl bromide. Eliminates.')).toBeTruthy();
    // the refused row is not a button; only what happens instead is
    expect(within(details).queryByRole('button', { name: 'Cyanide substitution' })).toBeNull();
    fireEvent.click(within(details).getByRole('button', { name: 'Elimination' }));
    expect(select).toHaveBeenCalledWith(rxnId('elim'));
    expect(within(block()).getByRole('list', { name: NAME }).textContent).not.toContain('Cyanide substitution');
  });

  it('waits for the structure facts, so that a refused row never shows as working', async () => {
    setup({ target: sp('mecn'), maxSteps: 1 } as never, { state: stateOf(...records, substitution), facts: () => new Promise(() => undefined) });
    expect(screen.queryByRole('region', { name: NAME })).toBeNull();
  });

  it('nothing is drawn when no general reaction may make it', () => {
    open('studio', []);
    expect(screen.queryByRole('region', { name: NAME })).toBeNull();
  });
});
