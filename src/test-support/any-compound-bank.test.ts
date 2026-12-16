/** Case kind any_compound: pass, fail with the data's answer, and not runnable for a compound that is not in the data. */
import { describe, expect, it } from 'vitest';
import { demoState } from './app-boot-kit';
import { runAnyCompoundCase, runAnyCompoundCaseWith, type AnyCompoundCase } from './any-compound-bank';
import { chemClass, cl, contextOf, reaction, reagent, rg, sp, species, stateOf } from './graph-state';

const state = demoState();
const ctx = contextOf(state);
const base = { id: 'ac-x', compound: 'Ethanol', reagent: 'Potassium permanganate', reacts: [] as string[], does_not_react: [] as string[] } satisfies AnyCompoundCase;

describe('the any_compound runner', () => {
  it('a compound that is not in the data is not runnable, and the case says which name', () => {
    const r = runAnyCompoundCase(state, ctx, { ...base, compound: 'ethyl 3-oxobutanoate' });
    expect(r.verdict).toBe('NOT_RUNNABLE');
    expect(r.detail).toContain('ethyl 3-oxobutanoate');
  });
  it('a family that is named but is not a row of the map fails and says what the data holds', () => {
    const r = runAnyCompoundCase(state, ctx, { ...base, reacts: ['Families that are not in the data'] });
    expect(r.verdict).toBe('FAIL');
    expect(r.detail).toContain('no such row');
  });
  it('a case that asks nothing passes', () => {
    expect(runAnyCompoundCase(state, ctx, base).verdict).toBe('PASS');
  });
});

// ---- review of 15 Dec, part 9: own cards, "only together with", WRONG / NOT KNOWN, a world that reads typed compounds ----
describe('the any_compound runner: what counts', () => {
  const fam = (body: string, name: string) => chemClass(body, name, 'functional_group');
  const phenols = fam('phenol', 'Phenols');
  const alcohols = fam('alcohol', 'Alcohols');
  const acids = fam('acid', 'Acids');
  const test = reagent('fecl3', 'Ferric chloride', { families: ['oxidant'] });
  const other = reagent('other', 'Other', { families: ['oxidant'] });
  const phenol = species('phenol-s', 'Phenol', { classes: ['phenol'] });
  const ownCard = reaction({ slug: 'own', name: 'Ferric chloride test for phenol', scope: 'specific', participants: [{ ref: sp('phenol-s'), role: 'reactant' }, { ref: rg('fecl3'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('phenol-s') }] }] });
  const together = reaction({ slug: 'together', name: 'Needs two', scope: 'generic', participants: [{ ref: cl('alcohol'), role: 'reactant' }, { ref: rg('fecl3'), role: 'reagent' }, { ref: rg('other'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: cl('acid') }] }] });
  const both = species('both-s', 'Both', { classes: ['alcohol', 'phenol'] });
  const state = stateOf(phenols, alcohols, acids, test, other, phenol, both, ownCard, together);
  const ctx = contextOf(state);
  const stateOfRecordsWith = (fact: never) => stateOf(phenols, alcohols, acids, test, other, phenol, both, ownCard, together, fact);
  const make = (over: Partial<AnyCompoundCase>): AnyCompoundCase => ({ id: 'ac-y', compound: 'Phenol', reagent: 'Ferric chloride', reacts: [], does_not_react: [], ...over });

  it('a compound\'s own card counts for reacts, and says so', () => {
    const r = runAnyCompoundCase(state, ctx, make({ reacts: ['Phenols'] }));
    expect(r.verdict).toBe('PASS');
    expect(r.detail).toContain('own card');
  });
  it('"only together with" passes reacts, with what is missing, and never does_not_react', () => {
    const asked = make({ compound: 'Both', reacts: ['Alcohols'] });
    const r = runAnyCompoundCase(state, ctx, asked);
    expect(r.verdict).toBe('PASS');
    expect(r.detail).toContain('Only together with Other');
    expect(runAnyCompoundCase(state, ctx, make({ compound: 'Both', does_not_react: ['Alcohols'] })).verdict).toBe('FAIL');
  });
  it('a FAIL is WRONG when the data says the opposite, NOT KNOWN when it does not say', () => {
    const fact = { id: 'nrf_a', kind: 'no_reaction_fact', reactant: cl('acid'), reagent: rg('fecl3'), reason: 'No.', provenance: { origin: 'seed', createdAt: '2026-09-26T00:00:00.000Z', updatedAt: '2026-09-26T00:00:00.000Z' } } as never;
    const s = stateOf(phenols, alcohols, acids, test, other, phenol, both, ownCard, together, fact, species('acidic', 'Acidic', { classes: ['acid'] }));
    const wrong = runAnyCompoundCase(s, contextOf(s), make({ compound: 'Acidic', reacts: ['Acids'] }));
    expect(wrong.detail).toContain('WRONG Acids: expected reacts, data says does not react');
    const unknown = runAnyCompoundCase(state, ctx, make({ compound: 'Both', reacts: ['Phenols'], does_not_react: ['Acids'] }));
    expect(unknown.detail).toContain('NOT KNOWN');
  });
  it('a fact on the compound itself passes does_not_react for a family it is in, said "own fact"', () => {
    const third = reagent('third', 'Third', { families: ['oxidant'] });
    const fact = { id: 'nrf_own', kind: 'no_reaction_fact', reactant: sp('both-s'), reagent: rg('third'), reason: 'No.', provenance: { origin: 'seed', createdAt: '2026-09-26T00:00:00.000Z', updatedAt: '2026-09-26T00:00:00.000Z' } } as never;
    const s = stateOf(phenols, alcohols, acids, test, other, third, phenol, both, ownCard, together, fact);
    const r = runAnyCompoundCase(s, contextOf(s), make({ compound: 'Both', reagent: 'Third', does_not_react: ['Alcohols'] }));
    expect(r.verdict).toBe('PASS');
    expect(r.detail).toContain('own fact');
  });
  it('an own fact does not override "only together with"', () => {
    const fact = { id: 'nrf_own', kind: 'no_reaction_fact', reactant: sp('both-s'), reagent: rg('other'), reason: 'No.', provenance: { origin: 'seed', createdAt: '2026-09-26T00:00:00.000Z', updatedAt: '2026-09-26T00:00:00.000Z' } } as never;
    const s = stateOfRecordsWith(fact);
    const r = runAnyCompoundCase(s, contextOf(s), make({ compound: 'Both', reagent: 'Other', does_not_react: ['Alcohols'] }));
    expect(r.verdict).toBe('FAIL');
    expect(r.detail).toContain('only together');
  });
  it('a reagent may be a compound of the data', () => {
    expect(runAnyCompoundCase(state, ctx, make({ reagent: 'Phenol' })).verdict).not.toBe('NOT_RUNNABLE');
  });
  it('with a world, a compound the data does not have is read and judged by its groups', async () => {
    const world = { compounds: async () => ({ ctx, refs: [sp('both-s')], problems: [undefined] }) } as never;
    const r = await runAnyCompoundCaseWith(state, undefined, make({ compound: 'a structure code', reacts: ['Alcohols'] }), world);
    expect(r.verdict).toBe('PASS');
    const none = { compounds: async () => ({ ctx, refs: [undefined], problems: ['the groups do not fit'] }) } as never;
    expect((await runAnyCompoundCaseWith(state, undefined, make({ compound: 'zzz' }), none)).verdict).toBe('NOT_RUNNABLE');
  });
});
