/**
 * The structures modes of a drawing (equation step, part 4). The mode changes the DRAWING OPTIONS and a copy of the molecule only; the
 * stored structure is never touched (INV-11). Facts below were proved against RDKit MinimalLib 2026.03.6 (docs/PROGRESS.md, "Equation
 * step, part 3"):
 *   skeletal   RDKit's own skeletal drawing (the default).
 *   condensed  every chain carbon is labelled with its hydrogens (CH3, CH2, CH, C; the digit is a subscript through `<sub>` in the
 *              drawing option `atomLabels`). A carbon that is part of a ring is left alone, so a ring stays a ring (benzene, cyclohexane).
 *              A charged, radical or isotope-labelled carbon is left to RDKit's own label (it already says more than "CHn").
 *   full       every hydrogen is its own atom with its own bond: the molblock RDKit writes after `add_hs()` (it carries 2D coordinates for
 *              the new hydrogens) is read again and drawn. Heavy atoms keep their indexes, so a highlight by atom index still finds them.
 */
import { withHandle } from './scope';
import { outputOrder } from './smiles-atoms';
import { plainDoubleBonds } from './turned';
import type { RdkitMol, RdkitModule } from './types';

type Json = Record<string, unknown>;
const isRecord = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);
const finite = (value: unknown): number | undefined => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);

/** The indexes of the atoms that are in a ring (SMARTS `[R]`); `undefined` when RDKit could not say. */
function ringAtomsOf(module: RdkitModule, mol: RdkitMol): ReadonlySet<number> | undefined {
  if (mol.get_substruct_matches === undefined) return undefined;
  const matched = withHandle(
    () => module.get_qmol('[R]'),
    (query) => mol.get_substruct_matches?.(query),
  );
  if (!matched.opened || matched.value === undefined) return undefined;
  const parsed: unknown = JSON.parse(matched.value); // no match at all answers `{}`
  if (!Array.isArray(parsed)) return new Set();
  return new Set(parsed.flatMap((match) => (isRecord(match) && Array.isArray(match.atoms) ? match.atoms.filter((a): a is number => typeof a === 'number') : [])));
}

/**
 * Step 8.7b: with one or two carbons a skeletal drawing says nothing a student can read (ethene is a bare "=", ethyne a bare "≡"), so such a
 * molecule is drawn Condensed in Skeletal too. By the number of carbons only. No carbon: nothing to label, so the drawing is left as it is.
 */
export function tooSmallForSkeletal(mol: RdkitMol): boolean {
  const text = mol.get_json();
  if (text === '') return false; // RDKit said nothing: the drawing stays as asked
  const root: unknown = JSON.parse(text);
  const molecule = isRecord(root) && Array.isArray(root.molecules) ? (root.molecules[0] as unknown) : undefined;
  const defaults = isRecord(root) && isRecord(root.defaults) && isRecord(root.defaults.atom) ? root.defaults.atom : undefined;
  if (!isRecord(molecule) || !Array.isArray(molecule.atoms) || defaults === undefined) return false;
  const carbons = molecule.atoms.filter((atom: unknown) => isRecord(atom) && (finite(atom.z) ?? finite(defaults.z)) === 6).length;
  return carbons === 1 || carbons === 2;
}

