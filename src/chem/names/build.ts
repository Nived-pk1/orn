/**
 * Puts the parts of a read name together (feature T1): the parent chain or ring, its double and triple bonds, the principal group, then the
 * prefixes. A group with a locant goes there. A group without one goes in every place it can: the reader asks RDKit afterwards whether those
 * are all the same compound, and refuses when they are not. Valence is checked as groups go on; a place that cannot take one is no reading.
 */
import { Mol } from './mol';
import { type BenzKind, type Loc, type Prefix, type Sub } from './vocab';

export type SuffixKind = 'ol' | 'one' | 'amine' | 'al' | 'acid' | 'nitrile' | 'amide' | 'acylCl' | 'ester' | 'acyl';
export interface Suffix {
  readonly kind: SuffixKind;
  readonly locs: readonly number[] | undefined;
  readonly count: number;
}
export interface Unsat {
  readonly locs: readonly number[] | undefined;
  readonly order: 2 | 3;
  readonly count: number;
}
export type Parent =
  | { readonly type: 'chain'; readonly n: number; readonly ring: boolean; readonly unsat: readonly Unsat[]; readonly suffix: Suffix | undefined }
  | { readonly type: 'benz'; readonly kind: BenzKind };

export const MAX_READINGS = 400;
export class TooMany extends Error {}

export interface Built {
  readonly mol: Mol;
  /** The carbon of the acyl group (for an anhydride). */
  readonly acylC: number | undefined;
}
interface Work {
  readonly mol: Mol;
  readonly region: readonly number[];
  readonly n: readonly number[];
  readonly acylC: number | undefined;
}

const cap = <T>(items: T[]): T[] => {
  if (items.length > MAX_READINGS) throw new TooMany();
  return items;
};

/** Every way to pick `count` of `slots` (repeats allowed when `again`), in order. */
function picks(slots: readonly number[], count: number, again: boolean): number[][] {
  if (count === 0) return [[]];
  const out: number[][] = [];
  slots.forEach((slot, i) => {
    for (const rest of picks(again ? slots.slice(i) : slots.slice(i + 1), count - 1, again)) out.push([slot, ...rest]);
  });
  return out;
}

const addTo = (work: Work, sub: Sub, at: number): Work | undefined => {
  if (work.mol.free(at) < 1) return undefined;
  const mol = work.mol.copy();
  mol.graft(sub.mol, sub.attach, at);
  return { ...work, mol };
};

/** The prefixes go on: a locant says where, N is the nitrogen of the principal group, no locant means every place that can take it. */
export function placePrefixes(start: Work, items: readonly Prefix[], atomOf: (loc: number) => number | undefined): Work[] {
  let all: Work[] = [start];
  for (const item of items) {
    const next: Work[] = [];
    for (const work of all) {
      const goal: (number | undefined)[][] = item.locs === undefined ? picks(work.region.filter((a) => work.mol.free(a) >= 1), item.count, true) : [item.locs.map((l: Loc) => (l === 'N' ? (work.n.length === 1 ? work.n[0] : undefined) : atomOf(l)))];
      for (const atoms of goal) {
        let now: Work | undefined = work;
        for (const atom of atoms) now = now === undefined || atom === undefined ? undefined : addTo(now, item.sub, atom);
        if (now !== undefined) next.push(now);
      }
    }
    all = cap(next);
  }
  return all;
}

function bondsOf(n: number, ring: boolean): number {
  return ring && n >= 3 ? n : n - 1;
}

function setBonds(work: Work, n: number, ring: boolean, unsat: readonly Unsat[]): Work[] {
  let all: Work[] = [work];
  const total = bondsOf(n, ring);
  for (const group of unsat) {
    const next: Work[] = [];
    for (const w of all) {
      const goal = group.locs === undefined ? picks(Array.from({ length: total }, (_, i) => i + 1).filter((k) => w.mol.orderOf(k - 1, k % n) === 1), group.count, false) : [group.locs.map((l) => l)];
      for (const positions of goal) {
        const mol = w.mol.copy();
        let ok = new Set(positions).size === positions.length;
        for (const k of positions) {
          const a = k - 1;
          const b = k % n;
          if (k < 1 || k > total || mol.orderOf(a, b) !== 1 || mol.free(a) < group.order - 1 || mol.free(b) < group.order - 1) ok = false;
          else mol.setOrder(a, b, group.order);
        }
        if (ok) next.push({ ...w, mol });
      }
    }
    all = cap(next);
  }
  return all;
}

