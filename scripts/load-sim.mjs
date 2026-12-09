// Stands in for "the owner is watching a video and in a Meet call" (load-proof step, 2026-12-09): keeps about half of the CPU cores 100% busy until it is
// stopped (Ctrl+C, or `--seconds N`). For the load-proof runs of `npm run check` only; never part of a check or a deploy.
import { availableParallelism } from 'node:os';
import { Worker, isMainThread } from 'node:worker_threads';

if (!isMainThread) {
  // a worker spins: no sleeping, so its core stays busy
  for (;;) Math.sqrt(Math.random() * 1e9);
}

const cores = availableParallelism();
const busy = Math.max(1, Math.floor(cores / 2));
const secondsFlag = process.argv.indexOf('--seconds');
const seconds = secondsFlag > -1 ? Number(process.argv[secondsFlag + 1]) : undefined;
const workers = Array.from({ length: busy }, () => new Worker(new URL(import.meta.url)));
console.log(`load-sim: ${busy} of ${cores} cores kept busy${seconds === undefined ? ' until stopped (Ctrl+C)' : ` for ${seconds} s`}`);
const stop = () => {
  for (const worker of workers) void worker.terminate();
  setTimeout(() => process.exit(0), 200);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
if (seconds !== undefined) setTimeout(stop, seconds * 1000);
