/**
 * Case kind `must_distinguish` (feature F2): the content chat says "test T separates A and B" (A positive and B negative, or the other way).
 * Run with the app's own `distinguish`: PASS when a test that uses the named reagent gives the expected side for each compound, FAIL with what
 * the data says otherwise: WRONG (a side says the opposite) or NOT KNOWN (a side is not stated: the data must state it), NOT RUNNABLE when a name
 * does not resolve. `"by": "observation"`: both compounds react and the test tells them apart by what you see. With a `CaseWorld` a compound the
 * data does not have is read as the page reads it (review of 15 Dec). Pure without one.
 */
import { z } from 'zod';
import { distinguish } from '@/core/graph/distinguish';
import type { ProjectionContext } from '@/core/graph';
import type { ChemFactsData } from '@/core/applicability';
import type { CaseWorld } from './case-world';
import type { CanonicalState, RecordRef } from '@/core/schema';
import { reagentIds, resolve } from './accuracy-bank';

const Side = z.enum(['positive', 'negative']);
export const DistinguishCaseSchema = z.strictObject({
  id: z.string().min(1),
  kind: z.literal('must_distinguish'),
  a: z.string().min(1),
  b: z.string().min(1),
  /** The name of the test's reagent. */
  test: z.string().min(1),
  expect: z.strictObject({ a: Side, b: Side }),
  /** "observation": both react, and what is seen differs. */
  by: z.literal('observation').optional(),
  note: z.string().optional(),
  source: z.strictObject({ book: z.string().min(1), page: z.string().min(1) }),
});
export type DistinguishCase = z.infer<typeof DistinguishCaseSchema>;
export const DistinguishFileSchema = z.array(DistinguishCaseSchema);

export interface DistinguishResult {
  readonly id: string;
  readonly verdict: 'PASS' | 'FAIL' | 'NOT_RUNNABLE';
  readonly detail: string;
}

/** The case on a context that already holds both compounds. */
export function judgeDistinguishCase(state: CanonicalState, ctx: ProjectionContext, c: DistinguishCase, a: RecordRef, b: RecordRef): DistinguishResult {
  const ids = reagentIds(state, c.test);
  if (ids.size === 0) return { id: c.id, verdict: 'NOT_RUNNABLE', detail: `not in the dataset: "${c.test}"` };
  const { rows } = distinguish(ctx, [a, b]);
  const using = rows.filter((row) => row.reagentRefs.some((ref) => ids.has(ref.id)));
  if (using.length === 0) return { id: c.id, verdict: 'FAIL', detail: `no test of the data uses "${c.test}" for these two compounds` };
  const said = (row: (typeof rows)[number]): string => row.cells.map((cell, i) => `${i === 0 ? c.a : c.b}: ${cell.kind}`).join(', ');
  const fits = using.some((row) => row.cells[0]?.kind === c.expect.a && row.cells[1]?.kind === c.expect.b && (c.by !== 'observation' || row.bySight));
  if (fits) return { id: c.id, verdict: 'PASS', detail: '' };
  // WRONG when every side is stated and still not as the case says; NOT KNOWN when a side is not stated
  const stated = using.some((row) => row.cells.every((cell) => cell.kind === 'positive' || cell.kind === 'negative'));
  return { id: c.id, verdict: 'FAIL', detail: `${stated ? 'WRONG' : 'NOT KNOWN'} ${using.map((row) => `${row.name}: ${said(row)}`).join('; ')}` };
}

export function runDistinguishCase(state: CanonicalState, ctx: ProjectionContext, c: DistinguishCase): DistinguishResult {
  const a = resolve(state, c.a, ['species'])[0];
  const b = resolve(state, c.b, ['species'])[0];
  const missing = [a === undefined ? `"${c.a}"` : '', b === undefined ? `"${c.b}"` : '', reagentIds(state, c.test).size === 0 ? `"${c.test}"` : ''].filter((x) => x !== '');
  if (a === undefined || b === undefined || missing.length > 0) return { id: c.id, verdict: 'NOT_RUNNABLE', detail: `not in the dataset: ${missing.join(', ')}` };
  return judgeDistinguishCase(state, ctx, c, a as RecordRef, b as RecordRef);
}

export async function runDistinguishCaseWith(state: CanonicalState, facts: ChemFactsData | undefined, c: DistinguishCase, world: CaseWorld): Promise<DistinguishResult> {
  const read = await world.compounds(state, facts, [c.a, c.b]);
  const [a, b] = read.refs;
  if (a === undefined || b === undefined) return { id: c.id, verdict: 'NOT_RUNNABLE', detail: `not in the dataset and not readable: ${[a === undefined ? `"${c.a}"` : '', b === undefined ? `"${c.b}"` : ''].filter((x) => x !== '').join(', ')}` };
  return judgeDistinguishCase(state, read.ctx, c, a, b);
}
