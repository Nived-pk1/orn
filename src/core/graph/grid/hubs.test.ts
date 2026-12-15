/**
 * Feature G2, "Learn these first": the general cards that most conversions between the main families go through, ranked by how many
 * conversions of the conversion grid they appear in. Derived, deterministic, never stored. Hand-made records.
 */
import { describe, expect, it } from 'vitest';
import { chemClass, cl, contextOf, reaction, reagent, rg, stateOf } from '@/test-support/graph-state';
import { hubReactions } from './hubs';

const fam = (body: string, name: string, parents: string[] = []) => chemClass(body, name, 'functional_group', { parents });
const [A, B, C, D] = [fam('aa', 'Alcohols'), fam('bb', 'Aldehydes'), fam('cc', 'Acids'), fam('dd', 'Esters')];
const ox = reagent('ox', 'Oxidant', { families: ['oxidant'] });
const edge = (slug: string, name: string, from: string, to: string) =>
  reaction({ slug, name, scope: 'generic', participants: [{ ref: cl(from), role: 'reactant' }, { ref: rg('ox'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: cl(to) }] }] });
const ab = edge('a-b', 'Alcohol to aldehyde', 'aa', 'bb');
const bc = edge('b-c', 'Aldehyde to acid', 'bb', 'cc');
const cd = edge('c-d', 'Acid to ester', 'cc', 'dd');
const ids = [A.id, B.id, C.id, D.id];
const ctx = contextOf(stateOf(A, B, C, D, ox, ab, bc, cd));

describe('hubReactions', () => {
  const result = hubReactions(ctx, ids, 2);
  it('counts every conversion a card is in: a card of a two-step path counts once for each', () => {
    // conversions with a path: A>B (ab), B>C (bc), C>D (cd), A>C (ab,bc), B>D (bc,cd), A>D is 3 steps: none
    expect(result.conversions).toBe(5);
    expect(result.ranked.map((r) => [r.name, r.count])).toEqual([['Aldehyde to acid', 3], ['Acid to ester', 2]]);
  });
  it('ties are by name, so the same data gives the same order', () => {
    expect(hubReactions(ctx, ids, 3).ranked.map((r) => r.name)).toEqual(['Aldehyde to acid', 'Acid to ester', 'Alcohol to aldehyde']);
    expect(hubReactions(ctx, ids, 3)).toEqual(hubReactions(ctx, ids, 3));
  });
  it('says how many conversions the chosen cards are in, never more than there are', () => {
    expect(result.covered).toBe(4); // A>B is only in the card that was not chosen
    expect(hubReactions(ctx, ids, 1).covered).toBe(3);
  });
  it('is empty, and says so by its counts, when no card links two families', () => {
    const none = hubReactions(contextOf(stateOf(A, B)), [A.id, B.id], 5);
    expect(none).toMatchObject({ ranked: [], conversions: 0, covered: 0 });
  });
});
