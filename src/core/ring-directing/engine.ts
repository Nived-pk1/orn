/**
 * Where an electrophilic substitution goes on a benzene ring (step 9.13, feature R2a). Each held carbon's group is looked up in the rule
 * table; all groups agree: those positions; they disagree: the strongest activator's. Anything the table does not settle is "not sure",
 * with the reason. Every answer names its rule rows. It never changes a verdict. Pure and deterministic.
 */
import { branchShape, type Intern } from './branch';
import { benzeneRings, loosePattern, siteId, strictPattern, type RingSites } from './ring';
import type { DirectingRule, DirectingRules } from './rules';
import type { SmilesGraph } from './smiles-graph';

export type NotSureReason = 'unreadable' | 'aromatic_not_benzene' | 'not_checked' | 'group_not_in_table' | 'rows_disagree' | 'no_tie_breaker' | 'no_free_position' | 'rings_differ';

export interface HeldGroup {
  /** The position, 1 to 6, in the numbering of this answer. */
  readonly locant: number;
  readonly rules: readonly DirectingRule[];
  /** Equal only for identical groups (one table row can describe several different ones). */
  readonly shape: string;
}

export type DirectingAnswer =
  | {
      readonly kind: 'positions';
      readonly positions: readonly number[];
      /** Favoured, but between two groups that are meta to each other: left out of `positions`. */
      readonly crowded: readonly number[];
      readonly groups: readonly HeldGroup[];
      /** The ring's atom indexes in the graph: entry 0 is position 1. */
      readonly ringAtoms: readonly number[];
      readonly rings: number;
    }
  | { readonly kind: 'not_sure'; readonly reason: NotSureReason }
  /** No benzene ring with a group on it: there is nothing to say. */
  | { readonly kind: 'none' };

type Matches = (smarts: string, id: string) => boolean | undefined;

const unsure = (reason: NotSureReason): DirectingAnswer => ({ kind: 'not_sure', reason });
const activating = (rule: DirectingRule): boolean => rule.strength.endsWith('_activating');

/** The rows that describe the group on one ring carbon: the group's own pattern first, else the pattern that may name the ring carbon. */
function rowsFor(rules: DirectingRules, id: string, matches: Matches, ringCarbonRows: readonly string[]): readonly DirectingRule[] | NotSureReason {
  for (const pattern of [strictPattern, loosePattern]) {
    const hits: DirectingRule[] = [];
    for (const rule of pattern === strictPattern ? rules.rules : rules.rules.filter((one) => ringCarbonRows.includes(one.id))) {
      const answer = matches(pattern(rule), id);
      if (answer === undefined) return 'not_checked';
      if (answer) hits.push(rule);
    }
    const first = hits[0];
    if (first === undefined) continue;
    if (hits.some((rule) => rule.director !== first.director || activating(rule) !== activating(first))) return 'rows_disagree';
    return hits.sort((a, b) => b.rank - a.rank || (a.id < b.id ? -1 : 1));
  }
  return 'group_not_in_table';
}

interface Site {
  readonly at: number;
  readonly rules: readonly DirectingRule[];
  readonly shape: string;
}

const rankOf = (site: Site): number => site.rules[0]?.rank ?? 0;
const same = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && a.every((v, i) => v === b[i]);

/** The free ring positions (0 to 5) the groups settle on, or why they do not. */
function settle(sites: readonly Site[]): readonly number[] | NotSureReason {
  const held = new Set(sites.map((site) => site.at));
  const favoured = (site: Site): number[] =>
    (site.rules[0]?.director === 'meta' ? [2, 4] : [1, 3, 5])
      .map((step) => (site.at + step) % 6)
      .filter((q) => !held.has(q))
      .sort((a, b) => a - b);
  const agree = (list: readonly Site[]): readonly number[] | undefined => {
    const [first, ...rest] = list.map(favoured);
    return first !== undefined && rest.every((other) => same(first, other)) ? first : undefined;
  };
  const all = agree(sites);
  if (all !== undefined) return all;
  const [a, b] = sites;
  // two identical groups, para to each other: the four free positions are alike
  if (sites.length === 2 && a !== undefined && b !== undefined && a.shape === b.shape && (a.at + 3) % 6 === b.at) return [0, 1, 2, 3, 4, 5].filter((q) => !held.has(q));
  const activators = sites.filter((site) => site.rules[0] !== undefined && activating(site.rules[0]));
  const top = Math.max(...activators.map(rankOf));
  return agree(activators.filter((site) => rankOf(site) === top)) ?? 'no_tie_breaker';
}

