/**
 * Case kind `any_compound` (feature T2): the content chat says "this compound with this reagent: these families react, these do not". Run
 * with the app's own `reactivityMap`: PASS when every named family reacts and every named family is stated as not reacting; FAIL with what the
 * data says: WRONG (the data says the opposite) or NOT KNOWN (the data does not decide: it must state it). NOT RUNNABLE when the compound or
 * reagent cannot be found. Review of 15 Dec: a reagent is a reagent record or a compound; a compound the data does not have is read as the page
 * reads it (name reader, structure engine) when a `CaseWorld` is given; a compound's own card counts for `reacts` (said "own card"); "only
 * together with" passes `reacts` (said, with what is missing) and never `does_not_react`. Families are matched by name, folded.
 */
import { z } from 'zod';
import { reactivityMap, type MapRow } from '@/core/graph/compound';
import type { ProjectionContext } from '@/core/graph';
import type { ChemFactsData } from '@/core/applicability';
import type { CanonicalState, RecordRef } from '@/core/schema';
import { fold } from '@/core/text/normalizer';
import { resolve } from './accuracy-bank';
import type { CaseWorld } from './case-world';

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

const says = (row: MapRow | undefined): string => (row === undefined ? 'no such row' : row.result === 'doesnt' ? 'does not react' : row.result === 'other_way' ? 'reacts another way' : row.result === 'together' ? 'only together with others' : row.result === 'unknown' ? 'not known' : 'reacts');

/** The case judged on a context that already holds the compound and the reagent. */
export function judgeAnyCase(ctx: ProjectionContext, c: AnyCompoundCase, compound: RecordRef, reagent: RecordRef): AnyCompoundResult {
  const map = reactivityMap(ctx, compound.id, reagent);
  const row = (family: string): MapRow | undefined => map.rows.find((one) => fold(one.name) === fold(family));
  const own = map.rows.find((one) => one.familyId === compound.id);
  const wrong: string[] = [];
  const unknown: string[] = [];
  const notes: string[] = [];
  for (const family of c.reacts) {
    const found = row(family);
    if (found?.result === 'reacts') continue;
    if (found?.result === 'together') {
      notes.push(`${family}: ${found.reason}`);
      continue;
    }
    if (own?.result === 'reacts') {
      notes.push(`${family}: own card (${own.name})`);
      continue;
    }
    const line = `${family}: expected reacts, data says ${says(found)}`;
    (found === undefined || found.result === 'unknown' ? unknown : wrong).push(line);
  }
  for (const family of c.does_not_react) {
    const found = row(family);
    if (found?.result === 'doesnt') continue;
    if (own?.result === 'doesnt' && found?.result === 'unknown') {
      notes.push(`${family}: own fact (${own.name})`);
      continue;
    }
    const line = `${family}: expected does not react, data says ${says(found)}`;
    (found === undefined || found.result === 'unknown' ? unknown : wrong).push(line);
  }
  const said = [...wrong.map((line) => `WRONG ${line}`), ...unknown.map((line) => `NOT KNOWN ${line}`)];
  return said.length === 0 ? { id: c.id, verdict: 'PASS', detail: notes.join('; ') } : { id: c.id, verdict: 'FAIL', detail: [...said, ...notes].join('; ') };
}

/** The case on a dataset where the compound and the reagent are stored (a name the data knows). */
export function runAnyCompoundCase(state: CanonicalState, ctx: ProjectionContext, c: AnyCompoundCase): AnyCompoundResult {
  const compound = resolve(state, c.compound, ['species'])[0];
  const reagent = resolve(state, c.reagent, ['reagent', 'species'])[0];
  const missing = [compound === undefined ? `"${c.compound}"` : '', reagent === undefined ? `"${c.reagent}"` : ''].filter((x) => x !== '');
  if (compound === undefined || reagent === undefined) return { id: c.id, verdict: 'NOT_RUNNABLE', detail: `not in the dataset: ${missing.join(', ')}` };
  return judgeAnyCase(ctx, c, compound as RecordRef, reagent as RecordRef);
}

/** The case as the page runs it: a compound the data does not have is read from its name or structure code, and judged by its groups. */
export async function runAnyCompoundCaseWith(state: CanonicalState, facts: ChemFactsData | undefined, c: AnyCompoundCase, world: CaseWorld): Promise<AnyCompoundResult> {
  const reagent = resolve(state, c.reagent, ['reagent', 'species'])[0];
  const read = await world.compounds(state, facts, [c.compound]);
  const ref = read.refs[0];
  if (ref === undefined || reagent === undefined) {
    const missing = [ref === undefined ? `"${c.compound}"${read.problems[0] === undefined ? '' : ` (${read.problems[0]})`}` : '', reagent === undefined ? `"${c.reagent}"` : ''].filter((x) => x !== '');
    return { id: c.id, verdict: 'NOT_RUNNABLE', detail: `not in the dataset and not readable: ${missing.join(', ')}` };
  }
  return judgeAnyCase(read.ctx, c, ref, reagent as RecordRef);
}

