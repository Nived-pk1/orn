// @vitest-environment jsdom
/**
 * Step 9.3c (ruling 2 and section 4e): what the verdicts say reaches the student in the Precursors view: a conditional limit's condition and
 * note on its step, and the count of ways left out because the data says they give something else.
 */
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { emptyRecordTables, type AnyRecord, type CanonicalState, type Reaction } from '@/core/schema';
import { demoState } from '@/test-support/app-boot-kit';
import { chemClass, cl, reaction, sp, species } from '@/test-support/graph-state';
import { rxnId } from '@/test-support/demo/reaction-kit';
import { setup } from '@/test-support/precursors-view-kit';

afterEach(cleanup);

const alkenes = chemClass('alkene', 'Alkenes', 'functional_group');
const alcohols = chemClass('alcohol', 'Alcohols', 'functional_group');
const records: AnyRecord[] = [alkenes, alcohols, species('propene', 'Propene', { classes: ['alkene'] }), species('propan-1-ol', 'Propan-1-ol', { classes: ['alcohol'] }), species('propan-2-ol', 'Propan-2-ol', { classes: ['alcohol'] })];
const hydration = reaction({ slug: 'hydration', name: 'Acid hydration', scope: 'generic', participants: [{ ref: cl('alkene'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
/** Only these records (the graph helper reads a fixture file by URL, which jsdom cannot). */
function stateOf(...list: AnyRecord[]): CanonicalState {
  const tables = emptyRecordTables() as unknown as Record<string, Record<string, AnyRecord>>;
  for (const record of list) (tables[record.kind] as Record<string, AnyRecord>)[record.id] = record;
  return { meta: demoState().meta, records: tables as unknown as CanonicalState['records'] };
}
const choices = { target: sp('propan-1-ol'), startFrom: [sp('propene')], maxSteps: 1 } as const;

describe('the verdicts in the view', () => {
  it('a limit that holds only under a condition is shown on the step with its condition and note', async () => {
    const limited = {
      ...hydration,
      applicability: { limits: [{ id: 'lim_one', participantId: hydration.participants[0]?.id ?? '', when: { classId: 'cls_alkene' }, effect: 'other_reaction', note: 'It polymerises.', condition: 'with concentrated acid' }] },
    } as unknown as Reaction;
    setup(choices as never, { state: stateOf(...records, limited) });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByText('Limit with concentrated acid: Propene reacts in another way. It polymerises.')).toBeTruthy();
  });

  it('a route the data contradicts is counted in the "left out" line', async () => {
    const other = {
      ...reaction({ slug: 'markovnikov', name: 'Propene hydration', scope: 'specific', participants: [{ ref: sp('propene'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp('propan-2-ol') }] }] }),
      instanceOfId: rxnId('hydration'),
    };
    setup(choices as never, { state: stateOf(...records, hydration, other) });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByText('1 way was left out: the data says it gives a different product from the compound going into it.')).toBeTruthy();
  });
});

describe('the direct list, for a chosen starting compound (section 7a)', () => {
  const named = reaction({ slug: 'anti', name: 'Anti addition', scope: 'generic', participants: [{ ref: cl('alkene'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp('propan-1-ol') }] }] });
  it('the card of a general reaction carries the route-search words', () => {
    setup(choices as never, { state: stateOf(...records, named) });
    const direct = screen.getByRole('region', { name: 'Made directly from' });
    // a paragraph of its own: two lines never run together (seen on the screenshot)
    expect(within(direct).getByText('General reaction for Alkenes. Not checked for Propene: which product forms from it is not checked.').tagName).toBe('P');
  });
});

describe('routes not checked for this compound (section 7, Study default)', () => {
  // one route the data states (the example) and one it does not (another general reaction)
  const stated = { ...reaction({ slug: 'peroxide', name: 'With peroxide', scope: 'specific', participants: [{ ref: sp('propene'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp('propan-1-ol') }] }] }), instanceOfId: rxnId('hydration') };
  const unchecked = reaction({ slug: 'unchecked', name: 'Another hydration', scope: 'generic', participants: [{ ref: cl('alkene'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
  const search = async (edition: 'study' | 'studio') => {
    setup(choices as never, { state: stateOf(...records, hydration, stated, unchecked), edition });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    await screen.findByText('2 routes found');
  };

  it('Study: folded under one line with the count, closed by default; the checked route is outside it', async () => {
    await search('study');
    // the general reactions block above folds with the same words: look among the routes
    const summary = within(screen.getByRole('region', { name: 'Routes found' })).getByText('Not checked for this compound (1)');
    const details = summary.closest('details') as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(summary.tagName).toBe('SUMMARY'); // a summary takes focus and opens with Enter or Space without any script of ours
    expect(summary.getAttribute('tabindex')).toBeNull();
    expect(details.querySelectorAll('li[data-route]')).toHaveLength(1);
    expect(screen.getByRole('list', { name: 'Routes' }).querySelectorAll(':scope > li')).toHaveLength(1);
  });

  it('Study: when every route is folded, the closed line explains itself and names the start', async () => {
    setup(choices as never, { state: stateOf(...records, hydration, unchecked), edition: 'study' });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    const summary = await screen.findByText('None of these routes is checked for Propene yet. Show 2 unchecked routes');
    expect(summary.tagName).toBe('SUMMARY');
    expect((summary.closest('details') as HTMLDetailsElement).open).toBe(false);
    expect(screen.queryByText(/^Not checked for this compound \(/)).toBeNull();
  });

  it('Study: one route, and folded: the same, in the singular', async () => {
    setup(choices as never, { state: stateOf(...records, hydration), edition: 'study' });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByText('This route is not checked for Propene yet. Show 1 unchecked route')).toBeTruthy();
  });

  it('Studio: every route is open, in one list', async () => {
    await search('studio');
    expect(screen.queryByText(/^Not checked for this compound \(/)).toBeNull();
    expect(screen.getByRole('list', { name: 'Routes' }).querySelectorAll(':scope > li')).toHaveLength(2);
  });
});
