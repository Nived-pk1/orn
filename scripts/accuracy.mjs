#!/usr/bin/env node
// npm run accuracy -- <export.orn.json>   (step 9.2 B4, plan G3)
// Runs every data/accuracy/cases-*.json on a dataset file with the app's own route search and prints PASS / FAIL / NOT RUNNABLE per case with how it is
// offered (CLEAN / MARKED / WRONG), and the known-failing list with its reasons. Read-only: the file is read here and nowhere else, nothing is written.
// Exit 0 always for a printed run (the publishing gate only prints in 9.2); 2 on usage; 1 when the file cannot be read or parsed.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { register } from 'tsx/esm/api';
import { printAccuracy } from './accuracy-report.mjs';

const file = process.argv[2];
if (file === undefined || process.argv.length > 3) {
  console.error('usage: npm run accuracy -- <export.orn.json>');
  process.exit(2);
}
const root = fileURLToPath(new URL('..', import.meta.url));
register({ tsconfig: join(root, 'tsconfig.json') });
let bytes;
try {
  bytes = readFileSync(file);
} catch (error) {
  console.error(`accuracy: cannot read ${file} (${error instanceof Error ? error.message : String(error)})`);
  process.exit(1);
}
const done = await printAccuracy(bytes);
if (!done.ok) {
  console.error(`accuracy: ${done.message}`);
  process.exit(1);
}
