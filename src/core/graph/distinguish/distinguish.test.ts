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
const cells = (compounds: string[], name: string) => distinguish(ctx, compounds.map((id) => sp(id))).rows.find((row) => row.cards[0]?.name === name)?.cells.map((c) => [c.kind, c.observation ?? c.reason ?? '']);

describe('distinguish', () => {
  it('only the reactions marked as tests are tests', () => {
    expect(distinguish(ctx, [sp('ethanal'), sp('propanone')]).rows.map((r) => r.name).sort()).toEqual(['Iodine in alkali', "Tollens' reagent"]);
  });
  it('a stated example is positive with its own observation; an excluded compound is negative with the data\'s reason', () => {
    expect(cells(['ethanal', 'propanone'], "Tollens' test")).toEqual([['positive', 'A silver mirror forms'], ['negative', 'Ketones are not oxidised by it.']]);
  });
  it('a family the card is complete for is positive with the card\'s observation; a "does not react" fact is negative with its reason', () => {
    expect(cells(['ethanal', 'methanal'], 'Iodoform test')).toEqual([['positive', 'Yellow precipitate of iodoform'], ['negative', 'Methanal has no CH3CO group.']]);
  });
  it('a compound the data says nothing about is never negative: in the test\'s family it is expected, else unknown', () => {
    expect(cells(['methanal', 'pentan3one'], "Tollens' test")?.map((c) => c[0])).toEqual(['expected', 'negative']);
    expect(cells(['pentan3one', 'ethanal'], "Tollens' test")?.[0]?.[0]).toBe('negative');
  });
  it('decisive means one side positive and one negative, with every side known; decisive tests come first', () => {
    const { rows } = distinguish(ctx, [sp('ethanal'), sp('propanone'), sp('methanal')]);
    const byName = Object.fromEntries(rows.map((r) => [r.cards[0]?.name, r.decisive]));
    expect(byName["Tollens' test"]).toBe(false); // methanal is not known
    expect(distinguish(ctx, [sp('ethanal'), sp('propanone')]).rows.map((r) => [r.name, r.decisive])).toEqual([["Tollens' reagent", true], ['Iodine in alkali', false]]);
    expect(distinguish(ctx, [sp('ethanal'), sp('methanal')]).rows[0]).toMatchObject({ name: 'Iodine in alkali', decisive: true });
  });
  it('a test is never decisive when either side is unknown', () => {
    for (const rows of [distinguish(ctx, [sp('ethanal'), sp('pentan3one')]).rows, distinguish(ctx, [sp('methanal'), sp('pentan3one')]).rows]) {
      for (const row of rows) if (row.cells.some((c) => c.kind === 'unknown')) expect(row.decisive).toBe(false);
    }
  });
  it('one compound: the tests it gives and the ones it does not', () => {
    const { rows } = distinguish(ctx, [sp('propanone')]);
    expect(rows.map((r) => [r.name, r.cells[0]?.kind])).toEqual([['Iodine in alkali', 'positive'], ["Tollens' reagent", 'negative']]);
  });
  it('a fact about one of several reagents of a test says nothing about the test', () => {
    const two = asTest(reaction({ slug: 'two-reagents', name: 'Two-reagent test', scope: 'generic', participants: [{ ref: cl('aldehyde'), role: 'reactant' }, { ref: rg('iodine'), role: 'reagent' }, { ref: rg('tollens'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('ethanal') }] }] }), 'A colour');
    const both = contextOf(stateOf(aldehyde, ketone, methylcarbonyl, tollens, iodine, ethanal, propanone, methanal, two, fact));
    // the fact is about one reagent of two: it does not make methanal negative; it is in the test's family, so only "expected"
    expect(distinguish(both, [sp('methanal')]).rows.map((r) => r.cells[0]?.kind)).toEqual(['expected']);
    expect(distinguish(both, [sp('pentan3one')]).rows).toEqual([]);
    expect(distinguish(both, [sp('pentan3one')]).unchecked).toBe(1);
  });
  it('counts the tests it knows nothing about, and is deterministic', () => {
    const one = distinguish(ctx, [sp('pentan3one')]);
    expect(one.rows.map((r) => r.name)).toEqual(["Tollens' reagent"]);
    expect(one.unchecked).toBe(1);
    expect(distinguish(ctx, [sp('pentan3one')])).toEqual(one);
  });
});

