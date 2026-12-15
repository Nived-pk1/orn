/**
 * Case kind `any_compound` (feature T2): the content chat says "this compound with this reagent: these families react, these do not". Run
 * with the app's own `reactivityMap`: PASS when every named family reacts and every named family is stated as not reacting; FAIL with what
 * the data says (a family the data does not decide fails: it must state it); NOT RUNNABLE when the compound or reagent is not in the data
 * (a typed compound needs the structure engine, which this runner does not have). Families are matched by name, folded. Pure.
 */
import { z } from 'zod';
import { reactivityMap } from '@/core/graph/compound';
import type { ProjectionContext } from '@/core/graph';
import type { CanonicalState, RecordRef } from '@/core/schema';
import { fold } from '@/core/text/normalizer';
import { resolve } from './accuracy-bank';

export const AnyCompoundCaseSchema = z.looseObject({
  id: z.string().min(1),
  compound: z.string().min(1),
  reagent: z.string().min(1),
  reacts: z.array(z.string()),
  does_not_react: z.array(z.string()),
});
export type AnyCompoundCase = z.infer<typeof AnyCompoundCaseSchema>;
export const AnyCompoundFileSchema = z.array(AnyCompoundCaseSchema);

export interface AnyCompoundResult {
  readonly id: string;
  readonly verdict: 'PASS' | 'FAIL' | 'NOT_RUNNABLE';
  readonly detail: string;
}

export function runAnyCompoundCase(state: CanonicalState, ctx: ProjectionContext, c: AnyCompoundCase): AnyCompoundResult {
  const compound = resolve(state, c.compound, ['species'])[0];
  const reagent = resolve(state, c.reagent, ['reagent'])[0];
  const missing = [compound === undefined ? `"${c.compound}"` : '', reagent === undefined ? `"${c.reagent}"` : ''].filter((x) => x !== '');
  if (compound === undefined || reagent === undefined) return { id: c.id, verdict: 'NOT_RUNNABLE', detail: `not in the dataset: ${missing.join(', ')}` };
  const map = reactivityMap(ctx, compound.id, reagent as RecordRef);
  const row = (family: string) => map.rows.find((one) => fold(one.name) === fold(family));
  const problems: string[] = [];
  for (const family of c.reacts) {
    const found = row(family);
    if (found?.result !== 'reacts') problems.push(`${family}: expected reacts, data says ${found === undefined ? 'no such row' : found.result}`);
  }
  for (const family of c.does_not_react) {
    const found = row(family);
    if (found?.result !== 'doesnt') problems.push(`${family}: expected does not react, data says ${found === undefined ? 'no such row' : found.result}`);
  }
  return problems.length === 0 ? { id: c.id, verdict: 'PASS', detail: '' } : { id: c.id, verdict: 'FAIL', detail: problems.join('; ') };
}
