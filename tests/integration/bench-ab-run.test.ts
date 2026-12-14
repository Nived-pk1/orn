/**
 * Step 9.10 (reviewer, 14 Dec): `bench:ab` builds and measures one side at a time, so the two sides are never on the machine together, and it
 * says how much memory each pass took. The order and the memory reading are tested with made-up passes and one small real process.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { measurePass, memoryWords, runSides, watchMemory } from '../../scripts/bench-ab-run.mjs';

const GB = 1024 ** 3;

describe('one side at a time', () => {
  const log: string[] = [];
  const rig = (failOn?: string) => ({
    make: (side: string) => (log.push(`make ${side}`), side),
    measure: async (tree: string) => {
      log.push(`measure ${tree}`);
      if (tree === failOn) throw new Error('no');
      return tree;
    },
    drop: (tree: string) => void log.push(`drop ${tree}`),
  });

  it('drops a side before the next one is made, A B A B', async () => {
    log.length = 0;
    const passes = await runSides({ a: 'A', b: 'B', runs: 2, ...rig() });
    const one = (side: string) => [`make ${side}`, `measure ${side}`, `drop ${side}`];
    expect(log).toEqual([...one('A'), ...one('B'), ...one('A'), ...one('B')]);
    expect(passes).toEqual({ a: ['A', 'A'], b: ['B', 'B'] });
  });

  it('drops the side of a pass that failed, and starts no other', async () => {
    log.length = 0;
    await expect(runSides({ a: 'A', b: 'B', runs: 2, ...rig('B') })).rejects.toThrow('no');
    expect(log).toEqual(['make A', 'measure A', 'drop A', 'make B', 'measure B', 'drop B']);
  });
});

describe('peak memory', () => {
  it('is the most the machine used during the work, and the rise over the start', async () => {
    const free = [8, 5, 3, 7];
    let at = 0;
    let tick: () => void = () => undefined;
    const done = await watchMemory(
      async () => {
        for (let i = 0; i < 2; i += 1) tick();
        return 'result';
      },
      { total: 16 * GB, free: () => (free[at++] ?? 7) * GB, every: (read) => ((tick = read), () => undefined) },
    );
    expect(done.result).toBe('result');
    expect(done.memory).toEqual({ peakUsedBytes: 13 * GB, riseBytes: 5 * GB, lowestFreeBytes: 3 * GB });
    expect(memoryWords(done.memory)).toBe('memory: peak 13.0 GB used on the machine (+5.0 GB over the start), lowest free 3.0 GB');
  });

  it('a pass is one process run to its end; a failure carries what it printed', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'orn-pass-'));
    mkdirSync(join(dir, 'scripts'));
    const script = join(dir, 'scripts', 'bench-run-once.mjs');
    try {
      writeFileSync(script, 'process.stdout.write(JSON.stringify([{ operation: "a", p99Ms: 1 }]));');
      expect(await measurePass({ commit: 'x', dir })).toEqual([{ operation: 'a', p99Ms: 1 }]);
      writeFileSync(script, 'process.stderr.write("broke here"); process.exit(1);');
      await expect(measurePass({ commit: 'x', dir })).rejects.toThrow(/x: the benchmark failed[\s\S]*broke here/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
