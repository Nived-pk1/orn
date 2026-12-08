/**
 * Step 9.3, design step 3: chemistry facts arrive WITH the query (the search runs in a worker). Structure limits, families by pattern under
 * the parent rule, and carbon-free reactants. Hand-made records; the answers are made up here, RDKit is not asked.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_ROUTE_MAX_ROUTES, DEFAULT_TRAVERSAL_LIMITS, searchRoutes, type ProjectionContext, type RouteQuery } from '@/core/graph';
import type { Reaction } from '@/core/schema';
import { chemClass, cl, contextOf, reaction, sp, species, stateOf } from '@/test-support/graph-state';
import { reactantVerdict } from '../../applicability';
import { verdictContextOf } from './applicability';
import { CLASS_LEVEL_MATCH_WARNING } from './moves';

const halides = chemClass('halide', 'Halides', 'functional_group');
const tertiary = chemClass('tert', 'Tertiary halides', 'structural_family', { parents: ['halide'] });
const nitriles = chemClass('nitrile', 'Nitriles', 'functional_group');
const acids = chemClass('acid', 'Acids', 'functional_group');
const pattern = <T>(record: T, smarts: string): T => ({ ...record, generic: { smarts } });
const halide = species('halide-a', 'Halide A', { classes: ['halide'] });
const stranger = species('acid-a', 'Acid A', { classes: ['acid'] });
const nitrile = species('nitrile-a', 'Nitrile A', { classes: ['nitrile'] });

const cyanide = reaction({ slug: 'cyanide', name: 'Cyanide', scope: 'generic', participants: [{ ref: cl('halide'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('nitrile') }] }] });
const participantId = cyanide.participants[0]?.id ?? '';
const limit = (when: unknown, over: Record<string, unknown> = {}) => ({ id: 'lim_one', participantId, when, effect: 'other_reaction', note: 'Elimination instead.', ...over });
const limited = (when: unknown, over: Record<string, unknown> = {}, complete = false): Reaction =>
  ({ ...cyanide, applicability: { ...(complete ? { complete: true } : {}), limits: [limit(when, over)] } }) as Reaction;

const build = (general: Reaction): ProjectionContext => contextOf(stateOf(halides, pattern(tertiary, '[T]'), nitriles, acids, halide, stranger, nitrile, general));
const queryOf = (over: Partial<RouteQuery> = {}): RouteQuery => ({ target: sp('nitrile-a'), startFrom: [sp('halide-a')], maxSteps: 1, maxRoutes: DEFAULT_ROUTE_MAX_ROUTES, assumption: 'side_inputs_available', limits: DEFAULT_TRAVERSAL_LIMITS, ...over });
const facts = (matches: Record<string, Record<string, boolean>>, carbon: Record<string, number> = {}) => ({ carbon, matches });
const verdictOf = (ctx: ProjectionContext, general: Reaction, speciesId: string, matches?: Record<string, Record<string, boolean>>) => {
  const answers = matches === undefined ? undefined : { smartsMatch: (smarts: string, id: string) => matches[smarts]?.[id] };
  return reactantVerdict(verdictContextOf(answers === undefined ? ctx : { ...ctx, chemFacts: answers }), general, participantId, speciesId).verdict;
};

describe('a structure limit answered by facts that come with the query', () => {
  const ctx = build(limited({ smarts: '[X]', match: 'present' }));
  it('excludes the compound it matches, and counts the route', () => {
    const result = searchRoutes(ctx, queryOf({ chemFacts: facts({ '[X]': { 'spc_halide-a': true } }) }));
    expect(result.routes).toEqual([]);
    expect(result.dropped?.excluded).toBe(1);
  });
  it('keeps the compound it does not match', () => {
    expect(searchRoutes(ctx, queryOf({ chemFacts: facts({ '[X]': { 'spc_halide-a': false } }) })).routes).toHaveLength(1);
  });
  it('without an answer is NOT CHECKED, never excluded', () => {
    const result = searchRoutes(ctx, queryOf({ chemFacts: facts({}) }));
    expect(result.routes[0]?.steps[0]?.warnings).toEqual([CLASS_LEVEL_MATCH_WARNING]);
  });
  it('with a condition warns and keeps the route', () => {
    const conditional = build(limited({ smarts: '[X]', match: 'present' }, { condition: 'in alcohol' }));
    const result = searchRoutes(conditional, queryOf({ chemFacts: facts({ '[X]': { 'spc_halide-a': true } }) }));
    expect(result.routes[0]?.steps[0]?.conditionalLimit?.effect).toBe('other_reaction');
  });
});

describe('a sub-family known by its pattern counts only when the parent family holds', () => {
  const general = limited({ classId: 'cls_tert' }, {}, true);
  const ctx = build(general);
  it('parent member that matches is in the sub-family', () => {
    expect(verdictOf(ctx, general, 'spc_halide-a', { '[T]': { 'spc_halide-a': true } })).toBe('excluded');
  });
  it('a compound outside the parent family is not, however it matches', () => {
    expect(verdictOf(ctx, general, 'spc_acid-a', { '[T]': { 'spc_acid-a': true } })).not.toBe('excluded');
  });
  it('parent member that does not match is not in it', () => {
    expect(verdictOf(ctx, general, 'spc_halide-a', { '[T]': { 'spc_halide-a': false } })).toBe('applies');
  });
  it('with no answer it is NOT CHECKED, even with `complete`', () => {
    expect(verdictOf(ctx, general, 'spc_halide-a')).toBe('not_checked');
  });
});

describe('a reactant with no carbon is carried only when the student chose it as the start', () => {
  const alkene = species('alkene-a', 'Alkene A');
  const gas = species('gas-a', 'Gas A');
  const alkane = species('alkane-a', 'Alkane A');
  const saturate = reaction({ slug: 'add', name: 'Addition', scope: 'specific', participants: [{ ref: sp('alkene-a'), role: 'reactant' }, { ref: sp('gas-a'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp('alkane-a') }] }] });
  const ctx = contextOf(stateOf(alkene, gas, alkane, saturate));
  const carbon = { 'spc_alkene-a': 2, 'spc_gas-a': 0, 'spc_alkane-a': 2 };
  const carried = (over: Partial<RouteQuery>) => searchRoutes(ctx, queryOf({ target: sp('alkane-a'), startFrom: undefined, ...over })).routes.map((route) => route.steps[0]?.carriedIn.id).sort();
  it('not carried when no start is chosen', () => {
    expect(carried({ chemFacts: facts({}, carbon) })).toEqual(['spc_alkene-a']);
  });
  it('not carried when another start is chosen', () => {
    expect(carried({ startFrom: [sp('alkene-a')], chemFacts: facts({}, carbon) })).toEqual(['spc_alkene-a']);
  });
  it('carried when it is the chosen start', () => {
    expect(carried({ startFrom: [sp('gas-a')], chemFacts: facts({}, carbon) })).toEqual(['spc_gas-a']);
  });
  it('an unknown count changes nothing', () => {
    expect(carried({ chemFacts: facts({}) })).toEqual(['spc_alkene-a', 'spc_gas-a']);
  });
});
