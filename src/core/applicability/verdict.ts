/**
 * The two verdict functions (step 9.3). Pure. Nothing here knows any reaction or compound by name: limits, named examples (`instanceOfId`),
 * the `complete` statement and the carbon change are all data.
 */
import type { Reaction, ReactionLimit } from '../schema';
import type { ProductVerdict, ReactantVerdict, VerdictContext } from './contracts';

/** Whether the limit's condition on the compound holds; undefined when nobody can say. */
function limitMatches(ctx: VerdictContext, limit: ReactionLimit, speciesId: string): boolean | undefined {
  if ('classId' in limit.when) return ctx.isMember(limit.when.classId, speciesId);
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
/** How the reaction itself says it gives the compound: as a main product, only as a minor or non-main one, or not at all. */
export function givenAs(reaction: Reaction, speciesId: string): 'main' | 'minor' | 'no' {
  const rows = reaction.outcomes.flatMap((o) => o.products.filter((p) => p.ref.id === speciesId).map((p) => p.role === 'main' && o.selectivity !== 'minor' && o.selectivity !== 'trace'));
  return rows.length === 0 ? 'no' : rows.includes(true) ? 'main' : 'minor';
}

/** The reaction names a family product the compound belongs to: it does not say whether this compound forms. */
const coversByFamily = (ctx: VerdictContext, reaction: Reaction, speciesId: string): boolean =>
  reaction.outcomes.some((o) => o.products.some((p) => p.ref.kind === 'class' && ctx.isMember(p.ref.id, speciesId)));

/**
 * Whether an example was run with everything the reaction lists beside the carried compound. One made with one of several reagents, or with
 * one partner of a family, says nothing about what the others give.
 */
const usedEverything = (reaction: Reaction, participantId: string, taker: Reaction): boolean =>
  reaction.participants.every((p) => p.id === participantId || p.role === 'spectator' || taker.participants.some((own) => own.ref.id === p.ref.id));

/** Whether the data says this start gives something else. */
function saysOtherwise(ctx: VerdictContext, reaction: Reaction, participantId: string, takers: readonly Reaction[], targetId: string): boolean {
  return takers.some((taker) => usedEverything(reaction, participantId, taker) && !coversByFamily(ctx, taker, targetId));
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
  const before = ctx.facts?.carbonOf?.(startId);
  const after = ctx.facts?.carbonOf?.(targetId);
  if (before === undefined || after === undefined) return false;
  const products = reaction.outcomes.flatMap((o) => o.products).filter((p) => p.role === 'main' && (p.ref.id === targetId || (p.ref.kind === 'class' && ctx.isMember(p.ref.id, targetId))));
  const deltas = products.map((p) => reaction.carbonChange?.find((c) => c.reactantParticipantId === participantId && c.productId === p.id)?.delta);
  // refused only when EVERY way this reaction could give the target states a number, and none of the numbers fits
  return deltas.length > 0 && deltas.every((delta) => typeof delta === 'number' && delta !== after - before);
}

export function productVerdict(ctx: VerdictContext, reaction: Reaction, participantId: string, startId: string, targetId: string): ProductVerdict {
  // the records that speak for THIS start: the reaction itself when it is written for it, and its named examples that take it
  const own = reaction.participants.find((p) => p.id === participantId)?.ref.id === startId ? [reaction] : [];
  const takers = [...own, ...examplesOf(ctx, reaction).filter((example) => takes(example, startId))];
  const given = takers.map((taker) => givenAs(taker, targetId));
  if (given.includes('main')) return 'stated';
  if (given.includes('minor')) return 'minor';
  if (saysOtherwise(ctx, reaction, participantId, takers, targetId)) return 'other';
  return carbonRefuses(ctx, reaction, participantId, startId, targetId) ? 'refused' : 'not_checked';
}
