/** Step 9.3: the reactant and product verdicts in route search (design addendum 2026-12-07). Hand-made records; no real names are read. */
import { describe, expect, it } from 'vitest';
import { DEFAULT_ROUTE_MAX_ROUTES, DEFAULT_TRAVERSAL_LIMITS, searchRoutes, type ProjectionContext } from '@/core/graph';
import { ReactionSchema, type Reaction } from '@/core/schema';
import { chemClass, cl, contextOf, reaction, sp, species, stateOf } from '@/test-support/graph-state';
import { rxnId } from '@/test-support/demo/reaction-kit';
import { productVerdict, reactantVerdict } from '../../applicability';
import { PRODUCT_NOT_CHECKED_WARNING, verdictContextOf } from './applicability';
import { CLASS_LEVEL_MATCH_WARNING } from './moves';

const alkenes = chemClass('alkene', 'Alkenes', 'functional_group');
const branched = chemClass('branched', 'Branched alkenes', 'functional_group', { parents: ['alkene'] });
const alcohols = chemClass('alcohol', 'Alcohols', 'functional_group');
const propene = species('propene', 'Propene', { classes: ['alkene'] });
const butene = species('methylpropene', '2-Methylpropene', { classes: ['branched'] });
const propanol = species('propan-1-ol', 'Propan-1-ol', { classes: ['alcohol'] });

const hydration = reaction({ slug: 'hydration', name: 'Acid hydration', scope: 'generic', participants: [{ ref: cl('alkene'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
const participantId = hydration.participants[0]?.id ?? '';
const productId = hydration.outcomes[0]?.products[0]?.id ?? '';
const limit = (over: Record<string, unknown> = {}) => ({ id: 'lim_one', participantId, when: { classId: 'cls_branched' }, effect: 'no_reaction', note: 'Too crowded.', ...over });
const withData = (over: Record<string, unknown>): Reaction => ({ ...hydration, ...over }) as Reaction;

const example = (productSlug: string) => ({
  ...reaction({ slug: 'example', name: 'Named example', scope: 'specific', participants: [{ ref: sp('propene'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp(productSlug) }] }] }),
  instanceOfId: rxnId('hydration'),
});

const build = (general: Reaction, ...more: Reaction[]): ProjectionContext => contextOf(stateOf(alkenes, branched, alcohols, propene, butene, propanol, general, ...more));
const search = (ctx: ProjectionContext, from: string) =>
  searchRoutes(ctx, { target: sp('propan-1-ol'), startFrom: [sp(from)], maxSteps: 1, maxRoutes: DEFAULT_ROUTE_MAX_ROUTES, assumption: 'side_inputs_available', limits: DEFAULT_TRAVERSAL_LIMITS });
const warningsOf = (ctx: ProjectionContext) => search(ctx, 'propene').routes[0]?.steps[0]?.warnings;

describe('two verdicts, not one', () => {
  it('propene and acid hydration to propan-1-ol stays NOT fully checked even with `complete`', () => {
    const ctx = build(withData({ applicability: { complete: true, limits: [limit()] } }));
    expect(reactantVerdict(verdictContextOf(ctx), ctx.state.records.reaction[hydration.id] as Reaction, participantId, 'spc_propene').verdict).toBe('applies');
    expect(warningsOf(ctx)).toEqual([PRODUCT_NOT_CHECKED_WARNING]);
  });
  it('without any statement it is the 9.2 class-level warning', () => {
    expect(warningsOf(build(hydration))).toEqual([CLASS_LEVEL_MATCH_WARNING]);
  });
});

describe('a limit that matches', () => {
  it('removes the route and counts it', () => {
    const result = search(build(withData({ applicability: { limits: [limit()] } })), 'methylpropene');
    expect(result.routes).toEqual([]);
    expect(result.dropped?.excluded).toBe(1);
  });
  it('with a condition it keeps the route, never as checked', () => {
    const result = search(build(withData({ applicability: { complete: true, limits: [limit({ condition: 'at room temperature' })] } })), 'methylpropene');
    expect(result.routes[0]?.steps[0]?.warnings).toEqual([CLASS_LEVEL_MATCH_WARNING]);
  });
  it('a structure condition nobody answered is NOT CHECKED, even with `complete`', () => {
    const ctx = build(withData({ applicability: { complete: true, limits: [limit({ when: { smarts: '[#6]', match: 'present' } })] } }));
    expect(warningsOf(ctx)).toEqual([CLASS_LEVEL_MATCH_WARNING]);
  });
});

describe('carbon change', () => {
  const carbonOf = (id: string): number | undefined => (id === 'spc_propene' || id === 'spc_propan-1-ol' ? 3 : 4);
  const plusOne = withData({ carbonChange: [{ reactantParticipantId: participantId, productId, delta: 1 }] });
  it('a number that cannot fit refuses the route', () => {
    const result = search({ ...build(plusOne), chemFacts: { carbonOf } }, 'propene');
    expect(result.routes).toEqual([]);
    expect(result.dropped?.carbon).toBe(1);
  });
  it('refuses only when EVERY way of giving the target states a number that cannot fit', () => {
    const twoWays = reaction({ slug: 'hydration', name: 'Acid hydration', scope: 'generic', participants: [{ ref: cl('alkene'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }, { sel: 'minor', products: [{ ref: cl('alcohol') }] }] });
    const delta = (outcome: number, value: number) => ({ reactantParticipantId: twoWays.participants[0]?.id, productId: twoWays.outcomes[outcome]?.products[0]?.id, delta: value });
    const verdict = (carbonChange: unknown[]) => {
      const general = { ...twoWays, carbonChange } as unknown as Reaction;
      return productVerdict({ ...verdictContextOf(build(general)), facts: { carbonOf } }, general, general.participants[0]?.id ?? '', 'spc_propene', 'spc_propan-1-ol');
    };
    expect(verdict([delta(0, 1), delta(1, 0)])).toBe('not_checked'); // one way fits
    expect(verdict([delta(0, 1)])).toBe('not_checked'); // one way states nothing
    expect(verdict([delta(0, 1), delta(1, 2)])).toBe('refused'); // none fits
  });
  it('without carbon counts, or with "unknown", nothing is refused', () => {
    expect(search(build(plusOne), 'propene').routes).toHaveLength(1);
    const unknown = withData({ carbonChange: [{ reactantParticipantId: participantId, productId, delta: 'unknown' }] });
    expect(search({ ...build(unknown), chemFacts: { carbonOf } }, 'propene').routes).toHaveLength(1);
  });
});

describe('the schema', () => {
  it('accepts limits on a general reaction and refuses them on a specific one', () => {
    const data = { applicability: { limits: [limit()] } };
    expect(ReactionSchema.safeParse(withData(data)).success).toBe(true);
    expect(ReactionSchema.safeParse(withData({ ...data, scope: 'specific' })).success).toBe(false);
  });
  it('holds at most 32 limits', () => {
    const limits = Array.from({ length: 33 }, (_, i) => limit({ id: `lim_n${i}` }));
    expect(ReactionSchema.safeParse(withData({ applicability: { limits } })).success).toBe(false);
  });
});

describe('a named example states the product', () => {
  it('a stated card from the same start to the same target keeps only the stated route', () => {
    const ctx = build(withData({}), example('propan-1-ol'));
    expect(search(ctx, 'propene').routes.map((r) => r.steps[0]?.reactionId)).toEqual(['rxn_example']);
  });
});
