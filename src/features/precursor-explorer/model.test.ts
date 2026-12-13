/**
 * The Precursors view's bookkeeping (step 7.2a D3, D4, D5, D6), pure: the engine query from the choices, the words of a found route and of a
 * stored one, and dropping saved choices that name nothing any more.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_ROUTE_LIMITS, DEFAULT_ROUTE_MAX_STEPS, DEFAULT_TRAVERSAL_LIMITS, searchRoutes } from '@/core/graph';
import { DEFAULT_PRECURSOR_STEPS } from '@/ui/state';
import { demoState } from '@/test-support/app-boot-kit';
import { chemClass, cl, contextOf, reaction, sp, species, stateOf } from '@/test-support/graph-state';
import { outsideReactionIds, pruneChoices, queryOf, routeViewOf, savedRoutesFor } from './model';

const ctx = contextOf(demoState());
const choices = { target: { kind: 'species', id: 'spc_propan-2-ol' }, startFrom: [{ kind: 'species', id: 'spc_ethanol' }], maxSteps: 3, onlyListed: false, onlyInScope: false } as const;

describe('queryOf', () => {
  it('the view\'s default steps are the engine\'s default', () => {
    expect(DEFAULT_PRECURSOR_STEPS).toBe(DEFAULT_ROUTE_MAX_STEPS);
  });
  it('is the choices as the engine asks: target, steps, start-from, the route search\'s limits', () => {
    const query = queryOf(choices, []);
    expect(query).toMatchObject({ target: choices.target, startFrom: choices.startFrom, maxSteps: 3, assumption: 'side_inputs_available', limits: DEFAULT_ROUTE_LIMITS });
    expect(query.excludeReactionIds).toBeUndefined();
  });
  it('"only the listed" is the engine\'s only_listed_inputs, and only with a start-from', () => {
    expect(queryOf({ ...choices, onlyListed: true }, []).assumption).toBe('only_listed_inputs');
    expect(queryOf({ ...choices, startFrom: [], onlyListed: true }, []).assumption).toBe('side_inputs_available');
    expect(queryOf({ ...choices, startFrom: [] }, []).startFrom).toBeUndefined();
  });
  it('outside reactions are excluded through the engine when "only <exam version>" is on', () => {
    expect(queryOf({ ...choices, onlyInScope: true }, ['rxn_a', 'rxn_b']).excludeReactionIds).toEqual(['rxn_a', 'rxn_b']);
    expect(queryOf(choices, ['rxn_a']).excludeReactionIds).toBeUndefined();
  });
});

describe('the same search gives the same answer (step 9.10, item 1)', () => {
  /** A clock that moves `step` ms every time it is read: a slow machine, the same every run. */
  const clockOf = (step: number): (() => number) => {
    let at = 0;
    return () => (at += step);
  };
  const answer = (step: number) => searchRoutes(ctx, queryOf({ ...choices, startFrom: [] }, []), { now: clockOf(step) });

  it('a slow machine gets the same routes as a fast one: the node budget decides, not the clock', () => {
    const fast = answer(0);
    expect(fast.routes.length).toBeGreaterThan(0);
    expect(answer(20)).toEqual(fast);
  });
  it('the time cap stays as a safety stop, and it is said', () => {
    expect(answer(60_000).truncation?.reason).toBe('time_budget');
  });
});

describe('outsideReactionIds', () => {
  it('the reactions the scope calls outside, in ID order', () => {
    const ids = Object.keys(ctx.state.records.reaction).sort();
    expect(outsideReactionIds(ctx.state, (ref) => (ref.id === ids[2] || ref.id === ids[0] ? 'outside' : 'official'))).toEqual([ids[0], ids[2]]);
    expect(outsideReactionIds(ctx.state, undefined)).toEqual([]);
  });
});

describe('pruneChoices', () => {
  it('drops a target and starting materials that name nothing, and says so', () => {
    const result = pruneChoices({ ...choices, target: { kind: 'species', id: 'spc_gone' }, startFrom: [{ kind: 'species', id: 'spc_ethanol' }, { kind: 'class', id: 'cls_gone' }] }, ctx.state);
    expect(result.dropped).toBe(true);
    expect(result.choices.target).toBeNull();
    expect(result.choices.startFrom).toEqual([{ kind: 'species', id: 'spc_ethanol' }]);
  });
  it('whole choices are kept and not dropped', () => {
    expect(pruneChoices(choices, ctx.state)).toEqual({ dropped: false, choices });
  });
});