/** `atomLabels` for the condensed mode: atom index -> "CH3", "CH2", "CH" or "C". `undefined`: RDKit could not give what is needed. */
export function condensedLabels(module: RdkitModule, mol: RdkitMol): Readonly<Record<number, string>> | undefined {
  const root: unknown = JSON.parse(mol.get_json());
  const molecule = isRecord(root) && Array.isArray(root.molecules) ? (root.molecules[0] as unknown) : undefined;
  const defaults = isRecord(root) && isRecord(root.defaults) && isRecord(root.defaults.atom) ? root.defaults.atom : undefined;
  if (!isRecord(molecule) || !Array.isArray(molecule.atoms) || defaults === undefined) return undefined;
  const rings = ringAtomsOf(module, mol);
  if (rings === undefined) return undefined;
  const labels: Record<number, string> = {};
  molecule.atoms.forEach((atom: unknown, index: number) => {
    if (!isRecord(atom) || rings.has(index)) return;
    const z = finite(atom.z) ?? finite(defaults.z);
    const hydrogens = finite(atom.impHs) ?? finite(defaults.impHs);
    const odd = (finite(atom.chg) ?? finite(defaults.chg) ?? 0) !== 0 || (finite(atom.nRad) ?? finite(defaults.nRad) ?? 0) !== 0 || (finite(atom.isotope) ?? finite(defaults.isotope) ?? 0) !== 0;
    if (z !== 6 || hydrogens === undefined || odd) return;
    labels[index] = hydrogens === 0 ? 'C' : hydrogens === 1 ? 'CH' : `CH<sub>${hydrogens}</sub>`;
  });
  return labels;
}

/** A label a person wrote on a generic atom (R, R', R'', X, Ar, R1): letters, digits and primes only; anything else is left to RDKit. */
const GROUP_LABEL = /^[A-Za-z][A-Za-z0-9'’]{0,7}$/;

/**
 * `atomLabels` for the atoms of a generic structure that carry a CXSMILES label (`|$R';;;$|`): atom index -> label. The copy that Show all
 * atoms draws is read back from a molblock, which keeps only "R" for a dummy atom, so every label would come out as R (7.2b A7); the labels
 * are read from the molecule itself (its CXSMILES lists them in the SMILES output order) and handed to the drawing. Empty when there are none.
 */
export function groupLabels(mol: RdkitMol): Readonly<Record<number, string>> {
  if (mol.get_cxsmiles === undefined) return {};
  const cx = mol.get_cxsmiles();
  const bar = cx.indexOf('|');
  const found = bar === -1 ? null : /\$([^$|]*)\$/.exec(cx.slice(bar));
  if (found === null) return {};
  mol.get_smiles(); // RDKit records the output order when it writes a SMILES; the CXSMILES lists its labels in that order
  const order = outputOrder(mol.get_prop('_smilesAtomOutputOrder'));
  const entries = (found[1] ?? '').split(';');
  if (order === undefined || order.length < entries.length) return {};
  const labels: Record<number, string> = {};
  entries.forEach((label, position) => {
    const index = order[position];
    if (index !== undefined && GROUP_LABEL.test(label)) labels[index] = label;
  });
  return labels;
}

/** The bonds the structure itself marks "either" (a crossed bond the author drew), as "a-b" with a < b. */
function crossedOnPurpose(mol: RdkitMol): ReadonlySet<string> {
  const root: unknown = JSON.parse(mol.get_json());
  const molecule = isRecord(root) && Array.isArray(root.molecules) ? (root.molecules[0] as unknown) : undefined;
  const bonds: unknown[] = isRecord(molecule) && Array.isArray(molecule.bonds) ? molecule.bonds : [];
  return new Set(
    bonds.flatMap((bond) => {
      if (!isRecord(bond) || bond.stereo !== 'either' || !Array.isArray(bond.atoms)) return [];
      const [a, b] = bond.atoms.map(Number) as [number, number];
      return [`${Math.min(a, b)}-${Math.max(a, b)}`];
    }),
  );
}

/**
 * Draws a COPY of the molecule with every hydrogen explicit: `run` is given it and it is freed afterwards. `{ opened: false }`: RDKit
 * could not add the hydrogens or read the result back.
 */
export function withExplicitHydrogens<R>(module: RdkitModule, mol: RdkitMol, run: (withH: RdkitMol) => R): { readonly opened: true; readonly value: R } | { readonly opened: false } {
  if (mol.add_hs === undefined) return { opened: false };
  const block = mol.add_hs();
  if (block === '') return { opened: false };
  const plain = plainDoubleBonds(block, crossedOnPurpose(mol));
  return withHandle(() => module.get_mol(plain), run);
}
