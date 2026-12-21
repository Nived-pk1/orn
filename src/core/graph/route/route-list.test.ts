/** Step 9.12: the first 10 routes, the ones held back, and a total only when the search knows it. Hand-made records. */
import { describe, expect, it } from 'vitest';
import { DEFAULT_ROUTE_MAX_ROUTES, DEFAULT_TRAVERSAL_LIMITS, directPrecursors, MAX_LISTED_ROUTES, routeListWords, searchRoutes, showRoutesButtonWords } from '@/core/graph';
import type { AnyRecord } from '../../schema';
import { chemClass, cl, contextOf, reaction, sp, species, stateOf } from '@/test-support/graph-state';

const goal = species('goal', 'Goal');
const family = chemClass('family', 'Family', 'compound_class');
const narrow = chemClass('narrow', 'Narrow', 'compound_class', { parents: ['family'] });
const starts = (n: number) => Array.from({ length: n }, (_, i) => species(`s${String(i).padStart(3, '0')}`, `Start ${i}`));
const make = (slug: string, from: string, to: ReturnType<typeof sp> | ReturnType<typeof cl>) =>
  reaction({ slug, name: slug, scope: 'specific', participants: [{ ref: sp(from), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: to }] }] });
const oneStep = (n: number, to: ReturnType<typeof sp> | ReturnType<typeof cl> = sp('goal')) => Array.from({ length: n }, (_, i) => make(`r${String(i).padStart(3, '0')}`, `s${String(i).padStart(3, '0')}`, to));

const search = (n: number, maxSteps = 1, extra: AnyRecord[] = [], maxRoutes = DEFAULT_ROUTE_MAX_ROUTES) =>
  searchRoutes(contextOf(stateOf(goal, ...starts(n), ...oneStep(n), ...extra)), { target: sp('goal'), maxSteps, maxRoutes, assumption: 'side_inputs_available', limits: DEFAULT_TRAVERSAL_LIMITS });

describe('the routes held back', () => {
  it('exactly 10 found: nothing held back, no button, the count as before', () => {
    const result = search(10);
    expect(result.rest).toBeUndefined();
    expect(result.total).toBe(10);
    expect(showRoutesButtonWords(10, 10, 10)).toBeUndefined();
    expect(routeListWords(10, 10, 10, false)).toBe('10 routes found');
  });
  it('11 found: one held back, a button with the number and a name for a screen reader', () => {
    const result = search(11);
    expect([result.routes.length, result.rest?.length, result.total]).toEqual([10, 1, 11]);
    expect(showRoutesButtonWords(10, 11, 11)).toEqual({ label: 'Show all 11', name: 'Show all 11 routes' });
    expect(routeListWords(10, 11, 11, false)).toBe('Showing 10 of 11 routes');
  });
  it('the first 10 and the rest are the whole ranked list, each route once, in its order', () => {
    const all = search(46, 1, [], 1_000).routes.map((r) => r.key);
    const result = search(46);
    const listed = [...result.routes, ...(result.rest ?? [])].map((r) => r.key);
    expect(listed).toEqual(all);
    expect(new Set(listed).size).toBe(46);
  });
  it('no total when longer routes were left unsearched, and no number in the words', () => {
    const deeper = [species('far', 'Far'), make('z-far', 'far', sp('s000'))];
    const result = search(11, 3, deeper);
    expect(result.total).toBeUndefined();
    expect(routeListWords(10, 11, undefined, false)).toBe('Showing 10 routes. More routes exist.');
    expect(showRoutesButtonWords(10, 11, undefined)).toEqual({ label: 'Show all found routes', name: 'Show all found routes' });
    expect(routeListWords(11, 11, undefined, false)).toBe('11 routes found. Longer routes were not searched, so more may exist.');
    // "only the listed" can leave fewer than the limit from a search that stopped at it: that is said too
    expect(routeListWords(4, 4, undefined, false)).toBe('4 routes found. Longer routes were not searched, so more may exist.');
    expect(routeListWords(4, 4, undefined, true)).toBe('4 routes found'); // a cut-short search says why in its own line
    // the same search that went to the end knows the total
    expect(search(11, 1, deeper).total).toBe(11);
  });
  it('a budget that stopped the search gives no total', () => {
    const ctx = contextOf(stateOf(goal, ...starts(30), ...oneStep(30)));
    const result = searchRoutes(ctx, { target: sp('goal'), maxSteps: 1, maxRoutes: 10, assumption: 'side_inputs_available', limits: { ...DEFAULT_TRAVERSAL_LIMITS, maxEdges: 20 } });
    expect(result.truncation?.reason).toBe('max_edges');
    expect(result.total).toBeUndefined();
  });
  it('hands over at most the listed limit and says the rest exist', () => {
    const result = search(MAX_LISTED_ROUTES + 5);
    expect(result.routes.length + (result.rest?.length ?? 0)).toBe(MAX_LISTED_ROUTES);
    expect(result.total).toBe(MAX_LISTED_ROUTES + 5);
    expect(showRoutesButtonWords(10, MAX_LISTED_ROUTES, MAX_LISTED_ROUTES + 5)?.label).toBe('Show 200 routes');
    expect(routeListWords(MAX_LISTED_ROUTES, MAX_LISTED_ROUTES, MAX_LISTED_ROUTES + 5, false)).toBe('Showing 200 of 205 routes');
  });
});

describe('Made directly from, a family with families under it', () => {
  const ownCard = make('z-own', 's001', cl('family'));
  const childCard = make('a-child', 's000', cl('narrow'));
  const sameStart = make('b-child', 's001', cl('narrow'));
  const both = reaction({ slug: 'both', name: 'both', scope: 'specific', participants: [{ ref: sp('s001'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('family') }, { ref: cl('narrow') }] }] });
  const direct = directPrecursors(contextOf(stateOf(family, narrow, ...starts(2), ownCard, childCard, sameStart, both)), cl('family'), () => 'unmapped');

  it('lists the child family’s cards with the words, the family’s own first', () => {
    expect(direct.groups.map((g) => g.name)).toEqual(['Start 1', 'Start 0']);
    expect(direct.groups[0]?.reactions.map((r) => [r.name, r.childFamilyWords])).toEqual([
      ['both', undefined],
      ['z-own', undefined],
      ['b-child', 'Makes Narrow, a kind of Family.'],
    ]);
  });
  it('lists a card under both once', () => {
    expect(direct.reactionCount).toBe(4);
    expect(direct.groups.flatMap((g) => g.reactions).filter((r) => r.name === 'both')).toHaveLength(1);
  });
});
