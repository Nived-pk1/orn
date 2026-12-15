/**
 * The accuracy test bank (step 9.2 B, plan G3): cases written by the content chat say which routes the app must or must not offer. A case is
 * run with the app's own route search on a dataset and gets one of three results: CLEAN (not offered), MARKED (offered only as "not checked
 * for this compound") or WRONG (offered as fine). A case whose names do not resolve in the dataset is NOT RUNNABLE, counted, never skipped.
 * Pure: no files, no clock; the caller reads the JSON. Chemistry stays in the data and in route search; this only asks and compares.
 */
import { z } from 'zod';
import { chemFactsOf, holdsClass, type ChemFactsData, type VerdictContext } from '@/core/applicability';
import { DEFAULT_ROUTE_MAX_ROUTES, DEFAULT_ROUTE_LIMITS, searchRoutes, verdictContextOf, type FoundRoute } from '@/core/graph';
import { listedSpecies, sideRefusal } from '@/core/graph/route/side-limits';
import { fold } from '@/core/text';
import type { CanonicalState, RecordRef, Reaction } from '@/core/schema';
import { contextOf } from './graph-state';

export const EXPECTATIONS = ['must_offer', 'must_not_offer', 'must_warn'] as const;

export const CaseSchema = z.strictObject({
  id: z.string().min(1),
  from: z.string().min(1),
  reagent: z.string().min(1).optional(),
  to: z.string().min(1),
  expect: z.enum(EXPECTATIONS),
  /** A case about "no one-step route" MUST say 1. Default 1. */
  maxSteps: z.number().int().min(1).max(5).optional(),
  /** Text that must appear in the step's condition variant (its label or the reagents it holds), e.g. "alcoholic". */
  condition: z.string().min(1).optional(),
  /** With must_not_offer: a MARKED result fails too. */
  strict: z.boolean().optional(),
  source: z.strictObject({ book: z.string().min(1), page: z.string().min(1) }),
  note: z.string().optional(),
});
export type Case = z.infer<typeof CaseSchema>;
/** Ids that more than one case has, in order: a result, the known-failing list and a report are all read by id (step 9.10). */
export function duplicateIds(cases: readonly { readonly id: string }[]): string[] {
  const seen = new Set<string>();
  const twice = new Set<string>();
  for (const { id } of cases) (seen.has(id) ? twice : seen).add(id);
  return [...twice].sort();
}

export const CaseFileSchema = z.array(CaseSchema).superRefine((cases, ctx) => {
  for (const id of duplicateIds(cases)) ctx.addIssue({ code: 'custom', message: `two cases have the same id: ${id}` });
});

export const KnownFailingSchema = z.strictObject({
  /** The most entries the list may ever hold: it may only shrink. */
  maxCount: z.number().int().min(0),
  cases: z.array(z.strictObject({ id: z.string().min(1), reason: z.string().min(10) })),
});
export type KnownFailing = z.infer<typeof KnownFailingSchema>;

export type Offering = 'CLEAN' | 'MARKED' | 'WRONG' | 'NOT_RUNNABLE';
export interface CaseResult {
  readonly id: string;
  readonly offering: Offering;
  readonly passed: boolean;
  /** Why it failed, or what could not be resolved. */
  readonly detail: string;
}

type Hit = RecordRef;

function namesOf(record: { names?: { canonical: string; display?: string; iupac?: string; common: readonly string[]; aliases: readonly string[] } }): string[] {
  const n = record.names;
  return n === undefined ? [] : [n.canonical, ...(n.display === undefined ? [] : [n.display]), ...(n.iupac === undefined ? [] : [n.iupac]), ...n.common, ...n.aliases];
}

/** Every record of the kinds whose folded name equals the folded name asked for (species first, then classes). */
export function resolve(state: CanonicalState, name: string, kinds: readonly ('species' | 'class' | 'reagent')[]): Hit[] {
  const wanted = fold(name);
  const out: Hit[] = [];
  for (const kind of kinds) {
    for (const record of Object.values(state.records[kind]) as { id: string; names?: Parameters<typeof namesOf>[0]['names'] }[]) {
      if (namesOf(record).some((candidate) => fold(candidate) === wanted)) out.push({ kind, id: record.id } as Hit);
    }
  }
  return out;
}

