/**
 * Step 9.5 B: what a general card still offers for a compound when named examples of it make the same step. An example replaces the card only
 * for the reagent alternatives it names. An alternative is a condition variant that lists participants (named by the participants that are
 * its own), else each reagent of the card. Reagent and compound records of one substance count as one (`speciesId`, data). Pure.
 */
import type { ConditionVariant, Participant, Reaction } from '../../schema';
import type { ProjectionContext } from '../contracts';
import type { CarriedMove } from './moves';

type Ref = Participant['ref'];

function keyOf(ctx: ProjectionContext, ref: Ref): string {
  const speciesId = ref.kind === 'reagent' ? ctx.state.records.reagent[ref.id as keyof typeof ctx.state.records.reagent]?.speciesId : undefined;
  return speciesId === undefined ? `${ref.kind}:${ref.id}` : `species:${speciesId}`;
}

const namedBy = (ctx: ProjectionContext, examples: readonly Reaction[]): ReadonlySet<string> =>
  new Set(examples.flatMap((example) => example.participants.map((p) => keyOf(ctx, p.ref))));

/** The move as the card still offers it, or null when the examples name every alternative of it. */
export function leftByExamples(ctx: ProjectionContext, move: CarriedMove, examples: readonly Reaction[]): CarriedMove | null {
  const card = move.reaction;
  const named = namedBy(ctx, examples);
  const others = card.participants.filter((p) => !(p.ref.kind === move.carriedIn.kind && p.ref.id === move.carriedIn.id));
  const byId = new Map<string, Participant>(others.map((p) => [p.id, p]));
  const ids = move.conditionVariantIds.length > 0 ? move.conditionVariantIds : card.conditionVariants.map((v) => v.id);
  const candidates = ids.flatMap((id) => card.conditionVariants.find((v) => v.id === id) ?? []);
  const listedOf = (variant: ConditionVariant): Participant[] => variant.participantIds.flatMap((id) => byId.get(id) ?? []);

  if (!candidates.some((variant) => listedOf(variant).length > 0)) {
    const reagents = others.filter((p) => p.role === 'reagent');
    return reagents.every((p) => named.has(keyOf(ctx, p.ref))) ? null : move;
  }
  const isNamed = (variant: ConditionVariant): boolean => {
    const listed = listedOf(variant);
    const own = listed.filter((p) => candidates.every((other) => other.id === variant.id || !other.participantIds.includes(p.id)));
    return (own.length > 0 ? own : listed).some((p) => named.has(keyOf(ctx, p.ref))) && (own.length > 0 || listed.every((p) => named.has(keyOf(ctx, p.ref))));
  };
  const kept = candidates.filter((variant) => !isNamed(variant));
  if (kept.length === 0) return null;
  if (kept.length === candidates.length) return move;
  const used = new Set<string>(kept.flatMap((v) => v.participantIds));
  const dropped = new Set(candidates.filter((v) => !kept.includes(v)).flatMap((v) => v.participantIds).filter((id) => !used.has(id)));
  const gone = new Set(others.filter((p) => dropped.has(p.id)).map((p) => `${p.ref.kind}:${p.ref.id}`));
  return { ...move, conditionVariantIds: kept.map((v) => v.id), sideInputs: move.sideInputs.filter((input) => !gone.has(`${input.kind}:${input.id}`)) };
}