describe('routeViewOf (a found route)', () => {
  const found = searchRoutes(ctx, { ...queryOf(choices, []), maxRoutes: 10, limits: DEFAULT_TRAVERSAL_LIMITS });
  it('says "n steps from <first substance>" and numbers the steps with names and the arrow text', () => {
    const route = routeViewOf(found.routes[0] as never, ctx);
    expect(route.heading).toBe('2 steps from Ethanol');
    expect(route.steps.map((s) => `${s.n}. ${s.from} → ${s.to}`)).toEqual(['1. Ethanol → Ethanal', '2. Ethanal → Propan-2-ol']);
    expect(route.steps[0]?.reactionName).toMatch(/ethanol/i);
    expect(route.steps.every((s) => s.warnings.length === 0)).toBe(true);
    expect(route.steps[0]?.arrow.length).toBeGreaterThan(0);
  });
  it('a class-level match carries its plain words, never the engine\'s text', () => {
    const flagged = { ...(found.routes[0] as object), steps: (found.routes[0]?.steps ?? []).map((s) => ({ ...s, warnings: ['class-level match, verify substrate scope'] })) };
    const route = routeViewOf(flagged as never, ctx);
    expect(route.steps[0]?.warnings).toEqual(['General reaction for a whole family. Not checked for Ethanol: which product forms from it is not checked.']); // step 9.2 polish a (no family on this hand-made step)
  });
});

describe('savedRoutesFor (stored routes that end at the target)', () => {
  it('lists the demo\'s curated route for phenol, name first, steps in order, nothing else', () => {
    const routes = savedRoutesFor({ kind: 'species', id: 'spc_phenol' }, ctx);
    expect(routes.map((r) => r.name)).toEqual(['Aniline → phenol']);
    expect(routes[0]?.steps.map((s) => s.n)).toEqual([1, 2]);
    expect(routes[0]?.heading).toBe('2 steps');
  });
  it('a target no stored route ends at has none', () => {
    expect(savedRoutesFor({ kind: 'species', id: 'spc_ethanol' }, ctx)).toEqual([]);
  });
});

describe('"Continue from here" (step C6)', () => {
  const link = (slug: string, from: string, to: string) =>
    reaction({ slug, name: slug, scope: 'specific', participants: [{ ref: sp(from), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp(to) }] }] });
  /** src -> s0 -> s1 -> s2 -> s3 -> s4 -> s5: six levels back from s5. */
  const chain = (withSource: boolean) => {
    const names = ['src', 's0', 's1', 's2', 's3', 's4', 's5'];
    const records = names.slice(withSource ? 0 : 1).map((n) => species(n, n));
    const links = names.slice(withSource ? 0 : 1, -1).map((n) => link(`l-${n}`, n, names[names.indexOf(n) + 1] as string));
    return contextOf(stateOf(...records, ...links));
  };
  const routeOf = (ctx: ReturnType<typeof chain>, maxSteps: number) =>
    routeViewOf(searchRoutes(ctx, { target: sp('s5'), maxSteps, maxRoutes: 10, assumption: 'side_inputs_available', limits: DEFAULT_TRAVERSAL_LIMITS }).routes.at(-1) as never, ctx);
  it('the first step of a 5-step route whose starting compound has its own makers offers Continue from here, with that compound', () => {
    const view = routeOf(chain(true), 5);
    expect(view.steps).toHaveLength(5);
    expect(view.steps[0]?.continueFrom).toEqual({ kind: 'species', id: 'spc_s0' });
    expect(view.steps.slice(1).every((s) => s.continueFrom === undefined)).toBe(true);
  });
  it('no offer when the starting compound has no makers, or the route is shorter than 5 steps', () => {
    expect(routeOf(chain(false), 5).steps[0]?.continueFrom).toBeUndefined();
    expect(routeOf(chain(true), 4).steps[0]?.continueFrom).toBeUndefined();
  });
});


