/**
 * Step 9.3 close: a "does not react" fact says the pair gives NOTHING under its condition. A card that uses the same reagent with a reactant the
 * fact covers (the same substance, or a stated member of the card's reactant family) says the opposite. That is listed, never refused: the owner
 * decides which of the two is wrong. Only pairs where the fact or the card is part of the batch are listed, and only pairs a student could
 * really see: a pair the card's own limits exclude (the same verdict as route search) is left out.
 */
import { chemFactsOf, reactantVerdict, type ChemFactsData, type VerdictContext } from '@/core/applicability';
import { verdictContextOf } from '@/core/graph/route/applicability';
import { indexEngine } from '@/core/indexes';
import type { CanonicalState, ClassId, NoReactionFact, Reaction } from '@/core/schema';
import type { ContentProblem } from './contracts';

interface Ref {
  readonly kind: string;
  readonly id: string;
}

const MAX_ANCESTOR_STEPS = 256;

/** Whether the card's limits exclude every compound the fact is about, on every participant it covers. A family with no member excludes nothing. */
function excludedByLimits(verdicts: VerdictContext, members: (classId: string) => readonly string[], fact: Ref, reaction: Reaction, participantIds: readonly string[]): boolean {
  const compounds = fact.kind === 'species' ? [fact.id] : fact.kind === 'class' ? members(fact.id) : [];
  return compounds.length > 0 && participantIds.every((participant) => compounds.every((compound) => reactantVerdict(verdicts, reaction, participant, compound).verdict === 'excluded'));
}

export function possibleContradictions(preview: CanonicalState, fileOf: ReadonlyMap<string, string>, data?: ChemFactsData): ContentProblem[] {
  let made: { readonly verdicts: VerdictContext; readonly members: (classId: string) => readonly string[] } | undefined;
  // built only when a pair is found
  const judge = () => {
    if (made !== undefined) return made;
    const indexes = indexEngine.build(preview);
    made = {
      verdicts: verdictContextOf({ state: preview, indexes, ...(data === undefined ? {} : { chemFacts: chemFactsOf(data) }) }),
      members: (classId) => indexes.speciesInClass(classId as ClassId, { transitive: true }).map((member) => member.id),
    };
    return made;
  };
  const classes = preview.records.class as Record<string, { parentIds: readonly string[] } | undefined>;
  const speciesTable = preview.records.species as Record<string, { classIds: readonly string[] } | undefined>;
  const up = new Map<string, Set<string>>();
  const withAncestors = (start: string): Set<string> => {
    const cached = up.get(start);
    if (cached !== undefined) return cached;
    const seen = new Set<string>([start]);
    const todo = [start];
    for (let steps = 0; todo.length > 0 && steps < MAX_ANCESTOR_STEPS; steps += 1) {
      for (const parent of classes[todo.pop() as string]?.parentIds ?? []) {
        if (!seen.has(parent)) {
          seen.add(parent);
          todo.push(parent);
        }
      }
    }
    up.set(start, seen);
    return seen;
  };
  /** The fact's reactant is the card's reactant, or is a stated member of the family the card names. */
  const covers = (fact: Ref, card: Ref): boolean => {
    if (fact.kind === card.kind && fact.id === card.id) return true;
    if (card.kind !== 'class') return false;
    const own = fact.kind === 'species' ? (speciesTable[fact.id]?.classIds ?? []) : fact.kind === 'class' ? [fact.id] : [];
    return own.some((id) => withAncestors(id).has(card.id));
  };

  const facts = Object.values(preview.records.no_reaction_fact as Record<string, NoReactionFact>);
  const reactions = Object.values(preview.records.reaction as Record<string, Reaction>);
  const found: ContentProblem[] = [];
  for (const fact of facts) {
    for (const reaction of reactions) {
      const file = fileOf.get(fact.id) ?? fileOf.get(reaction.id);
      if (file === undefined) continue;
      const reactants = reaction.participants.filter((p) => p.role === 'reactant' && covers(fact.reactant, p.ref));
      const sameReagent = reaction.participants.some((p) => !reactants.includes(p) && p.ref.kind === fact.reagent.kind && p.ref.id === fact.reagent.id);
      if (reactants.length === 0 || !sameReagent) continue;
      const { verdicts, members } = judge();
      if (!excludedByLimits(verdicts, members, fact.reactant, reaction, reactants.map((p) => p.id))) found.push({ file, id: fact.id, message: `possible contradiction: ${fact.id} vs ${reaction.id}` });
    }
  }
  return found.sort((a, b) => (a.message < b.message ? -1 : a.message > b.message ? 1 : 0));
}
