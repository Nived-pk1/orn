/**
 * The case files that are not route cases, run by their own runners (one per kind, added with its feature) and reported in the same lines
 * as the route bank: PASS / FAIL / NOT RUNNABLE per case by id. A kind with no runner yet is named by the caller, never passed over.
 */
import type { ChemFactsData } from '@/core/applicability';
import type { CanonicalState } from '@/core/schema';
import { chemFactsOf } from '@/core/applicability';
import { AnyCompoundFileSchema, runAnyCompoundCase, runAnyCompoundCaseWith } from './any-compound-bank';
import type { CaseWorld } from './case-world';
import { DirectFileSchema, runDirectCase, type DirectingData } from './direct-bank';
import { DistinguishFileSchema, runDistinguishCase, runDistinguishCaseWith } from './distinguish-bank';
import { contextOf } from './graph-state';

export interface KindFile {
  readonly kind: 'distinguish' | 'any_compound' | 'direct';
  readonly name: string;
  readonly cases: unknown;
}

export interface KindRun {
  readonly lines: readonly string[];
  /** Cases that failed, by id. */
  readonly failed: readonly string[];
  readonly counts: Readonly<Record<'PASS' | 'FAIL' | 'NOT_RUNNABLE', number>>;
}

/** With a `world` a compound the data does not have is read as the page reads it; without one such a case is NOT RUNNABLE. */
export async function runKindFiles(state: CanonicalState, files: readonly KindFile[], chemFacts?: ChemFactsData, world?: CaseWorld, directing?: DirectingData): Promise<KindRun> {
  const lines: string[] = [];
  const failed: string[] = [];
  const counts = { PASS: 0, FAIL: 0, NOT_RUNNABLE: 0 };
  const base = contextOf(state);
  const ctx = chemFacts === undefined ? base : { ...base, chemFacts: chemFactsOf(chemFacts) };
  for (const file of files) {
    if (file.kind === 'direct') {
      const run = await runDirectFile(state, file, world, directing);
      lines.push(...run.lines);
      failed.push(...run.failed);
      for (const verdict of ['PASS', 'FAIL', 'NOT_RUNNABLE'] as const) counts[verdict] += run.counts[verdict];
      continue;
    }
    const any = file.kind === 'any_compound';
    const parsed = any ? AnyCompoundFileSchema.safeParse(file.cases) : DistinguishFileSchema.safeParse(file.cases);
    if (!parsed.success) {
      lines.push(`${file.name}: wrong shape (${parsed.error.issues.slice(0, 3).map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')})`);
      continue;
    }
    const results = [];
    if (any) for (const c of parsed.data as ReturnType<typeof AnyCompoundFileSchema.parse>) results.push(world === undefined ? runAnyCompoundCase(state, ctx, c) : await runAnyCompoundCaseWith(state, chemFacts, c, world));
    else for (const c of parsed.data as ReturnType<typeof DistinguishFileSchema.parse>) results.push(world === undefined ? runDistinguishCase(state, ctx, c) : await runDistinguishCaseWith(state, chemFacts, c, world));
    for (const r of results) {
      counts[r.verdict] += 1;
      if (r.verdict === 'FAIL') failed.push(r.id);
    }
    lines.push(`${file.name} (${any ? 'any compound' : 'must_distinguish'}): ${results.length} cases: PASS ${results.filter((r) => r.verdict === 'PASS').length}, FAIL ${results.filter((r) => r.verdict === 'FAIL').length}, NOT RUNNABLE ${results.filter((r) => r.verdict === 'NOT_RUNNABLE').length}`);
    for (const r of results) if (r.verdict !== 'PASS' || r.detail !== '') lines.push(`  ${r.id.padEnd(9)} ${r.verdict.replace('_', ' ').padEnd(13)}${r.detail}`);
  }
  return { lines, failed, counts };
}

/** The ring-directing cases: every case gets a line when it does not pass, and the file says how many are shown on their own card. */
async function runDirectFile(state: CanonicalState, file: KindFile, world: CaseWorld | undefined, directing: DirectingData | undefined): Promise<KindRun> {
  const counts = { PASS: 0, FAIL: 0, NOT_RUNNABLE: 0 };
  const parsed = DirectFileSchema.safeParse(file.cases);
  if (!parsed.success) return { lines: [`${file.name}: wrong shape (${parsed.error.issues.slice(0, 3).map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')})`], failed: [], counts };
  if (world === undefined || directing === undefined) return { lines: [`${file.name}: not run (needs the structure engine and the rule table), ${parsed.data.length} cases`], failed: [], counts };
  const results = [];
  for (const c of parsed.data) results.push(await runDirectCase(state, directing, c, world));
  for (const r of results) counts[r.verdict] += 1;
  const lines = [`${file.name} (must_direct): ${results.length} cases: PASS ${counts.PASS}, FAIL ${counts.FAIL}, NOT RUNNABLE ${counts.NOT_RUNNABLE}; shown on the case's card: ${results.filter((r) => r.shown === true).length}; most pattern asks for one compound: ${Math.max(0, ...results.map((r) => r.patterns ?? 0))}`];
  for (const r of results) if (r.verdict !== 'PASS') lines.push(`  ${r.id.padEnd(9)} ${r.verdict.replace('_', ' ').padEnd(13)}${r.detail}`);
  return { lines, failed: results.filter((r) => r.verdict === 'FAIL').map((r) => r.id), counts };
}
