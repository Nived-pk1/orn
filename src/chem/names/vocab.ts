/** The words the name reader knows (feature T1), and what they build. A word that is not here is refused, never guessed. */
import { Mol } from './mol';

export interface Sub {
  readonly mol: Mol;
  readonly attach: number;
}

export type Loc = number | 'N';

export interface Prefix {
  readonly locs: readonly Loc[] | undefined;
  readonly count: number;
  readonly sub: Sub;
}

export const STEMS: readonly (readonly [string, number])[] = [
  ['meth', 1], ['eth', 2], ['prop', 3], ['but', 4], ['pent', 5], ['hex', 6], ['hept', 7], ['oct', 8], ['non', 9], ['dec', 10], ['undec', 11], ['dodec', 12],
  ['tridec', 13], ['tetradec', 14], ['pentadec', 15], ['hexadec', 16], ['heptadec', 17], ['octadec', 18], ['nonadec', 19], ['icos', 20], ['eicos', 20],
];

export const MULTIPLIERS: readonly (readonly [string, number])[] = [['di', 2], ['tri', 3], ['tetra', 4], ['penta', 5], ['hexa', 6], ['hepta', 7], ['octa', 8]];

const one = (el: string): Sub => {
  const mol = new Mol();
  mol.add(el);
  return { mol, attach: 0 };
};

/** Built from a list of atoms and bonds written by hand: [elements, charges], then [a, b, order] triples. */
const made = (atoms: readonly (string | readonly [string, number])[], bonds: readonly (readonly [number, number, number])[], attach = 0): Sub => {
  const mol = new Mol();
  for (const a of atoms) {
    if (typeof a === 'string') mol.add(a);
    else mol.add(a[0], a[1]);
  }
  for (const [x, y, o] of bonds) mol.bond(x, y, o);
  return { mol, attach };
};

export const alkyl = (n: number): Sub => ({ mol: Mol.chain(n, false), attach: 0 });
export const alkoxy = (n: number): Sub => {
  const mol = new Mol();
  const o = mol.add('O');
  mol.graft(Mol.chain(n, false), 0, o);
  return { mol, attach: o };
};

const ISOPROPYL = made(['C', 'C', 'C'], [[0, 1, 1], [0, 2, 1]]);
const TERT_BUTYL = made(['C', 'C', 'C', 'C'], [[0, 1, 1], [0, 2, 1], [0, 3, 1]]);
const BRANCHED: readonly (readonly [string, Sub])[] = [
  ['isopropyl', ISOPROPYL],
  ['isobutyl', made(['C', 'C', 'C', 'C'], [[0, 1, 1], [1, 2, 1], [1, 3, 1]])],
  ['sec-butyl', made(['C', 'C', 'C', 'C'], [[0, 1, 1], [0, 2, 1], [2, 3, 1]])],
  ['tert-butyl', TERT_BUTYL],
  ['isopentyl', made(['C', 'C', 'C', 'C', 'C'], [[0, 1, 1], [1, 2, 1], [2, 3, 1], [2, 4, 1]])],
  ['neopentyl', made(['C', 'C', 'C', 'C', 'C'], [[0, 1, 1], [1, 2, 1], [1, 3, 1], [1, 4, 1]])],
  ['tert-pentyl', made(['C', 'C', 'C', 'C', 'C'], [[0, 1, 1], [0, 2, 1], [0, 3, 1], [3, 4, 1]])],
  ['vinyl', made(['C', 'C'], [[0, 1, 2]])],
  ['allyl', made(['C', 'C', 'C'], [[0, 1, 1], [1, 2, 2]])],
];

const phenyl = (): Sub => ({ mol: Mol.benzene(), attach: 0 });

/** Every name a group can have as a prefix or as an ester's alcohol part, without locants or multipliers. */
export function simpleSubstituents(): readonly (readonly [string, Sub])[] {
  const out: (readonly [string, Sub])[] = [
    ['fluoro', one('F')], ['chloro', one('Cl')], ['bromo', one('Br')], ['iodo', one('I')], ['hydroxy', one('O')], ['amino', one('N')],
    ['nitro', made([['N', 1], 'O', ['O', -1]], [[0, 1, 2], [0, 2, 1]])],
    ['cyano', made(['C', 'N'], [[0, 1, 3]])],
    ['phenyl', phenyl()],
    ['phenoxy', (() => { const m = new Mol(); const o = m.add('O'); m.graft(Mol.benzene(), 0, o); return { mol: m, attach: o }; })()],
    ['isopropoxy', (() => { const m = new Mol(); const o = m.add('O'); m.graft(ISOPROPYL.mol, 0, o); return { mol: m, attach: o }; })()],
    ['tert-butoxy', (() => { const m = new Mol(); const o = m.add('O'); m.graft(TERT_BUTYL.mol, 0, o); return { mol: m, attach: o }; })()],
    ...BRANCHED,
  ];
  for (const [stem, n] of STEMS) out.push([`${stem}yl`, alkyl(n)], [`${stem}oxy`, alkoxy(n)]);
  return out;
}

export type BenzKind = 'benzene' | 'toluene' | 'phenol' | 'aniline' | 'benzaldehyde' | 'benzoic acid' | 'acetophenone' | 'styrene' | 'anisole' | 'benzonitrile' | 'benzamide' | 'benzoyl chloride' | 'benzoate' | 'benzoic'; // hardcode-ok: IUPAC parent words the grammar reads; nothing branches on a record
export const BENZ_PLAIN: readonly BenzKind[] = ['benzene', 'toluene', 'phenol', 'aniline', 'benzaldehyde', 'benzoic acid', 'acetophenone', 'styrene', 'anisole', 'benzonitrile', 'benzamide', 'benzoyl chloride']; // hardcode-ok: IUPAC parent words the grammar reads; nothing branches on a record
