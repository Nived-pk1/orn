/**
 * A structure code as a graph, for the ring rules (step 9.13): atoms, bonds, and where each atom starts in the text, so one ring atom can be
 * labelled. It reads the canonical codes the chemistry worker answers (aromatic atoms lower case). Anything it does not read gives
 * `undefined`, never a guess. Bounded by the length cap. Pure.
 */
export interface GraphAtom {
  /** The element symbol as written in upper case: "C", "Cl". */
  readonly element: string;
  readonly aromatic: boolean;
  /** The atom as written (charge, isotope). */
  readonly text: string;
  /** Where the atom's text starts and ends in the code. */
  readonly start: number;
  readonly end: number;
  /** Only for a bracket atom: the hydrogens written in it. */
  readonly bracketH?: number;
}

export interface GraphBond {
  readonly a: number;
  readonly b: number;
  /** 1, 2, 3; 1.5 for a bond between aromatic atoms with no symbol. */
  readonly order: number;
}

export interface SmilesGraph {
  readonly atoms: readonly GraphAtom[];
  readonly bonds: readonly GraphBond[];
}

export const MAX_SMILES_LENGTH = 400;

const BARE = /^(?:Cl|Br|[BCNOPSFI]|[bcnops])/;
const BRACKET = /^\[\d*([A-Z][a-z]?|se|as|[bcnops])(?:@@?)?(H\d*)?(?:[+-]+\d*)?(?::\d+)?\]/;
const ORDERS: Readonly<Record<string, number>> = { '-': 1, '=': 2, '#': 3, ':': 1.5, '/': 1, '\\': 1 };

export function smilesGraph(code: string): SmilesGraph | undefined {
  if (code.length === 0 || code.length > MAX_SMILES_LENGTH) return undefined;
  const atoms: GraphAtom[] = [];
  const bonds: GraphBond[] = [];
  const branch: number[] = [];
  const open = new Map<string, { readonly atom: number; readonly order: number | undefined }>();
  let last = -1;
  let order: number | undefined;
  let at = 0;
  const join = (a: number, b: number, given: number | undefined): void => {
    const both = atoms[a]?.aromatic === true && atoms[b]?.aromatic === true;
    bonds.push({ a, b, order: given ?? (both ? 1.5 : 1) });
  };
  while (at < code.length) {
    const rest = code.slice(at);
    const char = code[at] as string;
    const ring = /^(?:%\d\d|\d)/.exec(rest)?.[0];
    if (char === '(') {
      if (last < 0) return undefined;
      branch.push(last);
      at += 1;
    } else if (char === ')') {
      const back = branch.pop();
      if (back === undefined) return undefined;
      last = back;
      at += 1;
    } else if (char === '.') {
      last = -1;
      at += 1;
    } else if (ORDERS[char] !== undefined) {
      order = ORDERS[char];
      at += 1;
    } else if (ring !== undefined) {
      if (last < 0) return undefined;
      const held = open.get(ring);
      if (held === undefined) open.set(ring, { atom: last, order });
      else {
        join(held.atom, last, order ?? held.order);
        open.delete(ring);
      }
      order = undefined;
      at += ring.length;
    } else {
      const bracket = char === '[' ? BRACKET.exec(rest) : null;
      const text = char === '[' ? bracket?.[0] : BARE.exec(rest)?.[0];
      if (text === undefined) return undefined;
      const symbol = bracket === null ? text : (bracket[1] as string);
      const h = bracket?.[2];
      atoms.push({
        element: symbol.charAt(0).toUpperCase() + symbol.slice(1),
        aromatic: symbol.charAt(0) === symbol.charAt(0).toLowerCase(),
        text,
        start: at,
        end: at + text.length,
        ...(bracket === null ? {} : { bracketH: h === undefined ? 0 : h === 'H' ? 1 : Number(h.slice(1)) }),
      });
      if (last >= 0) join(last, atoms.length - 1, order);
      order = undefined;
      last = atoms.length - 1;
      at += text.length;
    }
  }
  return branch.length === 0 && open.size === 0 && atoms.length > 0 ? { atoms, bonds } : undefined;
}

export function neighboursOf(graph: SmilesGraph): readonly (readonly number[])[] {
  const out: number[][] = graph.atoms.map(() => []);
  for (const { a, b } of graph.bonds) {
    out[a]?.push(b);
    out[b]?.push(a);
  }
  return out;
}
