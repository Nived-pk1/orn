// @vitest-environment jsdom
/**
 * Step 9.3c (ruling 2 and section 4e): what the verdicts say reaches the student in the Precursors view: a conditional limit's condition and
 * note on its step, and the count of ways left out because the data says they give something else.
 */
import { cleanup, fireEvent, screen } from '@testing-library/react';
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
