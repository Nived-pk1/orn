/**
 * Step 9.3e B: under "only what I listed" a card's reagent can be listed, so the cards that need it can be offered. A reagent record and
 * the compound it is (`speciesId`) satisfy each other. A listed reagent is a supply, never a compound a route starts from.
 */
import { describe, expect, it } from 'vitest';
import type { RouteQuery } from '@/core/graph';
import type { SubstanceRef } from '@/core/schema';
import { chemClass, cl, contextOf, reaction, reagent, rg, sp, species, stateOf } from '@/test-support/graph-state';
import { DEFAULT_TRAVERSAL_LIMITS } from '../contracts';
import { searchRoutes } from './search';

const alkanes = chemClass('alkanes', 'Alkanes', 'compound_class');
const iodides = chemClass('iodides', 'Iodoalkanes', 'compound_class');
const methane = species('methane', 'Methane', { classes: ['alkanes'] });
const iodomethane = species('iodomethane', 'Iodomethane', { classes: ['iodides'] });
const iodineSpecies = species('iodine', 'Iodine');
const nitric = species('nitric', 'Nitric acid');
const iodine = reagent('iodine', 'Iodine', { species: 'iodine', families: ['halogenating_agent'] });
const iodic = reagent('iodic', 'Iodic acid', { families: ['oxidant'] });
const card = (slug: string, oxidant: SubstanceRef) =>
  reaction({ slug, name: slug, scope: 'generic', participants: [{ ref: cl('alkanes'), role: 'reactant' }, { ref: rg('iodine'), role: 'reagent' }, { ref: oxidant, role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: cl('iodides') }] }] });
const ctx = contextOf(stateOf(alkanes, iodides, methane, iodomethane, iodineSpecies, nitric, iodine, iodic, card('with-hio3', rg('iodic')), card('with-hno3', sp('nitric'))));
const used = (assumption: RouteQuery['assumption'], ...startFrom: SubstanceRef[]) =>
  searchRoutes(ctx, { target: sp('iodomethane') as RouteQuery['target'], maxSteps: 1, maxRoutes: 10, startFrom, assumption, limits: DEFAULT_TRAVERSAL_LIMITS })
    .routes.map((route) => route.steps[0]?.reactionId)
    .sort();

describe('reagents among the listed things', () => {
  it('the listed reagents offer the card that needs them, and not the one that needs another', () => {
    expect(used('only_listed_inputs', sp('methane'), rg('iodine'), rg('iodic'))).toEqual(['rxn_with-hio3']);
  });
  it('an unlisted reagent offers nothing', () => {
    expect(used('only_listed_inputs', sp('methane'), rg('iodine'))).toEqual([]);
  });
  it('without the box both are offered', () => {
    expect(used('side_inputs_available', sp('methane'))).toEqual(['rxn_with-hio3', 'rxn_with-hno3']);
  });
  it('the compound a reagent is satisfies the reagent, and the other way round', () => {
    expect(used('only_listed_inputs', sp('methane'), sp('iodine'), rg('iodic'))).toEqual(['rxn_with-hio3']);
  });
  it('a listed reagent is not a starting compound: with reagents only, they limit the supplies and not the start', () => {
    expect(used('only_listed_inputs', rg('iodine'), rg('iodic'))).toEqual(['rxn_with-hio3']);
  });
});