// ---- review of 15 Dec, part 5: what the data knows (F9) ----
describe('distinguish: rows, examples, facts, expected, by sight', () => {
  const alcohols = family('alcohol', 'Alcohols');
  const sugars = family('sugar', 'Reducing sugars');
  const glucose = species('glucose', 'Glucose', { classes: ['alcohol', 'sugar'] });
  const sorbitol = species('sorbitol', 'Sorbitol', { classes: ['alcohol'] });
  const fehling = reagent('fehling', "Fehling's solution", { families: ['oxidant'] });
  const bicarb = reagent('bicarb', 'Bicarbonate', { families: ['base'] });
  const dye = reagent('dye', 'A dye', { families: ['oxidant'] });
  const stamp = { origin: 'seed', createdAt: '2026-09-26T00:00:00.000Z', updatedAt: '2026-09-26T00:00:00.000Z' };
  const factOf = (id: string, reactant: unknown, reagentRef: unknown, reason: string, condition?: string) => ({ id, kind: 'no_reaction_fact', reactant, reagent: reagentRef, reason, ...(condition === undefined ? {} : { condition }), provenance: stamp }) as never;
  const sugarTest = { ...asTest(reaction({ slug: 'sugar-test', name: 'Sugar test', scope: 'generic', participants: [{ ref: cl('sugar'), role: 'reactant' }, { ref: rg('fehling'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('ethanal') }] }] }), 'Red precipitate'), applicability: { complete: true } } as Reaction;
  const world = (...more: unknown[]) => contextOf(stateOf(alcohols, sugars, glucose, sorbitol, fehling, bicarb, dye, tollens, aldehyde, ketone, ethanal, propanone, ...(more as never[])));
  const kindsOf = (c: ReturnType<typeof world>, ids: string[], name: string) => distinguish(c, ids.map((id) => sp(id))).rows.find((r) => r.cards[0]?.name === name)?.cells.map((x) => x.kind);

  it('a fact on a FAMILY never makes a compound negative when one of its own cards is positive for the same reagents (the sugar and the Alcohols fact)', () => {
    const c = world(sugarTest, factOf('nrf_alc-fehling', cl('alcohol'), rg('fehling'), 'Alcohols are not oxidised by it.'));
    expect(kindsOf(c, ['glucose', 'sorbitol'], 'Sugar test')).toEqual(['positive', 'negative']);
  });
  it('a fact on the COMPOUND ITSELF beats a general card marked complete', () => {
    const c = world(sugarTest, factOf('nrf_glc-fehling', sp('glucose'), rg('fehling'), 'Glucose is not oxidised here.', 'in the cold'));
    const cells = distinguish(c, [sp('glucose'), sp('sorbitol')]).rows.find((r) => r.cards[0]?.name === 'Sugar test')?.cells;
    expect(cells?.[0]).toMatchObject({ kind: 'negative' });
    expect(cells?.[0]?.reason).toContain('in the cold');
  });
  it('an example written for the compound counts even when the general card cannot speak for it', () => {
    const limited = { ...sugarTest, applicability: { complete: true, limits: [{ id: 'lim_sugar', participantId: sugarTest.participants[0]?.id, when: { classId: 'cls_sugar' }, effect: 'no_reaction', note: 'Not for sugars.' } as unknown as ReactionLimit] } } as Reaction;
    const example = { ...asTest(reaction({ slug: 'sugar-glucose', name: 'Sugar test on glucose', scope: 'specific', participants: [{ ref: sp('glucose'), role: 'reactant' }, { ref: rg('fehling'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('ethanal') }] }] }), 'Red solid'), instanceOfId: limited.id } as Reaction;
    const c = world(limited, example);
    expect(distinguish(c, [sp('glucose')]).rows.find((r) => r.cards[0]?.name === 'Sugar test')?.cells[0]).toMatchObject({ kind: 'positive', observation: 'Red solid' });
  });
  it('cards for one test written for several families are one row for the set of reagents', () => {
    const forAlcohols = asTest(reaction({ slug: 'alc-test', name: 'Test for alcohols', scope: 'generic', participants: [{ ref: cl('alcohol'), role: 'reactant' }, { ref: rg('fehling'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('ethanal') }] }] }), 'Clear');
    const c = world(sugarTest, forAlcohols);
    const rows = distinguish(c, [sp('glucose'), sp('sorbitol')]).rows;
    expect(rows).toHaveLength(1);
    expect([...(rows[0]?.reactionIds ?? [])].sort()).toEqual([forAlcohols.id, sugarTest.id].sort());
  });
  it('a test with alternative reagents is one row per way, and a fact speaks for its own way', () => {
    const either = asTest(reaction({ slug: 'either', name: 'Either test', scope: 'generic', participants: [{ ref: cl('sugar'), role: 'reactant' }, { ref: rg('fehling'), role: 'reagent' }, { ref: rg('bicarb'), role: 'reagent' }], variants: [{ label: 'With Fehling', members: [1] }, { label: 'With bicarbonate', members: [2] }], outcomes: [{ sel: 'major', variants: [0], products: [{ ref: sp('ethanal') }] }, { sel: 'major', variants: [1], products: [{ ref: sp('ethanal') }] }] }), 'A change');
    const c = world(either, factOf('nrf_glc-bic', sp('glucose'), rg('bicarb'), 'No gas.'));
    const rows = distinguish(c, [sp('glucose'), sp('sorbitol')]).rows;
    expect(rows.map((r) => r.reagents.join(','))).toEqual(expect.arrayContaining(['Bicarbonate']));
    expect(rows.find((r) => r.reagents.join(',') === 'Bicarbonate')?.cells[0]).toMatchObject({ kind: 'negative', reason: 'No gas.' });
    expect(rows.length).toBe(2);
  });
  it('a compound in the test\'s family that the data does not state is "expected", never decisive', () => {
    const open = asTest(reaction({ slug: 'open-test', name: 'Open test', scope: 'generic', participants: [{ ref: cl('sugar'), role: 'reactant' }, { ref: rg('dye'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('ethanal') }] }] }), 'Blue');
    const gone = factOf('nrf_sorb-dye', sp('sorbitol'), rg('dye'), 'Sorbitol does not react.');
    const row = distinguish(world(open, gone), [sp('glucose'), sp('sorbitol')]).rows.find((r) => r.cards[0]?.name === 'Open test');
    expect(row?.cells[0]).toMatchObject({ kind: 'expected' });
    expect(row?.cells[0]?.reason).toBe('Expected for Reducing sugars, not checked for Glucose.');
    expect(row?.decisive).toBe(false);
  });
  it('two compounds that both react but differ in what you see are decisive, and the sight is shown', () => {
    const seeing = (slug: string, who: string, what: string) => ({ ...asTest(reaction({ slug, name: `Seen on ${who}`, scope: 'specific', participants: [{ ref: sp(who), role: 'reactant' }, { ref: rg('dye'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('ethanal') }] }] }), what), instanceOfId: general.id }) as Reaction;
    const general = asTest(reaction({ slug: 'dye-test', name: 'Dye test', scope: 'generic', participants: [{ ref: cl('alcohol'), role: 'reactant' }, { ref: rg('dye'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('ethanal') }] }] }), 'Colour');
    const c = world(general, seeing('dye-glc', 'glucose', 'Orange'), seeing('dye-sor', 'sorbitol', 'Green'));
    const row = distinguish(c, [sp('glucose'), sp('sorbitol')]).rows.find((r) => r.cards[0]?.name === 'Dye test');
    expect(row?.cells.map((x) => x.kind)).toEqual(['positive', 'positive']);
    expect(row).toMatchObject({ decisive: true, bySight: true });
    expect(row?.cells.map((x) => x.observation)).toEqual(['Orange', 'Green']);
  });
});

