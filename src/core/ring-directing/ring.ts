/**
 * The benzene rings of a structure and the questions asked about them (step 9.13, ruling of 15 Dec, option b): no new worker request. The
 * ring carbon that holds a group is labelled with a rare isotope in the structure code, and each rule's pattern is asked about that code
 * through the ordinary pattern-match call. Pure.
 */
import type { FactNeeds } from '../applicability';
import type { DirectingRule, DirectingRules } from './rules';
import { neighboursOf, type SmilesGraph } from './smiles-graph';

export interface RingSites {
  /** The six atom indexes, in order round the ring. */
  readonly atoms: readonly number[];
  /** By ring position (0 to 5): the atom outside the ring that the carbon holds, if it holds one. */
  readonly holds: readonly (number | undefined)[];
}

export type Rings = { readonly ok: true; readonly rings: readonly RingSites[] } | { readonly ok: false; readonly reason: 'aromatic_not_benzene' };

/** A bond is in a ring when its two ends are still joined without it. */
function ringBonds(graph: SmilesGraph): readonly (readonly [number, number])[] {
  const next = neighboursOf(graph);
  return graph.bonds.flatMap(({ a, b }) => {
    const seen = new Set([a]);
    const todo = [a];
    while (todo.length > 0) {
      const at = todo.pop() as number;
      for (const to of next[at] ?? []) {
        if ((at === a && to === b) || seen.has(to)) continue;
        seen.add(to);
        todo.push(to);
      }
    }
    return seen.has(b) ? [[a, b] as const] : [];
  });
}

/** The simple benzene rings: six aromatic carbons that form one ring and share no atom with another. Any other aromatic ring refuses. */
export function benzeneRings(graph: SmilesGraph): Rings {
  const inRing: number[][] = graph.atoms.map(() => []);
  for (const [a, b] of ringBonds(graph)) {
    inRing[a]?.push(b);
    inRing[b]?.push(a);
  }
  const all = neighboursOf(graph);
  const done = new Set<number>();
  const rings: RingSites[] = [];
  for (let start = 0; start < graph.atoms.length; start += 1) {
    if (done.has(start) || graph.atoms[start]?.aromatic !== true) continue;
    const system = [start];
    done.add(start);
    for (let i = 0; i < system.length; i += 1) {
      for (const to of inRing[system[i] as number] ?? []) {
        if (done.has(to)) continue;
        done.add(to);
        system.push(to);
      }
    }
    const simple = system.length === 6 && system.every((i) => graph.atoms[i]?.element === 'C' && graph.atoms[i]?.aromatic === true && inRing[i]?.length === 2);
    if (!simple) return { ok: false, reason: 'aromatic_not_benzene' };
    const order = [start];
    while (order.length < 6) {
      const at = order[order.length - 1] as number;
      const to = (inRing[at] ?? []).find((n) => !order.includes(n));
      if (to === undefined) return { ok: false, reason: 'aromatic_not_benzene' };
      order.push(to);
    }
    rings.push({ atoms: order, holds: order.map((i) => (all[i] ?? []).find((n) => !system.includes(n))) });
  }
  return { ok: true, rings };
}

export const LABEL_ISOTOPE = 99;
/** The id the labelled copy of a compound is asked under. */
export const siteId = (key: string, atom: number): string => `${key}~${atom}`;
/** The group bonded to the labelled carbon, with the carbon left out of the group's own pattern (how the table describes a group). */
export const strictPattern = (rule: DirectingRule): string => `[${LABEL_ISOTOPE}c]!@${rule.smarts}`;
/** The same, letting the pattern name the ring carbon too; only for the rows the data lists, or a benzoate would read as a ketone. */
export const loosePattern = (rule: DirectingRule): string => `[${LABEL_ISOTOPE}c]!@[$(${rule.smarts})]`;

/** What the chemistry worker is asked for one compound: one labelled code for each held ring carbon, and every rule about each. */
export function directingNeeds(rules: DirectingRules, key: string, code: string, graph: SmilesGraph, ringCarbonRows: readonly string[]): FactNeeds {
  const rings = benzeneRings(graph);
  if (!rings.ok) return { species: [], patterns: [] };
  const held = rings.rings.flatMap((ring) => ring.atoms.filter((_, at) => ring.holds[at] !== undefined));
  const species = held.map((atom) => {
    const { start, end } = graph.atoms[atom] as { start: number; end: number };
    return { id: siteId(key, atom), structure: { format: 'smiles' as const, value: `${code.slice(0, start)}[${LABEL_ISOTOPE}c]${code.slice(end)}` } };
  });
  if (species.length === 0) return { species: [], patterns: [] };
  const speciesIds = species.map((one) => one.id);
  return { species, patterns: rules.rules.flatMap((rule) => (ringCarbonRows.includes(rule.id) ? [strictPattern(rule), loosePattern(rule)] : [strictPattern(rule)])).map((smarts) => ({ smarts, speciesIds })) };
}
