// `npm run check` (load-proof step, 2026-12-09): the same steps in the same order as before, with the machine's CPU use sampled every 5 s and printed at
// the end ("machine busy: avg X%, peak Y%"), so a failure can be read as load or real. The first failing step stops the run, as `&&` did.
import { spawn } from 'node:child_process';
import { startCpuSampler } from './cpu-sampler.mjs';

const STEPS = ['typecheck', 'lint', 'lint:deps', 'check:size', 'check:hardcode', 'check:colours', 'check:control-chars', 'check:bench-budgets', 'test'];

/** `npm run x` as one command string (needs the shell on Windows); a Node script is started directly. */
const run = (command, args) =>
  new Promise((resolve) => {
    const child = command === 'npm' ? spawn(`npm ${args.join(' ')}`, { stdio: 'inherit', shell: true }) : spawn(command, args, { stdio: 'inherit' });
    child.on('exit', (code) => resolve(code ?? 1));
    child.on('error', () => resolve(1));
  });

const sampler = startCpuSampler(5_000);
const startedAt = Date.now();
let code = await run(process.execPath, ['scripts/print-test-workers.mjs']);
for (const step of STEPS) {
  if (code !== 0) break;
  code = await run('npm', ['run', step]);
  if (code !== 0) console.log(`\ncheck: step "${step}" failed (exit ${code})`);
}
const load = sampler.stop();
console.log(`\nmachine busy: avg ${load.avg.toFixed(0)}%, peak ${load.peak.toFixed(0)}% (every 5 s, ${load.samples} samples, ${Math.round((Date.now() - startedAt) / 1000)} s; this includes the check itself)`);
process.exit(code);
