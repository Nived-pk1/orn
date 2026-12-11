/**
 * Step 9.5 A: a halogen in the target must come from the compound going in, or from a reagent of the variant used. Element sets are the chem
 * worker's answers (made up here); a source nobody can name is NOT CHECKED, never a refusal. Hand-made records.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_ROUTE_MAX_ROUTES, DEFAULT_TRAVERSAL_LIMITS, droppedWords, familyMakes, searchRoutes } from '@/core/graph';
import type { ChemFactsData } from '@/core/applicability';
import type { Reaction } from '@/core/schema';
import { chemClass, cl, contextOf, reaction, sp, species, stateOf } from '@/test-support/graph-state';

const alcohols = chemClass('alcohol', 'Alcohols', 'functional_group');
const halides = chemClass('halide', 'Haloalkanes', 'functional_group');
const ethanol = species('ethanol', 'Ethanol', { classes: ['alcohol'] });
const iodo = species('iodoethane', 'Iodoethane', { classes: ['halide'] });
const chloro = species('chloroethane', 'Chloroethane', { classes: ['halide'] });
const thionyl = species('thionyl', 'Thionyl chloride');
const hbr = species('hbr', 'Hydrogen bromide');
const mystery = species('mystery', 'Mystery reagent');

const withSocl2 = (extra: { ref: ReturnType<typeof sp>; role: 'reagent' | 'solvent' }[] = []) =>
  reaction({ slug: 'socl2', name: 'Thionyl chloride on alcohols', scope: 'generic', participants: [{ ref: cl('alcohol'), role: 'reactant' }, { ref: sp('thionyl'), role: 'reagent' }, ...extra], outcomes: [{ sel: 'major', products: [{ ref: cl('halide') }] }] });

const halogens: Record<string, string> = { spc_ethanol: '', spc_iodoethane: 'I', spc_chloroethane: 'Cl', spc_thionyl: 'Cl', spc_hbr: 'Br' };
const facts: ChemFactsData = { carbon: {}, matches: {}, elements: halogens };
const build = (...general: Reaction[]) => contextOf(stateOf(alcohols, halides, ethanol, iodo, chloro, thionyl, hbr, mystery, ...general));
const search = (general: Reaction, to: string, chemFacts: ChemFactsData = facts) =>
  searchRoutes(build(general), { target: sp(to), startFrom: [sp('ethanol')], maxSteps: 1, maxRoutes: DEFAULT_ROUTE_MAX_ROUTES, assumption: 'side_inputs_available', limits: DEFAULT_TRAVERSAL_LIMITS, chemFacts });

describe('the halogen of the product comes from the start or the reagents', () => {
  it('drops thionyl chloride to iodoethane, counts it and says why', () => {
    const result = search(withSocl2(), 'iodoethane');
    expect(result.routes).toEqual([]);
    expect(result.dropped?.element).toBe(1);
    expect(droppedWords(result.dropped).join(' ')).toContain('an element of the target cannot come from the reagents');
  });
  it('keeps thionyl chloride to chloroethane', () => {
    expect(search(withSocl2(), 'chloroethane').routes).toHaveLength(1);
  });
  it('a solvent is not a source', () => {
    expect(search(withSocl2([{ ref: sp('hbr'), role: 'solvent' }]), 'iodoethane').routes).toEqual([]);
  });
  it('a reagent with no known formula leaves it NOT CHECKED, never refused', () => {
    expect(search(withSocl2([{ ref: sp('mystery'), role: 'reagent' }]), 'iodoethane').routes).toHaveLength(1);
  });
  it('without an answer for the target, or none at all, nothing is refused', () => {
    expect(search(withSocl2(), 'iodoethane', { carbon: {}, matches: {} }).routes).toHaveLength(1);
  });
  it('only the reagents of the variant used count', () => {
    const base = reaction({
      slug: 'hx', name: 'HX on alcohols', scope: 'generic',
      participants: [{ ref: cl('alcohol'), role: 'reactant' }, { ref: sp('thionyl'), role: 'reagent' }, { ref: sp('hbr'), role: 'reagent' }],
      outcomes: [{ sel: 'major', products: [{ ref: cl('halide') }] }],
    });
    const [, chlorine, bromine] = base.participants;
    const variants = [
      { id: 'cvr_cl', label: 'chloride', parameters: base.conditionVariants[0]?.parameters ?? { solventCharacter: [], activation: [], other: [], parsedFields: [] }, participantIds: [chlorine?.id] },
      { id: 'cvr_br', label: 'bromide', parameters: base.conditionVariants[0]?.parameters ?? { solventCharacter: [], activation: [], other: [], parsedFields: [] }, participantIds: [bromine?.id] },
    ];
    const brOnly = { ...base, conditionVariants: variants, outcomes: base.outcomes.map((o) => ({ ...o, conditionVariantIds: ['cvr_br'] })) } as unknown as Reaction;
    const clOnly = { ...base, conditionVariants: variants, outcomes: base.outcomes.map((o) => ({ ...o, conditionVariantIds: ['cvr_cl'] })) } as unknown as Reaction;
    expect(search(brOnly, 'chloroethane').routes).toEqual([]);
    expect(search(clOnly, 'chloroethane').routes).toHaveLength(1);
  });
  it('refuses the family row of what a compound may make, in words', () => {
    const uses = familyMakes({ ...build(withSocl2()), chemFacts: { elementsOf: (id) => halogens[id] } }, sp('iodoethane'), [sp('ethanol')]);
    expect(uses.rows).toEqual([]);
    expect(uses.refused.map((row) => row.reason)).toEqual(['These reagents can’t supply the I in Iodoethane.']);
  });
});
