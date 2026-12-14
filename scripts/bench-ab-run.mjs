// Step 9.10 (reviewer, 14 Dec): how `bench:ab` runs its passes, apart so it can be tested without a benchmark. One side is built (its
// worktree), measured and removed before the next one is made, so two sides are never on the machine together; each pass says its memory.
import { spawn } from 'node:child_process';
import { freemem, totalmem } from 'node:os';

/** N passes per side, taken A B A B. `drop` runs for every tree `make` returned, also when its pass fails. */
export async function runSides({ a, b, runs, make, measure, drop }) {
  const passes = { a: [], b: [] };
  for (let n = 1; n <= runs; n += 1) {
    for (const [side, commit] of [['a', a], ['b', b]]) {
      const tree = make(commit, { n, runs, side });
      try {
        passes[side].push(await measure(tree));
      } finally {
        drop(tree);
      }
    }
  }
  return passes;
}

const everySecond = (read) => {
  const timer = setInterval(read, 1000);
  return () => clearInterval(timer);
};

/** Runs `work` and reads the machine's free memory meanwhile. The figures are the whole machine's, other programs included. */
export async function watchMemory(work, { total = totalmem(), free = freemem, every = everySecond } = {}) {
  const start = free();
  let lowest = start;
  const read = () => {
    lowest = Math.min(lowest, free());
  };
  const stop = every(read);
  try {
    const result = await work();
    read();
    return { result, memory: { peakUsedBytes: total - lowest, riseBytes: start - lowest, lowestFreeBytes: lowest } };
  } finally {
    stop();
  }
}

const gb = (bytes) => `${(bytes / 1024 ** 3).toFixed(1)} GB`;

export const memoryWords = (memory) => `memory: peak ${gb(memory.peakUsedBytes)} used on the machine (+${gb(memory.riseBytes)} over the start), lowest free ${gb(memory.lowestFreeBytes)}`;

/** One benchmark pass in its own process, run to its end (its output closed) before this answers. */
export function measurePass({ commit, dir }) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/bench-run-once.mjs'], { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] });
    const out = [];
    const errors = [];
    child.stdout.on('data', (chunk) => out.push(chunk));
    child.stderr.on('data', (chunk) => errors.push(chunk));
    child.on('error', reject);
    child.on('close', (status) => {
      if (status !== 0) return reject(new Error(`${commit}: the benchmark failed\n${Buffer.concat(errors).toString('utf8')}`));
      try {
        resolve(JSON.parse(Buffer.concat(out).toString('utf8')));
      } catch (error) {
        reject(error);
      }
    });
  });
}
