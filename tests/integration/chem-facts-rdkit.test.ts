/**
 * Step 9.3, design step 3, end to end over REAL RDKit: the questions a dataset has, answered by the chem checks, carried by the query into
 * route search. Hand-made records with real structures.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { createRdkitToolkit, loadRdkit } from '@/chem';
import { createChemChecks } from '@/chem/checks';
import { factNeedsOf } from '@/core/applicability';
import { DEFAULT_ROUTE_MAX_ROUTES, DEFAULT_TRAVERSAL_LIMITS, searchRoutes, type ProjectionContext } from '@/core/graph';
import type { ClassId, Reaction, RecordRef } from '@/core/schema';
import { rxnId } from '@/test-support/demo/reaction-kit';
import { chemClass, cl, contextOf, reaction, sp, species, stateOf } from '@/test-support/graph-state';
import { createFactsTable, type FactsAnswer, type FactsEngine } from '@/workers/chem/applicability-table';

let engine: FactsEngine;
beforeAll(async () => {
  const shared = await loadRdkit();
  const toolkit = createRdkitToolkit({ load: async () => shared });
  await toolkit.ready();
  const checks = createChemChecks(toolkit);
  engine = { parse: (structure) => toolkit.parse(structure), matches: async (probes) => ({ ok: true, value: await checks.matches(probes) }) };
}, 60_000);

const withSmiles = <T>(record: T, value: string): T => ({ ...record, structure: { format: 'smiles', value } });
const halides = chemClass('halide', 'Haloalkanes', 'functional_group');
const nitriles = chemClass('nitrile', 'Nitriles', 'functional_group');
const alkenes = chemClass('alkene', 'Alkenes', 'functional_group');
const alcohols = chemClass('alcohol', 'Alcohols', 'functional_group');
const tButyl = withSmiles(species('t-butyl-bromide', '2-Bromo-2-methylpropane', { classes: ['halide'] }), 'CC(C)(C)Br');
const ethyl = withSmiles(species('ethyl-bromide', 'Bromoethane', { classes: ['halide'] }), 'CCBr');
const propene = withSmiles(species('propene', 'Propene', { classes: ['alkene'] }), 'CC=C');
const propane = withSmiles(species('propane', 'Propane'), 'CCC');
const hydrogen = withSmiles(species('hydrogen', 'Hydrogen'), '[H][H]');
const primaryOl = withSmiles(species('propan-1-ol', 'Propan-1-ol', { classes: ['alcohol'] }), 'CCCO');
const secondaryOl = withSmiles(species('propan-2-ol', 'Propan-2-ol', { classes: ['alcohol'] }), 'CC(C)O');

const cyanideBase = reaction({ slug: 'cyanide', name: 'Cyanide', scope: 'generic', participants: [{ ref: cl('halide'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('nitrile') }] }] });
const tertiarySmarts = '[CX4]([Cl,Br,I])([#6])([#6])[CX4;!H0]';
const cyanide = (smarts: string): Reaction =>
  ({ ...cyanideBase, applicability: { limits: [{ id: 'lim_tertiary', participantId: cyanideBase.participants[0]?.id, when: { smarts, match: 'present' }, effect: 'other_reaction', note: 'The alkene forms.' }] } }) as Reaction;
const hydration = reaction({ slug: 'hydration', name: 'Acid hydration', scope: 'generic', participants: [{ ref: cl('alkene'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
const hydrationExample = { ...reaction({ slug: 'example', name: 'Propene hydration', scope: 'specific', participants: [{ ref: sp('propene'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp('propan-2-ol') }] }] }), instanceOfId: rxnId('hydration') };
const saturate = reaction({ slug: 'saturate', name: 'Hydrogenation', scope: 'specific', participants: [{ ref: sp('propene'), role: 'reactant' }, { ref: sp('hydrogen'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp('propane') }] }] });

const build = (...reactions: Reaction[]): ProjectionContext =>
  contextOf(stateOf(halides, nitriles, alkenes, alcohols, tButyl, ethyl, propene, propane, hydrogen, primaryOl, secondaryOl, ...reactions));
const factsFor = (ctx: ProjectionContext, from: FactsEngine = engine): Promise<FactsAnswer> =>
  createFactsTable(from)(factNeedsOf(ctx.state, (id) => ctx.indexes.speciesInClass(id as ClassId, { transitive: true }).map((m) => m.id)));
const search = (ctx: ProjectionContext, facts: FactsAnswer, target: RecordRef, from?: RecordRef) =>
  searchRoutes(ctx, { target: target as never, ...(from === undefined ? {} : { startFrom: [from as never] }), maxSteps: 1, maxRoutes: DEFAULT_ROUTE_MAX_ROUTES, assumption: 'side_inputs_available', limits: DEFAULT_TRAVERSAL_LIMITS, chemFacts: facts.data });

describe('real RDKit answers in route search', () => {
  it('tert-butyl bromide and cyanide give no nitrile route: excluded by the structure limit; bromoethane keeps it', async () => {
    const ctx = build(cyanide(tertiarySmarts));
    const facts = await factsFor(ctx);
    const refused = search(ctx, facts, cl('nitrile'), sp('t-butyl-bromide'));
    expect(refused.routes).toEqual([]);
    expect(refused.dropped?.excluded).toBe(1);
    expect(search(ctx, facts, cl('nitrile'), sp('ethyl-bromide')).routes).toHaveLength(1);
  });
  it('propene to propan-1-ol by acid hydration is removed when the example is there', async () => {
    const ctx = build(hydration, hydrationExample);
    const result = search(ctx, await factsFor(ctx), sp('propan-1-ol'), sp('propene'));
    expect(result.routes).toEqual([]);
    expect(result.dropped?.statedOther).toBe(1);
  });
  it('a route from hydrogen is not offered unless hydrogen is the chosen start', async () => {
    const ctx = build(saturate);
    const facts = await factsFor(ctx);
    expect(facts.data.carbon['spc_hydrogen']).toBe(0);
    const carried = (from?: RecordRef) => search(ctx, facts, sp('propane'), from).routes.map((r) => r.steps[0]?.carriedIn.id);
    expect(carried()).toEqual(['spc_propene']);
    expect(carried(sp('hydrogen'))).toEqual(['spc_hydrogen']);
  });
  it('a pattern RDKit rejects is a listed problem, and the route is not removed', async () => {
    const ctx = build(cyanide('[C'));
    const facts = await factsFor(ctx);
    expect(facts.problems.map((p) => p.smarts)).toEqual(['[C']);
    expect(search(ctx, facts, cl('nitrile'), sp('t-butyl-bromide')).routes).toHaveLength(1);
  });
  it('with the chem worker unavailable the answers are NOT CHECKED, never excluded', async () => {
    const ctx = build(cyanide(tertiarySmarts));
    const down: FactsEngine = { parse: async () => ({ ok: false, reason: 'unavailable', error: 'down' }), matches: async () => ({ ok: false, reason: 'unavailable', error: 'down' }) };
    const facts = await factsFor(ctx, down);
    expect(facts.unavailable).toBe(true);
    const result = search(ctx, facts, cl('nitrile'), sp('t-butyl-bromide'));
    expect(result.routes).toHaveLength(1);
    expect(result.dropped?.excluded).toBeUndefined();
  });
});
