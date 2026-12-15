/** Feature T2: a typed compound is a species with no stated memberships, whose families come from patterns; nothing is stored. */
import { describe, expect, it } from 'vitest';
import type { ClassId } from '@/core/schema';
import { chemClass, cl, contextOf, reaction, species, stateOf } from '@/test-support/graph-state';
import { familiesByPattern, familiesWithoutPattern, mergeFacts, patternsOfFamilies, suggestedFamilies, TRANSIENT_ID, transientNeeds, typedId, withCompound } from './transient';

const withSmarts = (body: string, name: string, smarts: string, parents: string[] = []) => {
  const base = chemClass(body, name, 'functional_group', { parents });
  return { ...base, generic: { ...base.generic, smarts } };
};
const alcohols = withSmarts('alcohol', 'Alcohols', '[CX4][OX2H]');
const secondary = withSmarts('secondary', 'Secondary alcohols', '[CX4;H1][OX2H]', ['alcohol']);
const plain = chemClass('plain', 'Plain family', 'functional_group');
const underPlain = withSmarts('under', 'Under plain', 'C', ['plain']);
const stored = species('stored', 'Stored one', { classes: ['alcohol'] });
const state = stateOf(alcohols, secondary, plain, underPlain, stored);

describe('families by pattern', () => {
  it('holds a family whose pattern matches and whose parents hold', () => {
    const answers: Record<string, boolean> = { '[CX4][OX2H]': true, '[CX4;H1][OX2H]': true, C: true };
    expect(familiesByPattern(state, (smarts) => answers[smarts])).toEqual(['cls_alcohol', 'cls_secondary']);
  });
  it('a failed or unanswered pattern holds nothing; a child needs its parents', () => {
    expect(familiesByPattern(state, (smarts) => (smarts === '[CX4;H1][OX2H]' ? true : undefined))).toEqual([]);
    expect(familiesByPattern(state, (smarts) => (smarts === '[CX4][OX2H]' ? false : true))).toEqual([]);
  });
  it('a family above that has no pattern cannot be established, so its child is not held', () => {
    expect(familiesByPattern(state, () => true)).not.toContain('cls_under');
  });
  it('lists each pattern once, sorted', () => {
    expect(patternsOfFamilies(state)).toEqual(['C', '[CX4;H1][OX2H]', '[CX4][OX2H]']);
  });
});

describe('a compound that is not stored', () => {
  const base = contextOf(state);
  const ctx = withCompound(base, { format: 'smiles', value: 'CC(C)O' }, ['cls_alcohol', 'cls_secondary'] as ClassId[]);
  it('is a member of the families it was given, and of the families above them', () => {
    expect(ctx.indexes.speciesInClass('cls_alcohol' as ClassId, { transitive: false }).map((m) => m.id)).toContain(TRANSIENT_ID);
    expect(ctx.indexes.get(TRANSIENT_ID)?.kind).toBe('species');
    expect(ctx.state.records.species[TRANSIENT_ID]?.classIds).toEqual(['cls_alcohol', 'cls_secondary']);
  });
  it('changes nothing for the data: the base state and indexes do not know it', () => {
    expect(base.state.records.species[TRANSIENT_ID]).toBeUndefined();
    expect(base.indexes.speciesInClass('cls_alcohol' as ClassId, { transitive: true }).map((m) => m.id)).toEqual(['spc_stored']);
    expect(ctx.indexes.speciesInClass('cls_alcohol' as ClassId, { transitive: true }).map((m) => m.id).sort()).toEqual(['spc_asked-compound', 'spc_stored']);
  });
  it('is in a family above through the family below it', () => {
    const only = withCompound(base, { format: 'smiles', value: 'CC(C)O' }, ['cls_secondary'] as ClassId[]);
    expect(only.indexes.speciesInClass('cls_alcohol' as ClassId, { transitive: true }).map((m) => m.id)).toContain(TRANSIENT_ID);
    expect(only.indexes.speciesInClass('cls_alcohol' as ClassId, { transitive: false }).map((m) => m.id)).not.toContain(TRANSIENT_ID);
  });
  it('uses cl() without a new id scheme', () => {
    expect(cl('alcohol').id).toBe('cls_alcohol');
  });
});

