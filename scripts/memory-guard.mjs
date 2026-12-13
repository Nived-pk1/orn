// Step 9.10 item 5: the laptop ran out of memory during browser tests (10, 11 and 12 Dec). Before a Playwright run the free memory is read and
// the worker count is chosen from it, and the choice is printed. Used by playwright.config.ts; TEST_STRATEGY §1.
import { freemem } from 'node:os';

export const LOW_MEMORY_BYTES = 6 * 1024 ** 3;
const DEFAULT_WORKERS = 3;

const gb = (bytes) => (bytes / 1024 ** 3).toFixed(1);

/** ORN_FAKE_FREE_GB says how much is free, to prove the low case on a machine that has plenty. */
export function freeBytes(env = process.env, read = freemem) {
  const told = Number(env.ORN_FAKE_FREE_GB);
  return Number.isFinite(told) && told > 0 ? told * 1024 ** 3 : read();
}

export function chooseWorkers({ freeBytes: free, asked }) {
  const wanted = Number.isInteger(asked) && asked > 0 ? asked : DEFAULT_WORKERS;
  const workers = free < LOW_MEMORY_BYTES ? 1 : wanted;
  const why = free < LOW_MEMORY_BYTES ? ` (under ${LOW_MEMORY_BYTES / 1024 ** 3} GB; asked for ${wanted})` : '';
  return { workers, words: `memory guard: ${gb(free)} GB free, ${workers} worker${workers === 1 ? '' : 's'}${why}` };
}