const TERMINAL: readonly SuffixKind[] = ['al', 'acid', 'nitrile', 'amide', 'acylCl', 'ester', 'acyl'];

/** The group at one carbon. Returns the atoms it adds, so the nitrogen of an amine or amide can be found by an N locant. */
function endGroup(work: Work, kind: SuffixKind, at: number, ester: Sub | undefined): Work | undefined {
  const mol = work.mol.copy();
  const out: Work = { ...work, mol };
  const double = (el: string): number => {
    const o = mol.add(el);
    mol.bond(at, o, 2);
    return o;
  };
  const single = (el: string): number => {
    const o = mol.add(el);
    mol.bond(at, o, 1);
    return o;
  };
  const need = { ol: 1, one: 2, amine: 1, al: 2, acid: 3, nitrile: 3, amide: 3, acylCl: 3, ester: 3, acyl: 2 }[kind];
  if (mol.free(at) < need) return undefined;
  if (kind === 'ol') single('O');
  else if (kind === 'one') double('O');
  else if (kind === 'amine') return { ...out, n: [...work.n, single('N')] };
  else if (kind === 'al' || kind === 'acyl') double('O');
  else if (kind === 'acid') {
    double('O');
    single('O');
  }
  else if (kind === 'nitrile') {
    const nitrogen = mol.add('N');
    mol.bond(at, nitrogen, 3);
  } else if (kind === 'amide') {
    double('O');
    return { ...out, n: [...work.n, single('N')] };
  } else if (kind === 'acylCl') {
    double('O');
    single('Cl');
  }
  else {
    double('O');
    const o = single('O');
    if (ester === undefined) return undefined;
    mol.graft(ester.mol, ester.attach, o);
  }
  return out;
}

function placeSuffix(work: Work, parent: Extract<Parent, { type: 'chain' }>, suffix: Suffix, ester: Sub | undefined): Work[] {
  const { n, ring } = parent;
  if (TERMINAL.includes(suffix.kind)) {
    // one acyl end only for an anhydride: a diacid's anhydride is a ring, which this reader does not build
    if (suffix.kind === 'acyl' && suffix.count !== 1) return [];
    if (ring || suffix.count > 2 || (suffix.count === 2 && n < 2)) return [];
    const ends = suffix.count === 1 ? [1] : [1, n];
    if (suffix.locs !== undefined && [...suffix.locs].sort((a, b) => a - b).join() !== ends.join()) return [];
    let now: Work | undefined = { ...work, acylC: suffix.kind === 'acyl' ? 0 : undefined };
    for (const end of ends) now = now === undefined ? undefined : endGroup(now, suffix.kind, end - 1, ester);
    return now === undefined ? [] : [now];
  }
  const slots = Array.from({ length: n }, (_, i) => i + 1).filter((k) => (suffix.kind === 'one' && !ring ? k > 1 && k < n : true));
  const goal = suffix.locs === undefined ? picks(slots, suffix.count, false) : [[...suffix.locs]];
  const out: Work[] = [];
  for (const positions of goal) {
    if (new Set(positions).size !== positions.length) continue;
    let now: Work | undefined = work;
    for (const k of positions) now = now === undefined || k < 1 || k > n || (suffix.kind === 'one' && !ring && (k === 1 || k === n)) ? undefined : endGroup(now, suffix.kind, k - 1, ester);
    if (now !== undefined) out.push(now);
  }
  return cap(out);
}

