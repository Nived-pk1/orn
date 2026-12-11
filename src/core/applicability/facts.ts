/**
 * The chemistry facts as data (step 9.3, design step 3), and what a dataset needs asked. Only the chem worker answers; this file says which
 * questions there are and reads the answers. An answer that is not there stays "not checked".
 */
import type { CanonicalState, ChemicalClass, ClassId, Reaction, ReactionId, SpeciesId, StructureRep } from '../schema';
import type { ChemFacts, ChemFactsData, FactNeeds } from './contracts';

const own = <T>(table: Readonly<Record<string, T>>, key: string): T | undefined => (Object.hasOwn(table, key) ? table[key] : undefined);

export function chemFactsOf(data: ChemFactsData): ChemFacts {
  return {
    carbonOf: (speciesId) => own(data.carbon, speciesId),
    ionCarbonOf: (speciesId) => (data.ionCarbon === undefined ? undefined : own(data.ionCarbon, speciesId)),
    halogensOf: (speciesId) => (data.halogens === undefined ? undefined : own(data.halogens, speciesId)),
    smartsMatch: (smarts, speciesId) => {
      const answers = own(data.matches, smarts);
      return answers === undefined ? undefined : own(answers, speciesId);
    },
  };
}

/** The pattern of a class and of every pattern class above it: what `holdsClass` may ask. */
function patternsAbove(state: CanonicalState, classId: string): readonly string[] {
  const out = new Set<string>();
  const seen = new Set<string>();
  const waiting = [classId];
  for (let id = waiting.pop(); id !== undefined; id = waiting.pop()) {
    if (seen.has(id)) continue;
    seen.add(id);
    const family: ChemicalClass | undefined = state.records.class[id as ClassId];
    if (family === undefined) continue;
    if (family.generic?.smarts !== undefined && family.generic.smarts !== '') out.add(family.generic.smarts);
    waiting.push(...family.parentIds);
  }
  return [...out];
}

/**
 * Carbon counts for every compound with a structure; pattern answers only for the compounds a limit can be asked about (the members of the
 * reactant it is written on). In ID order, so the same data asks the same questions in the same order.
 */
export function factNeedsOf(state: CanonicalState, membersOf: (classId: string) => readonly string[]): FactNeeds {
  const species: { id: string; structure: StructureRep }[] = [];
  for (const id of Object.keys(state.records.species).sort()) {
    const structure = state.records.species[id as SpeciesId]?.structure;
    if (structure !== undefined) species.push({ id, structure });
  }
  const asked = new Map<string, Set<string>>();
  for (const id of Object.keys(state.records.reaction).sort()) {
    const reaction: Reaction | undefined = state.records.reaction[id as ReactionId];
    for (const limit of reaction?.applicability?.limits ?? []) {
      const ref = reaction?.participants.find((p) => p.id === limit.participantId)?.ref;
      if (ref === undefined || (ref.kind !== 'class' && ref.kind !== 'species')) continue;
      const patterns = 'smarts' in limit.when ? [limit.when.smarts] : patternsAbove(state, limit.when.classId);
      const compounds = ref.kind === 'class' ? membersOf(ref.id) : [ref.id];
      for (const smarts of patterns) {
        const held = asked.get(smarts) ?? new Set<string>();
        for (const compound of compounds) held.add(compound);
        asked.set(smarts, held);
      }
    }
  }
  const patterns = [...asked.keys()].sort().map((smarts) => ({ smarts, speciesIds: [...(asked.get(smarts) as Set<string>)].sort() }));
  return { species, patterns };
}