/** The numbering shown: a highest-ranked group at position 1, then the smallest positions for the groups. */
function numbering(sites: readonly Site[]): readonly number[] {
  const top = Math.max(...sites.map(rankOf));
  const orders = sites.filter((site) => rankOf(site) === top).flatMap((site) => [1, 5].map((step) => [0, 1, 2, 3, 4, 5].map((i) => (site.at + step * i) % 6)));
  const key = (order: readonly number[]): string =>
    order
      .map((at, i) => {
        const site = sites.find((one) => one.at === at);
        return site === undefined ? '' : `${i + 1}:${String(1000 - rankOf(site)).padStart(4, '0')}:${site.rules[0]?.id ?? ''}`;
      })
      .filter((part) => part !== '')
      .join(',');
  return [...orders].sort((x, y) => (key(x) < key(y) ? -1 : key(x) > key(y) ? 1 : 0))[0] as readonly number[];
}

function oneRing(rules: DirectingRules, ringCarbonRows: readonly string[], key: string, ring: RingSites, matches: Matches, shapeOf: (ring: RingSites, at: number) => string): DirectingAnswer {
  const sites: Site[] = [];
  for (let at = 0; at < 6; at += 1) {
    if (ring.holds[at] === undefined) continue;
    const rows = rowsFor(rules, siteId(key, ring.atoms[at] as number), matches, ringCarbonRows);
    if (typeof rows === 'string') return unsure(rows);
    sites.push({ at, rules: rows, shape: shapeOf(ring, at) });
  }
  if (sites.length === 0) return { kind: 'none' };
  const free = settle(sites);
  if (typeof free === 'string') return unsure(free);
  if (free.length === 0) return unsure('no_free_position');
  const order = numbering(sites);
  const locant = (at: number): number => order.indexOf(at) + 1;
  const held = new Set(sites.map((site) => site.at));
  const crowded = free.filter((q) => held.has((q + 1) % 6) && held.has((q + 5) % 6));
  const up = (list: readonly number[]): number[] => list.map(locant).sort((a, b) => a - b);
  return {
    kind: 'positions',
    positions: up(free.filter((q) => !crowded.includes(q))),
    crowded: up(crowded),
    groups: sites.map((site) => ({ locant: locant(site.at), rules: site.rules, shape: site.shape })).sort((a, b) => a.locant - b.locant),
    ringAtoms: order.map((at) => ring.atoms[at] as number),
    rings: 1,
  };
}

/** What makes two rings give the same answer: the groups and positions in their own numbering. */
const signature = (answer: DirectingAnswer): string =>
  answer.kind === 'positions' ? JSON.stringify([answer.positions, answer.crowded, answer.groups.map((g) => [g.locant, g.rules.map((r) => r.id), g.shape])]) : JSON.stringify(answer);

/** `matches` answers what was asked with `directingNeeds` under the same `key`; an unanswered question is "not sure". */
export function directRing(rules: DirectingRules, key: string, graph: SmilesGraph | undefined, matches: Matches, ringCarbonRows: readonly string[]): DirectingAnswer {
  if (graph === undefined) return unsure('unreadable');
  const found = benzeneRings(graph);
  if (!found.ok) return unsure(found.reason);
  const seen = new Map<string, number>();
  const intern: Intern = (label) => seen.get(label) ?? (seen.set(label, seen.size), seen.size - 1);
  const answers = found.rings.map((ring) => oneRing(rules, ringCarbonRows, key, ring, matches, (of, at) => branchShape(graph, of.atoms, of.holds[at] as number, intern)));
  const [first] = answers;
  if (first === undefined) return { kind: 'none' };
  if (answers.length === 1) return first;
  if (answers.some((other) => signature(other) !== signature(first))) return unsure('rings_differ');
  return first.kind === 'positions' ? { ...first, rings: answers.length } : first;
}
