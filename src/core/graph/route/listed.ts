/**
 * "Only what I listed" (steps 9.3e, 9.10): which found routes use nothing but the listed things and what the route itself makes. A family a
 * card takes is satisfied by any compound in it, by the app's own membership (stated, or by pattern); unknown membership supplies nothing.
 */
import { holdsClass, type VerdictContext } from '../../applicability';
import type { RecordRef, SubstanceRef } from '../../schema';
import type { ProjectionContext } from '../contracts';
import type { RouteStepDraft } from './rank';

const refKey = (ref: RecordRef): string => `${ref.kind}:${ref.id}`;

/**
 * What each listed thing makes available: itself, and (step 9.3e) the other record of the same substance, a reagent and the compound it is
 * (`speciesId`, data).
 */
export function suppliesOf(ctx: Pick<ProjectionContext, 'state'>, startFrom: readonly SubstanceRef[]): RecordRef[] {
  const listed = new Map<string, RecordRef>(startFrom.map((one) => [refKey(one), one]));
  for (const one of Object.values(ctx.state.records.reagent)) {
    if (one.speciesId === undefined) continue;
    const pair: RecordRef[] = [{ kind: 'reagent', id: one.id }, { kind: 'species', id: one.speciesId }];
    if (pair.some((ref) => listed.has(refKey(ref)))) for (const ref of pair) listed.set(refKey(ref), ref);
  }
  return [...listed.values()];
}

/** Whether `input` is at hand: that very thing, or, for a family, a compound at hand that belongs to it. */
function atHand(verdicts: VerdictContext, input: RecordRef, available: ReadonlyMap<string, RecordRef>): boolean {
  if (available.has(refKey(input))) return true;
  return input.kind === 'class' && [...available.values()].some((one) => one.kind === 'species' && holdsClass(verdicts, input.id, one.id) === true);
}

/** Every side input must be listed or already produced earlier in the (chronological) route; the route's own first substance is always there. */
export function onlyListedInputsHold(verdicts: VerdictContext, steps: readonly RouteStepDraft[], supplies: readonly RecordRef[]): boolean {
  const available = new Map<string, RecordRef>(supplies.map((one) => [refKey(one), one]));
  const first = steps[0];
  if (first !== undefined) available.set(refKey(first.carriedIn), first.carriedIn);
  for (const step of steps) {
    if (step.sideInputs.some((input) => !atHand(verdicts, input, available))) return false;
    available.set(refKey(step.carriedOut), step.carriedOut);
  }
  return true;
}
