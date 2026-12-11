/**
 * Step 9.5 A: a halogen in the product must come from somewhere. Every halogen (F, Cl, Br, I) of the target must be in the compound going in
 * or in a participant of the variant used (never a solvent, an initiator or a spectator). Element sets are the chem worker's formulas; a
 * source whose composition nobody can give leaves the question open (NOT CHECKED), never a refusal. Nothing here reads a name.
 */
import type { Participant, Reaction, RecordRef } from '../schema';
import type { VerdictContext } from './contracts';

export const HALOGENS = ['F', 'Cl', 'Br', 'I'] as const;

/** The halogens in a Hill formula, in the order above; the symbols are read whole, so "In" is not iodine. */
export function halogensIn(formula: string): string {
  const symbols = new Set(formula.match(/[A-Z][a-z]?/g) ?? []);
  return HALOGENS.filter((one) => symbols.has(one)).join(' ');
}

const SOURCE_ROLES: ReadonlySet<Participant['role']> = new Set(['reactant', 'reagent', 'workup_reagent', 'catalyst', 'additive']);

function halogensOfRef(ctx: VerdictContext, ref: Participant['ref']): string | undefined {
  const speciesId = ref.kind === 'species' ? ref.id : ref.kind === 'reagent' ? ctx.state.records.reagent[ref.id as keyof typeof ctx.state.records.reagent]?.speciesId : undefined;
  return speciesId === undefined ? undefined : ctx.facts?.halogensOf?.(speciesId);
}

/** The participants beside the carried one that are there under `variantId` (undefined: the card has no variants, so all of them). */
function sourcesUnder(reaction: Reaction, carriedParticipantId: string, variantId: string | undefined): Participant[] {
  const listed = new Set<string>(reaction.conditionVariants.flatMap((v) => v.participantIds));
  const mine = new Set<string>(reaction.conditionVariants.find((v) => v.id === variantId)?.participantIds ?? []);
  return reaction.participants.filter((p) => p.id !== carriedParticipantId && SOURCE_ROLES.has(p.role) && (variantId === undefined || !listed.has(p.id) || mine.has(p.id)));
}

/**
 * The halogens of `target` that this step cannot supply; empty when it can, or when nobody can say. `variantIds`: the variants the step holds
 * under (empty: every variant of the card). Refused only when EVERY one of them is fully known and misses a halogen.
 */
export function missingHalogens(ctx: VerdictContext, reaction: Reaction, carriedParticipantId: string, variantIds: readonly string[], start: RecordRef, target: RecordRef): readonly string[] {
  const wanted = target.kind === 'species' ? ctx.facts?.halogensOf?.(target.id) : undefined;
  if (wanted === undefined || wanted === '' || start.kind !== 'species') return [];
  const own = ctx.facts?.halogensOf?.(start.id);
  if (own === undefined) return [];
  const variants: readonly (string | undefined)[] = variantIds.length > 0 ? variantIds : reaction.conditionVariants.length > 0 ? reaction.conditionVariants.map((v) => v.id) : [undefined];
  let missing: readonly string[] = [];
  for (const variant of variants) {
    const supplied = sourcesUnder(reaction, carriedParticipantId, variant).map((p) => halogensOfRef(ctx, p.ref));
    const have = new Set([own, ...supplied.map((one) => one ?? '')].join(' ').split(' '));
    const lacking = wanted.split(' ').filter((one) => !have.has(one));
    if (lacking.length === 0 || supplied.includes(undefined)) return [];
    missing = lacking;
  }
  return missing;
}
