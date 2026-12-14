/**
 * Step 9.10 (reviewer, 13 Dec): a reagent that is a FAMILY is satisfied by any compound in that family, by the membership the app already
 * uses (stated, or by pattern under every parent). Unknown membership stays not checked, so it supplies nothing.
 */
import { describe, expect, it } from 'vitest';
import { factNeedsOf, type ChemFactsData } from '@/core/applicability';
import type { RouteQuery } from '@/core/graph';
import type { ClassId, SubstanceRef } from '@/core/schema';
import { chemClass, cl, contextOf, reaction, sp, species, stateOf } from '@/test-support/graph-state';
import { DEFAULT_TRAVERSAL_LIMITS } from '../contracts';
import { searchRoutes } from './search';

const ketones = chemClass('ketone', 'Ketones', 'functional_group');
const alcohols = chemClass('alcohol', 'Alcohols', 'compound_class');
const grignards = chemClass('grignard', 'Grignard reagents', 'reagent_family');
const salts = chemClass('salt', 'Salts', 'compound_class');
const base = chemClass('silver', 'Silver salts', 'compound_class', { parents: ['salt'], formulaText: 'RCOOAg' });
const silver = { ...base, generic: { ...base.generic, smarts: '[Ag+]' } };
const propanone = species('propanone', 'Propanone', { classes: ['ketone'] });
const butanol = species('butanol', '2-Methylpropan-2-ol', { classes: ['alcohol'] });
const mgbr = species('mgbr', 'Methylmagnesium bromide', { classes: ['grignard'] });
const stated = species('silver-ethanoate', 'Silver ethanoate', { classes: ['silver'] });
const byPattern = species('silver-propanoate', 'Silver propanoate', { classes: ['salt'] });
const outsider = species('water', 'Water');
const grignard = reaction({ slug: 'grignard', name: 'Grignard with a ketone', scope: 'generic', participants: [{ ref: cl('ketone'), role: 'reactant' }, { ref: cl('grignard'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
const ester = reaction({ slug: 'ester', name: 'With a silver salt', scope: 'generic', participants: [{ ref: cl('ketone'), role: 'reactant' }, { ref: cl('silver'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('butanol') }] }] });
const state = stateOf(ketones, alcohols, grignards, salts, silver, propanone, butanol, mgbr, stated, byPattern, outsider, grignard, ester);
const ctx = contextOf(state);

/** The cards used. A two-reactant card is found once from each of its reactants, so each card is counted once. */
const used = (listed: readonly SubstanceRef[], matches: ChemFactsData['matches'] = {}) =>
  [...new Set(searchRoutes(ctx, { target: sp('butanol') as RouteQuery['target'], maxSteps: 1, maxRoutes: 10, startFrom: [sp('propanone'), ...listed], assumption: 'only_listed_inputs', limits: DEFAULT_TRAVERSAL_LIMITS, chemFacts: { carbon: {}, matches } })
    .routes.map((route) => route.steps[0]?.reactionId))]
    .sort();

describe('a family reagent is satisfied by a compound in it', () => {
  it('methylmagnesium bromide satisfies "Grignard reagents"', () => {
    expect(used([sp('mgbr')])).toEqual(['rxn_grignard']);
  });
  it('silver ethanoate, a stated member, satisfies "Silver salts"', () => {
    expect(used([sp('silver-ethanoate')])).toEqual(['rxn_ester']);
  });
  it('a compound outside the family does not', () => {
    expect(used([sp('water')])).toEqual([]);
    expect(used([])).toEqual([]);
  });
  it('a member by pattern satisfies it; an unanswered or a failed pattern does not', () => {
    expect(used([sp('silver-propanoate')], { '[Ag+]': { 'spc_silver-propanoate': true } })).toEqual(['rxn_ester']);
    expect(used([sp('silver-propanoate')], { '[Ag+]': { 'spc_silver-propanoate': false } })).toEqual([]);
    expect(used([sp('silver-propanoate')])).toEqual([]);
  });
});

describe('the patterns a family participant may be asked about', () => {
  it('asks the members of the parent families, so pattern membership can be answered', () => {
    const needs = factNeedsOf(state, (id) => ctx.indexes.speciesInClass(id as ClassId, { transitive: true }).map((member) => member.id));
    expect(needs.patterns).toEqual([{ smarts: '[Ag+]', speciesIds: ['spc_silver-ethanoate', 'spc_silver-propanoate'] }]);
  });
});