describe('step 9.2: what a step carries (A1, A2, A5)', () => {
  const halo = chemClass('haloalkane', 'Haloalkanes', 'functional_group');
  const alkenes = chemClass('alkene', 'Alkenes', 'functional_group');
  const alcohols = chemClass('alcohol', 'Alcohols', 'functional_group');
  const bromide = species('bromopropane', '1-Bromopropane', { classes: ['haloalkane'] });
  const propene = species('propene', 'Propene', { classes: ['alkene'] });
  const propanol = species('propanol', 'Propan-1-ol', { classes: ['alcohol'] });
  // one reaction, two reagents decided by the condition: aqueous KOH gives the alcohol, alcoholic KOH the alkene
  const koh = reaction({
    slug: 'koh', name: 'Haloalkane with KOH', scope: 'specific', limitations: 'Tertiary halides eliminate.',
    participants: [{ ref: sp('bromopropane'), role: 'reactant' }, { ref: sp('aq-koh'), role: 'reagent' }, { ref: sp('alc-koh'), role: 'reagent' }],
    variants: [{ label: 'Aqueous', members: [1] }, { label: 'Alcoholic', members: [2] }],
    outcomes: [{ sel: 'major', variants: [0], products: [{ ref: sp('propanol') }] }, { sel: 'major', variants: [1], products: [{ ref: sp('propene') }] }],
  });
  const kctx = contextOf(stateOf(halo, alkenes, alcohols, bromide, propene, propanol, species('aq-koh', 'Aqueous KOH'), species('alc-koh', 'Alcoholic KOH'), koh));
  const routeTo = (target: string) => searchRoutes(kctx, { target: sp(target), maxSteps: 1, maxRoutes: 5, assumption: 'side_inputs_available', limits: DEFAULT_TRAVERSAL_LIMITS, startFrom: [sp('bromopropane')] }).routes[0];

  it('the step carries the reaction\'s limitations in plain words', () => {
    const view = routeViewOf(routeTo('propene') as never, kctx);
    expect(view.steps[0]?.limitations).toBe('Tertiary halides eliminate.');
  });
  it('the step to the alkene shows the alcoholic variant, the step to the alcohol the aqueous one, never the other (A5)', () => {
    const toAlkene = routeViewOf(routeTo('propene') as never, kctx).steps[0];
    const toAlcohol = routeViewOf(routeTo('propanol') as never, kctx).steps[0];
    expect(toAlkene?.arrow).toContain('Alcoholic KOH');
    expect(toAlkene?.arrow).not.toContain('Aqueous KOH');
    expect(toAlcohol?.arrow).toContain('Aqueous KOH');
    expect(toAlcohol?.arrow).not.toContain('Alcoholic KOH');
  });
  it('a class-level step names the family in its words (A2)', () => {
    const general = reaction({ slug: 'gen', name: 'Alkene hydration', scope: 'generic', participants: [{ ref: cl('alkene'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
    const gctx = contextOf(stateOf(alkenes, alcohols, propene, propanol, general));
    const found = searchRoutes(gctx, { target: sp('propanol'), maxSteps: 1, maxRoutes: 5, assumption: 'side_inputs_available', limits: DEFAULT_TRAVERSAL_LIMITS, startFrom: [sp('propene')] }).routes[0];
    const warning = routeViewOf(found as never, gctx).steps[0]?.warnings[0];
    expect(warning).toMatch(/^General reaction (for|making) .+\. Not checked for .+: which product forms/);
  });
});

describe('step 9.2 A1: limits never show a record ID', () => {
  it('a link in the limitations says the record\'s name', () => {
    const target = species('tee', 'Tee');
    const other = reaction({ slug: 'other', name: 'Dehydrohalogenation', scope: 'specific', participants: [{ ref: sp('tee'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp('tee') }] }] });
    const linked = reaction({ slug: 'linked', name: 'Hydrolysis', scope: 'specific', limitations: 'Alcoholic KOH gives the alkene instead ([[rxn_other]]).', participants: [{ ref: sp('tee'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp('tee') }] }] });
    const lctx = contextOf(stateOf(target, other, linked));
    const found = { key: 'k', score: 1, steps: [{ reactionId: 'rxn_linked', outcomeId: 'out_linked-1', conditionVariantIds: [], carriedIn: sp('tee'), carriedOut: sp('tee'), sideInputs: [], warnings: [] }] };
    expect(routeViewOf(found as never, lctx).steps[0]?.limitations).toBe('Alcoholic KOH gives the alkene instead (Dehydrohalogenation).');
  });
});

describe('step 9.3e: reagents in the start list', () => {
  const start = [{ kind: 'species', id: 'spc_a' }, { kind: 'reagent', id: 'rgt_b' }] as const;
  const base = { target: { kind: 'species', id: 'spc_t' }, startFrom: start, maxSteps: 2, onlyInScope: false } as const;
  it('are sent only with the box ticked; without it nothing changes', () => {
    expect(queryOf({ ...base, onlyListed: true }, []).startFrom).toEqual(start);
    expect(queryOf({ ...base, onlyListed: false }, []).startFrom).toEqual([start[0]]);
  });
  it('a list of reagents alone, box off, is no start list at all', () => {
    const query = queryOf({ ...base, startFrom: [start[1]], onlyListed: false }, []);
    expect(query.startFrom).toBeUndefined();
    expect(query.assumption).toBe('side_inputs_available');
  });
});
