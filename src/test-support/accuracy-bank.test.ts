/** Step 9.2 B: the bank runner's three results, NOT RUNNABLE, strict, maxSteps and condition (a hand-made dataset, no real names). */
import { describe, expect, it } from 'vitest';
import { chemClass, cl, reaction, sp, species, stateOf } from './graph-state';
import { CaseFileSchema, CaseSchema, duplicateIds, reportLines, runBank, runCase, type Case } from './accuracy-bank';

const alkenes = chemClass('alkene', 'Alkenes', 'functional_group');
const alcohols = chemClass('alcohol', 'Alcohols', 'functional_group');
const ethene = species('ethene', 'Ethene', { classes: ['alkene'] });
const ethanol = species('ethanol', 'Ethanol', { classes: ['alcohol'] });
const propanol = species('propanol', 'Propan-1-ol', { classes: ['alcohol'] });
const acid = species('h2so4', 'Sulfuric acid');
const stated = reaction({ slug: 'stated', name: 'Ethene to ethanol', scope: 'specific', participants: [{ ref: sp('ethene'), role: 'reactant' }, { ref: sp('h2so4'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('ethanol') }] }] });
const general = reaction({ slug: 'general', name: 'Alkene hydration', scope: 'generic', participants: [{ ref: cl('alkene'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
const state = stateOf(alkenes, alcohols, ethene, ethanol, propanol, acid, stated, general);
const src = { book: 'NCERT', page: 'p.1' };
const c = (over: Partial<Case>): Case => ({ id: 'x', from: 'Ethene', to: 'Ethanol', expect: 'must_offer', source: src, ...over });

describe('the three results', () => {
  it('WRONG: a stated card offers it as fine', () => {
    expect(runCase(state, c({ expect: 'must_not_offer' }))).toMatchObject({ offering: 'WRONG', passed: false });
    expect(runCase(state, c({ expect: 'must_offer' }))).toMatchObject({ offering: 'WRONG', passed: true });
  });
  it('MARKED: only a class-level step offers it; must_not_offer passes unless strict', () => {
    const marked = c({ to: 'Propan-1-ol', expect: 'must_not_offer' });
    expect(runCase(state, marked)).toMatchObject({ offering: 'MARKED', passed: true });
    expect(runCase(state, { ...marked, strict: true })).toMatchObject({ offering: 'MARKED', passed: false });
    expect(runCase(state, { ...marked, expect: 'must_warn' })).toMatchObject({ offering: 'MARKED', passed: true });
  });
  it('CLEAN: nothing offered; must_offer fails with "not offered"', () => {
    const none = c({ from: 'Ethanol', to: 'Ethene' });
    expect(runCase(state, { ...none, expect: 'must_not_offer' })).toMatchObject({ offering: 'CLEAN', passed: true });
    expect(runCase(state, none)).toMatchObject({ offering: 'CLEAN', passed: false, detail: 'not offered' });
  });
  it('must_warn fails when offered without a mark', () => {
    expect(runCase(state, c({ expect: 'must_warn' }))).toMatchObject({ offering: 'WRONG', passed: false });
  });
});

describe('NOT RUNNABLE is counted, never a pass and never a failure of the product', () => {
  it('a name that does not resolve', () => {
    const result = runCase(state, c({ from: 'Unobtainium' }));
    expect(result).toMatchObject({ offering: 'NOT_RUNNABLE', passed: false });
    expect(result.detail).toContain('Unobtainium');
    const report = runBank(state, [c({ id: 'a', from: 'Unobtainium' }), c({ id: 'b', expect: 'must_not_offer' })], { maxCount: 1, cases: [{ id: 'b', reason: 'a stated card makes it' }] });
    expect(report.counts).toEqual({ CLEAN: 0, MARKED: 0, WRONG: 1, NOT_RUNNABLE: 1 });
    expect(report.newFailures).toEqual([]);
  });
  it('a reagent that does not resolve', () => {
    expect(runCase(state, c({ reagent: 'Unobtainium acid' })).offering).toBe('NOT_RUNNABLE');
  });
});

describe('reagent, condition and steps', () => {
  it('a reagent filter keeps only routes whose reaction uses it', () => {
    expect(runCase(state, c({ reagent: 'Sulfuric acid', expect: 'must_not_offer' })).offering).toBe('WRONG');
    expect(runCase(state, c({ reagent: 'Ethanol', expect: 'must_not_offer' })).offering).toBe('CLEAN');
  });
  it('maxSteps defaults to 1: a two-step route is not found unless asked for', () => {
    const two = c({ from: 'Ethene', to: 'Propan-1-ol', expect: 'must_offer' });
    expect(runCase(state, two).offering).toBe('MARKED');
    expect(runCase(state, { ...two, maxSteps: 2 }).passed).toBe(true);
  });
  it('a condition must appear in the step\'s variant words', () => {
    expect(runCase(state, c({ condition: 'alcoholic', expect: 'must_not_offer' })).offering).toBe('CLEAN');
  });
});

describe('the case format is strict', () => {
  it('rejects an unknown field and an unknown expectation', () => {
    expect(CaseSchema.safeParse({ ...c({}), colour: 'red' }).success).toBe(false);
    expect(CaseSchema.safeParse({ ...c({}), expect: 'maybe' }).success).toBe(false);
    expect(CaseSchema.safeParse(c({ maxSteps: 2, condition: 'aqueous', strict: true })).success).toBe(true);
  });
});

describe('known failing may only shrink', () => {
  it('a known case that now passes is reported so it is removed; an unknown id is reported', () => {
    const report = runBank(state, [c({ id: 'p', expect: 'must_offer' })], { maxCount: 2, cases: [{ id: 'p', reason: 'was wrong once' }, { id: 'gone', reason: 'no such case any more' }] });
    expect(report.nowPassing).toEqual(['p']);
    expect(report.unknownKnown).toEqual(['gone']);
  });
});

describe('9.2 polish e: PASS or FAIL per case, the state beside it', () => {
  it('a passing must_offer case offered as fine reads PASS, not just WRONG', () => {
    const known = { maxCount: 0, cases: [] };
    const report = runBank(state, [c({ id: 'p', expect: 'must_offer' }), c({ id: 'f', expect: 'must_not_offer' }), c({ id: 'n', from: 'Unobtainium' })], known);
    expect(report.verdicts).toEqual({ PASS: 1, FAIL: 1, NOT_RUNNABLE: 1 });
    const lines = reportLines(report, known);
    expect(lines[0]).toBe('accuracy bank: 3 cases: PASS 1, FAIL 1, NOT RUNNABLE 1');
    expect(lines.some((l) => /^p\s+PASS\s+WRONG/.test(l))).toBe(true);
    expect(lines.some((l) => /^f\s+FAIL\s+WRONG\s+offered as fine/.test(l))).toBe(true);
    expect(lines.some((l) => /^n\s+NOT RUNNABLE/.test(l))).toBe(true);
  });
});

describe('the chemistry facts (design step 3) reach the cases', () => {
  const limited = { ...general, applicability: { limits: [{ id: 'lim_one', participantId: general.participants[0]?.id, when: { smarts: '[X]', match: 'present' }, effect: 'no_reaction', note: 'No.' }] } };
  const data = stateOf(alkenes, alcohols, ethene, ethanol, propanol, acid, limited as never);
  const cases = [c({ to: 'Propan-1-ol', expect: 'must_not_offer', strict: true })];
  const known = { maxCount: 0, cases: [] };
  it('without them the route is offered as not checked; with them the limit removes it', () => {
    expect(runBank(data, cases, known).counts.MARKED).toBe(1);
    expect(runBank(data, cases, known, { carbon: {}, matches: { '[X]': { spc_ethene: true } } }).counts.CLEAN).toBe(1);
  });
});

describe('a family reagent is satisfied by a compound in it (step 9.10)', () => {
  const salts = chemClass('silver', 'Silver salts', 'compound_class');
  const halides = chemClass('halide', 'Halides', 'functional_group');
  const bromo = species('bromoethane', 'Bromoethane', { classes: ['halide'] });
  const chloro = species('chloroethane', 'Chloroethane', { classes: ['halide'] });
  const salt = species('silver-ethanoate', 'Silver ethanoate', { classes: ['silver'] });
  const card = reaction({ slug: 'ester', name: 'Halide with a silver salt', scope: 'generic', participants: [{ ref: cl('halide'), role: 'reactant' }, { ref: cl('silver'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('ethanol') }] }] });
  const data = stateOf(alcohols, salts, halides, bromo, chloro, salt, ethanol, acid, card);
  const ask = (reagent: string, from = 'Bromoethane') => runCase(data, c({ from, reagent }));
  it('a member counts, and so does the family named itself', () => {
    expect(ask('Silver ethanoate').passed).toBe(true);
    expect(ask('Silver salts').passed).toBe(true);
  });
  it('a compound outside the family does not', () => {
    expect(ask('Sulfuric acid')).toMatchObject({ offering: 'CLEAN', passed: false });
  });
  it('the compound carried into the step is not counted as its own reagent', () => {
    expect(ask('Chloroethane')).toMatchObject({ offering: 'CLEAN', passed: false });
  });
});

describe('two cases never share an id (step 9.10)', () => {
  it('a file with a repeated id is refused, and the repeats are named', () => {
    const twice = [c({ id: 'a' }), c({ id: 'b' }), c({ id: 'a', from: 'Ethanol' })];
    expect(duplicateIds(twice)).toEqual(['a']);
    expect(CaseFileSchema.safeParse(twice).success).toBe(false);
    expect(CaseFileSchema.safeParse([c({ id: 'a' }), c({ id: 'b' })]).success).toBe(true);
  });
});
