import { describe, expect, it } from 'vitest';
import type { CanonicalState, Species } from '@/core/schema';
import { MAX_CLASS_PROBES, membershipPlan } from './plan-species';

const stateOf = (count: number): CanonicalState =>
  ({
    records: {
      class: Object.fromEntries(Array.from({ length: count }, (_, i) => [`cls_${String(i).padStart(4, '0')}`, { id: `cls_${String(i).padStart(4, '0')}`, parentIds: [], generic: { smarts: '[CX4]' } }])),
    },
  }) as unknown as CanonicalState;
const species = { id: 'spc_x', classIds: [], structure: { format: 'smiles', value: 'C' } } as unknown as Species;

describe('CHEM-007 probes (step 8.7: no family of the real data is left unchecked)', () => {
  it('tries every class pattern of a dataset with more than 100 of them, and says nothing is left out', () => {
    const plan = membershipPlan(stateOf(124), species);
    expect(plan.probes).toHaveLength(124);
    expect(plan.notCompared).toEqual([]);
  });

  it('is still bounded, and what is beyond the bound is said', () => {
    expect(MAX_CLASS_PROBES).toBe(500);
    const plan = membershipPlan(stateOf(MAX_CLASS_PROBES + 3), species);
    expect(plan.probes).toHaveLength(MAX_CLASS_PROBES);
    expect(plan.notCompared).toEqual([{ ruleId: 'CHEM-007', reason: `only the first 500 of 503 class SMARTS were tried` }]);
  });
});

describe('the classes a species LISTS are probed first (step 8.7b G): a "suggest review" is never lost to the bound', () => {
  it('a listed class that sorts after the bound is still tried, first', () => {
    const last = `cls_${String(MAX_CLASS_PROBES + 2).padStart(4, '0')}`;
    const state = stateOf(MAX_CLASS_PROBES + 3);
    const plan = membershipPlan(state, { ...species, classIds: [last, 'cls_0007'] } as unknown as Species);
    expect(plan.classIds.slice(0, 2)).toEqual(['cls_0007', last]);
    expect(plan.classIds).toHaveLength(MAX_CLASS_PROBES);
    expect(new Set(plan.classIds).size).toBe(MAX_CLASS_PROBES);
  });
});
