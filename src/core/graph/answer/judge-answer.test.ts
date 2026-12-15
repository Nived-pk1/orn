/**
 * Feature F1, "Check my answer": each step of a student's answer is a one-step query judged with route search's own verdict code. Hand-made
 * records with neutral names.
 */
import { describe, expect, it } from 'vitest';
import type { Reaction, ReactionLimit } from '@/core/schema';
import { chemClass, cl, contextOf, reaction, reagent, rg, sp, species, stateOf } from '@/test-support/graph-state';
import { judgeAnswer } from './judge-answer';

const family = (body: string, name: string) => chemClass(body, name, 'functional_group');
const alpha = family('alpha', 'Alpha family');
const beta = family('beta', 'Beta family');
const hydride = reagent('hydride', 'Mild hydride', { species: 'hydride-s', families: ['reductant'] });
const oxidant = reagent('oxidant', 'Oxidiser', { species: 'oxidant-s', families: ['oxidant'] });
const hydrideS = species('hydride-s', 'Mild hydride compound');
const oxidantS = species('oxidant-s', 'Oxidiser compound');
const start = species('start', 'Start compound', { classes: ['alpha'] });
const made = species('made', 'Made compound', { classes: ['beta'] });
const other = species('other', 'Other compound', { classes: ['beta'] });
const special = species('special', 'Special compound', { classes: ['alpha'] });

const generic = reaction({ slug: 'generic', name: 'Alpha to beta', scope: 'generic', participants: [{ ref: cl('alpha'), role: 'reactant' }, { ref: rg('hydride'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: cl('beta') }] }] });
const example = { ...reaction({ slug: 'example', name: 'Start to made', scope: 'specific', participants: [{ ref: sp('start'), role: 'reactant' }, { ref: rg('hydride'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('made') }] }] }), instanceOfId: generic.id } as Reaction;
const refusing = { ...generic, applicability: { limits: [{ id: 'lim_special', participantId: generic.participants[0]?.id, when: { classId: 'cls_alpha' }, effect: 'no_reaction', note: 'It is not reduced here.' } as unknown as ReactionLimit] } } as Reaction;

const answerOf = (from: string, reagents: ReturnType<typeof rg>[], to: string) => ({ from: sp(from), reagents, to: sp(to) });
const run = (records: readonly Reaction[], steps: ReturnType<typeof answerOf>[]) => judgeAnswer(contextOf(stateOf(alpha, beta, hydride, oxidant, hydrideS, oxidantS, start, made, other, special, ...records)), steps);

