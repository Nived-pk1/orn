/** Step 9.2 A3, A4: broader-family moves leave the route list (counted), a stated card beats the inferred class move from the same start (counted), and an inferred step names the family it was matched through. */
import { describe, expect, it } from 'vitest';
import { DEFAULT_ROUTE_MAX_ROUTES, DEFAULT_TRAVERSAL_LIMITS, chosenStartOf, searchRoutes, type RouteQuery } from '@/core/graph';
import { chemClass, cl, contextOf, reaction, sp, species, stateOf } from '@/test-support/graph-state';
import { rxnId } from '@/test-support/demo/reaction-kit';

const query = (over: Partial<RouteQuery> & Pick<RouteQuery, 'target'>): RouteQuery => ({ maxSteps: 1, maxRoutes: DEFAULT_ROUTE_MAX_ROUTES, assumption: 'side_inputs_available', limits: DEFAULT_TRAVERSAL_LIMITS, ...over });

describe('A3: a reaction that makes a BROADER family than the one walked is not offered', () => {
  it('"alkenes give alcohols" is not a way to make primary alcohols; the count says so', () => {
    const alcohols = chemClass('alcohol', 'Alcohols', 'functional_group');
    const primary = chemClass('primary-alcohol', 'Primary alcohols', 'functional_group', { parents: ['alcohol'] });
    const alkenes = chemClass('alkene', 'Alkenes', 'functional_group');
    const hydration = reaction({ slug: 'hydration', name: 'Hydration', scope: 'generic', participants: [{ ref: cl('alkene'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
    const ctx = contextOf(stateOf(alcohols, primary, alkenes, hydration));
    const result = searchRoutes(ctx, query({ target: cl('primary-alcohol') }));
    expect(result.routes).toEqual([]);
    expect(result.dropped).toEqual({ broader: 1, stated: 0 });
  });
});

describe('A3: only moves the search could have offered are counted', () => {
  it('a broader-family move met only while looking one step beyond the last step is not counted', () => {
    const hydrocarbons = chemClass('hydrocarbon', 'Hydrocarbons', 'functional_group');
    const alkenes = chemClass('alkene', 'Alkenes', 'functional_group', { parents: ['hydrocarbon'] });
    const alcohols = chemClass('alcohol', 'Alcohols', 'functional_group');
    const ethanol = species('ethanol', 'Ethanol', { classes: ['alcohol'] });
    const hydration = reaction({ slug: 'hydration', name: 'Hydration', scope: 'generic', participants: [{ ref: cl('alkene'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
    const cracking = reaction({ slug: 'cracking', name: 'Cracking', scope: 'generic', participants: [{ ref: cl('hydrocarbon'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('hydrocarbon') }] }] });
    const ctx = contextOf(stateOf(hydrocarbons, alkenes, alcohols, ethanol, hydration, cracking));
    // one step: "Hydrocarbons -> Hydrocarbons" would only be met while asking whether a longer route exists from Alkenes
    const result = searchRoutes(ctx, query({ target: sp('ethanol') }));
    expect(result.routes.map((r) => r.steps.map((s) => s.reactionId))).toEqual([['rxn_hydration']]);
    expect(result.dropped?.broader).toBe(0);
  });
});

describe('A4: stated beats inferred for the same start', () => {
  const build = (withStated: boolean) => {
    const alkenes = chemClass('alkene', 'Alkenes', 'functional_group');
    const alcohols = chemClass('alcohol', 'Alcohols', 'functional_group');
    const ethene = species('ethene', 'Ethene', { classes: ['alkene'] });
    const ethanol = species('ethanol', 'Ethanol', { classes: ['alcohol'] });
    const general = reaction({ slug: 'hydration', name: 'Hydration of alkenes', scope: 'generic', participants: [{ ref: cl('alkene'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
    const stated = { ...reaction({ slug: 'ethene-hydration', name: 'Ethene to ethanol', scope: 'specific', participants: [{ ref: sp('ethene'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp('ethanol') }] }] }), instanceOfId: rxnId('hydration') };
    return contextOf(stateOf(alkenes, alcohols, ethene, ethanol, general, ...(withStated ? [stated] : [])));
  };

  it('with a stated card from ethene, the inferred class move from ethene is dropped and counted', () => {
    const result = searchRoutes(build(true), query({ target: sp('ethanol'), startFrom: [sp('ethene')] }));
    expect(result.routes.map((r) => r.steps.map((s) => s.reactionId))).toEqual([['rxn_ethene-hydration']]);
    expect(result.dropped?.stated).toBe(1);
  });

  it('without a stated card the inferred move stays, marked, and names the family it went through', () => {
    const result = searchRoutes(build(false), query({ target: sp('ethanol'), startFrom: [sp('ethene')] }));
    const step = result.routes[0]?.steps[0];
    expect(step?.reactionId).toBe('rxn_hydration');
    expect(step?.warnings.length).toBeGreaterThan(0);
    expect(step?.matchedThrough).toEqual({ kind: 'class', id: 'cls_alcohol' });
    expect(result.dropped?.stated).toBe(0);
  });
});

describe('9.2 polish b: the compound the student chose is the start of the route', () => {
  const alkenes = chemClass('alkene', 'Alkenes', 'functional_group');
  const propene = species('propene', 'Propene', { classes: ['alkene'] });
  const ctx = contextOf(stateOf(alkenes, propene));
  it('a class reactant completed from a chosen member is headed by the member', () => {
    expect(chosenStartOf(ctx, cl('alkene'), [sp('propene')])).toEqual(sp('propene'));
  });
  it('otherwise it is the reactant itself', () => {
    expect(chosenStartOf(ctx, cl('alkene'), undefined)).toEqual(cl('alkene'));
    expect(chosenStartOf(ctx, sp('propene'), [cl('alkene')])).toEqual(sp('propene'));
  });
});

describe('9.2 polish c, d: outcome rows that give the same step are one way, and cost one node', () => {
  const alkenes = chemClass('alkene', 'Alkenes', 'functional_group');
  const halides = chemClass('halide', 'Haloalkanes', 'functional_group');
  const propene = species('propene', 'Propene', { classes: ['alkene'] });
  const build = (rows: number) => {
    const elimination = reaction({ slug: 'elimination', name: 'Elimination', scope: 'generic', participants: [{ ref: cl('halide'), role: 'reactant' }], outcomes: Array.from({ length: rows }, (_, i) => ({ sel: i === rows - 1 ? ('major' as const) : ('minor' as const), products: [{ ref: sp('propene') }] })) });
    return contextOf(stateOf(alkenes, halides, propene, elimination));
  };
  it('two outcome rows: one route, using the major row; the same nodes as one row', () => {
    const one = searchRoutes(build(1), query({ target: sp('propene') }));
    const two = searchRoutes(build(2), query({ target: sp('propene') }));
    expect(two.routes).toHaveLength(1);
    expect(two.routes[0]?.steps[0]?.outcomeId).toBe(build(2).state.records.reaction[rxnId('elimination')]?.outcomes[1]?.id);
    expect(two.explored).toBe(one.explored);
  });
  it('left-out moves cost no node of the budget', () => {
    const hydrocarbons = chemClass('hydrocarbon', 'Hydrocarbons', 'functional_group');
    const sub = chemClass('alkene', 'Alkenes', 'functional_group', { parents: ['hydrocarbon'] });
    const broad = reaction({ slug: 'cracking', name: 'Cracking', scope: 'generic', participants: [{ ref: cl('halide'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('hydrocarbon') }] }] });
    const result = searchRoutes(contextOf(stateOf(hydrocarbons, sub, halides, broad)), query({ target: cl('alkene'), limits: { ...DEFAULT_TRAVERSAL_LIMITS, maxNodes: 1, maxEdges: 1 } }));
    expect(result.dropped?.broader).toBe(1);
    expect(result.truncation).toBeNull();
  });
});
