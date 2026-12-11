/** Step 9.5 D: the rest of the molecule, in the demo's style. Hand-made records; no real names are read. */
import { describe, expect, it } from 'vitest';
import { DEFAULT_ROUTE_MAX_ROUTES, DEFAULT_TRAVERSAL_LIMITS, searchRoutes } from '@/core/graph';
import type { Reaction, Reagent } from '@/core/schema';
import { chemClass, cl, contextOf, reaction, reagent, rg, sp, species, stateOf } from '@/test-support/graph-state';
import { ALSO_REACTS_WARNING } from './applicability';

const aldehydes = chemClass('aldehyde', 'Aldehydes', 'functional_group');
const ketones = chemClass('ketone', 'Ketones', 'functional_group');
const esters = chemClass('ester', 'Esters', 'functional_group');
const phenols = chemClass('phenol', 'Phenols', 'functional_group');
const alcohols = chemClass('alcohol', 'Alcohols', 'functional_group');
const grignards = chemClass('grignard', 'Grignard reagents', 'functional_group');
const salts = chemClass('phenoxide', 'Phenoxides', 'functional_group');

const hydroxyaldehyde = species('hba', '4-Hydroxybenzaldehyde', { classes: ['aldehyde', 'phenol'] });
const phenolAlcohol = species('phenol-alcohol', 'Hydroxy alcohol', { classes: ['alcohol', 'phenol'] });
const ketoEster = species('keto-ester', 'Keto ester', { classes: ['ketone', 'ester'] });
const ketoAlcohol = species('keto-alcohol', 'Keto alcohol', { classes: ['ketone', 'alcohol'] });
const hydroxyEster = species('hydroxy-ester', 'Hydroxy ester', { classes: ['ester', 'alcohol'] });

const lah: Reagent = reagent('lah', 'Lithium aluminium hydride', { families: ['reductant'] });
const borohydride: Reagent = reagent('nabh4', 'Sodium borohydride', { families: ['reductant'] });

const card = (slug: string, from: string, to: string, agents: Parameters<typeof reaction>[0]['participants']): Reaction =>
  reaction({ slug, name: slug, scope: 'generic', participants: [{ ref: cl(from), role: 'reactant' }, ...agents], outcomes: [{ sel: 'major', products: [{ ref: cl(to) }] }] });

const grignardAldehyde = card('grignard-aldehyde', 'aldehyde', 'alcohol', [{ ref: cl('grignard'), role: 'reactant' }]);
const grignardPhenol = card('grignard-phenol', 'phenol', 'phenoxide', [{ ref: cl('grignard'), role: 'reactant' }]);
const lahEster = card('lah-ester', 'ester', 'alcohol', [{ ref: rg('lah'), role: 'reagent' }]);
const lahKetone = card('lah-ketone', 'ketone', 'alcohol', [{ ref: rg('lah'), role: 'reagent' }]);
const nabh4Ketone = card('nabh4-ketone', 'ketone', 'alcohol', [{ ref: rg('nabh4'), role: 'reagent' }]);

const build = (...cards: Reaction[]) =>
  contextOf(stateOf(aldehydes, ketones, esters, phenols, alcohols, grignards, salts, hydroxyaldehyde, phenolAlcohol, ketoEster, ketoAlcohol, hydroxyEster, lah, borohydride, ...cards));
const search = (cards: Reaction[], from: string, to: string) =>
  searchRoutes(build(...cards), { target: sp(to), startFrom: [sp(from)], maxSteps: 1, maxRoutes: DEFAULT_ROUTE_MAX_ROUTES, assumption: 'side_inputs_available', limits: DEFAULT_TRAVERSAL_LIMITS });
const stepOf = (result: ReturnType<typeof search>, id: string) => result.routes.map((r) => r.steps[0]).find((s) => s?.reactionId === id);

