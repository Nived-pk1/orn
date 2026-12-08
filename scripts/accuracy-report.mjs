// The accuracy bank on one dataset's bytes (step 9.2 B4), printed: used by `npm run accuracy` and by publishing, which runs it in its own
// process (step 9.3c: a second Node start meant a second TypeScript compile on every accepted publish). The caller has registered tsx.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Prints the results. `{ ok: false, message }` when the dataset cannot be parsed. */
export async function printAccuracy(bytes) {
  const { migrationRunner } = await import('../src/core/migrations/index.ts');
  const { parseImportSource } = await import('../src/io/index.ts');
  const { stateOfRecords } = await import('../src/test-support/legacy-map-kit.ts');
  const { CaseFileSchema, KnownFailingSchema, reportLines, runBank } = await import('../src/test-support/accuracy-bank.ts');
  const parsed = await parseImportSource({ fileName: 'x.orn.json', bytes: new Blob([bytes]) }, { runner: migrationRunner });
  if (!parsed.ok) return { ok: false, message: parsed.message };
  const records = Object.values(parsed.result.records).flat();
  const state = stateOfRecords(records);
  const dir = join(fileURLToPath(new URL('..', import.meta.url)), 'data', 'accuracy');
  const cases = readdirSync(dir)
    .filter((name) => /^cases-.*\.json$/.test(name))
    .sort()
    .flatMap((name) => CaseFileSchema.parse(JSON.parse(readFileSync(join(dir, name), 'utf8'))));
  const known = KnownFailingSchema.parse(JSON.parse(readFileSync(join(dir, 'known-failing.json'), 'utf8')));
  const { createBankFacts } = await import('../src/test-support/bank-facts.ts');
  const facts = await createBankFacts()(state);
  const report = runBank(state, cases, known, facts.data);
  console.log(`quarantined on parse: ${parsed.result.quarantined.length}; records ${records.length}`);
  for (const line of reportLines(report, known)) console.log(line);
  if (facts.unavailable || facts.problems.length > 0) console.log(`structure checks: ${facts.unavailable ? 'did not run' : 'ran'}; patterns that could not be read: ${facts.problems.length}`);
  if (report.nowPassing.length > 0) console.log(`known failing that now pass (remove them): ${report.nowPassing.join(', ')}`);
  return { ok: true };
}