describe('judgeAnswer', () => {
  it('a step the data states with the reagents listed works, and names the card', () => {
    const [step] = run([generic, example], [answerOf('start', [rg('hydride')], 'made')]);
    expect(step).toMatchObject({ kind: 'works', reactionId: example.id });
    expect(step?.words).toEqual([]);
  });
  it('a general card for the family, with no stated product for this compound, is "works for the family"', () => {
    const [step] = run([generic, example], [answerOf('special', [rg('hydride')], 'other')]);
    expect(step?.kind).toBe('family_only');
    expect(step?.reactionId).toBe(generic.id);
    expect(step?.words.join(' ')).toContain('Not checked for Special compound');
  });
  it('a compound the data says gives another product here: "gives mainly something else"', () => {
    const [step] = run([generic, example], [answerOf('start', [rg('hydride')], 'other')]);
    expect(step).toMatchObject({ kind: 'something_else', why: 'statedOther' });
    expect(step?.words.join(' ')).toContain('gives a different product');
  });
  it('a wrong reagent: no card makes it from these reagents, said in those words', () => {
    const [step] = run([generic, example], [answerOf('start', [rg('oxidant')], 'made')]);
    expect(step).toMatchObject({ kind: 'does_not_work', why: 'no_card' });
    expect(step?.words).toEqual(['ORN has no reaction with these reagents that makes Made compound from Start compound.']);
  });
  it('the reagent the card takes can be given as its compound, and the other way round', () => {
    expect(run([generic, example], [answerOf('start', [sp('hydride-s') as never], 'made')])[0]?.kind).toBe('works');
  });
  it('a limit the data states: does not work, with the data\'s own note', () => {
    const [step] = run([refusing], [answerOf('start', [rg('hydride')], 'other')]);
    expect(step).toMatchObject({ kind: 'does_not_work', why: 'excluded' });
    expect(step?.words.join(' ')).toContain('It is not reduced here.');
  });
  it('a card needing a reagent the student did not list is not used', () => {
    expect(run([generic, example], [answerOf('start', [], 'made')])[0]).toMatchObject({ kind: 'does_not_work', why: 'no_card' });
  });
  it('a "does not react" fact is the reason, with the data\'s words', () => {
    const fact = { id: 'nrf_alpha', kind: 'no_reaction_fact', reactant: cl('alpha'), reagent: rg('oxidant'), reason: 'Alpha is not oxidised.', provenance: { origin: 'seed', createdAt: '2026-09-26T00:00:00.000Z', updatedAt: '2026-09-26T00:00:00.000Z' } } as never;
    const steps = judgeAnswer(contextOf(stateOf(alpha, beta, hydride, oxidant, hydrideS, oxidantS, start, made, generic, fact)), [answerOf('start', [rg('oxidant')], 'made')]);
    expect(steps[0]).toMatchObject({ kind: 'does_not_work', why: 'fact' });
    expect(steps[0]?.words).toEqual(['Alpha is not oxidised.']);
  });
  it('a fact about one of several listed reagents is not the reason a combination fails', () => {
    const fact = { id: 'nrf_alpha', kind: 'no_reaction_fact', reactant: cl('alpha'), reagent: rg('oxidant'), reason: 'Alpha is not oxidised.', provenance: { origin: 'seed', createdAt: '2026-09-26T00:00:00.000Z', updatedAt: '2026-09-26T00:00:00.000Z' } } as never;
    const steps = judgeAnswer(contextOf(stateOf(alpha, beta, hydride, oxidant, hydrideS, oxidantS, start, made, generic, fact)), [answerOf('start', [rg('oxidant'), rg('hydride')], 'special')]);
    expect(steps[0]).toMatchObject({ kind: 'does_not_work', why: 'no_card' });
  });
  it('under a wrong step: what these reagents do to the compound instead', () => {
    const [step] = run([generic, example], [answerOf('start', [rg('hydride')], 'special')]);
    expect(step?.kind).not.toBe('works');
    expect(step?.instead.map((card) => card.name).sort()).toEqual(['Alpha to beta', 'Start to made']);
  });
  it('judges every step of a three-step answer on its own, in order', () => {
    const steps = run([generic, example], [answerOf('start', [rg('hydride')], 'made'), answerOf('made', [rg('hydride')], 'other'), answerOf('other', [rg('oxidant')], 'start')]);
    expect(steps.map((s) => [s.index, s.kind])).toEqual([[0, 'works'], [1, 'does_not_work'], [2, 'does_not_work']]);
  });
  it('a listed thing the card does not use: the step does not work (F2)', () => {
    const [step] = run([generic, example], [answerOf('start', [rg('hydride'), rg('oxidant')], 'made')]);
    expect(step?.kind).not.toBe('works');
    expect(step?.kind).not.toBe('family_only');
  });
  it('"instead" lists only cards whose needs the listed things meet (F8)', () => {
    const needsTwo = reaction({ slug: 'needs-two', name: 'Needs two', scope: 'generic', participants: [{ ref: cl('alpha'), role: 'reactant' }, { ref: rg('hydride'), role: 'reagent' }, { ref: rg('oxidant'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: cl('beta') }] }] });
    const [step] = run([generic, example, needsTwo], [answerOf('start', [rg('hydride')], 'special')]);
    expect(step?.instead.map((card) => card.name).sort()).toEqual(['Alpha to beta', 'Start to made']);
  });
  it('is deterministic', () => {
    const a = run([generic, example], [answerOf('start', [rg('hydride')], 'other')]);
    expect(run([generic, example], [answerOf('start', [rg('hydride')], 'other')])).toEqual(a);
  });
});