/** Ids a route step's reaction must mention for the reagent to count as used: the reagent record, its single species, species of that name, a family of that name. */
export function reagentIds(state: CanonicalState, name: string): Set<string> {
  const ids = new Set<string>();
  for (const hit of resolve(state, name, ['reagent', 'species', 'class'])) {
    ids.add(hit.id);
    if (hit.kind === 'reagent') {
      const speciesId = state.records.reagent[hit.id as keyof typeof state.records.reagent]?.speciesId;
      if (speciesId !== undefined) ids.add(speciesId);
    }
  }
  return ids;
}

/**
 * A card takes the reagent when it names it, or takes a family the reagent is in (step 9.10: the app's own membership; unknown is not in
 * it). The participant the route carries through the step is the compound going in, never its own reagent.
 */
function usesReagent(verdicts: VerdictContext, reaction: Reaction, step: FoundRoute['steps'][number], ids: ReadonlySet<string>): boolean {
  if (reaction.participants.some((p) => ids.has(p.ref.id))) return true;
  const carried = reaction.participants.find((p) => p.role === 'reactant' && p.ref.id === step.carriedIn.id);
  return reaction.participants.some((p) => p !== carried && p.ref.kind === 'class' && [...ids].some((id) => holdsClass(verdicts, p.ref.id, id) === true));
}

/** The words of a step's condition variants: their labels and the names of the participants they hold, plus the reaction's name. */
function conditionWords(state: CanonicalState, reaction: Reaction, step: FoundRoute['steps'][number]): string {
  const parts: string[] = [reaction.name];
  const variants = step.conditionVariantIds.length === 0 ? reaction.conditionVariants : reaction.conditionVariants.filter((v) => step.conditionVariantIds.includes(v.id));
  for (const v of variants) {
    parts.push(v.label);
    for (const id of v.participantIds) {
      const ref = reaction.participants.find((p) => p.id === id)?.ref;
      const record = ref === undefined ? undefined : (state.records[ref.kind as 'species'] as Record<string, { names?: Parameters<typeof namesOf>[0]['names'] }>)[ref.id];
      if (record !== undefined) parts.push(...namesOf(record));
    }
  }
  return parts.join(' ').toLowerCase();
}

const isMarked = (route: FoundRoute): boolean => route.steps.some((s) => s.warnings.length > 0);

export function runCase(state: CanonicalState, c: Case, ctx = contextOf(state), chemFacts?: ChemFactsData): CaseResult {
  const from = resolve(state, c.from, ['species', 'class'])[0];
  const to = resolve(state, c.to, ['species', 'class'])[0];
  const missing = [from === undefined ? `"${c.from}"` : '', to === undefined ? `"${c.to}"` : '', c.reagent !== undefined && reagentIds(state, c.reagent).size === 0 ? `"${c.reagent}"` : ''].filter((x) => x !== '');
  if (from === undefined || to === undefined || missing.length > 0) return { id: c.id, offering: 'NOT_RUNNABLE', passed: false, detail: `not in the dataset: ${missing.join(', ')}` };
  const found = searchRoutes(ctx, { target: { kind: to.kind, id: to.id } as never, maxSteps: c.maxSteps ?? 1, maxRoutes: DEFAULT_ROUTE_MAX_ROUTES * 5, startFrom: [{ kind: from.kind, id: from.id } as never], assumption: 'side_inputs_available', limits: DEFAULT_ROUTE_LIMITS, ...(chemFacts === undefined ? {} : { chemFacts }) }).routes;
  const ids = c.reagent === undefined ? undefined : reagentIds(state, c.reagent);
  const wanted = c.condition?.toLowerCase();
  const verdicts: VerdictContext = { ...verdictContextOf(ctx), ...(chemFacts === undefined ? {} : { facts: chemFactsOf(chemFacts) }) };
  // a named reagent is a compound at hand for the other side of a card: a card that excludes it does not offer this case's route
  const named = ids === undefined ? [] : listedSpecies(verdicts, [...ids].map((id) => ({ kind: state.records.species[id as never] === undefined ? 'reagent' : 'species', id }) as RecordRef));
  const matching = found.filter((route) =>
    route.steps.some((step) => {
      const reaction = state.records.reaction[step.reactionId as keyof typeof state.records.reaction];
      return reaction !== undefined && (ids === undefined || usesReagent(verdicts, reaction, step, ids)) && (reaction.scope !== 'generic' || sideRefusal(verdicts, reaction, step.carriedIn.id, named) === undefined) && (wanted === undefined || conditionWords(state, reaction, step).includes(wanted));
    }),
  );
  const offering: Offering = matching.length === 0 ? 'CLEAN' : matching.every(isMarked) ? 'MARKED' : 'WRONG';
  const fail = (detail: string): CaseResult => ({ id: c.id, offering, passed: false, detail });
  const ok: CaseResult = { id: c.id, offering, passed: true, detail: '' };
  switch (c.expect) {
    case 'must_offer':
      return matching.length === 0 ? fail('not offered') : ok;
    case 'must_not_offer':
      return offering === 'WRONG' ? fail('offered as fine') : offering === 'MARKED' && c.strict === true ? fail('offered, marked (strict)') : ok;
    case 'must_warn':
      return offering === 'WRONG' ? fail('offered without a mark or a warning') : ok;
  }
}

