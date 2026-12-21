/** Step 9.13: the case runner's own parts, one test per kind of case: positions, crowded, not sure, and a numbering it cannot read. */
import { describe, expect, it } from 'vitest';
import type { DirectingAnswer } from '@/core/ring-directing';
import { smilesGraph, type SmilesGraph } from '@/core/ring-directing';
import { compareAnswer, formulaOfToken, numberingOf, type DirectCase } from './direct-bank';

const testCase = (over: Partial<DirectCase>): DirectCase => ({ id: 'x', compound: '', card: '', numbering: 'C1 carries the CH3, C4 the OH.', positions: [3, 5], page: '', reasons: [], ...over });
// 4-methylphenol: atoms 1..6 are the ring; OH on atom 4 of the code, CH3 first
const graph = smilesGraph('Cc1ccc(O)cc1') as SmilesGraph;
const answer = (positions: number[], crowded: number[] = []): DirectingAnswer => ({ kind: 'positions', positions, crowded, groups: [{ locant: 1, rules: [], shape: 'a' }, { locant: 4, rules: [], shape: 'b' }], ringAtoms: [4, 3, 2, 1, 7, 6], rings: 1 });

describe('the direct case runner', () => {
  it('reads group formulas and numbering sentences', () => {
    expect(formulaOfToken('N(CH3)3+')).toEqual({ N: 1, C: 3, H: 9 });
    expect(formulaOfToken('second phenyl ring')).toEqual({ C: 6, H: 5 });
    expect([...(numberingOf('C1 and C3 carry CH3.')?.keys() ?? [])]).toEqual([1, 3]);
    expect([...(numberingOf('C1 carries the NH3+ (anilinium ion); SMILES given.')?.keys() ?? [])]).toEqual([1]);
    expect(numberingOf('-')).toBeUndefined();
  });

  it('positions: the answer is turned to the case’s numbering by the groups', () => {
    // the answer counts from OH: [2, 6] beside it; the case counts from CH3, where those are 3 and 5
    expect(compareAnswer(testCase({}), answer([2, 6]), graph)).toEqual({ passed: true, detail: '' });
    expect(compareAnswer(testCase({}), answer([3, 5]), graph).passed).toBe(false);
  });

  it('crowded must be the same too', () => {
    expect(compareAnswer(testCase({ positions: [3, 5], crowded: [2] }), answer([2, 6]), graph).passed).toBe(false);
  });

  it('not sure passes only on not sure', () => {
    expect(compareAnswer(testCase({ positions: 'not_sure' }), { kind: 'not_sure', reason: 'no_tie_breaker' }, graph).passed).toBe(true);
    expect(compareAnswer(testCase({ positions: 'not_sure' }), answer([2]), graph).passed).toBe(false);
    expect(compareAnswer(testCase({ positions: 'not_sure' }), { kind: 'none' }, graph).passed).toBe(false);
    expect(compareAnswer(testCase({}), { kind: 'not_sure', reason: 'no_tie_breaker' }, graph).passed).toBe(false);
  });

  it('a numbering that fits no turn of the ring fails', () => {
    expect(compareAnswer(testCase({ numbering: 'C1 carries the NO2, C4 the OH.' }), answer([2, 6]), graph)).toMatchObject({ passed: false, detail: expect.stringContaining('no numbering') as unknown });
  });
});
