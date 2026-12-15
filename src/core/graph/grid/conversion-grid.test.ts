/**
 * Feature G1, the conversion grid: rows are families a compound is in, columns the families it can be turned into. A cell is the general cards
 * whose reactant family is the row (or a family above it) and whose main product family is the column; an empty cell with a two-step path
 * through one intermediate family says "2 steps via X". Hand-made records; the real data is checked in the bank and the e2e.
 */
import { describe, expect, it } from 'vitest';
import type { Reaction } from '@/core/schema';
import { chemClass, cl, contextOf, reaction, reagent, rg, stateOf } from '@/test-support/graph-state';
import { conversionGrid, defaultGridFamilies } from './conversion-grid';

const fam = (body: string, name: string, parents: string[] = []) => chemClass(body, name, 'functional_group', { parents });
const A = fam('aa', 'Alcohols');
const A1 = fam('aa1', 'Primary alcohols', ['aa']);
const B = fam('bb', 'Aldehydes');
const C = fam('cc', 'Acids');
const D = fam('dd', 'Esters');
const E = fam('ee', 'Alkenes');
const ox = reagent('ox', 'Mild oxidant', { families: ['oxidant'] });
const ox2 = reagent('ox2', 'Strong oxidant', { families: ['oxidant'] });
const edge = (slug: string, name: string, from: string, to: string, using = 'ox') =>
  reaction({ slug, name, scope: 'generic', participants: [{ ref: cl(from), role: 'reactant' }, { ref: rg(using), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: cl(to) }] }], });
const r1 = edge('a-b', 'Mild oxidation of alcohols', 'aa', 'bb');
const r2 = edge('b-c', 'Oxidation of aldehydes', 'bb', 'cc', 'ox2');
const r3 = edge('c-d', 'Esterification', 'cc', 'dd');
const specific = reaction({ slug: 'ex', name: 'Ethanol to ethanal', scope: 'specific', participants: [{ ref: cl('dd'), role: 'reactant' }, { ref: rg('ox'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: cl('ee') }] }] });
const state = stateOf(A, A1, B, C, D, E, ox, ox2, r1, r2, r3, specific);
const ctx = contextOf(state);
const ids = [A, A1, B, C, D, E].map((f) => f.id);

describe('conversionGrid', () => {
  const grid = conversionGrid(ctx, ids);
  const cell = (from: string, to: string) => grid.cells[ids.indexOf(from as never)]?.[ids.indexOf(to as never)];
  it('a one-step cell lists the cards with their reagents', () => {
    expect(cell(A.id, B.id)).toMatchObject({ kind: 'one_step', cards: [{ reactionId: r1.id, name: 'Mild oxidation of alcohols', reagents: ['Mild oxidant'] }] });
  });
  it('a card written for a family applies to the families under it', () => {
    expect(cell(A1.id, B.id)).toMatchObject({ kind: 'one_step', cards: [{ reactionId: r1.id }] });
  });
  it('a card written for a family below the row is offered, marked as only for that family; never a plain cell', () => {
    const sub = edge('sub', 'Oxidation of primary alcohols', 'aa1', 'cc', 'ox2');
    const g = conversionGrid(contextOf(stateOf(A, A1, B, C, ox, ox2, sub)), [A.id, C.id]);
    expect(g.cells[0]?.[1]).toMatchObject({ kind: 'one_step', cards: [{ reactionId: sub.id, onlyFor: 'Primary alcohols' }] });
  });
  it('an empty cell with a path through one family says so, with both cards', () => {
    expect(cell(A.id, C.id)).toMatchObject({ kind: 'two_step', via: { familyId: B.id, name: 'Aldehydes' }, first: { reactionId: r1.id }, second: { reactionId: r2.id } });
  });
  it('a pair with no path, and a family to itself, is empty', () => {
    expect(cell(C.id, A.id)).toEqual({ kind: 'none' });
    expect(cell(A.id, A.id)).toEqual({ kind: 'none' });
  });
  it('a specific reaction (an example) never makes a cell', () => {
    expect(cell(D.id, E.id)).toEqual({ kind: 'none' });
  });
  it('is deterministic and keeps the order it was given', () => {
    expect(conversionGrid(ctx, ids)).toEqual(grid);
    expect(grid.families.map((f) => f.familyId)).toEqual(ids);
  });
  it('a card outside the chosen exam makes no cell, and the cell says it is hidden', () => {
    const scoped = { ...ctx, scopeOf: (ref: { id: string }) => (ref.id === r1.id ? ('outside' as const) : ('unmapped' as const)) };
    const g = conversionGrid(scoped, ids);
    expect(g.cells[ids.indexOf(A.id)]?.[ids.indexOf(B.id)]).toEqual({ kind: 'none' });
    expect(g.hidden).toBe(1);
  });
  it('a card with limits is marked, never silently a plain one', () => {
    const limited = { ...edge('a-b-lim', 'Limited oxidation', 'aa', 'bb'), applicability: { limits: [{ id: 'lim_x', participantId: 'prt_a', when: { classId: 'cls_aa1' }, effect: 'no_reaction', note: 'n' }] } } as never as Reaction;
    const g = conversionGrid(contextOf(stateOf(A, A1, B, ox, limited)), [A.id, B.id]);
    expect(g.cells[0]?.[1]).toMatchObject({ kind: 'one_step', cards: [{ hasLimits: true }] });
  });
  it('the default families are the ones with the most cards, then by name, at most n', () => {
    const picked = defaultGridFamilies(ctx, 3);
    expect(picked.length).toBe(3);
    expect(picked).toEqual(defaultGridFamilies(ctx, 3));
    expect(new Set(picked).size).toBe(3);
  });
});

