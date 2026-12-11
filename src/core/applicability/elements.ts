/**
 * Step 9.5 A, widened in 9.5c D: an element of the product other than C, H and O must come from somewhere. Every one of the target's must be in
 * the compound going in or in a participant of the variant used (never a solvent, an initiator or a spectator). Element sets are the chem
 * worker's formulas; a source whose composition nobody can give leaves the question open (NOT CHECKED), never a refusal. A reagent that is
 * not one compound counts as its listed components, all of them known. Nothing here reads a name.
 */
import type { Participant, Reaction, Reagent, RecordRef } from '../schema';
import type { VerdictContext } from './contracts';

/** Never asked about: a reagent or a solvent supplies these too freely for their absence to say anything. */
const ALWAYS_THERE: ReadonlySet<string> = new Set(['C', 'H', 'O']);

/** The elements of a Hill formula other than C, H and O, in its order; the symbols are read whole, so "In" is not iodine. */
export function elementsIn(formula: string): string {
  const symbols = new Set(formula.match(/[A-Z][a-z]?/g) ?? []);
  return [...symbols].filter((one) => !ALWAYS_THERE.has(one)).join(' ');
}

const SOURCE_ROLES: ReadonlySet<Participant['role']> = new Set(['reactant', 'reagent', 'workup_reagent', 'catalyst', 'additive']);

const joined = (all: readonly (string | undefined)[]): string | undefined => (all.includes(undefined) ? undefined : all.join(' '));

/** A reagent's: its one compound's, else its components' together (a solvent component is no source); unknown when any one is. */
function elementsOfReagent(ctx: VerdictContext, reagent: Reagent): string | undefined {
  if (reagent.speciesId !== undefined) return ctx.facts?.elementsOf?.(reagent.speciesId);
  const parts = reagent.components.filter((one) => one.role !== 'solvent');
  if (parts.length === 0) return undefined;
  return joined(parts.map((one) => (one.ref.kind === 'species' ? ctx.facts?.elementsOf?.(one.ref.id) : undefined)));
}

function elementsOfRef(ctx: VerdictContext, ref: Participant['ref']): string | undefined {
  if (ref.kind === 'species') return ctx.facts?.elementsOf?.(ref.id);
  const reagent = ref.kind === 'reagent' ? ctx.state.records.reagent[ref.id as keyof typeof ctx.state.records.reagent] : undefined;
  return reagent === undefined ? undefined : elementsOfReagent(ctx, reagent);
}

/** The participants beside the carried one that are there under `variantId` (undefined: the card has no variants, so all of them). */
function sourcesUnder(reaction: Reaction, carriedParticipantId: string, variantId: string | undefined): Participant[] {
  const listed = new Set<string>(reaction.conditionVariants.flatMap((v) => v.participantIds));
  const mine = new Set<string>(reaction.conditionVariants.find((v) => v.id === variantId)?.participantIds ?? []);
  return reaction.participants.filter((p) => p.id !== carriedParticipantId && SOURCE_ROLES.has(p.role) && (variantId === undefined || !listed.has(p.id) || mine.has(p.id)));
}

/**
 * The elements of `target` that this step cannot supply; empty when it can, or when nobody can say. `variantIds`: the variants the step holds
 * under (empty: every variant of the card). Refused only when EVERY one of them is fully known and misses an element.
 */
export function missingElements(ctx: VerdictContext, reaction: Reaction, carriedParticipantId: string, variantIds: readonly string[], start: RecordRef, target: RecordRef): readonly string[] {
  const wanted = target.kind === 'species' ? ctx.facts?.elementsOf?.(target.id) : undefined;
  if (wanted === undefined || wanted === '' || start.kind !== 'species') return [];
  const own = ctx.facts?.elementsOf?.(start.id);
  if (own === undefined) return [];
  const variants: readonly (string | undefined)[] = variantIds.length > 0 ? variantIds : reaction.conditionVariants.length > 0 ? reaction.conditionVariants.map((v) => v.id) : [undefined];
  let missing: readonly string[] = [];
  for (const variant of variants) {
    const supplied = sourcesUnder(reaction, carriedParticipantId, variant).map((p) => elementsOfRef(ctx, p.ref));
    const have = new Set([own, ...supplied.map((one) => one ?? '')].join(' ').split(' '));
    const lacking = wanted.split(' ').filter((one) => !have.has(one));
    if (lacking.length === 0 || supplied.includes(undefined)) return [];
    missing = lacking;
  }
  return missing;
}