describe('the rest of the molecule', () => {
  it('4-hydroxybenzaldehyde with a Grignard reagent is flagged for its phenol', () => {
    const result = search([grignardAldehyde, grignardPhenol], 'hba', 'phenol-alcohol');
    const step = stepOf(result, grignardAldehyde.id);
    expect(step?.warnings).toContain(ALSO_REACTS_WARNING);
    expect(step?.alsoReacts?.group).toBe('cls_phenol');
  });
  it('an ester-ketone with LiAlH4 to the keto-alcohol is refused and counted', () => {
    const result = search([lahEster, lahKetone], 'keto-ester', 'keto-alcohol');
    expect(stepOf(result, lahEster.id)).toBeUndefined();
    expect(result.dropped?.attacked).toBe(1);
  });
  it('a ketone with NaBH4 beside an ester is clean', () => {
    const result = search([nabh4Ketone, lahEster], 'keto-ester', 'hydroxy-ester');
    const step = stepOf(result, nabh4Ketone.id);
    expect(step).toBeDefined();
    expect(step?.warnings).not.toContain(ALSO_REACTS_WARNING);
  });
  it('one reagent of two that leaves the rest alone keeps the step clean', () => {
    const either = card('either-ketone', 'ketone', 'alcohol', [{ ref: rg('lah'), role: 'reagent' }, { ref: rg('nabh4'), role: 'reagent' }]);
    expect(stepOf(search([either, lahEster], 'keto-ester', 'hydroxy-ester'), either.id)?.warnings).not.toContain(ALSO_REACTS_WARNING);
  });
  it('a flagged route ranks below a clean one', () => {
    const clean = card('clean-ketone', 'ketone', 'alcohol', [{ ref: rg('nabh4'), role: 'reagent' }]);
    const flagged = card('a-flagged-ketone', 'ketone', 'alcohol', [{ ref: rg('lah'), role: 'reagent' }]);
    const ids = search([flagged, clean, lahEster], 'keto-ester', 'keto-alcohol').routes.map((r) => r.steps[0]?.reactionId);
    expect(ids.indexOf(clean.id)).toBeGreaterThanOrEqual(0);
    expect(ids.indexOf(clean.id)).toBeLessThan(ids.indexOf(flagged.id) === -1 ? Number.POSITIVE_INFINITY : ids.indexOf(flagged.id));
  });
});

describe('an attack that needs a catalyst', () => {
  const arenes = chemClass('arene', 'Arenes', 'functional_group');
  const phenolArene = species('ring-phenol', 'Ring phenol', { classes: ['phenol', 'arene'] });
  const bromo = species('ring-product', 'Ring product', { classes: ['phenol', 'arene'] });
  const bromine = reagent('br2', 'Bromine', { families: ['halogenating_agent'] });
  const catalyst = reagent('fe', 'Iron halide', { families: ['catalyst'] });
  const phenolBromination = card('phenol-bromination', 'phenol', 'arene', [{ ref: rg('br2'), role: 'reagent' }]);
  const areneBromination = card('arene-bromination', 'arene', 'phenol', [{ ref: rg('br2'), role: 'reagent' }, { ref: rg('fe'), role: 'catalyst' }]);
  it('is not an attack by a step without the catalyst', () => {
    const ctx = contextOf(stateOf(phenols, arenes, phenolArene, bromo, bromine, catalyst, phenolBromination, areneBromination));
    const result = searchRoutes(ctx, { target: sp('ring-product'), startFrom: [sp('ring-phenol')], maxSteps: 1, maxRoutes: DEFAULT_ROUTE_MAX_ROUTES, assumption: 'side_inputs_available', limits: DEFAULT_TRAVERSAL_LIMITS });
    expect(stepOf(result, phenolBromination.id)?.warnings).not.toContain(ALSO_REACTS_WARNING);
  });
});

describe('the same site, reached from two families', () => {
  const arenes = chemClass('arene', 'Arenes', 'functional_group');
  const haloarenes = chemClass('haloarene', 'Haloarenes', 'functional_group');
  const ringPhenol = species('ring-phenol', 'Ring phenol', { classes: ['phenol', 'arene'] });
  const brominated = species('ring-bromide', 'Ring bromide', { classes: ['haloarene'] });
  const bromine = reagent('br2', 'Bromine', { families: ['halogenating_agent', 'oxidant'] });
  it('an electrophile that makes the same family on both is the step itself, not a second attack', () => {
    const phenolBromination = card('phenol-bromination', 'phenol', 'haloarene', [{ ref: rg('br2'), role: 'reagent' }]);
    const areneBromination = card('arene-bromination', 'arene', 'haloarene', [{ ref: rg('br2'), role: 'reagent' }]);
    const ctx = contextOf(stateOf(phenols, arenes, haloarenes, ringPhenol, brominated, bromine, phenolBromination, areneBromination));
    const result = searchRoutes(ctx, { target: sp('ring-bromide'), startFrom: [sp('ring-phenol')], maxSteps: 1, maxRoutes: DEFAULT_ROUTE_MAX_ROUTES, assumption: 'side_inputs_available', limits: DEFAULT_TRAVERSAL_LIMITS });
    const step = stepOf(result, phenolBromination.id);
    expect(step).toBeDefined();
    expect(step?.warnings).not.toContain(ALSO_REACTS_WARNING);
  });
});
