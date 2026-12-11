/**
 * The two verdict functions (step 9.3). Pure. Nothing here knows any reaction or compound by name: limits, named examples (`instanceOfId`),
 * the `complete` statement and the carbon change are all data.
 */
import type { Reaction, ReactionLimit, RecordRef } from '../schema';
import type { ProductVerdict, ReactantVerdict, VerdictContext } from './contracts';
import { holdsClass } from './membership';

/** Whether the limit's condition on the compound holds; undefined when nobody can say. */
function limitMatches(ctx: VerdictContext, limit: ReactionLimit, speciesId: string): boolean | undefined {
  if ('classId' in limit.when) return holdsClass(ctx, limit.when.classId, speciesId);
  const present = ctx.facts?.smartsMatch?.(limit.when.smarts, speciesId);
  if (present === undefined) return undefined;
  return limit.when.match === 'present' ? present : !present;
}

/** The specific reactions written as named examples of `reaction`, in ID order. */
const examplesOf = (ctx: VerdictContext, reaction: Reaction): Reaction[] =>
  [...ctx.exampleIdsOf(reaction.id)]
    .sort()
    .flatMap((id) => ctx.state.records.reaction[id as never] ?? []);

const takes = (reaction: Reaction, speciesId: string): boolean => reaction.participants.some((p) => p.role === 'reactant' && p.ref.id === speciesId);
/** Best first: a record that gives the compound in several ways is said by the best of them. */
const GIVEN_ORDER = ['main', 'minor', 'coproduct', 'byproduct'] as const;
type Given = (typeof GIVEN_ORDER)[number];
const bestOf = (all: readonly (Given | 'no')[]): Given | 'no' => GIVEN_ORDER.find((one) => all.includes(one)) ?? 'no';

/** How the reaction itself says it gives the compound. `minor`: its main product, but only in a minor or trace outcome. */
export function givenAs(reaction: Reaction, speciesId: string): Given | 'no' {
  return bestOf(reaction.outcomes.flatMap((o) => o.products.filter((p) => p.ref.id === speciesId).map((p): Given => (p.role !== 'main' ? p.role : o.selectivity === 'minor' || o.selectivity === 'trace' ? 'minor' : 'main'))));
}

/** The main products of the first outcome that gives the compound as a coproduct. */
export function mainBeside(reactions: readonly Reaction[], speciesId: string): readonly RecordRef[] {
  for (const outcome of reactions.flatMap((r) => r.outcomes)) {
    if (!outcome.products.some((p) => p.ref.id === speciesId && p.role === 'coproduct')) continue;
    const main = outcome.products.filter((p) => p.role === 'main').map((p) => ({ kind: p.ref.kind, id: p.ref.id }) as RecordRef);
    if (main.length > 0) return main;
  }
  return [];
}

/** The records that speak for THIS start: the reaction itself when it is written for it, and its named examples that take it. */
export function takersOf(ctx: VerdictContext, reaction: Reaction, participantId: string, startId: string): readonly Reaction[] {
  const own = reaction.participants.find((p) => p.id === participantId)?.ref.id === startId ? [reaction] : [];
  return [...own, ...examplesOf(ctx, reaction).filter((example) => takes(example, startId))];
}

/** The reaction names a family product the compound belongs to: it does not say whether this compound forms. */
const coversByFamily = (ctx: VerdictContext, reaction: Reaction, speciesId: string): boolean =>
  reaction.outcomes.some((o) => o.products.some((p) => p.ref.kind === 'class' && ctx.isMember(p.ref.id, speciesId)));

/**
 * Whether an example was run with everything the reaction lists beside the carried compound. One made with one of several reagents, or with
 * one partner of a family, says nothing about what the others give.
 */
export const unusedByExample = (reaction: Reaction, participantId: string, taker: Reaction): readonly RecordRef[] =>
  reaction.participants
    .filter((p) => p.id !== participantId && p.role !== 'spectator' && !taker.participants.some((own) => own.ref.id === p.ref.id))
    .map((p) => ({ kind: p.ref.kind, id: p.ref.id }) as RecordRef);

/** Whether the data says this start gives something else. */
function saysOtherwise(ctx: VerdictContext, reaction: Reaction, participantId: string, takers: readonly Reaction[], targetId: string): boolean {
  return takers.some((taker) => unusedByExample(reaction, participantId, taker).length === 0 && !coversByFamily(ctx, taker, targetId));
}

export function reactantVerdict(ctx: VerdictContext, reaction: Reaction, participantId: string, speciesId: string): ReactantVerdict {
  const participant = reaction.participants.find((p) => p.id === participantId);
  if (participant === undefined) return { verdict: 'not_checked' };
  const about = (reaction.applicability?.limits ?? []).filter((limit) => limit.participantId === participantId);
  let unanswered = false;
  let conditional: ReactionLimit | undefined;
  for (const limit of about) {
    const matches = limitMatches(ctx, limit, speciesId);
    if (matches === undefined) unanswered = true;
    else if (matches) {
      // a condition is free text the app cannot judge: such a limit never hides a route, and never lets it read as checked
      if (limit.condition === undefined) return { verdict: 'excluded', limit };
      conditional ??= limit;
    }
  }
  if (conditional !== undefined) return { verdict: 'not_checked', limit: conditional };
  if (participant.ref.id === speciesId || examplesOf(ctx, reaction).some((example) => takes(example, speciesId))) return { verdict: 'applies' };
  const inFamily = participant.ref.kind === 'class' && ctx.isMember(participant.ref.id, speciesId);
  return reaction.applicability?.complete === true && inFamily && !unanswered ? { verdict: 'applies' } : { verdict: 'not_checked' };
}

/** Whether the carbon change stated for this reactant rules the target out. */
function carbonRefuses(ctx: VerdictContext, reaction: Reaction, participantId: string, startId: string, targetId: string): boolean {
  // step 9.5 C: a salt of identical organic ions is counted whole and per ion; either may be what the card states
  const counts = (id: string): number[] => [ctx.facts?.carbonOf?.(id), ctx.facts?.ionCarbonOf?.(id)].filter((n): n is number => n !== undefined);
  const befores = ctx.facts?.carbonOf?.(startId) === undefined ? [] : counts(startId);
  const afters = ctx.facts?.carbonOf?.(targetId) === undefined ? [] : counts(targetId);
  if (befores.length === 0 || afters.length === 0) return false;
  const products = reaction.outcomes.flatMap((o) => o.products).filter((p) => p.role === 'main' && (p.ref.id === targetId || (p.ref.kind === 'class' && ctx.isMember(p.ref.id, targetId))));
  const deltas = products.map((p) => reaction.carbonChange?.find((c) => c.reactantParticipantId === participantId && c.productId === p.id)?.delta);
  // refused only when EVERY way this reaction could give the target states a number, and none of the numbers fits
  return deltas.length > 0 && deltas.every((delta) => typeof delta === 'number' && !afters.some((after) => befores.some((before) => delta === after - before)));
}

export function productVerdict(ctx: VerdictContext, reaction: Reaction, participantId: string, startId: string, targetId: string): ProductVerdict {
  const takers = takersOf(ctx, reaction, participantId, startId);
  const given = bestOf(takers.map((taker) => givenAs(taker, targetId)));
  if (given !== 'no') return given === 'main' ? 'stated' : given;
  if (saysOtherwise(ctx, reaction, participantId, takers, targetId)) return 'other';
  return carbonRefuses(ctx, reaction, participantId, startId, targetId) ? 'refused' : 'not_checked';
}
