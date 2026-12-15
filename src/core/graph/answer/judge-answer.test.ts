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
    expect(step).toMatchObject({ kind: 'not_in_data', why: 'needs_more' });
    expect(step?.words).toEqual(['ORN has no card for this step. That does not mean it is impossible.', 'The card also needs Mild hydride.', 'This card does not use Oxidiser.']);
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
    expect(run([generic, example], [answerOf('start', [], 'made')])[0]).toMatchObject({ kind: 'not_in_data', why: 'needs_more' });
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
    expect(steps[0]).toMatchObject({ kind: 'not_in_data' });
  });
  it('under a wrong step: what these reagents do to the compound instead', () => {
    const [step] = run([generic, example], [answerOf('start', [rg('hydride')], 'special')]);
    expect(step?.kind).not.toBe('works');
    expect(step?.instead.map((card) => card.name).sort()).toEqual(['Alpha to beta', 'Start to made']);
  });
  it('judges every step of a three-step answer on its own, in order', () => {
    const steps = run([generic, example], [answerOf('start', [rg('hydride')], 'made'), answerOf('made', [rg('hydride')], 'other'), answerOf('other', [rg('oxidant')], 'start')]);
    expect(steps.map((s) => [s.index, s.kind])).toEqual([[0, 'works'], [1, 'not_in_data'], [2, 'not_in_data']]);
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

// ---- review of 15 Dec, part 2: the product under a satisfied variant, listed things the card does not use, "no card" is not "impossible" ----
describe('judgeAnswer: variants, unused things, no card (F1, F2, F6, F8, F11)', () => {
  const strongH = reagent('strong-h', 'Strong hydride', { species: 'strong-s', families: ['reductant'] });
  const strongS = species('strong-s', 'Strong hydride compound');
  const diol = species('diol', 'The diol', { classes: ['beta'] });
  const hydroxy = species('hydroxy', 'The hydroxy ester', { classes: ['beta'] });
  const ketoEster = species('keto', 'The keto ester', { classes: ['alpha'] });
  // one card, two ways: the mild reagent gives the hydroxy ester, the strong one gives the diol
  const twoWays = reaction({
    slug: 'two-ways', name: 'Reduction of keto esters', scope: 'generic',
    participants: [{ ref: cl('alpha'), role: 'reactant' }, { ref: rg('hydride'), role: 'reagent' }, { ref: rg('strong-h'), role: 'reagent' }],
    variants: [{ label: 'With the mild hydride', members: [1] }, { label: 'With the strong hydride', members: [2] }],
    outcomes: [{ sel: 'major', variants: [0], products: [{ ref: sp('hydroxy') }] }, { sel: 'major', variants: [1], products: [{ ref: sp('diol') }] }],
  });
  // one card, one reagent, two conditions: cold gives one thing, hot gives another
  const cold = species('cold-made', 'The cold product', { classes: ['beta'] });
  const hot = species('hot-made', 'The hot product', { classes: ['beta'] });
  const sameReagent = reaction({
    slug: 'cold-hot', name: 'Cold or hot', scope: 'generic',
    participants: [{ ref: cl('alpha'), role: 'reactant' }, { ref: rg('oxidant'), role: 'reagent' }],
    variants: [{ label: 'Cold', params: {} }, { label: 'Hot', params: {} }],
    outcomes: [{ sel: 'major', variants: [0], products: [{ ref: sp('cold-made') }] }, { sel: 'major', variants: [1], products: [{ ref: sp('hot-made') }] }],
  });
  const world = [alpha, beta, hydride, oxidant, strongH, hydrideS, oxidantS, strongS, diol, hydroxy, ketoEster, cold, hot, start, made, other, special] as const;
  const runWorld = (records: readonly Reaction[], from: string, reagents: ReturnType<typeof rg>[], to: string) => judgeAnswer(contextOf(stateOf(...world, ...records)), [answerOf(from, reagents, to)])[0];

  it('F1: the reagents of one variant with the product of another do not "work"; the card also needs the other reagent', () => {
    const step = runWorld([twoWays], 'keto', [rg('hydride')], 'diol');
    expect(step?.kind).toBe('not_in_data');
    expect(step?.words.join(' ')).toContain('The card also needs Strong hydride.');
    expect(runWorld([twoWays], 'keto', [rg('strong-h')], 'hydroxy')?.kind).toBe('not_in_data');
  });
  it('F1: the reagents of a variant with its own product work, and what the other variant would give is not hidden', () => {
    // a card written for a family: "for the family", never refused
    expect(runWorld([twoWays], 'keto', [rg('hydride')], 'hydroxy')).toMatchObject({ kind: 'family_only', reactionId: twoWays.id });
    expect(runWorld([twoWays], 'keto', [rg('strong-h')], 'diol')).toMatchObject({ kind: 'family_only', reactionId: twoWays.id });
  });
  it('F1: the same reagents under other conditions give another product: "Works under", with what the other gives', () => {
    const step = runWorld([sameReagent], 'keto', [rg('oxidant')], 'cold-made');
    expect(step?.kind).toBe('family_only');
    expect(step?.words.join(' ')).toContain('Works under: Cold');
    expect(step?.words.join(' ')).toContain('Under Hot it gives The hot product');
    expect(runWorld([sameReagent], 'keto', [rg('oxidant')], 'hot-made')?.words.join(' ')).toContain('Works under: Hot');
  });
  it('F2: a listed thing the card does not use is said, and the step does not work', () => {
    const step = runWorld([twoWays], 'keto', [rg('hydride'), rg('oxidant')], 'hydroxy');
    expect(step?.kind).toBe('not_in_data');
    expect(step?.words.join(' ')).toContain('This card does not use Oxidiser.');
  });
  it('F6: no card at all is "not in the data", never "impossible"', () => {
    const step = runWorld([twoWays], 'start', [rg('oxidant')], 'made');
    expect(step?.kind).toBe('not_in_data');
    expect(step?.words[0]).toBe('ORN has no card for this step. That does not mean it is impossible.');
  });
  it('F6: a data refusal is still "does not work"', () => {
    const [step] = run([refusing], [answerOf('start', [rg('hydride')], 'other')]);
    expect(step?.kind).toBe('does_not_work');
  });
  it('a "does not react" fact is a reason only when no usable card runs with these reagents, and it carries its condition', () => {
    const fact = { id: 'nrf_alpha', kind: 'no_reaction_fact', reactant: cl('alpha'), reagent: rg('oxidant'), condition: 'in the cold', reason: 'Alpha is not oxidised.', provenance: { origin: 'seed', createdAt: '2026-09-26T00:00:00.000Z', updatedAt: '2026-09-26T00:00:00.000Z' } } as never;
    const withFact = (records: readonly Reaction[]) => judgeAnswer(contextOf(stateOf(...world, ...records, fact)), [answerOf('keto', [rg('oxidant')], 'made')])[0];
    expect(withFact([twoWays])).toMatchObject({ kind: 'does_not_work', why: 'fact' });
    expect(withFact([twoWays])?.words.join(' ')).toContain('in the cold');
    expect(withFact([sameReagent])?.why).not.toBe('fact');
  });
  it('a minor, by-product or coproduct product is its own sentence, not "shown for the family"', () => {
    const minor = reaction({ slug: 'minor', name: 'Minor card', scope: 'specific', participants: [{ ref: sp('start'), role: 'reactant' }, { ref: rg('hydride'), role: 'reagent' }], outcomes: [{ sel: 'minor', products: [{ ref: sp('made') }] }] });
    const [step] = judgeAnswer(contextOf(stateOf(...world, minor)), [answerOf('start', [rg('hydride')], 'made')]);
    expect(step?.kind).toBe('works');
    expect(step?.words.join(' ')).toContain('only as a minor product');
  });
  it('F8: "instead" leaves out a card the data excludes for this compound', () => {
    const excludedHere = { ...generic, id: 'rxn_alpha-excluded', name: 'Excluded card', applicability: { limits: [{ id: 'lim_x', participantId: generic.participants[0]?.id, when: { classId: 'cls_alpha' }, effect: 'no_reaction', note: 'No.' } as unknown as ReactionLimit] } } as Reaction;
    const [step] = judgeAnswer(contextOf(stateOf(...world, generic, excludedHere)), [answerOf('start', [rg('hydride')], 'special')]);
    expect(step?.instead.map((card) => card.name)).toEqual(['Alpha to beta']);
  });
});
