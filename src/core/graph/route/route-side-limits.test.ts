/**
 * Step 9.10 (reviewer, 14 Dec): a limit written on a family removes the card when a compound of that family is on the other side too, not only
 * when it is the compound the route carries. Hand-made records with neutral names.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_ROUTE_MAX_ROUTES, DEFAULT_TRAVERSAL_LIMITS, searchRoutes, type RouteQuery } from '@/core/graph';
import type { Reaction, SubstanceRef } from '@/core/schema';
import { runCase } from '@/test-support/accuracy-bank';
import { chemClass, cl, contextOf, reaction, sp, species, stateOf } from '@/test-support/graph-state';
import { directStepLines } from './direct-judge';

const first = chemClass('first', 'First family', 'functional_group');
const second = chemClass('second', 'Second family', 'functional_group');
const shifting = chemClass('shifting', 'Shifting members', 'functional_group', { parents: ['second'] });
const made = chemClass('made', 'Made family', 'functional_group');
const carried = species('carried', 'Carried one', { classes: ['first'] });
const plain = species('plain', 'Plain partner', { classes: ['second'] });
const shifter = species('shifter', 'Shifting partner', { classes: ['shifting'] });
const product = species('product', 'Wanted product', { classes: ['made'] });
const card = reaction({ slug: 'join', name: 'Joining', scope: 'generic', participants: [{ ref: cl('first'), role: 'reactant' }, { ref: cl('second'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp('product') }] }] });
const side = card.participants[1]?.id ?? '';
const limited = { ...card, applicability: { limits: [{ id: 'lim_side', participantId: side, when: { classId: 'cls_shifting' }, effect: 'other_product', note: 'It shifts first.' }] } } as Reaction;
const state = stateOf(first, second, shifting, made, carried, plain, shifter, product, limited);
const ctx = contextOf(state);

const search = (...listed: string[]) =>
  searchRoutes(ctx, { target: sp('product') as RouteQuery['target'], startFrom: listed.map((one) => sp(one) as SubstanceRef), maxSteps: 1, maxRoutes: DEFAULT_ROUTE_MAX_ROUTES, assumption: 'side_inputs_available', limits: DEFAULT_TRAVERSAL_LIMITS });

describe('a limit on the other side of the card', () => {
  it('removes the route when the listed partner is excluded, and counts it', () => {
    const result = search('carried', 'shifter');
    expect(result.routes).toEqual([]);
    expect(result.dropped?.excluded).toBeGreaterThan(0);
  });
  it('keeps it when the partner is not excluded, or when one of the listed partners is not', () => {
    expect(search('carried', 'plain').routes.length).toBeGreaterThan(0);
    expect(search('carried', 'shifter', 'plain').routes.length).toBeGreaterThan(0);
  });
  it('keeps it when no partner is named: nothing says which one is used', () => {
    expect(search('carried').routes).toHaveLength(1);
  });
  it('the direct list says the partner does not fit', () => {
    expect(directStepLines(ctx, card.id, sp('product'), [sp('carried'), sp('shifter')])).toEqual(['The data says this reaction does not fit Shifting partner. It shifts first.']);
  });
  it('the case bank does not offer a card whose named reagent is excluded', () => {
    const one = { id: 'c-1', from: 'Carried one', to: 'Wanted product', expect: 'must_not_offer' as const, source: { book: 'x', page: '1' } };
    expect(runCase(state, { ...one, reagent: 'Shifting partner' }).offering).toBe('CLEAN');
    expect(runCase(state, { ...one, reagent: 'Plain partner' }).offering).not.toBe('CLEAN');
  });
});
