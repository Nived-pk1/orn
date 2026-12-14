/**
 * Step 9.10 (reviewer, 14 Dec): a limit holds whichever side its family is on. The carried compound is judged by the step itself; this judges
 * the OTHER family participants of a card by the compounds at hand for them (the listed ones, or a case's named reagent). Pure.
 */
import { holdsClass, reactantVerdict, type VerdictContext } from '../../applicability';
import type { Reaction, ReactionLimit, RecordRef } from '../../schema';

export interface SideRefusal {
  readonly limit: ReactionLimit;
  readonly compound: RecordRef;
}

/** The compounds the listed things are: a compound itself, and the compound a listed reagent is (`speciesId`, data). */
export function listedSpecies(ctx: Pick<VerdictContext, 'state'>, listed: readonly RecordRef[]): readonly string[] {
  const out = listed.flatMap((one) => {
    if (one.kind === 'species') return [one.id];
    const speciesId = one.kind === 'reagent' ? ctx.state.records.reagent[one.id as never]?.['speciesId' as never] : undefined;
    return speciesId === undefined ? [] : [speciesId as string];
  });
  return [...new Set(out)].sort();
}

/**
 * The first other side the data excludes: at least one compound at hand belongs to that participant's family and EVERY one that does is
 * excluded. With none at hand, or one that fits, nothing is said: the card does not tell which compound is used.
 */
export function sideRefusal(ctx: VerdictContext, reaction: Reaction, carriedRefId: string, compounds: readonly string[]): SideRefusal | undefined {
  for (const participant of reaction.participants) {
    const { ref } = participant;
    if (ref.kind !== 'class' || ref.id === carriedRefId || participant.role === 'spectator') continue;
    let refused: SideRefusal | undefined;
    let fits = false;
    for (const id of compounds) {
      if (id === carriedRefId || holdsClass(ctx, ref.id, id) !== true) continue;
      const verdict = reactantVerdict(ctx, reaction, participant.id, id);
      if (verdict.verdict === 'excluded') refused ??= { limit: verdict.limit, compound: { kind: 'species', id } as RecordRef };
      else fits = true;
    }
    if (refused !== undefined && !fits) return refused;
  }
  return undefined;
}
