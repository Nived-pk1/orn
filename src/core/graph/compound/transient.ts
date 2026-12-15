/**
 * Feature T2: a compound the student typed that is not in the data. It is never stored. For the verdict code it is a species with no stated
 * memberships whose families are the ones its structure matches (the pattern of a family, and of every family above it, answered by the chem
 * worker). The same code that judges a stored compound then judges it; there is no second judging path. Pure.
 */
import type { ChemFactsData, FactNeeds } from '../../applicability';
import type { ReadonlyIndexes } from '../../indexes/contracts';
import type { CanonicalState, ChemicalClass, ClassId, Reaction, RecordRef, Species, SpeciesId, StructureRep } from '../../schema';
import type { ProjectionContext } from '../contracts';

/** The id of the compound being asked about; it can never be a stored id (stored ids have a different body). */
export const TRANSIENT_ID = 'spc_asked-compound' as SpeciesId;
/** The id of the n-th typed compound of a page (1 is `TRANSIENT_ID`). Ids of stored compounds never take this form. */
export const typedId = (n: number): SpeciesId => (n <= 1 ? TRANSIENT_ID : (`spc_asked-compound-${n}` as SpeciesId));

const MAX_DEPTH = 8;

/**
 * The families the structure is in by pattern: a family with a pattern whose pattern matches AND every family above it is held by its own pattern
 * (the rule `holdsClass` uses). An unanswered or missing pattern holds nothing: it stays "not checked", never "yes". In ID order.
 */
export function familiesByPattern(state: CanonicalState, matches: (smarts: string) => boolean | undefined): readonly ClassId[] {
  const memo = new Map<string, boolean>();
  const held = (id: string, depth: number): boolean => {
    const known = memo.get(id);
    if (known !== undefined) return known;
    const family: ChemicalClass | undefined = state.records.class[id as ClassId];
    const smarts = family?.generic?.smarts;
    let answer = false;
    if (family !== undefined && smarts !== undefined && smarts !== '' && depth < MAX_DEPTH && matches(smarts) === true) answer = family.parentIds.every((parent) => held(parent, depth + 1));
    memo.set(id, answer);
    return answer;
  };
  return Object.keys(state.records.class)
    .sort()
    .filter((id) => held(id, 0)) as ClassId[];
}

/** The patterns a typed compound is asked about: every family's own pattern, sorted and without repeats. */
export function patternsOfFamilies(state: CanonicalState): readonly string[] {
  return [...new Set(Object.values(state.records.class).flatMap((family) => (family.generic?.smarts === undefined || family.generic.smarts === '' ? [] : [family.generic.smarts])))].sort();
}

/**
 * The data as it would be with the compound in it: a state and indexes that know it as a species in `classIds`. The base indexes are not
 * touched; the answers about the compound are added on top, so a stored compound's answers are the same as before.
 */
export function withCompound(base: ProjectionContext, structure: StructureRep, classIds: readonly ClassId[], name = 'The compound you asked about', id: SpeciesId = TRANSIENT_ID): ProjectionContext {
  const record = {
    id,
    kind: 'species',
    names: { canonical: name, common: [], aliases: [] },
    speciesKind: 'molecule',
    structure,
    classIds: [...classIds],
    properties: [],
  } as unknown as Species;
  const state: CanonicalState = { ...base.state, records: { ...base.state.records, species: { ...base.state.records.species, [id]: record } } };
  const ref: RecordRef = { kind: 'species', id };
  const held = new Set<string>(classIds);
  const inClass = (id: ClassId, transitive: boolean): boolean => held.has(id) || (transitive && base.indexes.descendantsOf('class', id).some((below) => held.has(below)));
  const indexes: ReadonlyIndexes = Object.create(base.indexes, {
    get: { value: (one: string) => (one === id ? record : base.indexes.get(one)) },
    speciesInClass: { value: (family: ClassId, opts: { readonly transitive: boolean }) => (inClass(family, opts.transitive) ? [...base.indexes.speciesInClass(family, opts), ref] : base.indexes.speciesInClass(family, opts)) },
  });
  return { ...base, state, indexes };
}

/**
 * What the chem worker is asked about typed compounds: their structures, and every family pattern and every limit pattern of the data against
 * each of them. Patterns in order, each once, so the same data asks the same questions.
 */
export function transientNeeds(state: CanonicalState, compounds: readonly { readonly id: string; readonly structure: StructureRep }[]): FactNeeds {
  const limitPatterns = Object.values(state.records.reaction).flatMap((reaction: Reaction) => (reaction.applicability?.limits ?? []).flatMap((limit) => ('smarts' in limit.when ? [limit.when.smarts] : [])));
  const patterns = [...new Set([...patternsOfFamilies(state), ...limitPatterns])].sort();
  const speciesIds = compounds.map((one) => one.id).sort();
  return { species: compounds.map((one) => ({ id: one.id, structure: one.structure })), patterns: patterns.map((smarts) => ({ smarts, speciesIds })) };
}

/** The answers of the data joined with those of the typed compounds: the typed ones add, they never replace what is there. */
export function mergeFacts(base: ChemFactsData, extra: ChemFactsData): ChemFactsData {
  const matches: Record<string, Record<string, boolean>> = {};
  for (const source of [base.matches, extra.matches]) for (const [smarts, answers] of Object.entries(source)) matches[smarts] = { ...matches[smarts], ...answers };
  return {
    carbon: { ...base.carbon, ...extra.carbon },
    ...(base.ionCarbon === undefined && extra.ionCarbon === undefined ? {} : { ionCarbon: { ...base.ionCarbon, ...extra.ionCarbon } }),
    ...(base.elements === undefined && extra.elements === undefined ? {} : { elements: { ...base.elements, ...extra.elements } }),
    matches,
  };
}

/**
 * The families that have a general card but no structure pattern: a typed structure cannot be checked against them, and the page says so
 * (review of 15 Dec, F11). In name order; each once.
 */
export function familiesWithoutPattern(state: CanonicalState): readonly ChemicalClass[] {
  const reactants = new Set<string>();
  for (const reaction of Object.values(state.records.reaction) as Reaction[]) {
    if (reaction.scope !== 'generic') continue;
    for (const p of reaction.participants) if (p.role === 'reactant' && p.ref.kind === 'class') reactants.add(p.ref.id);
  }
  return [...reactants]
    .sort()
    .flatMap((id) => {
      const family = state.records.class[id as ClassId];
      return family === undefined || (family.generic?.smarts !== undefined && family.generic.smarts !== '') ? [] : [family];
    });
}

/**
 * For a STORED compound: the families its structure matches that the data does not state (nor sit above a stated one). They are named, never used:
 * stored compounds keep their stated families in every verdict, as route search does (reviewer ruling 3 of 15 Dec).
 */
export function suggestedFamilies(state: CanonicalState, stated: ReadonlySet<string>, matches: (smarts: string) => boolean | undefined): readonly ClassId[] {
  return familiesByPattern(state, matches).filter((id) => !stated.has(id));
}
