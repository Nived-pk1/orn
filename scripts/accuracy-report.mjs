// The accuracy bank on one dataset's bytes (step 9.2 B4): used by `npm run accuracy` and by publishing, which runs it in its own process
// (step 9.3c: a second Node start meant a second TypeScript compile on every accepted publish). The caller has registered tsx.
// Step 9.10: publishing refuses on what `blockers` names, so the bank is run BEFORE anything is written.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

/** ORN_CASES_DIR alone when it is set (the tests); else the repository's cases and, where it is there, the content chat's chapter cases. */
export function caseFolders(env = process.env) {
  if (env.ORN_CASES_DIR !== undefined) return [resolve(env.ORN_CASES_DIR)];
  return [join(root, 'data', 'accuracy'), resolve(root, '..', 'fable-work', 'accuracy')].filter((dir) => existsSync(dir));
}

/**
 * Runs every `cases-*.json` of the folders. `{ ok: false, message }` when the dataset cannot be parsed. `lines` is what to print; `blockers`
 * names each case that refuses a publish: a `must_not_offer` case that failed, or any case that cannot run.
 */
export async function runAccuracy(bytes, folders = caseFolders()) {
  const { migrationRunner } = await import('../src/core/migrations/index.ts');
  const { parseImportSource } = await import('../src/io/index.ts');
  const { stateOfRecords } = await import('../src/test-support/legacy-map-kit.ts');
  const { CaseFileSchema, duplicateIds, KnownFailingSchema, reportLines, runBank } = await import('../src/test-support/accuracy-bank.ts');
  const parsed = await parseImportSource({ fileName: 'x.orn.json', bytes: new Blob([bytes]) }, { runner: migrationRunner });
  if (!parsed.ok) return { ok: false, message: parsed.message };
  const records = Object.values(parsed.result.records).flat();
  const state = stateOfRecords(records);
  const read = (dir, name) => JSON.parse(readFileSync(join(dir, name), 'utf8'));
  const { caseFileKind } = await import('../src/test-support/case-files.ts');
  const other = [];
  const lines = [];
  const cases = [];
  const known = { maxCount: 0, cases: [] };
  for (const dir of folders) {
    const names = readdirSync(dir).filter((name) => /^cases-.*\.json$/.test(name)).sort();
    lines.push(`case files: ${names.length} in ${dir}`);
    for (const name of names) {
      const raw = read(dir, name);
      const kind = caseFileKind(raw);
      if (kind === 'route') cases.push(...CaseFileSchema.parse(raw));
      else if (kind === 'distinguish' || kind === 'any_compound' || kind === 'direct') other.push({ kind, name, cases: raw });
      else lines.push(`not run by the route bank: ${name} (${kind}, ${raw.length} cases)`);
    }
    if (existsSync(join(dir, 'known-failing.json'))) {
      const list = KnownFailingSchema.parse(read(dir, 'known-failing.json'));
      known.maxCount += list.maxCount;
      known.cases.push(...list.cases);
    }
  }
  // across folders too: the results and the known-failing list are read by id (step 9.10)
  const twice = duplicateIds(cases);
  if (twice.length > 0) return { ok: false, message: `two cases have the same id: ${twice.join(', ')}` };
  const { createBankFacts } = await import('../src/test-support/bank-facts.ts');
  const facts = await createBankFacts()(state);
  const report = runBank(state, cases, known, facts.data);
  lines.push(`quarantined on parse: ${parsed.result.quarantined.length}; records ${records.length}`, ...reportLines(report, known));
  if (facts.unavailable || facts.problems.length > 0) lines.push(`structure checks: ${facts.unavailable ? 'did not run' : 'ran'}; patterns that could not be read: ${facts.problems.length}`);
  if (report.nowPassing.length > 0) lines.push(`known failing that now pass (remove them): ${report.nowPassing.join(', ')}`);
  const { runKindFiles } = await import('../src/test-support/case-kinds.ts');
  // a compound the data does not have is read as the page reads it (name reader, structure engine), judged by its groups
  const { createCaseWorld } = await import('../src/test-support/case-world.ts');
  const { DirectingRulesSchema, DirectingAppliesSchema } = await import('../src/core/ring-directing/index.ts');
  const table = (name) => JSON.parse(readFileSync(new URL(`../data/rules/${name}`, import.meta.url), 'utf8'));
  const directing = { rules: DirectingRulesSchema.parse(table('eas-directing.json')), applies: DirectingAppliesSchema.parse(table('eas-directing.applies.json')) };
  const kinds = await runKindFiles(state, other, facts.data, createCaseWorld(), directing);
  lines.push(...kinds.lines);
  // the results are in the order of the cases
  const blockers = report.results.flatMap((result, index) => {
    if (result.offering === 'NOT_RUNNABLE') return [`${result.id} cannot run (${result.detail})`];
    return cases[index].expect === 'must_not_offer' && !result.passed ? [`${result.id} must not be offered: ${result.detail}`] : [];
  });
  return { ok: true, lines, blockers };
}

/** Prints the results (`npm run accuracy`). */
export async function printAccuracy(bytes) {
  const done = await runAccuracy(bytes);
  if (!done.ok) return done;
  for (const line of done.lines) console.log(line);
  return { ok: true };
}
