/**
 * What the editors ask about "does not react" facts (step 4c, Studio only): the facts that name a reagent, and the importer's "possible
 * contradiction" for a draft. Derived when asked; nothing is stored.
 */
import type { RecordPickerPort, PickKind } from '@/features/workbench';
import type { CanonicalState, NoReactionFact } from '@/core/schema';
import { possibleContradictions } from '@/io/accuracy/contradictions';

const MAX_LINES = 50;

export function factPort(state: () => CanonicalState, nameOf: (kind: PickKind, id: string) => string): Pick<RecordPickerPort, 'factsOfReagent' | 'factWarnings'> {
  return {
    factsOfReagent: (reagentId) =>
      Object.values(state().records.no_reaction_fact)
        .filter((fact) => fact.reagent.id === reagentId)
        .sort((a, b) => (a.id < b.id ? -1 : 1))
        .slice(0, MAX_LINES)
        .map((fact) => ({ id: fact.id, words: `${nameOf(fact.reactant.kind, fact.reactant.id)}: does not react` })),
    factWarnings(draft) {
      const fact = draft as Partial<NoReactionFact>;
      if (fact.id === undefined || fact.reactant === undefined || fact.reagent === undefined) return [];
      const now = state();
      // the draft stands in for its saved record; only its own pairs are listed
      const preview = { ...now, records: { ...now.records, no_reaction_fact: { [fact.id]: fact as NoReactionFact } } } as CanonicalState;
      return possibleContradictions(preview, new Map([[fact.id, 'draft']])).map((found) => found.message.replace(/vs (rxn_\S+)$/, (_all, id: string) => `vs ${nameOf('reaction', id)}`));
    },
  };
}
