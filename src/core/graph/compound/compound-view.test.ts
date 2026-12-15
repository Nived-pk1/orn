/**
 * Feature T2: what the data says about a compound, family by family, with route search's own verdicts; the reactivity map for one reagent;
 * two compounds together. Hand-made records with neutral names; the compound that is not stored goes through `withCompound`.
 */
import { describe, expect, it } from 'vitest';
import type { ClassId, Reaction, ReactionLimit } from '@/core/schema';
import { chemClass, cl, contextOf, reaction, reagent, rg, sp, species, stateOf } from '@/test-support/graph-state';
import { compoundView } from './view';
import { pairView, reactivityMap } from './reactivity';
import { withCompound } from './transient';

const family = (body: string, name: string, parents: string[] = []) => chemClass(body, name, 'functional_group', { parents });
const ketones = family('ketone', 'Ketones');
const esters = family('ester', 'Esters');
const alcohols = family('alcohol', 'Alcohols');
const special = family('special', 'Special ones');
const acids = family('acid', 'Acids');
const mild = reagent('mild', 'Mild hydride', { species: 'mild-h', families: ['reductant'] });
const strong = reagent('strong', 'Strong hydride', { species: 'strong-h', families: ['reductant'] });
const mildH = species('mild-h', 'Mild hydride compound');
const strongH = species('strong-h', 'Strong hydride compound');
const base = species('base', 'Some base', { classes: ['special'] });
const stored = species('stored', 'Stored ketone', { classes: ['ketone'] });

