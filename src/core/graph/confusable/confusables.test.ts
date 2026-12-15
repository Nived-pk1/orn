/**
 * Feature G4, "Don't confuse with": for a general card, the few other general cards a student most easily mixes it up with (same family,
 * related reagents, a different result) and the one thing that decides between them, in the data's own names. Hand-made records.
 */
import { describe, expect, it } from 'vitest';
import type { Reaction, ReactionLimit } from '@/core/schema';
import { celsius, kelvin } from '@/test-support/demo/kit';
import { chemClass, cl, contextOf, reaction, reagent, rg, sp, species, stateOf } from '@/test-support/graph-state';
import { confusables } from './confusables';

const family = (body: string, name: string, parents: string[] = []) => chemClass(body, name, 'functional_group', { parents });
const halides = family('halide', 'Haloalkanes');
const alcohols = family('alcohol', 'Alcohols');
const alkenes = family('alkene', 'Alkenes');
const iodides = family('iodide', 'Iodides');
const ketones = family('ketone', 'Ketones');
const esters = family('ester', 'Esters');
const aqueous = reagent('aqkoh', 'Aqueous KOH', { species: 'aqkoh-s', families: ['base', 'nucleophile'] });
const alcoholic = reagent('alckoh', 'Alcoholic KOH', { species: 'alckoh-s', families: ['base'] });
const iodide = reagent('nai', 'Sodium iodide', { species: 'nai-s', families: ['nucleophile'] });
const mild = reagent('nabh4', 'Sodium borohydride', { species: 'nabh4-s', families: ['reductant'] });
const strong = reagent('lah', 'Lithium aluminium hydride', { species: 'lah-s', families: ['reductant'] });
const peroxide = reagent('peroxide', 'Peroxide', { families: ['radical_initiator'] });
const hbr = reagent('hbr', 'HBr', { species: 'hbr-s', families: ['acid'] });
const species_ = ['aqkoh-s', 'alckoh-s', 'nai-s', 'nabh4-s', 'lah-s', 'hbr-s'].map((id) => species(id, id));

const card = (slug: string, name: string, from: string, using: ReturnType<typeof rg>[], to: string, extra: Partial<Parameters<typeof reaction>[0]> = {}) =>
  reaction({ slug, name, scope: 'generic', participants: [{ ref: cl(from), role: 'reactant' }, ...using.map((ref) => ({ ref, role: 'reagent' as const }))], outcomes: [{ sel: 'major', products: [{ ref: cl(to) }] }], ...extra });
const substitution = card('sub', 'Substitution of haloalkanes', 'halide', [rg('aqkoh')], 'alcohol', { stages: [{ kind: 'reaction', members: [0, 1], params: { solventCharacter: ['aqueous'] } }] });
const elimination = card('elim', 'Elimination from haloalkanes', 'halide', [rg('alckoh')], 'alkene', { stages: [{ kind: 'reaction', members: [0, 1], params: { solventCharacter: ['alcoholic'] } }] });
const finkelstein = card('fink', 'Iodide exchange', 'halide', [rg('nai')], 'iodide');
const ketoneReduction = card('kred', 'Reduction of ketones', 'ketone', [rg('nabh4')], 'alcohol');
const esterMild = card('est-mild', 'Mild reduction of esters', 'ester', [rg('nabh4')], 'alcohol');
const esterStrong = card('est-strong', 'Strong reduction of esters', 'ester', [rg('lah')], 'alcohol');
const hbrPlain = card('hbr', 'Addition of HBr', 'alkene', [rg('hbr')], 'halide');
const hbrPeroxide = card('hbr-per', 'Addition of HBr with peroxide', 'alkene', [rg('hbr'), rg('peroxide')], 'halide');
const cold = card('cold', 'Reaction in the cold', 'ketone', [rg('nabh4')], 'alcohol', { stages: [{ kind: 'reaction', members: [0, 1], params: { temperature: celsius(0) } }] });
const hot = card('hot', 'Reaction hot', 'ketone', [rg('nabh4')], 'alcohol', { stages: [{ kind: 'reaction', members: [0, 1], params: { temperature: kelvin(443) } }] });
const everything = [halides, alcohols, alkenes, iodides, ketones, esters, aqueous, alcoholic, iodide, mild, strong, peroxide, hbr, ...species_, substitution, elimination, finkelstein, ketoneReduction, esterMild, esterStrong, hbrPlain, hbrPeroxide, cold, hot];
const ctx = contextOf(stateOf(...everything));
const idOf = (r: Reaction): string => r.id;

describe('confusables', () => {
  it('alcoholic against aqueous KOH on haloalkanes: the reagent is the deciding difference, in the data\'s names', () => {
    const [first] = confusables(ctx, idOf(substitution));
    expect(first).toMatchObject({ reactionId: elimination.id, deciding: 'reagent' });
    expect(first?.difference).toContain('Aqueous KOH');
    expect(first?.difference).toContain('Alcoholic KOH');
  });
  it('mild against strong hydride on esters', () => {
    expect(confusables(ctx, idOf(esterMild))[0]).toMatchObject({ reactionId: esterStrong.id, deciding: 'reagent' });
  });
  it('HBr with and without peroxide: the extra reagent decides', () => {
    const [first] = confusables(ctx, idOf(hbrPlain));
    expect(first).toMatchObject({ reactionId: hbrPeroxide.id, deciding: 'reagent' });
    expect(first?.difference).toContain('Peroxide');
  });
  it('the same reagents under other conditions: the first condition that differs decides', () => {
    expect(confusables(ctx, idOf(cold)).find((p) => p.reactionId === hot.id)).toMatchObject({ deciding: 'temperature' });
  });
  it('a card of another family is never offered', () => {
    expect(confusables(ctx, idOf(substitution)).map((p) => p.reactionId)).not.toContain(ketoneReduction.id);
  });
  it('at most three, the closest first, and a card is never its own pair', () => {
    const pairs = confusables(ctx, idOf(substitution));
    expect(pairs.length).toBeLessThanOrEqual(3);
    expect(pairs.map((p) => p.reactionId)).not.toContain(substitution.id);
    expect(pairs.map((p) => p.reactionId)).toEqual([elimination.id, finkelstein.id]);
  });
  it('is deterministic', () => {
    expect(confusables(ctx, idOf(substitution))).toEqual(confusables(ctx, idOf(substitution)));
  });
  it('for a chosen compound, a card the data excludes is flagged and never usable', () => {
    const start = species('chosen', 'Chosen halide', { classes: ['halide'] });
    const limited = { ...elimination, applicability: { limits: [{ id: 'lim_x', participantId: elimination.participants[0]?.id, when: { classId: 'cls_halide' }, effect: 'other_reaction', note: 'It substitutes instead.' } as unknown as ReactionLimit] } } as Reaction;
    const withStart = contextOf(stateOf(...everything.filter((r) => r !== elimination), start, limited));
    const pair = confusables(withStart, idOf(substitution), { compoundId: start.id }).find((p) => p.reactionId === elimination.id);
    expect(pair).toMatchObject({ usable: false });
    expect(pair?.reason).toContain('It substitutes instead.');
    expect(confusables(withStart, idOf(substitution), { compoundId: start.id }).find((p) => p.reactionId === finkelstein.id)).toMatchObject({ usable: true });
  });
  it('is empty for a reaction that is not a general card', () => {
    expect(confusables(ctx, 'rxn_missing')).toEqual([]);
    void sp;
  });
});