function benzene(kind: BenzKind, ester: Sub | undefined): Work | undefined {
  const mol = Mol.benzene();
  const ring = [0, 1, 2, 3, 4, 5];
  const base: Work = { mol, region: ring, n: [], acylC: undefined };
  const at = (el: string, order = 1): number => {
    const a = mol.add(el);
    mol.bond(0, a, order);
    return a;
  };
  /** The carbon of a carbonyl-type group, on the ring. */
  const carbonyl = (): number => at('C');
  const on = (c: number, el: string, order = 1): number => {
    const a = mol.add(el);
    mol.bond(c, a, order);
    return a;
  };
  switch (kind) {
    case 'benzene': return base; // hardcode-ok: IUPAC parent word the grammar reads; nothing branches on a record
    case 'toluene': at('C'); return base;
    case 'phenol': at('O'); return base; // hardcode-ok: IUPAC parent word the grammar reads; nothing branches on a record
    case 'aniline': return { ...base, n: [at('N')] }; // hardcode-ok: IUPAC parent word the grammar reads; nothing branches on a record
    case 'benzaldehyde': on(carbonyl(), 'O', 2); return base; // hardcode-ok: IUPAC parent word the grammar reads; nothing branches on a record
    case 'benzoic acid': { const c = carbonyl(); on(c, 'O', 2); on(c, 'O'); return base; }
    case 'acetophenone': { const c = carbonyl(); on(c, 'O', 2); on(c, 'C'); return base; } // hardcode-ok: IUPAC parent word the grammar reads; nothing branches on a record
    case 'styrene': { const c = at('C'); on(c, 'C', 2); return base; }
    case 'anisole': { const o = at('O'); on(o, 'C'); return base; }
    case 'benzonitrile': on(carbonyl(), 'N', 3); return base;
    case 'benzamide': { const c = carbonyl(); on(c, 'O', 2); return { ...base, n: [on(c, 'N')] }; }
    case 'benzoyl chloride': { const c = carbonyl(); on(c, 'O', 2); on(c, 'Cl'); return base; }
    case 'benzoic': { const c = carbonyl(); on(c, 'O', 2); return { ...base, acylC: c }; }
    case 'benzoate': {
      const c = carbonyl();
      on(c, 'O', 2);
      const o = on(c, 'O');
      if (ester === undefined) return undefined;
      mol.graft(ester.mol, ester.attach, o);
      return base;
    }
  }
}

/** The prefixes of a group written in brackets go on its own atoms, numbered from 1 in the order the atoms stand (the attachment atom included). */
export function placeOnMol(mol: Mol, items: readonly Prefix[]): Mol[] {
  const start: Work = { mol, region: mol.atoms.map((_, i) => i), n: [], acylC: undefined };
  return placePrefixes(start, items, (l) => (l >= 1 && l <= mol.atoms.length ? l - 1 : undefined)).map((w) => w.mol);
}

/** Every structure the parts can mean, as molecule graphs. Empty when the groups do not fit. */
export function build(parent: Parent, prefixes: readonly Prefix[], ester?: Sub): Built[] {
  if (parent.type === 'benz') {
    const start = benzene(parent.kind, ester);
    if (start === undefined) return [];
    return placePrefixes(start, prefixes, (l) => (l >= 1 && l <= 6 ? l - 1 : undefined)).map((w) => ({ mol: w.mol, acylC: w.acylC }));
  }
  const { n, ring } = parent;
  if (n < 1 || (ring && n < 3)) return [];
  const start: Work = { mol: Mol.chain(n, ring), region: Array.from({ length: n }, (_, i) => i), n: [], acylC: undefined };
  const bonded = setBonds(start, n, ring, parent.unsat);
  const named = parent.suffix === undefined ? bonded : cap(bonded.flatMap((w) => placeSuffix(w, parent, parent.suffix as Suffix, ester)));
  return cap(named.flatMap((w) => placePrefixes(w, prefixes, (l) => (l >= 1 && l <= n ? l - 1 : undefined)))).map((w) => ({ mol: w.mol, acylC: w.acylC }));
}
