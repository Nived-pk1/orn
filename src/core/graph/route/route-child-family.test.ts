/** Step 9.11: a family searched for also finds the cards listed under the families below it. Hand-made records. */
import { describe, expect, it } from 'vitest';
import { DEFAULT_ROUTE_MAX_ROUTES, DEFAULT_TRAVERSAL_LIMITS, searchRoutes } from '@/core/graph';
import { chemClass, cl, contextOf, reaction, sp, species, stateOf } from '@/test-support/graph-state';
import { routeStepWords } from '../answer/route-words';
import { backwardMovesInto, CHILD_FAMILY_WARNING } from './moves';
import { stepWarningWords } from './words';

const arenes = chemClass('arenes', 'Arenes', 'compound_class');
const biaryls = chemClass('biaryls', 'Biaryls', 'compound_class', { parents: ['arenes'] });
const terphenyls = chemClass('terphenyls', 'Terphenyls', 'compound_class', { parents: ['biaryls'] });
const start = species('start', 'Start');
const benzene = species('benzene', 'Benzene', { classes: ['arenes'] });

const making = (slug: string, product: ReturnType<typeof cl> | ReturnType<typeof sp>) =>
  reaction({ slug, name: slug, scope: 'specific', participants: [{ ref: sp('start'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: product }] }] });
// the slugs sort the child cards BEFORE the family's own, so ID order alone would put them first
const own = making('z-own', cl('arenes'));
const child = making('a-child', cl('biaryls'));
const grandchild = making('b-grandchild', cl('terphenyls'));
const toSpecies = making('c-species', sp('benzene'));

const ctx = contextOf(stateOf(arenes, biaryls, terphenyls, start, benzene, own, child, grandchild, toSpecies));
const search = (target: ReturnType<typeof cl> | ReturnType<typeof sp>, maxRoutes = DEFAULT_ROUTE_MAX_ROUTES) =>
  searchRoutes(ctx, { target, maxSteps: 1, maxRoutes, assumption: 'side_inputs_available', limits: DEFAULT_TRAVERSAL_LIMITS }).routes;
const idsOf = (routes: ReturnType<typeof search>) => routes.map((r) => r.steps[0]?.reactionId);

describe('a family searched for', () => {
  it('finds the family’s own card first, then the child’s and the grandchild’s', () => {
    expect(idsOf(search(cl('arenes')))).toEqual([own.id, child.id, grandchild.id]);
    expect(idsOf(search(cl('arenes'), 1))).toEqual([own.id]);
  });
  it('says which family a child card makes, and nothing on its own card', () => {
    const [first, second, third] = search(cl('arenes'));
    expect(first?.steps[0]?.warnings).toEqual([]);
    const words = (route: typeof second) => routeStepWords(ctx, route?.steps[0] as never);
    expect(words(second)).toEqual(['Makes Biaryls, a kind of Arenes.']);
    expect(words(third)).toEqual(['Makes Terphenyls, a kind of Arenes.']);
    expect(stepWarningWords(CHILD_FAMILY_WARNING, { madeFamily: 'Biaryls', product: 'Arenes' })).toBe('Makes Biaryls, a kind of Arenes.');
  });
  it('is not a broader or an inferred match', () => {
    const moves = backwardMovesInto(ctx, cl('arenes'), new Set(), true);
    expect(moves.every((m) => !m.broader && !m.inferred)).toBe(true);
  });
  it('lists a card once when it makes the family and a child of it', () => {
    const both = reaction({ slug: 'both', name: 'both', scope: 'specific', participants: [{ ref: sp('start'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('arenes') }, { ref: cl('biaryls') }] }] });
    const moves = backwardMovesInto(contextOf(stateOf(arenes, biaryls, start, both)), cl('arenes'), new Set(), true);
    expect(moves.map((m) => m.warnings)).toEqual([[]]);
  });
});

describe('everything else is unchanged', () => {
  it('a species target finds its own card and its family’s, and no child family’s', () => {
    expect(idsOf(search(sp('benzene')))).toEqual([toSpecies.id, own.id]);
  });
  it('a class deeper in a path does not walk down', () => {
    expect(backwardMovesInto(ctx, cl('arenes'), new Set()).map((m) => m.reaction.id)).toEqual([own.id]);
    const further = reaction({ slug: 'further', name: 'further', scope: 'specific', participants: [{ ref: cl('arenes'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp('benzene') }] }] });
    const routes = searchRoutes(contextOf(stateOf(arenes, biaryls, start, benzene, child, further)), { target: sp('benzene'), maxSteps: 3, maxRoutes: 10, assumption: 'side_inputs_available', limits: DEFAULT_TRAVERSAL_LIMITS }).routes;
    expect(routes.map((r) => r.steps.map((s) => s.reactionId))).toEqual([[further.id]]);
  });
});