const reduceKetone = reaction({ slug: 'ketone-reduction', name: 'Reduction of ketones', scope: 'generic', participants: [{ ref: cl('ketone'), role: 'reactant' }, { ref: rg('mild'), role: 'reagent' }, { ref: rg('strong'), role: 'reagent' }], variants: [{ label: 'Mild', members: [1] }, { label: 'Strong', members: [2] }], outcomes: [{ sel: 'major', variants: [0], products: [{ ref: cl('alcohol') }] }, { sel: 'major', variants: [1], products: [{ ref: cl('alcohol') }] }] });
const reduceEster = reaction({ slug: 'ester-reduction', name: 'Reduction of esters', scope: 'generic', participants: [{ ref: cl('ester'), role: 'reactant' }, { ref: rg('strong'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
const limit = (reactionRecord: Reaction): Reaction => ({ ...reactionRecord, applicability: { limits: [{ id: 'lim_special', participantId: reactionRecord.participants[0]?.id, when: { classId: 'cls_special' }, effect: 'no_reaction', note: 'It does not fit special ones.' } as unknown as ReactionLimit] } }) as Reaction;
const withBase = reaction({ slug: 'special-step', name: 'A step with a base', scope: 'generic', participants: [{ ref: cl('ketone'), role: 'reactant' }, { ref: sp('base'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
const special2 = limit(withBase);
const none = (extra: object) => ({ id: 'nrf_ester-mild', kind: 'no_reaction_fact', reactant: cl('ester'), reagent: rg('mild'), reason: 'The ester is not reduced by it.', provenance: { origin: 'seed', createdAt: '2026-09-26T00:00:00.000Z', updatedAt: '2026-09-26T00:00:00.000Z' }, ...extra });
const state = stateOf(ketones, esters, alcohols, special, acids, mild, strong, mildH, strongH, base, stored, reduceKetone, reduceEster, special2, none({}) as never);
const ctx = contextOf(state);
const asked = (classes: string[]) => withCompound(ctx, { format: 'smiles', value: 'CC' }, classes.map((c) => `cls_${c}`) as ClassId[]);

describe('compoundView', () => {
  it('lists each family once, each with the cards that take it and a verdict', () => {
    const view = compoundView(asked(['ketone', 'ester']), 'spc_asked-compound');
    expect(view.families.map((f) => f.name)).toEqual(['Esters', 'Ketones']);
    const ketone = view.families.find((f) => f.name === 'Ketones');
    expect(ketone?.cards.map((c) => c.name).sort()).toEqual(['A step with a base', 'Reduction of ketones']);
    expect(ketone?.cards.every((c) => c.verdict === 'not_checked')).toBe(true);
  });
  it('says a card the data excludes is excluded, with the data\'s own words', () => {
    const view = compoundView(asked(['ketone', 'special']), 'spc_asked-compound');
    const card = view.families.find((f) => f.name === 'Ketones')?.cards.find((c) => c.name === 'A step with a base');
    expect(card).toMatchObject({ verdict: 'excluded' });
    expect(card?.words.join(' ')).toContain('It does not fit special ones.');
  });
  it('a family nothing takes is still listed, with no cards', () => {
    expect(compoundView(asked(['acid']), 'spc_asked-compound').families).toMatchObject([{ name: 'Acids', cards: [] }]);
  });
  it('folds a family under the family above it when that is held too', () => {
    const sub = family('aryl', 'Aryl ketones', ['ketone']);
    const deeper = contextOf(stateOf(ketones, sub, reduceKetone, mild, strong));
    const view = compoundView(withCompound(deeper, { format: 'smiles', value: 'CC' }, ['cls_aryl'] as ClassId[]), 'spc_asked-compound');
    expect(view.families.map((f) => [f.name, f.parentId])).toEqual([['Ketones', undefined], ['Aryl ketones', 'cls_ketone']]);
  });
  it('a stored compound gets the same answer as one typed with the same families', () => {
    const typed = compoundView(asked(['ketone']), 'spc_asked-compound').families.map((f) => [f.name, f.cards.map((c) => [c.name, c.verdict])]);
    const kept = compoundView(ctx, 'spc_stored').families.map((f) => [f.name, f.cards.map((c) => [c.name, c.verdict])]);
    expect(kept).toEqual(typed);
  });
});

describe('reactivityMap', () => {
  const both = asked(['ketone', 'ester']);
  it('marks each family: reacts with a card that takes the reagent, does not with a fact, unknown otherwise', () => {
    const map = reactivityMap(both, 'spc_asked-compound', rg('mild'));
    expect(map.rows.map((r) => [r.name, r.result])).toEqual([['Esters', 'doesnt'], ['Ketones', 'reacts']]);
    expect(map.rows[0]?.reason).toBe('The ester is not reduced by it.');
    expect(map.rows[1]?.cardId).toBe('rxn_ketone-reduction');
  });
  it('another reagent: both families react', () => {
    expect(reactivityMap(both, 'spc_asked-compound', rg('strong')).rows.map((r) => r.result)).toEqual(['reacts', 'reacts']);
  });
  it('a reagent no card of the family takes is unknown, never "does not react"', () => {
    const map = reactivityMap(asked(['acid']), 'spc_asked-compound', rg('strong'));
    expect(map.rows.map((r) => r.result)).toEqual(['unknown']);
  });
  it('says several groups react when two or more do, and nothing about order', () => {
    const map = reactivityMap(both, 'spc_asked-compound', rg('strong'));
    expect(map.note).toBe('Several groups react; which goes first is not decided here.');
    expect(reactivityMap(both, 'spc_asked-compound', rg('mild')).note).toBeUndefined();
  });
  it('a reagent given as its compound counts the same as the reagent record', () => {
    expect(reactivityMap(both, 'spc_asked-compound', sp('mild-h')).rows.map((r) => r.result)).toEqual(['doesnt', 'reacts']);
  });
  it('a card the data excludes for this compound is a "does not", with the reason', () => {
    const map = reactivityMap(asked(['ketone', 'special']), 'spc_asked-compound', sp('base'));
    expect(map.rows.find((r) => r.name === 'Ketones')).toMatchObject({ result: 'doesnt' });
  });
});

describe('a card that needs another substance too is not "reacts" with one of them (F3)', () => {
  const needsBoth = reaction({ slug: 'needs-both', name: 'Needs both', scope: 'generic', participants: [{ ref: cl('ketone'), role: 'reactant' }, { ref: rg('mild'), role: 'reagent' }, { ref: rg('strong'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
  const only = contextOf(stateOf(ketones, alcohols, mild, strong, mildH, strongH, needsBoth));
  it('the table does not say "reacts" for the first alone: only together', () => {
    const map = reactivityMap(withCompound(only, { format: 'smiles', value: 'CC' }, ['cls_ketone'] as ClassId[]), 'spc_asked-compound', rg('mild'));
    expect(map.rows.map((r) => r.result)).toEqual(['together']);
  });
  it('the pair view still lists the card, and says what else it needs', () => {
    const view = pairView(withCompound(only, { format: 'smiles', value: 'CC' }, ['cls_ketone'] as ClassId[]), 'spc_asked-compound', 'spc_mild-h');
    expect(view.aWith.map((c) => [c.name, c.alsoNeeds])).toEqual([['Needs both', ['Strong hydride']]]);
  });
});

describe('pairView', () => {
  it('lists the cards that take both: one carried, the other beside it', () => {
    const view = pairView(asked(['ketone']), 'spc_asked-compound', 'spc_mild-h');
    expect(view.aWith.map((c) => c.name)).toEqual(['Reduction of ketones']);
    expect(view.bWith).toEqual([]);
  });
  it('and the reactivity map of the second on the first', () => {
    const view = pairView(asked(['ketone', 'ester']), 'spc_asked-compound', 'spc_mild-h');
    expect(view.map.rows.map((r) => r.result)).toEqual(['doesnt', 'reacts']);
  });
});

describe('a family above one that reacts (found on the 15 Dec export: a keto ester is a ketone and an ester, and its card reduces the ketone)', () => {
  const alc = family('alc', 'Alcohols');
  const sec = family('sec', 'Secondary alcohols', ['alc']);
  const oxidant = reagent('oxid', 'An oxidant', { families: ['oxidant'] });
  const oxidise = reaction({ slug: 'sec-ox', name: 'Oxidation of secondary alcohols', scope: 'generic', participants: [{ ref: cl('sec'), role: 'reactant' }, { ref: rg('oxid'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: cl('ketone') }] }] });
  const secondary = species('propanol', 'A secondary alcohol', { classes: ['sec'] });
  const rows = () => reactivityMap(contextOf(stateOf(alc, sec, ketones, oxidant, oxidise, secondary)), 'spc_propanol', rg('oxid')).rows;
  it('stays "not known" and names the family below it with that card: the card of the family below may be about another group', () => {
    const above = rows().find((row) => row.name === 'Alcohols');
    expect(above).toMatchObject({ result: 'unknown', cardId: oxidise.id });
    expect(above?.reason).toContain('Secondary alcohols');
    expect(above?.reason).toContain('Not stated for this family itself');
  });
  it('the family below it keeps its own words', () => {
    expect(rows().find((row) => row.name === 'Secondary alcohols')).toMatchObject({ result: 'reacts', cardId: oxidise.id });
  });
  it('does not make a family above react when the family below does not', () => {
    const none = reactivityMap(contextOf(stateOf(alc, sec, ketones, oxidant, secondary)), 'spc_propanol', rg('oxid')).rows;
    expect(none.map((row) => row.result)).toEqual(['unknown', 'unknown']);
  });
});

// ---- review of 15 Dec, part 4: the reagent table, row by row (F3, F4, F5, F11) ----
describe('the reagent table: the order of the answers', () => {
  const fact = (id: string, over: object) => ({ id, kind: 'no_reaction_fact', provenance: { origin: 'seed', createdAt: '2026-09-26T00:00:00.000Z', updatedAt: '2026-09-26T00:00:00.000Z' }, ...over }) as never;
  const needsTwo = reaction({ slug: 'needs-two', name: 'Needs two', scope: 'generic', participants: [{ ref: cl('acid'), role: 'reactant' }, { ref: rg('mild'), role: 'reagent' }, { ref: rg('strong'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
  const refusedWith = (effect: string): Reaction => {
    const base = reaction({ slug: 'refused-card', name: `Refused ${effect}`, scope: 'generic', participants: [{ ref: cl('acid'), role: 'reactant' }, { ref: rg('mild'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
    return { ...base, applicability: { limits: [{ id: 'lim_x', participantId: base.participants[0]?.id, when: { classId: 'cls_special' }, effect, note: 'The data says so.' } as unknown as ReactionLimit] } } as Reaction;
  };
  const acidic = species('acidic', 'An acid', { classes: ['acid'] });
  const acidicSpecial = species('acidic-special', 'A special acid', { classes: ['acid', 'special'] });
  const worldOf = (...more: unknown[]) => contextOf(stateOf(ketones, alcohols, acids, special, mild, strong, mildH, strongH, acidic, acidicSpecial, ...(more as never[])));
  const rowsFor = (ctxIn: ReturnType<typeof worldOf>, compound: string, reagentRef = rg('mild')) => reactivityMap(ctxIn, compound, reagentRef).rows;

  it('(a) a card that works says "reacts"; a fact for the same pair is added with its condition, and the card still wins', () => {
    const works = reaction({ slug: 'acid-mild', name: 'Acid with mild', scope: 'generic', participants: [{ ref: cl('acid'), role: 'reactant' }, { ref: rg('mild'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
    const row = rowsFor(worldOf(works, fact('nrf_acid-mild', { reactant: cl('acid'), reagent: rg('mild'), condition: 'in the cold', reason: 'Nothing happens.' })), 'spc_acidic').find((r) => r.name === 'Acids');
    expect(row?.result).toBe('reacts');
    expect(row?.reason).toContain('Not when in the cold: Nothing happens.');
  });
  it('(b) a fact is "does not react" with its condition; a fact on the compound itself is one row for the compound, not one per family', () => {
    const rows = rowsFor(worldOf(fact('nrf_self', { reactant: sp('acidic-special'), reagent: rg('mild'), condition: 'at room temperature', reason: 'It stays as it is.' })), 'spc_acidic-special');
    const doesnt = rows.filter((r) => r.result === 'doesnt');
    expect(doesnt).toHaveLength(1);
    expect(doesnt[0]?.name).toBe('A special acid');
    expect(doesnt[0]?.reason).toContain('at room temperature');
    expect(rows.filter((r) => r.name !== 'A special acid').every((r) => r.result === 'unknown')).toBe(true);
  });
  it('(c) a card the data excludes: its effect says whether it does not react or reacts another way', () => {
    const none = rowsFor(worldOf(refusedWith('no_reaction')), 'spc_acidic-special').find((r) => r.name === 'Acids');
    const other = rowsFor(worldOf(refusedWith('other_reaction')), 'spc_acidic-special').find((r) => r.name === 'Acids');
    const product = rowsFor(worldOf(refusedWith('other_product')), 'spc_acidic-special').find((r) => r.name === 'Acids');
    expect([none?.result, other?.result, product?.result]).toEqual(['doesnt', 'other_way', 'other_way']);
  });
  it('(d) a card that needs more is "only together with" what is missing, never "reacts"', () => {
    const row = rowsFor(worldOf(needsTwo), 'spc_acidic').find((r) => r.name === 'Acids');
    expect(row).toMatchObject({ result: 'together', cardId: needsTwo.id });
    expect(row?.reason).toContain('Only together with Strong hydride');
  });
  it('(e) nothing speaks: "not known"', () => {
    expect(rowsFor(worldOf(), 'spc_acidic').map((r) => r.result)).toEqual(['unknown']);
  });
  it('a card written for the compound is a row of its own', () => {
    const own = reaction({ slug: 'own-card', name: 'A test for this acid', scope: 'specific', participants: [{ ref: sp('acidic'), role: 'reactant' }, { ref: rg('mild'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
    const rows = rowsFor(worldOf(own), 'spc_acidic');
    expect(rows.find((r) => r.name === 'An acid')).toMatchObject({ result: 'reacts', cardId: own.id });
  });
  it('"several groups react" counts families that react, and a family with the family under it once', () => {
    const sub = family('sub-acid', 'Sub acids', ['acid']);
    const a = reaction({ slug: 'a-card', name: 'A card', scope: 'generic', participants: [{ ref: cl('acid'), role: 'reactant' }, { ref: rg('mild'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
    const b = reaction({ slug: 'b-card', name: 'B card', scope: 'generic', participants: [{ ref: cl('sub-acid'), role: 'reactant' }, { ref: rg('mild'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
    const deeper = species('deeper', 'A deeper acid', { classes: ['sub-acid'] });
    const map = reactivityMap(worldOf(sub, a, b, deeper), 'spc_deeper', rg('mild'));
    expect(map.rows.filter((r) => r.result === 'reacts')).toHaveLength(2);
    expect(map.reactingCount).toBe(1);
    expect(map.note).toBeUndefined();
  });
});
