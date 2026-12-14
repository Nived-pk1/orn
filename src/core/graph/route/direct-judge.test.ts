/** Step 9.3c section 7: the verdicts on one general reaction outside route search (the direct precursor list, the species inspector). */
import { describe, expect, it } from 'vitest';
import { chemFactsOf } from '@/core/applicability';
import type { Reaction } from '@/core/schema';
import { chemClass, cl, contextOf, reaction, sp, species, stateOf } from '@/test-support/graph-state';
import { rxnId } from '@/test-support/demo/reaction-kit';
import { directStepLines, speciesUseLines } from './direct-judge';

const alkenes = chemClass('alkene', 'Alkenes', 'functional_group');
const propene = species('propene', 'Propene', { classes: ['alkene'] });
const one = species('propan-1-ol', 'Propan-1-ol');
const two = species('propan-2-ol', 'Propan-2-ol');
const borane = species('borane', 'Borane');
const general = reaction({ slug: 'oxo', name: 'Anti addition', scope: 'generic', participants: [{ ref: cl('alkene'), role: 'reactant' }, { ref: sp('borane'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp('propan-1-ol') }] }] });
const family = general.participants[0]?.id ?? '';
const reagentSide = general.participants[1]?.id ?? '';
const limit = (participantId: string, classId: string, over: Record<string, unknown> = {}) => ({ id: 'lim_one', participantId, when: { classId }, effect: 'no_reaction', note: 'Too crowded.', ...over });
const withLimits = (...limits: unknown[]) => ({ ...general, applicability: { limits } }) as unknown as Reaction;
const build = (...reactions: Reaction[]) => contextOf(stateOf(alkenes, propene, one, two, borane, ...reactions));
const lines = (ctx: ReturnType<typeof build>, start = [sp('propene')]) => directStepLines(ctx, general.id, sp('propan-1-ol'), start);

describe('a general reaction in the direct list, for a chosen starting compound', () => {
  it('says what route search says for the same step', () => {
    expect(lines(build(general))).toEqual(['General reaction for Alkenes. Not checked for Propene: which product forms from it is not checked.']);
  });
  it('says nothing when no chosen compound is in the reactant family', () => {
    expect(lines(build(general), [])).toEqual([]);
    expect(lines(build(general), [sp('propan-2-ol')])).toEqual([]);
  });
  it('a limit that excludes the compound is said, with its note; the card is not hidden', () => {
    expect(lines(build(withLimits(limit(family, 'cls_alkene'))))).toEqual(['The data says this reaction does not fit Propene. Too crowded.']);
  });
  it('an example that gives something else is said', () => {
    const other = { ...reaction({ slug: 'mk', name: 'Hydration', scope: 'specific', participants: [{ ref: sp('propene'), role: 'reactant' }, { ref: sp('borane'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp('propan-2-ol') }] }] }), instanceOfId: rxnId('oxo') };
    expect(lines(build(general, other))).toEqual(['The data says Propene gives a different product here.']);
  });
});

describe('a general reaction that names the species (inspector)', () => {
  const alkaneLike = chemClass('hydride', 'Hydrides', 'functional_group');
  const member = species('borane', 'Borane', { classes: ['hydride'] });
  const ctxOf = (r: Reaction) => contextOf(stateOf(alkenes, alkaneLike, propene, one, member, r));
  it('says nothing when no limit matches it', () => {
    expect(speciesUseLines(ctxOf(general), general.id, 'spc_borane')).toEqual([]);
  });
  it('says a limit that excludes it, and a conditional one with its condition', () => {
    expect(speciesUseLines(ctxOf(withLimits(limit(reagentSide, 'cls_hydride'))), general.id, 'spc_borane')).toEqual(['The data says this reaction does not fit Borane. Too crowded.']);
    expect(speciesUseLines(ctxOf(withLimits(limit(reagentSide, 'cls_hydride', { condition: 'when wet' }))), general.id, 'spc_borane')).toEqual(['Limit when wet: Borane does not react. Too crowded.']);
  });
});

describe('the chosen compound can belong to the reactant family by pattern', () => {
  const organics = chemClass('organic', 'Organics', 'compound_class');
  const sub = chemClass('alkene', 'Alkenes', 'functional_group', { parents: ['organic'], formulaText: 'CnH2n' });
  const family = { ...sub, generic: { ...sub.generic, smarts: 'C=C' } };
  const butene = species('butene', 'Butene', { classes: ['organic'] });
  const data = stateOf(organics, family, butene, one, borane, general);
  const facts = (answer: boolean) => ({ ...contextOf(data), chemFacts: chemFactsOf({ carbon: {}, matches: { 'C=C': { spc_butene: answer } } }) });
  it('a member by pattern is spoken about; a non-member is not', () => {
    expect(directStepLines(facts(true), general.id, sp('propan-1-ol'), [sp('butene')])).toHaveLength(1);
    expect(directStepLines(facts(false), general.id, sp('propan-1-ol'), [sp('butene')])).toEqual([]);
  });
});
