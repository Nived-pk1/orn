// `npm run check:speed` (load-proof step, 2026-12-09): the speed budgets (test:timing, then bench:compare). They are measurements: they wait for a quiet
// laptop first, never run while it is busy, and are never retried. Run it at gates and before a deploy (docs/RELEASE.md).
import { spawn } from 'node:child_process';
import { waitForQuiet } from './cpu-sampler.mjs';

const THRESHOLD_PCT = 25;
const QUIET_MS = 30_000;
const LIGHT_USE_MINUTES = Number(process.env.ORN_SPEED_MINUTES ?? 12);

/** `npm run x` as one command string (needs the shell on Windows); a Node script is started directly. */
const run = (command, args) =>
  new Promise((resolve) => {
    const child = command === 'npm' ? spawn(`npm ${args.join(' ')}`, { stdio: 'inherit', shell: true }) : spawn(command, args, { stdio: 'inherit' });
    child.on('exit', (code) => resolve(code ?? 1));
    child.on('error', () => resolve(1));
  });

console.log(`Speed check: waiting for a quiet laptop (about ${LIGHT_USE_MINUTES} min of light use needed)`);
const waited = await waitForQuiet({ thresholdPct: THRESHOLD_PCT, quietMs: QUIET_MS });
console.log(`Speed check: the laptop was quiet (below ${THRESHOLD_PCT}% for ${QUIET_MS / 1000} s) after ${Math.round(waited / 1000)} s; measuring now. Please keep it quiet until this ends.`);
let code = await run('npm', ['run', 'test:timing']);
if (code === 0) code = await run('npm', ['run', 'bench:compare']);
console.log(code === 0 ? '\nSpeed check: every budget held.' : `\nSpeed check: a budget failed (exit ${code}). It is not retried: the budgets are unchanged.`);
process.exit(code);
