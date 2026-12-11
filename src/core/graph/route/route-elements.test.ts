/**
 * Step 9.5c D: every element of the target other than C, H and O must come from the compound going in, or from a source of the variant used.
 * Element sets are the chem worker's answers (made up here). Hand-made records.
 */
import { describe, expect, it } from 'vitest';
import { elementsIn, type ChemFactsData } from '@/core/applicability';
import { DEFAULT_ROUTE_MAX_ROUTES, DEFAULT_TRAVERSAL_LIMITS, droppedWords, familyMakes, searchRoutes } from '@/core/graph';
import type { Reaction, Reagent } from '@/core/schema';
import { chemClass, cl, contextOf, reaction, sp, species, stateOf } from '@/test-support/graph-state';

const acids = chemClass('acid', 'Acids', 'functional_group');
const salts = chemClass('salt', 'Carboxylate salts', 'functional_group');
const acid = species('ethanoic', 'Ethanoic acid', { classes: ['acid'] });
const calcium = species('calcium', 'Calcium ethanoate', { classes: ['salt'] });
const sodium = species('sodium', 'Sodium ethanoate', { classes: ['salt'] });
const cao = species('cao', 'Calcium oxide');
const naoh = species('naoh', 'Sodium hydroxide');
const water = species('water', 'Water');

const card = (slug: string, partner: string, role: 'reactant' | 'reagent') =>
  reaction({ slug, name: `Acids with ${partner}`, scope: 'generic', participants: [{ ref: cl('acid'), role: 'reactant' }, { ref: sp(partner), role }], outcomes: [{ sel: 'major', products: [{ ref: cl('salt') }] }] });
const lime = card('lime', 'cao', 'reactant');
const alkali = card('alkali', 'naoh', 'reagent');

const elements: Record<string, string> = { spc_ethanoic: '', spc_calcium: 'Ca', spc_sodium: 'Na', spc_cao: 'Ca', spc_naoh: 'Na', spc_water: '' };
const facts: ChemFactsData = { carbon: {}, matches: {}, elements };
const build = (...extra: (Reaction | Reagent)[]) => contextOf(stateOf(acids, salts, acid, calcium, sodium, cao, naoh, water, ...extra));
const search = (records: readonly (Reaction | Reagent)[], to: string) =>
  searchRoutes(build(...records), { target: sp(to), startFrom: [sp('ethanoic')], maxSteps: 1, maxRoutes: DEFAULT_ROUTE_MAX_ROUTES, assumption: 'side_inputs_available', limits: DEFAULT_TRAVERSAL_LIMITS, chemFacts: facts });

describe('the elements of a formula', () => {
  it('are every symbol but C, H and O, read whole', () => {
    expect(elementsIn('C4H6CaO4')).toBe('Ca');
    expect(elementsIn('C6H5ClNNaO2')).toBe('Cl N Na');
    expect(elementsIn('C2H6O')).toBe('');
    expect(elementsIn('InCl3')).toBe('In Cl');
  });
});

describe('an element of the product comes from the start or the reagents', () => {
  it('offers the calcium salt from calcium oxide and the sodium salt from sodium hydroxide', () => {
    expect(search([lime], 'calcium').routes).toHaveLength(1);
    expect(search([alkali], 'sodium').routes).toHaveLength(1);
  });
  it('does not offer the calcium salt from sodium hydroxide, counts it and says why', () => {
    const result = search([alkali], 'calcium');
    expect(result.routes).toEqual([]);
    expect(result.dropped?.element).toBe(1);
    expect(droppedWords(result.dropped).join(' ')).toContain('an element of the target cannot come from the reagents');
    const uses = familyMakes({ ...build(alkali), chemFacts: { elementsOf: (id) => elements[id] } }, sp('calcium'), [sp('ethanoic')]);
    expect(uses.refused.map((row) => row.reason)).toEqual(['These reagents can’t supply the Ca in Calcium ethanoate.']);
  });
});

describe('a reagent that is not one compound counts as its listed components', () => {
  const base = reaction({ slug: 'mix', name: 'Acids with a mixture', scope: 'generic', participants: [{ ref: cl('acid'), role: 'reactant' }, { ref: sp('naoh'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: cl('salt') }] }] });
  const through = { ...base, participants: base.participants.map((p, i) => (i === 1 ? { ...p, ref: { kind: 'reagent', id: 'rgt_mix' } } : p)) } as unknown as Reaction;
  const mixture = (...components: readonly (readonly [string, string])[]): Reagent =>
    ({ id: 'rgt_mix', kind: 'reagent', names: { canonical: 'Mixture', common: [], aliases: [] }, components: components.map(([id, role]) => ({ ref: sp(id), role })), families: [], classIds: [], profiles: [] }) as unknown as Reagent;

  it('supplies the union of them', () => {
    expect(search([through, mixture(['water', 'active'], ['cao', 'active'])], 'calcium').routes).toHaveLength(1);
    expect(search([through, mixture(['water', 'active'], ['naoh', 'active'])], 'calcium').routes).toEqual([]);
  });
  it('is NOT CHECKED when one component has no formula, or none is listed', () => {
    const unknown = species('mystery', 'Mystery');
    expect(search([through, unknown as never, mixture(['naoh', 'active'], ['mystery', 'active'])], 'calcium').routes).toHaveLength(1);
    expect(search([through, mixture()], 'calcium').routes).toHaveLength(1);
  });
  it('a solvent component is no source', () => {
    expect(search([through, mixture(['naoh', 'active'], ['cao', 'solvent'])], 'calcium').routes).toEqual([]);
  });
});
