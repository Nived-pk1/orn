/** The reagent box finds reagents AND compounds, each substance once: a reagent and the compound it is count as one (review of 15 Dec, F7). */
import { describe, expect, it } from 'vitest';
import { chemClass, contextOf, reagent, rg, sp, species, stateOf } from '@/test-support/graph-state';
import { onePerSubstance } from './pick-substances';

const water = reagent('water', 'Water', { species: 'water-s', families: ['reductant'] });
const waterS = species('water-s', 'Water');
const ammonia = species('ammonia', 'Ammonia');
const alone = reagent('alone', 'Lone reagent', { families: ['reductant'] });
const state = stateOf(chemClass('xx', 'X', 'functional_group'), water, waterS, ammonia, alone);

describe('onePerSubstance', () => {
  it('keeps the reagent and drops the compound it is', () => {
    const hits = [{ ref: sp('water-s'), title: 'Water' }, { ref: rg('water'), title: 'Water' }, { ref: sp('ammonia'), title: 'Ammonia' }];
    expect(onePerSubstance(contextOf(state), hits).map((h) => `${h.ref.kind}:${h.ref.id}`)).toEqual(['reagent:rgt_water', 'species:spc_ammonia']);
  });
  it('keeps a compound no reagent record is, and a reagent that is no compound', () => {
    const hits = [{ ref: sp('ammonia'), title: 'Ammonia' }, { ref: rg('alone'), title: 'Lone reagent' }];
    expect(onePerSubstance(contextOf(state), hits)).toEqual(hits);
  });
  it('never lists the same record twice and keeps the order of the first appearance', () => {
    const hits = [{ ref: sp('ammonia'), title: 'Ammonia' }, { ref: sp('ammonia'), title: 'Ammonia' }];
    expect(onePerSubstance(contextOf(state), hits)).toHaveLength(1);
  });
  it('drops families: a reagent is a substance, not a group', () => {
    const hits = [{ ref: { kind: 'class', id: 'cls_xx' } as never, title: 'X' }];
    expect(onePerSubstance(contextOf(state), hits)).toEqual([]);
  });
});
