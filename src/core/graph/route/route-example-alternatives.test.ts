/**
 * Step 9.5 B: a named example stands instead of its general card only for the reagent alternatives it names; the card's other alternatives
 * stay offered for that compound. Hand-made records; no real names are read.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_ROUTE_MAX_ROUTES, DEFAULT_TRAVERSAL_LIMITS, searchRoutes } from '@/core/graph';
import type { Reaction } from '@/core/schema';
import { chemClass, cl, contextOf, reaction, sp, species, stateOf } from '@/test-support/graph-state';
import { rxnId } from '@/test-support/demo/reaction-kit';

const acids = chemClass('acid', 'Acids', 'functional_group');
const chlorides = chemClass('chloride', 'Acyl chlorides', 'functional_group');
const acid = species('ethanoic', 'Ethanoic acid', { classes: ['acid'] });
const product = species('acetyl', 'Ethanoyl chloride', { classes: ['chloride'] });
const one = species('one', 'Reagent one');
const two = species('two', 'Reagent two');
const three = species('three', 'Reagent three');

type Role = 'reagent' | 'reactant';
const general = (refs: string[], variants?: string[][]): Reaction => {
  const base = reaction({ slug: 'general', name: 'Acid chlorides', scope: 'generic', participants: [{ ref: cl('acid'), role: 'reactant' }, ...refs.map((id) => ({ ref: sp(id), role: 'reagent' as Role }))], outcomes: [{ sel: 'major', products: [{ ref: cl('chloride') }] }] });
  if (variants === undefined) return base;
  const parameters = { solventCharacter: [], activation: [], other: [], parsedFields: [] };
  const conditionVariants = variants.map((ids, i) => ({ id: `cvr_${i}`, label: `way ${i}`, parameters, participantIds: ids.map((id) => base.participants.find((p) => p.ref.id === `spc_${id}`)?.id) }));
  return { ...base, conditionVariants } as unknown as Reaction;
};
const example = (...refs: string[]): Reaction => ({
  ...reaction({ slug: 'example', name: 'Named example', scope: 'specific', participants: [{ ref: sp('ethanoic'), role: 'reactant' }, ...refs.map((id) => ({ ref: sp(id), role: 'reagent' as Role }))], outcomes: [{ sel: 'major', products: [{ ref: sp('acetyl') }] }] }),
  instanceOfId: rxnId('general'),
});

const run = (card: Reaction, named: Reaction) =>
  searchRoutes(contextOf(stateOf(acids, chlorides, acid, product, one, two, three, card, named)), { target: sp('acetyl'), startFrom: [sp('ethanoic')], maxSteps: 1, maxRoutes: DEFAULT_ROUTE_MAX_ROUTES, assumption: 'side_inputs_available', limits: DEFAULT_TRAVERSAL_LIMITS });
const cardStep = (result: ReturnType<typeof run>) => result.routes.map((r) => r.steps[0]).find((s) => s?.reactionId === rxnId('general'));

describe('an example hides only what it names', () => {
  it('keeps the variants it does not name, and shows only them', () => {
    const result = run(general(['one', 'two', 'three'], [['one'], ['two'], ['three']]), example('one'));
    expect(cardStep(result)?.conditionVariantIds).toEqual(['cvr_1', 'cvr_2']);
    expect(cardStep(result)?.sideInputs.map((s) => s.id)).toEqual(['spc_three', 'spc_two']);
    expect(result.dropped?.stated).toBe(0);
  });
  it('hides the card when every alternative is named', () => {
    const result = run(general(['one', 'two'], [['one'], ['two']]), example('one', 'two'));
    expect(cardStep(result)).toBeUndefined();
    expect(result.dropped?.stated).toBe(1);
  });
  it('without variants each reagent is an alternative', () => {
    expect(cardStep(run(general(['one', 'two']), example('one')))).toBeDefined();
    expect(cardStep(run(general(['one']), example('one')))).toBeUndefined();
  });
  it('a card with one way and no reagent of its own is still replaced', () => {
    expect(cardStep(run(general([]), example()))).toBeUndefined();
  });
  it('a variant that shares a reagent is named by what is its own', () => {
    const card = general(['one', 'two', 'three'], [['one', 'three'], ['two', 'three']]);
    expect(cardStep(run(card, example('three')))?.conditionVariantIds).toEqual([]);
    expect(cardStep(run(card, example('one', 'three')))?.conditionVariantIds).toEqual(['cvr_1']);
  });
});
