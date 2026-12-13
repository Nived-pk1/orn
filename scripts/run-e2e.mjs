// Step T (T1.1): `npm run e2e` = the parallel projects of the three engines, THEN the serial (timing-sensitive) ones, so a serial spec never shares the
// machine with another test. Any other Playwright argument is passed on to both passes. With an explicit --project the arguments go through as they are.
import { spawnSync } from 'node:child_process';
import { closeLeftOver, listeners } from './preview-ports.mjs';

const args = process.argv.slice(2);
// step 9.10: the preview servers this run starts are closed on every way out (a finished run, a failed one, Ctrl+C)
const before = listeners();
process.on('exit', () => closeLeftOver(before));
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit(130));

const run = (extra) => spawnSync('npx', ['playwright', 'test', ...extra, ...args], { stdio: 'inherit', shell: true }).status ?? 1;

if (args.some((arg) => arg === '--project' || arg.startsWith('--project='))) process.exit(run([]));
const parallel = run(['--project=chromium', '--project=firefox', '--project=webkit']);
const serial = run(['--project=chromium-serial', '--project=firefox-serial', '--project=webkit-serial']);
process.exit(parallel !== 0 ? parallel : serial);