export type Verdict = 'PASS' | 'FAIL' | 'NOT_RUNNABLE';
const verdictOf = (r: CaseResult): Verdict => (r.offering === 'NOT_RUNNABLE' ? 'NOT_RUNNABLE' : r.passed ? 'PASS' : 'FAIL');

export interface BankReport {
  readonly results: readonly CaseResult[];
  readonly counts: Readonly<Record<Offering, number>>;
  readonly verdicts: Readonly<Record<Verdict, number>>;
  /** Cases that failed and are not on the known-failing list. */
  readonly newFailures: readonly CaseResult[];
  /** Known-failing cases that now pass (the list must shrink: remove them). */
  readonly nowPassing: readonly string[];
  /** Known-failing ids no case has. */
  readonly unknownKnown: readonly string[];
}

export function runBank(state: CanonicalState, cases: readonly Case[], known: KnownFailing, chemFacts?: ChemFactsData): BankReport {
  const ctx = contextOf(state);
  const results = cases.map((c) => runCase(state, c, ctx, chemFacts));
  const counts: Record<Offering, number> = { CLEAN: 0, MARKED: 0, WRONG: 0, NOT_RUNNABLE: 0 };
  for (const r of results) counts[r.offering] += 1;
  const verdicts: Record<Verdict, number> = { PASS: 0, FAIL: 0, NOT_RUNNABLE: 0 };
  for (const r of results) verdicts[verdictOf(r)] += 1;
  const knownIds = new Set(known.cases.map((k) => k.id));
  const byId = new Map(results.map((r) => [r.id, r]));
  return {
    results,
    counts,
    verdicts,
    // a NOT RUNNABLE case is counted and printed, not a failure of the product (the dataset lacks the names)
    newFailures: results.filter((r) => !r.passed && r.offering !== 'NOT_RUNNABLE' && !knownIds.has(r.id)),
    nowPassing: known.cases.filter((k) => byId.get(k.id)?.passed === true).map((k) => k.id),
    unknownKnown: known.cases.filter((k) => !byId.has(k.id)).map((k) => k.id),
  };
}

const words = (value: string): string => value.replace('_', ' ');

/** Plain lines for a run: PASS / FAIL / NOT RUNNABLE counts, one line per case with how it was offered, the known-failing list with reasons. */
export function reportLines(report: BankReport, known: KnownFailing): string[] {
  const v = report.verdicts;
  const c = report.counts;
  return [
    `accuracy bank: ${report.results.length} cases: PASS ${v.PASS}, FAIL ${v.FAIL}, NOT RUNNABLE ${v.NOT_RUNNABLE}`,
    `how the routes are offered: CLEAN (not offered) ${c.CLEAN}, MARKED (not checked) ${c.MARKED}, WRONG (as fine) ${c.WRONG}`,
    ...report.results.map((r) => `${r.id.padEnd(9)} ${words(verdictOf(r)).padEnd(13)}${r.offering === 'NOT_RUNNABLE' ? '' : r.offering.padEnd(8)}${r.detail}`.trimEnd()),
    `known failing (${known.cases.length}, may only shrink, max ${known.maxCount}):`,
    ...known.cases.map((k) => `  ${k.id}: ${k.reason}`),
  ];
}
