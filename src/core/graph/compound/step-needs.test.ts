/**
 * The reagents of a step, one shared function (review of 15 Dec, F1, F2, F3, F8): for a card, the carried participant and the listed things,
 * the variants whose needed participants are ALL listed, what is missing for the nearest one, and the listed things the card does not use.
 * Hand-made records with neutral names.
 */
import { describe, expect, it } from 'vitest';
import { chemClass, cl, contextOf, reaction, reagent, rg, species, stateOf } from '@/test-support/graph-state';
import { reagentOf } from './reactivity';
import { stepNeeds } from './step-needs';

const alpha = chemClass('alpha', 'Alpha family', 'functional_group');
const beta = chemClass('beta', 'Beta family', 'functional_group');
const mild = reagent('mild', 'Mild hydride', { species: 'mild-s', families: ['reductant'] });
const strong = reagent('strong', 'Strong hydride', { species: 'strong-s', families: ['reductant'] });
const salt = reagent('salt', 'Mercury salt', { species: 'salt-s', families: ['reductant'] });
const extra = reagent('extra', 'Unrelated thing', { species: 'extra-s', families: ['reductant'] });
const records = [alpha, beta, mild, strong, salt, extra, species('mild-s', 'Mild compound'), species('strong-s', 'Strong compound'), species('salt-s', 'Salt compound'), species('extra-s', 'Extra compound')];

// two variants: mild gives beta, strong gives beta too, under other conditions
const twoWays = reaction({
  slug: 'two-ways',
  name: 'Two ways',
  scope: 'generic',
  participants: [{ ref: cl('alpha'), role: 'reactant' }, { ref: rg('mild'), role: 'reagent' }, { ref: rg('strong'), role: 'reagent' }],
  variants: [{ label: 'With the mild one', members: [1] }, { label: 'With the strong one', members: [2] }],
  outcomes: [{ sel: 'major', variants: [0], products: [{ ref: cl('beta') }] }, { sel: 'major', variants: [1], products: [{ ref: cl('beta') }] }],
});
// two reagents that are both needed, no variants
const together = reaction({
  slug: 'together',
  name: 'Together',
  scope: 'generic',
  participants: [{ ref: cl('alpha'), role: 'reactant' }, { ref: rg('salt'), role: 'reagent' }, { ref: rg('mild'), role: 'reagent' }],
  outcomes: [{ sel: 'major', products: [{ ref: cl('beta') }] }],
});
const ctx = contextOf(stateOf(...records, twoWays, together));
const listed = (...ids: string[]) => ids.map((id) => reagentOf(ctx, rg(id)));
const carried = 'cls_alpha';

describe('stepNeeds', () => {
  it('a card whose variants are alternatives is run by either one', () => {
    const fit = stepNeeds(ctx, twoWays, carried, listed('mild'));
    expect(fit.satisfied.map((v) => v.label)).toEqual(['With the mild one']);
    expect(fit.satisfied[0]?.unused).toEqual([]);
  });
  it('lists the variants whose needs are all listed, and only those', () => {
    const fit = stepNeeds(ctx, twoWays, carried, listed('mild', 'strong'));
    expect(fit.satisfied.map((v) => v.label)).toEqual(['With the mild one', 'With the strong one']);
  });
  it('a thing the card does not use is returned as unused, by its place in the list', () => {
    const fit = stepNeeds(ctx, together, carried, listed('salt', 'mild', 'extra'));
    expect(fit.satisfied).toHaveLength(1);
    expect(fit.satisfied[0]?.unused).toEqual([2]);
  });
  it('a thing used only by another variant is unused under this one', () => {
    const fit = stepNeeds(ctx, twoWays, carried, listed('mild', 'strong'));
    expect(fit.satisfied.map((v) => v.unused)).toEqual([[1], [0]]);
  });
  it('a card that needs more: nothing is satisfied, and the nearest variant says what is missing', () => {
    const fit = stepNeeds(ctx, together, carried, listed('mild'));
    expect(fit.satisfied).toEqual([]);
    expect(fit.nearest?.missing.map((p) => p.ref.id)).toEqual(['rgt_salt']);
  });
  it('a card with no variants is one unnamed way', () => {
    const fit = stepNeeds(ctx, together, carried, listed('salt', 'mild'));
    expect(fit.satisfied).toHaveLength(1);
    expect(fit.satisfied[0]?.variantId).toBeUndefined();
  });
  it('nothing listed: the card is run only when it needs nothing', () => {
    expect(stepNeeds(ctx, twoWays, carried, []).satisfied).toEqual([]);
    expect(stepNeeds(ctx, twoWays, carried, []).nearest?.missing).toHaveLength(1);
  });
});
