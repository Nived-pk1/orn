/**
 * Step 9.10 item 2: the A/B benchmark at release. `bench:ab <commitA> <commitB>` measures both builds in one session and fails only if B is
 * more than 20% worse than A on an entry. The comparing is pure, so it is tested with made-up timings.
 */
import { describe, expect, it } from 'vitest';
import { compareRuns, leftoverTrees, medianRuns, REGRESSION_LIMIT } from '../../scripts/bench-ab-compare.mjs';

const entry = (operation: string, p99Ms: number, tier = 'normal', shape = 'mixed') => ({ operation, tier, shape, p99Ms });

describe('comparing two builds', () => {
  it('fails only an entry that is more than 20% worse in B', () => {
    expect(REGRESSION_LIMIT).toBe(0.2);
    const done = compareRuns([entry('a', 10), entry('b', 10), entry('c', 10)], [entry('a', 12), entry('b', 12.1), entry('c', 5)]);
    expect(done.worse).toEqual([{ key: 'b::normal::mixed', a: 10, b: 12.1, change: expect.closeTo(0.21, 5) as number }]);
    expect(done.compared).toBe(3);
  });

  it('fails only when it is also at least 0.05 ms slower: smaller ones are listed (reviewer, 20 Dec)', () => {
    const small = compareRuns([entry('a', 0.04)], [entry('a', 0.05)]); // +25%, 0.01 ms
    expect(small.worse).toEqual([]);
    expect(small.underFloor).toEqual([expect.objectContaining({ key: 'a::normal::mixed', change: expect.closeTo(0.25, 5) as number })]);
    expect(compareRuns([entry('a', 0.8)], [entry('a', 1)]).worse).toHaveLength(1); // +25%, 0.2 ms
    expect(compareRuns([entry('a', 0.1)], [entry('a', 0.15)]).worse).toHaveLength(1); // exactly the floor counts
    const slow = compareRuns([entry('a', 20 / 3)], [entry('a', (20 / 3) * 1.15)]); // +15%, 1 ms
    expect([slow.worse, slow.underFloor]).toEqual([[], []]);
  });

  it('says which entries only one side has, and never fails them', () => {
    const done = compareRuns([entry('old', 1), entry('a', 1)], [entry('a', 1), entry('new', 100)]);
    expect(done.worse).toEqual([]);
    expect(done.onlyA).toEqual(['old::normal::mixed']);
    expect(done.onlyB).toEqual(['new::normal::mixed']);
  });

  it('takes the median of several passes for each entry', () => {
    expect(medianRuns([[entry('a', 30)], [entry('a', 10)], [entry('a', 20)]])).toEqual([entry('a', 20)]);
    expect(medianRuns([[entry('a', 30)], [entry('a', 10)]])).toEqual([entry('a', 20)]);
  });
});

describe('worktrees a killed run left behind', () => {
  it('names only the ones this script makes', () => {
    const porcelain = ['worktree C:/repo', 'HEAD 1', '', 'worktree C:/Temp/orn-ab-Xy12/tree', 'HEAD 2', 'detached', '', 'worktree C:/other/audit-tree', ''].join('\n');
    expect(leftoverTrees(porcelain)).toEqual(['C:/Temp/orn-ab-Xy12/tree']);
  });
});