// ---- review of 19 Dec: the row is its reagents and their profiles ----
describe('distinguish: the row key and the row title', () => {
  const alkenes = family('alkene', 'Alkenes');
  const ethene = species('ethene', 'Ethene', { classes: ['alkene'] });
  const manganate = reagent('kmno4', 'Potassium permanganate', { families: ['oxidant'] });
  const profile = (id: string, label: string) => ({ id, label, aliases: [], parameters: {} });
  const withProfiles = { ...manganate, profiles: [profile('rpf_baeyers', "Baeyer's reagent"), profile('rpf_hot', 'hot, then acid')] } as unknown as typeof manganate;
  const card = (slug: string, name: string, profileId?: string): Reaction => {
    const r = asTest(reaction({ slug, name, scope: 'generic', participants: [{ ref: cl('alkene'), role: 'reactant' }, { ref: rg('kmno4'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('ethanal') }] }] }), name);
    return { ...r, participants: r.participants.map((p) => (p.role === 'reagent' && profileId !== undefined ? { ...p, profileId } : p)) } as Reaction;
  };
  const rowsOf = (...cards: Reaction[]) => distinguish(contextOf(stateOf(alkenes, withProfiles, ethene, ethanal, ...cards)), [sp('ethene')]).rows;

  it('two profiles of one reagent are two rows, each titled by the reagent and the profile', () => {
    const rows = rowsOf(card('cold', 'Cold test', 'rpf_baeyers'), card('hot', 'Side chain test', 'rpf_hot'));
    expect(rows.map((r) => r.name).sort()).toEqual(["Potassium permanganate, Baeyer's reagent", 'Potassium permanganate, hot, then acid']);
    expect(new Set(rows.map((r) => r.key)).size).toBe(2);
  });
  it('cards with the same reagent and profile are one row that names every card', () => {
    const rows = rowsOf(card('one', 'A test', 'rpf_baeyers'), card('two', 'B test', 'rpf_baeyers'));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.name).toBe("Potassium permanganate, Baeyer's reagent");
    expect(rows[0]?.cards.map((c) => c.name)).toEqual(['A test', 'B test']);
  });
  it('a reagent with no profile is titled by its name alone', () => {
    expect(rowsOf(card('plain-mn', 'Plain test')).map((r) => r.name)).toEqual(['Potassium permanganate']);
  });
});
