#!/usr/bin/env node
// npm run accuracy -- <export.orn.json>   (step 9.2 B4, plan G3)
// Runs every data/accuracy/cases-*.json on a dataset file with the app's own route search and prints CLEAN / MARKED / WRONG / NOT RUNNABLE, every
// WRONG case by id, and the known-failing list with its reasons. Read-only: the file is read here and nowhere else, nothing is written.
// Exit 0 always for a printed run (the publishing gate only prints in 9.2); 2 on usage; 1 when the file cannot be read or parsed.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { register } from 'tsx/esm/api';

const file = process.argv[2];
if (file === undefined || process.argv.length > 3) {
  console.error('usage: npm run accuracy -- <export.orn.json>');
  process.exit(2);
}
const root = fileURLToPath(new URL('..', import.meta.url));
register({ tsconfig: join(root, 'tsconfig.json') });
const { migrationRunner } = await import('../src/core/migrations/index.ts');
const { parseImportSource } = await import('../src/io/index.ts');
const { stateOfRecords } = await import('../src/test-support/legacy-map-kit.ts');
const { CaseFileSchema, KnownFailingSchema, reportLines, runBank } = await import('../src/test-support/accuracy-bank.ts');

let bytes;
try {
  bytes = readFileSync(file);
} catch (error) {
  console.error(`accuracy: cannot read ${file} (${error instanceof Error ? error.message : String(error)})`);
  process.exit(1);
}
const parsed = await parseImportSource({ fileName: 'x.orn.json', bytes: new Blob([bytes]) }, { runner: migrationRunner });
if (!parsed.ok) {
  console.error(`accuracy: ${parsed.message}`);
  process.exit(1);
}
const records = Object.values(parsed.result.records).flat();
const state = stateOfRecords(records);
const dir = join(root, 'data', 'accuracy');
const cases = readdirSync(dir)
  .filter((name) => /^cases-.*\.json$/.test(name))
  .sort()
  .flatMap((name) => CaseFileSchema.parse(JSON.parse(readFileSync(join(dir, name), 'utf8'))));
const known = KnownFailingSchema.parse(JSON.parse(readFileSync(join(dir, 'known-failing.json'), 'utf8')));
const report = runBank(state, cases, known);
console.log(`quarantined on parse: ${parsed.result.quarantined.length}; records ${records.length}`);
for (const line of reportLines(report, known)) console.log(line);
for (const r of report.results) console.log(`${r.id.padEnd(9)} ${r.offering.padEnd(12)} ${r.passed ? 'pass' : 'FAIL'} ${r.detail}`);
if (report.nowPassing.length > 0) console.log(`known failing that now pass (remove them): ${report.nowPassing.join(', ')}`);
