/**
 * A small molecule graph for the name reader (feature T1): atoms, bonds, copies, and a SMILES writer. The writer gives a structure code, nothing more:
 * RDKit canonicalises it afterwards. No hydrogens are stored; a bracket atom (a charge) has none, every other atom takes its usual ones.
 */
const VALENCE: Readonly<Record<string, number>> = { C: 4, N: 3, O: 2, F: 1, Cl: 1, Br: 1, I: 1 };

export interface Atom {
  readonly el: string;
  readonly charge: number;
}

export class Mol {
  readonly atoms: Atom[] = [];
  readonly bonds: [number, number, number][] = [];

  add(el: string, charge = 0): number {
    this.atoms.push({ el, charge });
    return this.atoms.length - 1;
  }

  bond(a: number, b: number, order = 1): void {
    this.bonds.push([a, b, order]);
  }

  /** The bonds already on an atom, counted by order. */
  used(atom: number): number {
    return this.bonds.reduce((sum, [a, b, order]) => (a === atom || b === atom ? sum + order : sum), 0);
  }

  /** How many more single bonds the atom can take (a charged atom is written whole and takes none). */
  free(atom: number): number {
    const one = this.atoms[atom];
    if (one === undefined || one.charge !== 0) return 0;
    return (VALENCE[one.el] ?? 0) - this.used(atom);
  }

  copy(): Mol {
    const out = new Mol();
    out.atoms.push(...this.atoms);
    out.bonds.push(...this.bonds.map((b): [number, number, number] => [b[0], b[1], b[2]]));
    return out;
  }

  /** `part` is copied in; its atom `attach` is bonded to `at`. Returns where the part's atoms now start. */
  graft(part: Mol, attach: number, at: number, order = 1): number {
    const start = this.atoms.length;
    this.atoms.push(...part.atoms);
    for (const [a, b, o] of part.bonds) this.bonds.push([a + start, b + start, o]);
    this.bond(at, attach + start, order);
    return start;
  }

  /** A chain of `n` carbons (atoms 0 to n-1), closed into a ring when `ring`. */
  static chain(n: number, ring: boolean): Mol {
    const mol = new Mol();
    for (let i = 0; i < n; i += 1) mol.add('C');
    for (let i = 1; i < n; i += 1) mol.bond(i - 1, i);
    if (ring && n >= 3) mol.bond(n - 1, 0);
    return mol;
  }

  /** The Kekulé benzene ring: atoms 0 to 5. */
  static benzene(): Mol {
    const mol = Mol.chain(6, true);
    for (const i of [0, 2, 4]) mol.setOrder(i, i + 1, 2);
    return mol;
  }

  setOrder(a: number, b: number, order: number): void {
    const bond = this.bonds.find(([x, y]) => (x === a && y === b) || (x === b && y === a));
    if (bond !== undefined) bond[2] = order;
  }

  orderOf(a: number, b: number): number {
    return this.bonds.find(([x, y]) => (x === a && y === b) || (x === b && y === a))?.[2] ?? 0;
  }

  toSmiles(): string {
    const next = new Map<number, [number, number][]>();
    for (const [a, b, o] of this.bonds) {
      next.set(a, [...(next.get(a) ?? []), [b, o]]);
      next.set(b, [...(next.get(b) ?? []), [a, o]]);
    }
    const seen = new Set<number>();
    const closures = new Map<string, number>();
    const opens = new Map<number, string[]>();
    const closes = new Map<number, string[]>();
    const edge = (a: number, b: number): string => (a < b ? `${a}-${b}` : `${b}-${a}`);
    let digit = 0;
    const find = (v: number, from: number): void => {
      seen.add(v);
      for (const [w] of next.get(v) ?? []) {
        if (w === from) continue;
        if (!seen.has(w)) find(w, v);
        else if (!closures.has(edge(v, w)) && w !== v) {
          digit += 1;
          closures.set(edge(v, w), digit);
          closes.set(w, [...(closes.get(w) ?? []), edge(v, w)]);
          opens.set(v, [...(opens.get(v) ?? []), edge(v, w)]);
        }
      }
    };
    if (this.atoms.length === 0) return '';
    find(0, -1);
    const sym = (v: number): string => {
      const { el, charge } = this.atoms[v] as Atom;
      return charge === 0 ? el : `[${el}${charge > 0 ? '+' : '-'}]`;
    };
    const bondChar = (o: number): string => (o === 2 ? '=' : o === 3 ? '#' : '');
    const label = (n: number): string => (n < 10 ? String(n) : `%${n}`);
    const written = new Set<number>();
    const write = (v: number, from: number): string => {
      written.add(v);
      let out = sym(v);
      // closures at this atom: the later atom of an edge closes it, the earlier one opens it (the order is the same either way)
      for (const key of [...(closes.get(v) ?? []), ...(opens.get(v) ?? [])]) {
        const [x, y] = key.split('-').map(Number) as [number, number];
        out += bondChar(this.orderOf(x, y)) + label(closures.get(key) as number);
      }
      const children = (next.get(v) ?? []).filter(([w]) => w !== from && !written.has(w) && !closures.has(edge(v, w)));
      children.forEach(([w, o], index) => {
        const piece = bondChar(o) + write(w, v);
        out += index < children.length - 1 ? `(${piece})` : piece;
      });
      return out;
    };
    return write(0, -1);
  }
}