// ---- review of 15 Dec, part 8 (F12): a way the data excludes is not offered; the other reactant is shown ----
describe('conversionGrid: limits and the other reactant', () => {
  const limitOn = (card: Reaction, classId: string, extra: object = {}): Reaction => ({ ...card, applicability: { limits: [{ id: 'lim_g', participantId: card.participants[0]?.id, when: { classId }, effect: 'no_reaction', note: 'It does not fit.', ...extra } as never] } }) as Reaction;
  const make = (...records: unknown[]) => contextOf(stateOf(A, A1, B, C, D, ox, ox2, ...(records as never[])));
  it('leaves out a card whose limit without a condition covers the row\'s family', () => {
    const g = conversionGrid(make(limitOn(edge('ab', 'Oxidation of alcohols', 'aa', 'bb'), 'cls_aa1')), [A1.id, B.id]);
    expect(g.cells[0]?.[1]).toEqual({ kind: 'none' });
  });
  it('keeps a card whose limit is for a family only part of the row (the row is above it)', () => {
    const g = conversionGrid(make(limitOn(edge('ab', 'Oxidation of alcohols', 'aa', 'bb'), 'cls_aa1')), [A.id, B.id]);
    expect(g.cells[0]?.[1]).toMatchObject({ kind: 'one_step', cards: [{ hasLimits: true }] });
  });
  it('keeps a card whose limit holds only under a condition: the limit is shown, never used to hide', () => {
    const g = conversionGrid(make(limitOn(edge('ab', 'Oxidation of alcohols', 'aa', 'bb'), 'cls_aa1', { condition: 'when hot' })), [A1.id, B.id]);
    expect(g.cells[0]?.[1]).toMatchObject({ kind: 'one_step' });
  });
  it('leaves out a two-step way whose second card excludes the middle family', () => {
    const first = edge('ab', 'First', 'aa', 'bb');
    const second = limitOn(edge('bc', 'Second', 'bb', 'cc', 'ox2'), 'cls_bb');
    expect(conversionGrid(make(first, second), [A.id, C.id]).cells[0]?.[1]).toEqual({ kind: 'none' });
  });
  it('shows the other reactant of a card with two', () => {
    const two = reaction({ slug: 'two-reactants', name: 'Two reactants', scope: 'generic', participants: [{ ref: cl('aa'), role: 'reactant' }, { ref: cl('cc'), role: 'reactant' }, { ref: rg('ox'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: cl('dd') }] }] });
    const g = conversionGrid(make(two), [A.id, D.id]);
    expect(g.cells[0]?.[1]).toMatchObject({ kind: 'one_step', cards: [{ alsoWith: ['Acids'] }] });
  });
});
