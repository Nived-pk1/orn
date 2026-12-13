/**
 * Step 9.10 item 5: the memory guard. Before a Playwright run the free memory is read and the worker count chosen from it, and the preview
 * servers the run started are closed on every exit path. The choosing is pure, so it is tested with made-up numbers.
 */
import { describe, expect, it } from 'vitest';
import { chooseWorkers, freeBytes, LOW_MEMORY_BYTES } from '../../scripts/memory-guard.mjs';
import { leftOver, listenersIn } from '../../scripts/preview-ports.mjs';

const GB = 1024 ** 3;

describe('the worker count from the free memory', () => {
  it('takes one worker under 6 GB free, and says why', () => {
    const chosen = chooseWorkers({ freeBytes: 5.2 * GB, asked: 3 });
    expect(chosen.workers).toBe(1);
    expect(chosen.words).toBe('memory guard: 5.2 GB free, 1 worker (under 6 GB; asked for 3)');
  });

  it('keeps what was asked for from 6 GB up', () => {
    expect(LOW_MEMORY_BYTES).toBe(6 * GB);
    const chosen = chooseWorkers({ freeBytes: 6 * GB, asked: 3 });
    expect(chosen).toEqual({ workers: 3, words: 'memory guard: 6.0 GB free, 3 workers' });
  });

  it('never raises the count, and falls back to 3 for an asked value that is not a positive whole number', () => {
    expect(chooseWorkers({ freeBytes: 20 * GB, asked: 1 }).workers).toBe(1);
    expect(chooseWorkers({ freeBytes: 20 * GB, asked: Number('x') }).workers).toBe(3);
    expect(chooseWorkers({ freeBytes: 20 * GB, asked: 0 }).workers).toBe(3);
  });

  it('can be told the free memory, to prove the low case on a machine that has plenty', () => {
    expect(freeBytes({ ORN_FAKE_FREE_GB: '2' }, () => 9 * GB)).toBe(2 * GB);
    expect(freeBytes({}, () => 9 * GB)).toBe(9 * GB);
    expect(freeBytes({ ORN_FAKE_FREE_GB: 'plenty' }, () => 9 * GB)).toBe(9 * GB);
  });
});

const NETSTAT = `
Active Connections

  Proto  Local Address          Foreign Address        State           PID
  TCP    127.0.0.1:4173         0.0.0.0:0              LISTENING       111
  TCP    127.0.0.1:4174         0.0.0.0:0              LISTENING       222
  TCP    [::1]:4173             [::]:0                 LISTENING       111
  TCP    127.0.0.1:41730        0.0.0.0:0              LISTENING       333
  TCP    127.0.0.1:50000        127.0.0.1:4173         ESTABLISHED     444
`;

describe('the preview servers a run started', () => {
  it('reads who listens on the preview ports, and only there', () => {
    expect(listenersIn(NETSTAT, [4173, 4174])).toEqual([111, 222]);
  });

  it('closes only those that were not listening before the run', () => {
    expect(leftOver([111], [111, 222])).toEqual([222]);
    expect(leftOver([], [])).toEqual([]);
  });
});
