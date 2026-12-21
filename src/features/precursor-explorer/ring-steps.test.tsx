// @vitest-environment jsdom
/** Step 9.13: a route step says where the group goes on the ring, in both editions, when the app gives the port; without it, nothing. */
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyRecordTables, type AnyRecord, type CanonicalState } from '@/core/schema';
import { demoState } from '@/test-support/app-boot-kit';
import { reaction, sp, species } from '@/test-support/graph-state';
import { setup } from '@/test-support/precursors-view-kit';

afterEach(cleanup);

function stateOf(...list: AnyRecord[]): CanonicalState {
  const tables = emptyRecordTables() as unknown as Record<string, Record<string, AnyRecord>>;
  for (const record of list) (tables[record.kind] as Record<string, AnyRecord>)[record.id] = record;
  return { meta: demoState().meta, records: tables as unknown as CanonicalState['records'] };
}

const goal = species('goal', 'Goal');
const start = species('start', 'Start');
const way = reaction({ slug: 'way', name: 'The way', scope: 'specific', participants: [{ ref: sp('start'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp('goal') }] }] });
const choices = { target: { kind: 'species' as const, id: goal.id as never }, maxSteps: 1, searched: true };

describe('where it goes on the ring, on a route step', () => {
  it.each(['studio', 'study'] as const)('%s: the words and the rule rows under the step', async (edition) => {
    const whereOnRing = vi.fn(async () => ({ lines: ['On the ring positions 2 and 4.'], sources: ['rule row'] }));
    setup(choices, { state: stateOf(goal, start, way), edition, whereOnRing });
    await waitFor(() => expect(screen.getByRole('group', { name: 'Where it goes on the ring', hidden: true }).textContent).toContain('positions 2 and 4'));
    expect(whereOnRing).toHaveBeenCalledWith(way.id, start.id);
  });

  it('without the port the step says nothing', async () => {
    setup(choices, { state: stateOf(goal, start, way) });
    await screen.findByRole('region', { name: 'Routes found' });
    expect(screen.queryByRole('group', { name: 'Where it goes on the ring', hidden: true })).toBeNull();
  });
});
