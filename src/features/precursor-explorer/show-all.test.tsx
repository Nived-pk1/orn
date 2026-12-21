// @vitest-environment jsdom
/** Step 9.12: the Precursors view shows 10 routes and a button for the rest; "Made directly from" includes child families. */
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { emptyRecordTables, type AnyRecord, type CanonicalState } from '@/core/schema';
import { demoState } from '@/test-support/app-boot-kit';
import { chemClass, cl, reaction, sp, species } from '@/test-support/graph-state';
import { setup } from '@/test-support/precursors-view-kit';

afterEach(cleanup);

/** Exactly these records (graph-state's `stateOf` cannot load its fixture under jsdom). */
function stateOf(...list: AnyRecord[]): CanonicalState {
  const tables = emptyRecordTables() as unknown as Record<string, Record<string, AnyRecord>>;
  for (const record of list) (tables[record.kind] as Record<string, AnyRecord>)[record.id] = record;
  return { meta: demoState().meta, records: tables as unknown as CanonicalState['records'] };
}

const goal = species('goal', 'Goal');
const starts = (n: number) => Array.from({ length: n }, (_, i) => species(`s${String(i).padStart(3, '0')}`, `Start ${i}`));
const cards = (n: number) =>
  Array.from({ length: n }, (_, i) => reaction({ slug: `r${String(i).padStart(3, '0')}`, name: `Way ${i}`, scope: 'specific', participants: [{ ref: sp(`s${String(i).padStart(3, '0')}`), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp('goal') }] }] }));
const view = (n: number, maxSteps = 1, extra: AnyRecord[] = []) =>
  setup({ target: { kind: 'species', id: goal.id as never }, maxSteps, searched: true }, { state: stateOf(goal, ...starts(n), ...cards(n), ...extra) });
const found = () => screen.getByRole('region', { name: 'Routes found' });
const keys = () => [...found().querySelectorAll('li[data-route]')].map((li) => li.getAttribute('data-route'));

describe('search results', () => {
  it('exactly 10 found: no button', async () => {
    view(10);
    await waitFor(() => expect(keys()).toHaveLength(10));
    expect(within(found()).getByText('10 routes found')).toBeTruthy();
    expect(within(found()).queryByRole('button', { name: /^Show all/ })).toBeNull();
  });
  it('11 found: the button shows every route once, keeps the order and moves focus to the first new one', async () => {
    view(11);
    await waitFor(() => expect(keys()).toHaveLength(10));
    expect(within(found()).getByText('Showing 10 of 11 routes')).toBeTruthy();
    const first = keys();
    fireEvent.click(within(found()).getByRole('button', { name: 'Show all 11 routes' }));
    const all = keys();
    expect(all).toHaveLength(11);
    expect(new Set(all).size).toBe(11);
    expect(all.slice(0, 10)).toEqual(first);
    expect(within(found()).getByText('11 routes found')).toBeTruthy();
    expect(within(found()).queryByRole('button', { name: /^Show all/ })).toBeNull();
    expect(document.activeElement).toBe(found().querySelector(`li[data-route="${all[10]}"] h4`));
  });
  it('an unknown total gives no number', async () => {
    const deeper = reaction({ slug: 'z-far', name: 'far', scope: 'specific', participants: [{ ref: sp('far'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp('s000') }] }] });
    view(11, 3, [species('far', 'Far'), deeper]);
    await waitFor(() => expect(keys()).toHaveLength(10));
    expect(within(found()).getByText('Showing 10 routes. More routes exist.')).toBeTruthy();
    fireEvent.click(within(found()).getByRole('button', { name: 'Show all found routes' }));
    expect(keys()).toHaveLength(11);
  });
});

describe('Made directly from', () => {
  it('a family shows the cards of its child families, said on each', () => {
    const family = chemClass('family', 'Family', 'compound_class');
    const narrow = chemClass('narrow', 'Narrow', 'compound_class', { parents: ['family'] });
    const card = reaction({ slug: 'child', name: 'Child way', scope: 'specific', participants: [{ ref: sp('s000'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('narrow') }] }] });
    setup({ target: { kind: 'class', id: family.id as never } }, { state: stateOf(family, narrow, ...starts(1), card) });
    expect(screen.getByRole('button', { name: 'Child way' })).toBeTruthy();
    const shown = screen.getByRole('button', { name: 'Child way' }).closest('article') as HTMLElement;
    expect(within(shown).getByText('Makes Narrow, a kind of Family.')).toBeTruthy();
    expect(screen.getAllByText('Makes Narrow, a kind of Family.')).toHaveLength(1);
  });
});

describe('a search that stopped early', () => {
  const goal = species('goal', 'Goal');
  const stopped = (truncation: { reason: 'time_budget'; hiddenNodeEstimate: number } | null) =>
    setup({ target: { kind: 'species', id: goal.id as never }, searched: true }, { state: stateOf(goal), findRoutes: async () => ({ ok: true, result: { routes: [], explored: 1, truncation, dropped: { broader: 0, stated: 0 } } }) });

  it('at its limit of routes: says so, and claims nothing about the steps allowed', async () => {
    stopped(null);
    await waitFor(() => expect(screen.getAllByText('No route to Goal among those searched. Longer routes were not searched, so one may exist.').length).toBeGreaterThan(0));
    expect(screen.queryByText(/within \d+ steps?\./)).toBeNull();
  });

  it('out of time: the reason is shown, and said aloud with the line', async () => {
    stopped({ reason: 'time_budget', hiddenNodeEstimate: 0 });
    await waitFor(() => expect(screen.getByText('No route to Goal among those searched.')).toBeTruthy());
    expect(screen.getByText(/^No route to Goal among those searched\. The search stopped early, so more routes may exist\./)).toBeTruthy();
    expect(screen.queryByText(/within \d+ steps?/)).toBeNull();
  });
});