describe('several typed compounds and their questions for the chem worker', () => {
  const base = contextOf(state);
  it('each typed compound has its own id and its own families', () => {
    const one = withCompound(base, { format: 'smiles', value: 'CC(C)O' }, ['cls_alcohol'] as ClassId[], 'First', typedId(1));
    const two = withCompound(one, { format: 'smiles', value: 'CCO' }, ['cls_secondary'] as ClassId[], 'Second', typedId(2));
    expect(two.state.records.species[typedId(1)]?.classIds).toEqual(['cls_alcohol']);
    expect(two.state.records.species[typedId(2)]?.classIds).toEqual(['cls_secondary']);
    expect(two.indexes.speciesInClass('cls_alcohol' as ClassId, { transitive: true }).map((m) => m.id)).toEqual(expect.arrayContaining([typedId(1), typedId(2), 'spc_stored']));
    expect(one.state.records.species[typedId(2)]).toBeUndefined();
  });
  it('asks every family pattern and every limit pattern of each typed compound, once', () => {
    const limited = { ...reaction({ slug: 'step', name: 'Step', scope: 'generic', participants: [{ ref: cl('alcohol'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] }), applicability: { limits: [{ id: 'lim_s', participantId: 'prt_step-1', when: { smarts: '[Cl]', match: 'present' }, effect: 'no_reaction', note: 'n' }] } } as never;
    const needs = transientNeeds(stateOf(alcohols, secondary, limited), [{ id: typedId(1), structure: { format: 'smiles', value: 'CCO' } }]);
    expect(needs.species).toEqual([{ id: typedId(1), structure: { format: 'smiles', value: 'CCO' } }]);
    expect(needs.patterns.map((p) => p.smarts)).toEqual(['[CX4;H1][OX2H]', '[CX4][OX2H]', '[Cl]']);
    expect(needs.patterns.every((p) => p.speciesIds.length === 1 && p.speciesIds[0] === typedId(1))).toBe(true);
  });
  it('joins the answers of the data and of the typed compounds, the typed ones adding and never replacing', () => {
    const merged = mergeFacts({ carbon: { a: 1 }, matches: { X: { a: true } } }, { carbon: { b: 2 }, ionCarbon: { b: 1 }, elements: { b: 'Cl' }, matches: { X: { b: false }, Y: { b: true } } });
    expect(merged).toEqual({ carbon: { a: 1, b: 2 }, ionCarbon: { b: 1 }, elements: { b: 'Cl' }, matches: { X: { a: true, b: false }, Y: { b: true } } });
  });
});

describe('what could not be checked, and what a stored compound is also suggested to be (review of 15 Dec, F11)', () => {
  const generic = (slug: string, family: string) => reaction({ slug, name: `Card ${slug}`, scope: 'generic', participants: [{ ref: cl(family), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
  const withCards = stateOf(alcohols, plain, underPlain, generic('card-a', 'plain'), generic('card-b', 'alcohol'), generic('card-c', 'under'));
  it('names the families that have a card but no pattern: a typed structure cannot be checked against them', () => {
    expect(familiesWithoutPattern(withCards).map((family) => family.names.canonical)).toEqual(['Plain family']);
  });
  it('a family with a pattern, or with no card, is not named', () => {
    expect(familiesWithoutPattern(stateOf(alcohols, plain)).map((family) => family.names.canonical)).toEqual([]);
  });
  it('a stored compound is suggested the families its structure matches that the data does not state, never those it states', () => {
    const answers: Record<string, boolean> = { '[CX4][OX2H]': true, '[CX4;H1][OX2H]': true };
    expect(suggestedFamilies(state, new Set(['cls_alcohol']), (smarts) => answers[smarts]).map((id) => id)).toEqual(['cls_secondary']);
  });
});
