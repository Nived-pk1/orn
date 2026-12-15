/**
 * Step 9.3e: the general reactions of a compound's families, for the direct list ("may make X") and the species inspector ("of its
 * families"). Refused rows are returned apart with their reason; nothing is hidden or cut without a count.
 */
import { describe, expect, it } from 'vitest';
import type { Reaction } from '@/core/schema';
import { chemClass, cl, contextOf, reaction, sp, species, stateOf } from '@/test-support/graph-state';
import { rxnId } from '@/test-support/demo/reaction-kit';
import { familyMakes, familyTakes, MAX_FAMILY_ROWS } from './family-uses';

const halides = chemClass('halides', 'Alkyl halides', 'compound_class');
const tertiary = chemClass('tertiary', 'Tertiary halides', 'compound_class', { parents: ['halides'] });
const nitriles = chemClass('nitriles', 'Nitriles', 'compound_class');
const compounds = chemClass('compounds', 'Compounds', 'compound_class');
const alkanes = chemClass('alkanes', 'Alkanes', 'compound_class', { parents: ['compounds'] });
const tbu = species('tbu', 'tert-Butyl bromide', { classes: ['tertiary'] });
const mebr = species('mebr', 'Methyl bromide', { classes: ['halides'] });
const mecn = species('mecn', 'Ethanenitrile', { classes: ['nitriles'] });
const methane = species('methane', 'Methane', { classes: ['alkanes'] });
const cyanide = species('cyanide', 'Cyanide');

const general = (slug: string, name: string, from: string, to: string) =>
  reaction({ slug, name, scope: 'generic', participants: [{ ref: cl(from), role: 'reactant' }, { ref: sp('cyanide'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: cl(to) }] }] });
const substitution = general('sn', 'Cyanide substitution', 'halides', 'nitriles');
const hydrolysis = general('hyd', 'Alkaline hydrolysis', 'halides', 'compounds');
const elimination = general('elim', 'Elimination', 'tertiary', 'alkanes');
const halogenation = general('hal', 'Halogenation of alkanes', 'alkanes', 'halides');
const limited = (r: Reaction, over: Record<string, unknown> = {}): Reaction =>
  ({ ...r, applicability: { limits: [{ id: 'lim_sn', participantId: r.participants[0]?.id, when: { classId: 'cls_tertiary' }, effect: 'other_reaction', insteadReactionId: rxnId('elim'), note: 'Eliminates.', ...over }] } }) as unknown as Reaction;
const build = (...reactions: Reaction[]) => contextOf(stateOf(halides, tertiary, nitriles, compounds, alkanes, tbu, mebr, mecn, methane, cyanide, ...reactions));

describe('general reactions of the families of a species', () => {
  it('lists those whose reactant family holds it, through the class tree, sorted by name', () => {
    const uses = familyTakes(build(substitution, hydrolysis, elimination, halogenation), 'spc_tbu');
    expect(uses.rows.map((r) => r.name)).toEqual(['Alkaline hydrolysis', 'Cyanide substitution', 'Elimination']);
    expect(uses.refused).toEqual([]);
    expect(uses.more).toBe(0);
  });
  it('says route search words for an unchecked row, and marks it unchecked', () => {
    const [row] = familyTakes(build(substitution), 'spc_mebr').rows;
    expect(row?.lines).toEqual(['General reaction for Alkyl halides. Not checked for Methyl bromide: which product forms from it is not checked.']);
    expect(row?.unchecked).toBe(true);
  });
  it('a reaction that names the species is not listed again', () => {
    const named = reaction({ slug: 'named', name: 'Named', scope: 'generic', participants: [{ ref: cl('halides'), role: 'reactant' }, { ref: sp('mebr'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('nitriles') }] }] });
    expect(familyTakes(build(named), 'spc_mebr').rows).toEqual([]);
  });
  it('a reaction the data excludes is returned apart, with its reason and what happens instead', () => {
    const uses = familyTakes(build(limited(substitution), elimination), 'spc_tbu');
    expect(uses.rows.map((r) => r.name)).toEqual(['Elimination']);
    expect(uses.refused).toEqual([{ reactionId: substitution.id, name: 'Cyanide substitution', compound: 'tert-Butyl bromide', reason: 'The data says this reaction does not fit tert-Butyl bromide. Eliminates.', instead: { reactionId: elimination.id, name: 'Elimination' }, familyId: 'cls_halides' }]);
  });
  it('an example that takes it states the product: the row is checked', () => {
    const example = { ...reaction({ slug: 'ex', name: 'Methyl example', scope: 'specific', participants: [{ ref: sp('mebr'), role: 'reactant' }, { ref: sp('cyanide'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('mecn') }] }] }), instanceOfId: rxnId('sn') };
    const [row] = familyTakes(build(substitution, example), 'spc_mebr').rows;
    expect(row?.unchecked).toBe(false);
    expect(row?.lines).toEqual([]);
  });
});

describe('general reactions that may make a compound', () => {
  it('lists those whose main product is a family of it; without a chosen compound it is not checked', () => {
    const uses = familyMakes(build(substitution, halogenation), sp('mecn'), []);
    expect(uses.rows).toEqual([{ reactionId: substitution.id, name: 'Cyanide substitution', lines: ['General reaction making Nitriles. Not checked for a particular compound: which product forms is not checked.'], unchecked: true }]);
  });
  it('judges a chosen start in the reactant family, and returns its refusal apart', () => {
    const ctx = build(limited(substitution), elimination);
    expect(familyMakes(ctx, sp('mecn'), [sp('mebr')]).rows[0]?.lines).toEqual(['General reaction for Alkyl halides. Not checked for Methyl bromide: which product forms from it is not checked.']);
    const refused = familyMakes(ctx, sp('mecn'), [sp('tbu')]);
    expect(refused.rows).toEqual([]);
    expect(refused.refused[0]).toMatchObject({ compound: 'tert-Butyl bromide', instead: { reactionId: elimination.id } });
  });
  it('a class target lists nothing new and counts the ways that make a broader family', () => {
    const wide = general('wide', 'Wide', 'halides', 'compounds');
    const uses = familyMakes(build(wide, halogenation), cl('alkanes'), []);
    expect(uses.rows).toEqual([]);
    expect(uses.broader).toBe(1);
  });
  it('a species made through a wider family is listed, as route search does', () => {
    expect(familyMakes(build(hydrolysis), sp('methane'), []).rows.map((r) => r.name)).toEqual(['Alkaline hydrolysis']);
  });
});

describe('the cap', () => {
  const many = Array.from({ length: MAX_FAMILY_ROWS + 3 }, (_, i) => general(`m${i}`, `Way ${String(i).padStart(3, '0')}`, 'halides', 'nitriles'));
  it('keeps the first by name and counts the rest, in both lists', () => {
    const takes = familyTakes(build(...many), 'spc_mebr');
    expect(takes.rows).toHaveLength(MAX_FAMILY_ROWS);
    expect(takes.more).toBe(3);
    expect(takes.rows[0]?.name).toBe('Way 000');
    expect(familyMakes(build(...many), sp('mecn'), []).more).toBe(3);
  });
  it('the same data in another order gives the same answer', () => {
    expect(familyTakes(build(...[...many].reverse()), 'spc_mebr')).toEqual(familyTakes(build(...many), 'spc_mebr'));
  });
});
