/**
 * Whether a ring-directing answer belongs to a card and a compound (step 9.13). The card must be general (a card about one compound states
 * its own product), hold one of the data's concepts for this kind of reaction, and the compound must be in the family the card takes as its
 * RING: a card with two reactants must never be answered for the other one. Which concepts and families these are is data. Pure.
 */
import type { ReadonlyIndexes } from '../indexes/contracts';
import type { CanonicalState, ClassId, Reaction, SpeciesId } from '../schema';
import type { DirectingApplies } from './rules';

export function takesTheRing(state: CanonicalState, indexes: ReadonlyIndexes, applies: DirectingApplies, reactionId: string, compoundId: string): boolean {
  const reaction = state.records.reaction[reactionId as never] as Reaction | undefined;
  if (reaction === undefined || reaction.scope !== 'generic') return false;
  if (!(reaction.reactionTypes ?? []).some((type) => applies.reactionTypeConceptIds.includes(type.conceptId))) return false;
  const stated = state.records.species[compoundId as SpeciesId]?.classIds ?? [];
  const held = new Set<string>(stated.flatMap((id) => [id, ...indexes.classAncestors(id as ClassId)]));
  // a compound that could also be another participant (an aroyl chloride on an acylation of arenes) may be the reagent: nothing is said
  const fits = reaction.participants.filter((p) => (p.ref.kind === 'class' ? held.has(p.ref.id) : p.ref.kind === 'species' && p.ref.id === compoundId));
  const [only] = fits;
  return fits.length === 1 && only?.role === 'reactant' && only.ref.kind === 'class' && applies.ringReactantClassIds.includes(only.ref.id);
}
