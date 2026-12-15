/**
 * Feature T1, the name reader: what a student typed, read as a compound. In this order: a name (or alias) in the loaded data; a structure code
 * the chemistry engine accepts; the name parser. The first that works wins, and `source` says which, so the page can say "in ORN's data as
 * Ethanol", "read from the structure code" or "read from the name". Nothing is guessed: an unread word, two readings (a missing locant) or a
 * structure the engine refuses is a refusal with the problem in words. The result is transient, never stored, and always drawn back.
 */
import type { CanonicalState, Species, StructureRep } from '@/core/schema';
import { fold } from '@/core/text';
import { parseName } from './parse-name';

/** What the chemistry worker answers for a structure code: whether it is a structure, and its canonical form. */
export type CanonicalAnswer = { readonly ok: true; readonly smiles: string } | { readonly ok: false; readonly error: string };
export interface NameReaderPorts {
  readonly canonical: (smiles: string) => Promise<CanonicalAnswer>;
  /**
   * The ids of the stored compounds whose canonical structure (stereo included) is this code. The app answers from the checks it already runs on
   * every stored structure, so nothing is computed twice. Absent or failing: a structure stays a typed structure.
   */
  readonly stored?: (canonical: string) => Promise<readonly string[]>;
}

export type Compound =
  | { readonly ok: true; readonly structure: StructureRep; readonly source: 'data' | 'smiles' | 'name'; readonly recordId?: string; readonly problems: readonly [] }
  | { readonly ok: false; readonly problems: readonly string[] };

const namesOf = (species: Species): string[] => {
  const n = species.names;
  return [n.canonical, ...(n.display === undefined ? [] : [n.display]), ...(n.iupac === undefined ? [] : [n.iupac]), ...n.common, ...n.aliases];
};

/** The species a name or alias in the data points at, when there is exactly one with a structure. */
function fromData(state: CanonicalState, input: string): Compound | undefined {
  const wanted = fold(input);
  const hits = Object.values(state.records.species).filter((species) => namesOf(species).some((name) => fold(name) === wanted));
  if (hits.length === 0) return undefined;
  const drawn = hits.filter((species) => species.structure !== undefined);
  if (hits.length > 1 && drawn.length !== 1) return { ok: false, problems: [`"${input.trim()}" is the name of more than one compound in the data`] };
  const species = drawn[0];
  if (species?.structure === undefined) return { ok: false, problems: [`"${input.trim()}" is in the data, but with no structure`] };
  return { ok: true, structure: species.structure, source: 'data', recordId: species.id, problems: [] };
}

/** Every structure the name can mean, as RDKit's canonical codes; a reading the engine refuses (a place that cannot take the group) is dropped. */
export async function readName(name: string, ports: NameReaderPorts): Promise<{ readonly ok: true; readonly smiles: string } | { readonly ok: false; readonly problems: readonly string[] }> {
  const parsed = parseName(name);
  if (!parsed.ok) return parsed;
  const answers = await Promise.all(parsed.smiles.map((smiles) => ports.canonical(smiles)));
  const found = [...new Set(answers.flatMap((answer) => (answer.ok ? [answer.smiles] : [])))].sort();
  if (found.length === 0) return { ok: false, problems: [`"${name.trim()}": the groups do not fit the structure`] };
  if (found.length > 1) return { ok: false, problems: [`"${name.trim()}" can mean ${found.length} different compounds: a locant is missing`] };
  return { ok: true, smiles: found[0] as string };
}

/** A structure that equals a stored compound's is THAT compound (its cards, its facts); two stored twins are not guessed between. */
async function asStored(smiles: string, state: CanonicalState, ports: NameReaderPorts): Promise<Compound | undefined> {
  if (ports.stored === undefined) return undefined;
  const ids = await ports.stored(smiles).catch(() => [] as readonly string[]);
  const hits = ids.flatMap((id) => (Object.hasOwn(state.records.species, id) ? [state.records.species[id as never] as Species] : [])).filter((species) => species.structure !== undefined);
  if (hits.length === 0) return undefined;
  if (hits.length > 1) return { ok: false, problems: ['This structure is the structure of more than one compound in the data'] };
  const only = hits[0] as Species;
  return { ok: true, structure: only.structure as StructureRep, source: 'data', recordId: only.id, problems: [] };
}

export async function readCompound(input: string, state: CanonicalState, ports: NameReaderPorts): Promise<Compound> {
  const text = input.trim();
  if (text === '') return { ok: false, problems: ['Type a name or a structure code.'] };
  const named = fromData(state, text);
  if (named !== undefined) return named;
  if (!/\s/.test(text)) {
    const code = await ports.canonical(text);
    if (code.ok) return (await asStored(code.smiles, state, ports)) ?? { ok: true, structure: { format: 'smiles', value: code.smiles }, source: 'smiles', problems: [] };
  }
  const read = await readName(text, ports);
  if (!read.ok) return read;
  return (await asStored(read.smiles, state, ports)) ?? { ok: true, structure: { format: 'smiles', value: read.smiles }, source: 'name', problems: [] };
}
