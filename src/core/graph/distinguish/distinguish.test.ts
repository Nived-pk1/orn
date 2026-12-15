/**
 * Feature F2, "Tell them apart": the data's qualitative tests, judged per compound with the verdict code and the "does not react" facts.
 * Observation and reason texts come from the data (outcome labels, limit notes, fact reasons), never from code. Hand-made records.
 */
import { describe, expect, it } from 'vitest';
import type { Reaction, ReactionLimit } from '@/core/schema';
import { chemClass, cl, contextOf, reaction, reagent, rg, sp, species, stateOf } from '@/test-support/graph-state';
import { distinguish } from './distinguish';

const family = (body: string, name: string) => chemClass(body, name, 'functional_group');
const aldehyde = family('aldehyde', 'Aldehydes');
const ketone = family('ketone', 'Ketones');
const methylcarbonyl = family('methylcarbonyl', 'Compounds with a CH3CO group');
const tollens = reagent('tollens', "Tollens' reagent", { families: ['oxidant'] });
const iodine = reagent('iodine', 'Iodine in alkali', { families: ['halogenating_agent'] });
const ethanal = species('ethanal', 'Ethanal', { classes: ['aldehyde', 'methylcarbonyl'] });
const propanone = species('propanone', 'Propanone', { classes: ['ketone', 'methylcarbonyl'] });
const methanal = species('methanal', 'Methanal', { classes: ['aldehyde'] });
const pentan3one = species('pentan3one', 'Pentan-3-one', { classes: ['ketone'] });

const asTest = (r: Reaction, label?: string): Reaction => ({ ...r, purposes: ['qualitative_test'], outcomes: r.outcomes.map((o) => ({ ...o, ...(label === undefined ? {} : { label }) })) }) as Reaction;
const tollensCard = asTest(reaction({ slug: 'tollens-test', name: "Tollens' test", scope: 'generic', participants: [{ ref: cl('aldehyde'), role: 'reactant' }, { ref: rg('tollens'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('ethanal') }] }] }), 'Silver mirror');
const tollensLimited = { ...tollensCard, applicability: { limits: [{ id: 'lim_ketone', participantId: tollensCard.participants[0]?.id, when: { classId: 'cls_ketone' }, effect: 'no_reaction', note: 'Ketones are not oxidised by it.' } as unknown as ReactionLimit] } } as Reaction;
const tollensExample = { ...asTest(reaction({ slug: 'tollens-ethanal', name: "Tollens' test on ethanal", scope: 'specific', participants: [{ ref: sp('ethanal'), role: 'reactant' }, { ref: rg('tollens'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('ethanal') }] }] }), 'A silver mirror forms'), instanceOfId: tollensCard.id } as Reaction;
const iodoformCard = { ...asTest(reaction({ slug: 'iodoform-test', name: 'Iodoform test', scope: 'generic', participants: [{ ref: cl('methylcarbonyl'), role: 'reactant' }, { ref: rg('iodine'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('ethanal') }] }] }), 'Yellow precipitate of iodoform'), applicability: { complete: true } } as Reaction;
const fact = { id: 'nrf_methanal-iodine', kind: 'no_reaction_fact', reactant: sp('methanal'), reagent: rg('iodine'), reason: 'Methanal has no CH3CO group.', provenance: { origin: 'seed', createdAt: '2026-09-26T00:00:00.000Z', updatedAt: '2026-09-26T00:00:00.000Z' } } as never;
const plainCard = reaction({ slug: 'plain', name: 'Not a test', scope: 'generic', participants: [{ ref: cl('aldehyde'), role: 'reactant' }, { ref: rg('tollens'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('ethanal') }] }] });
const ctx = contextOf(stateOf(aldehyde, ketone, methylcarbonyl, tollens, iodine, ethanal, propanone, methanal, pentan3one, tollensLimited, tollensExample, iodoformCard, fact, plainCard));
const cells = (compounds: string[], name: string) => distinguish(ctx, compounds.map((id) => sp(id))).rows.find((row) => row.name === name)?.cells.map((c) => [c.kind, c.observation ?? c.reason ?? '']);

describe('distinguish', () => {
  it('only the reactions marked as tests are tests', () => {
    expect(distinguish(ctx, [sp('ethanal'), sp('propanone')]).rows.map((r) => r.name).sort()).toEqual(["Iodoform test", "Tollens' test"]);
  });
  it('a stated example is positive with its own observation; an excluded compound is negative with the data\'s reason', () => {
    expect(cells(['ethanal', 'propanone'], "Tollens' test")).toEqual([['positive', 'A silver mirror forms'], ['negative', 'Ketones are not oxidised by it.']]);
  });
  it('a family the card is complete for is positive with the card\'s observation; a "does not react" fact is negative with its reason', () => {
    expect(cells(['ethanal', 'methanal'], 'Iodoform test')).toEqual([['positive', 'Yellow precipitate of iodoform'], ['negative', 'Methanal has no CH3CO group.']]);
  });
  it('a compound the data says nothing about is unknown, never negative', () => {
    expect(cells(['methanal', 'pentan3one'], "Tollens' test")?.[0]?.[0]).toBe('unknown');
  });
  it('decisive means one side positive and one negative, with every side known; decisive tests come first', () => {
    const { rows } = distinguish(ctx, [sp('ethanal'), sp('propanone'), sp('methanal')]);
    const byName = Object.fromEntries(rows.map((r) => [r.name, r.decisive]));
    expect(byName["Tollens' test"]).toBe(false); // methanal is not known
    expect(distinguish(ctx, [sp('ethanal'), sp('propanone')]).rows.map((r) => [r.name, r.decisive])).toEqual([["Tollens' test", true], ['Iodoform test', false]]);
    expect(distinguish(ctx, [sp('ethanal'), sp('methanal')]).rows[0]).toMatchObject({ name: 'Iodoform test', decisive: true });
  });
  it('a test is never decisive when either side is unknown', () => {
    for (const rows of [distinguish(ctx, [sp('ethanal'), sp('pentan3one')]).rows, distinguish(ctx, [sp('methanal'), sp('pentan3one')]).rows]) {
      for (const row of rows) if (row.cells.some((c) => c.kind === 'unknown')) expect(row.decisive).toBe(false);
    }
  });
  it('one compound: the tests it gives and the ones it does not', () => {
    const { rows } = distinguish(ctx, [sp('propanone')]);
    expect(rows.map((r) => [r.name, r.cells[0]?.kind])).toEqual([['Iodoform test', 'positive'], ["Tollens' test", 'negative']]);
  });
  it('a fact about one of several reagents of a test says nothing about the test', () => {
    const two = asTest(reaction({ slug: 'two-reagents', name: 'Two-reagent test', scope: 'generic', participants: [{ ref: cl('aldehyde'), role: 'reactant' }, { ref: rg('iodine'), role: 'reagent' }, { ref: rg('tollens'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('ethanal') }] }] }), 'A colour');
    const both = contextOf(stateOf(aldehyde, ketone, methylcarbonyl, tollens, iodine, ethanal, propanone, methanal, two, fact));
    expect(distinguish(both, [sp('methanal')]).rows).toEqual([]);
    expect(distinguish(both, [sp('methanal')]).unchecked).toBe(1);
  });
  it('counts the tests it knows nothing about, and is deterministic', () => {
    const one = distinguish(ctx, [sp('pentan3one')]);
    expect(one.rows.map((r) => r.name)).toEqual(["Tollens' test"]);
    expect(one.unchecked).toBe(1);
    expect(distinguish(ctx, [sp('pentan3one')])).toEqual(one);
  });
});
