/**
 * The case files that are not route cases, run by their own runners (one per kind, added with its feature) and reported in the same lines
 * as the route bank: PASS / FAIL / NOT RUNNABLE per case by id. A kind with no runner yet is named by the caller, never passed over.
 */
import type { ChemFactsData } from '@/core/applicability';
import type { CanonicalState } from '@/core/schema';
import { chemFactsOf } from '@/core/applicability';
import { AnyCompoundFileSchema, runAnyCompoundCase, runAnyCompoundCaseWith } from './any-compound-bank';
import type { CaseWorld } from './case-world';
import { DistinguishFileSchema, runDistinguishCase, runDistinguishCaseWith } from './distinguish-bank';
import { contextOf } from './graph-state';

export interface KindFile {
  readonly kind: 'distinguish' | 'any_compound';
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
export async function runKindFiles(state: CanonicalState, files: readonly KindFile[], chemFacts?: ChemFactsData, world?: CaseWorld): Promise<KindRun> {
  const lines: string[] = [];
  const failed: string[] = [];
  const counts = { PASS: 0, FAIL: 0, NOT_RUNNABLE: 0 };
  const base = contextOf(state);
  const ctx = chemFacts === undefined ? base : { ...base, chemFacts: chemFactsOf(chemFacts) };
  for (const file of files) {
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
