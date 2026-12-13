#!/usr/bin/env node
// Gate D (step 6.9): the 27-reaction authoring run, Chromium only, in the Playwright project "gate-d" (not part of the regular e2e run).
// The project exists only when ORN_GATE_D is set, which this script does. Extra arguments go to Playwright.
import { spawnSync } from 'node:child_process';
import { closeLeftOver, listeners } from './preview-ports.mjs';

const before = listeners();
process.on('exit', () => closeLeftOver(before));
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit(130));

const result = spawnSync('npx', ['playwright', 'test', '--project=gate-d', ...process.argv.slice(2)], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, ORN_GATE_D: '1' },
});
process.exit(result.status ?? 1);
