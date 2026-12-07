/**
 * Step 9.3c section 4: "the data says otherwise". When the reaction itself, or a named example of it, takes THIS compound and gives something
 * else, the general route to the target is removed and counted. A target given only as a minor product keeps the route with a warning.
 * Hand-made records; no real names are read.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_ROUTE_MAX_ROUTES, DEFAULT_TRAVERSAL_LIMITS, searchRoutes, type ProjectionContext } from '@/core/graph';
import type { Reaction } from '@/core/schema';
import { chemClass, cl, contextOf, reaction, sp, species, stateOf } from '@/test-support/graph-state';
import { rxnId } from '@/test-support/demo/reaction-kit';
import { productVerdict } from '../../applicability';
import { MINOR_PRODUCT_WARNING, verdictContextOf } from './applicability';

const alkenes = chemClass('alkene', 'Alkenes', 'functional_group');
const alcohols = chemClass('alcohol', 'Alcohols', 'functional_group');
const acids = chemClass('acid', 'Acids', 'functional_group');
const esters = chemClass('ester', 'Esters', 'functional_group');
const propene = species('propene', 'Propene', { classes: ['alkene'] });
const butene = species('methylpropene', '2-Methylpropene', { classes: ['alkene'] });
const one = species('propan-1-ol', 'Propan-1-ol', { classes: ['alcohol'] });
const two = species('propan-2-ol', 'Propan-2-ol', { classes: ['alcohol'] });

const hydration = reaction({ slug: 'hydration', name: 'Acid hydration', scope: 'generic', participants: [{ ref: cl('alkene'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });

type Sel = 'major' | 'minor';
const example = (slug: string, from: string, to: string, over: { sel?: Sel; role?: 'main' | 'byproduct' } = {}): Reaction => ({
  ...reaction({
    slug,
    name: slug,
    scope: 'specific',
    participants: [{ ref: sp(from), role: 'reactant' }],
    outcomes: [{ sel: over.sel ?? 'major', products: [{ ref: sp(to), role: over.role ?? 'main' }] }],
  }),
  instanceOfId: rxnId('hydration'),
});

const build = (...reactions: Reaction[]): ProjectionContext => contextOf(stateOf(alkenes, alcohols, propene, butene, one, two, hydration, ...reactions));
const search = (ctx: ProjectionContext) =>
  searchRoutes(ctx, { target: sp('propan-1-ol'), startFrom: [sp('propene')], maxSteps: 1, maxRoutes: DEFAULT_ROUTE_MAX_ROUTES, assumption: 'side_inputs_available', limits: DEFAULT_TRAVERSAL_LIMITS });
const verdictOf = (ctx: ProjectionContext) => productVerdict(verdictContextOf(ctx), hydration, hydration.participants[0]?.id ?? '', 'spc_propene', 'spc_propan-1-ol');
const stepsOf = (ctx: ProjectionContext) => search(ctx).routes.map((route) => ({ id: route.steps[0]?.reactionId, warnings: route.steps[0]?.warnings }));

describe('the data says otherwise', () => {
  it('(a) the only example from this start gives another compound: the general route is removed and counted', () => {
    const ctx = build(example('markovnikov', 'propene', 'propan-2-ol'));
    expect(verdictOf(ctx)).toBe('other');
    const result = search(ctx);
    expect(result.routes).toEqual([]);
    expect(result.dropped?.statedOther).toBe(1);
  });

  it('(b) one example to propan-2-ol and another to propan-1-ol: stated, nothing counted as other', () => {
    const ctx = build(example('markovnikov', 'propene', 'propan-2-ol'), example('peroxide', 'propene', 'propan-1-ol'));
    expect(verdictOf(ctx)).toBe('stated');
    expect(search(ctx).dropped?.statedOther).toBeUndefined();
    expect(stepsOf(ctx)).toEqual([{ id: 'rxn_peroxide', warnings: [] }]);
  });

  it('(c) a minor outcome: kept, with the minor-product warning', () => {
    const ctx = build(example('markovnikov', 'propene', 'propan-2-ol'), example('trace', 'propene', 'propan-1-ol', { sel: 'minor' }));
    expect(verdictOf(ctx)).toBe('minor');
    expect(stepsOf(ctx)).toEqual([{ id: 'rxn_trace', warnings: [MINOR_PRODUCT_WARNING] }]);
  });

  it('(c) a product that is not a main product: the general route is kept, with the minor-product warning', () => {
    const ctx = build(example('side', 'propene', 'propan-1-ol', { role: 'byproduct' }));
    expect(verdictOf(ctx)).toBe('minor');
    const steps = stepsOf(ctx);
    expect(steps.map((s) => s.id)).toEqual([hydration.id]);
    expect(steps[0]?.warnings).toContain(MINOR_PRODUCT_WARNING);
  });

  it('(d) an example from a different start changes nothing for this one', () => {
    const ctx = build(example('other-start', 'methylpropene', 'propan-2-ol'));
    expect(verdictOf(ctx)).toBe('not_checked');
    const result = search(ctx);
    expect(result.routes.map((r) => r.steps[0]?.reactionId)).toEqual([hydration.id]);
    expect(result.dropped?.statedOther).toBeUndefined();
  });

  it('alternative reagents: an example made with one of them says nothing about what the others give', () => {
    const general = reaction({ slug: 'halogenation', name: 'Halogenation', scope: 'generic', participants: [{ ref: cl('alkene'), role: 'reactant' }, { ref: sp('bromine'), role: 'reagent' }, { ref: sp('chlorine'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
    const withReagents = (slug: string, ...reagents: string[]) => ({
      ...reaction({ slug, name: slug, scope: 'specific', participants: [{ ref: sp('propene'), role: 'reactant' }, ...reagents.map((one) => ({ ref: sp(one), role: 'reagent' as const }))], outcomes: [{ sel: 'major', products: [{ ref: sp('propan-2-ol') }] }] }),
      instanceOfId: rxnId('halogenation'),
    });
    const verdict = (example: Reaction) => {
      const ctx = contextOf(stateOf(alkenes, alcohols, propene, one, two, species('bromine', 'Bromine'), species('chlorine', 'Chlorine'), general, example));
      return productVerdict(verdictContextOf(ctx), general, general.participants[0]?.id ?? '', 'spc_propene', 'spc_propan-1-ol');
    };
    expect(verdict(withReagents('bromo', 'bromine'))).toBe('not_checked');
    expect(verdict(withReagents('both', 'bromine', 'chlorine'))).toBe('other'); // it used everything the reaction lists
  });

  it('a second family reactant: an example with one partner says nothing about another partner', () => {
    const ester = reaction({ slug: 'ester', name: 'Esterification', scope: 'generic', participants: [{ ref: cl('acid'), role: 'reactant' }, { ref: cl('alcohol'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('ester') }] }] });
    const ethyl = {
      ...reaction({ slug: 'ethyl', name: 'Ethyl ester', scope: 'specific', participants: [{ ref: sp('ethanoic'), role: 'reactant' }, { ref: sp('ethanol'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp('ethyl-ethanoate') }] }] }),
      instanceOfId: rxnId('ester'),
    };
    const ctx = contextOf(
      stateOf(acids, alcohols, esters, species('ethanoic', 'Ethanoic acid', { classes: ['acid'] }), species('ethanol', 'Ethanol', { classes: ['alcohol'] }), species('ethyl-ethanoate', 'Ethyl ethanoate', { classes: ['ester'] }), species('methyl-ethanoate', 'Methyl ethanoate', { classes: ['ester'] }), ester, ethyl),
    );
    expect(productVerdict(verdictContextOf(ctx), ester, ester.participants[0]?.id ?? '', 'spc_ethanoic', 'spc_methyl-ethanoate')).toBe('not_checked');
  });
});
