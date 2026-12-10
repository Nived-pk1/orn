/**
 * The "does not react" facts a record is part of (step 4c, G6): as the substance (a species also through its families), or as the reagent.
 * `other` is the other half of the pair. In ID order, bounded. Imported only by the lazy views that show it. Derived, never stored.
 */
import type { ReadonlyIndexes } from '../indexes/contracts';
import type { CanonicalState, ClassId, NoReactionFact, RecordRef } from '../schema';

export const MAX_FACTS_SHOWN = 20;

export interface FactAbout {
  readonly fact: NoReactionFact;
  readonly other: RecordRef;
}

export function factsAbout(state: CanonicalState, indexes: ReadonlyIndexes, ref: { readonly kind: string; readonly id: string }): readonly FactAbout[] {
  const covers = (fact: NoReactionFact): boolean =>
    fact.reactant.id === ref.id ||
    (ref.kind === 'species' && fact.reactant.kind === 'class' && indexes.speciesInClass(fact.reactant.id as ClassId, { transitive: true }).some((member) => member.id === ref.id));
  const found: FactAbout[] = [];
  for (const id of Object.keys(state.records.no_reaction_fact).sort()) {
    const fact = state.records.no_reaction_fact[id as keyof CanonicalState['records']['no_reaction_fact']] as NoReactionFact;
    if (covers(fact)) found.push({ fact, other: fact.reagent as RecordRef });
    else if (fact.reagent.id === ref.id) found.push({ fact, other: fact.reactant as RecordRef });
    if (found.length >= MAX_FACTS_SHOWN) break;
  }
  return found;
}
