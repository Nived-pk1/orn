/**
 * Feature G1, the conversion grid (derived, never stored). Rows are the families a compound is in, columns the families it can be turned into.
 * A cell holds the general cards whose reactant family is the row (or a family above it) and whose MAIN product is the column's family. An
 * empty cell with a path through one intermediate family (any family the data has a card into and out of) says "2 steps via X"; the first
 * path by name wins, so the same data gives the same grid. Examples (specific reactions) never make a cell. A card outside the chosen exam
 * makes no cell and is counted in `hidden`. A card with limits is marked: the grid never says a family always reacts.
 */
import type { ClassId, Reaction } from '../../schema';
import { fold } from '../../text/normalizer';
import type { ProjectionContext } from '../contracts';
import { createDescriber } from '../family/describe';

export interface GridFamily {
  readonly familyId: string;
  readonly name: string;
}

export interface GridCard {
  readonly reactionId: string;
  readonly name: string;
  /** The reagents of the card, by name. */
  readonly reagents: readonly string[];
  readonly hasLimits: boolean;
  /** The other reactants of the card (a card with two reactant families needs both), by name. */
  readonly alsoWith?: readonly string[];
  /** Set when the card is written for a family BELOW the row's (or makes one below the column's): only some of the family. */
  readonly onlyFor?: string;
}

export type GridCell =
  | { readonly kind: 'none' }
  | { readonly kind: 'one_step'; readonly cards: readonly GridCard[] }
  | { readonly kind: 'two_step'; readonly via: GridFamily; readonly first: GridCard; readonly second: GridCard };

export interface ConversionGrid {
  readonly families: readonly GridFamily[];
  /** `cells[row][column]`: from the row's family to the column's. */
  readonly cells: readonly (readonly GridCell[])[];
  /** General cards left out because the chosen exam puts them outside. */
  readonly hidden: number;
}

interface Edge {
  readonly from: string;
  readonly to: string;
  readonly card: GridCard;
  /** The families a limit WITHOUT a condition rules out for this card: the card is not a way for a compound in one of them. */
  readonly excludes: ReadonlySet<string>;
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const byName = (a: { readonly name: string; readonly reactionId?: string }, b: { readonly name: string; readonly reactionId?: string }): number => compare(fold(a.name), fold(b.name)) || compare(a.reactionId ?? '', b.reactionId ?? '');

/** Every general card as edges family to family: each class reactant to each class main product, in scope. */
function edgesOf(ctx: ProjectionContext): { readonly edges: readonly Edge[]; readonly hidden: number } {
  const describer = createDescriber(ctx.state);
  const nameOf = (kind: string, id: string): string => describer.describe({ kind, id } as never)?.name ?? id;
  const edges: Edge[] = [];
  let hidden = 0;
  for (const reaction of Object.values(ctx.state.records.reaction) as Reaction[]) {
    if (reaction.scope !== 'generic') continue;
    const from = reaction.participants.filter((p) => p.role === 'reactant' && p.ref.kind === 'class').map((p) => p.ref.id);
    const to = [...new Set(reaction.outcomes.flatMap((o) => o.products.filter((p) => p.role === 'main' && p.ref.kind === 'class').map((p) => p.ref.id)))];
    if (from.length === 0 || to.length === 0) continue;
    if (ctx.scopeOf({ kind: 'reaction', id: reaction.id }) === 'outside') {
      hidden += 1;
      continue;
    }
    const reagents = reaction.participants.filter((p) => p.role === 'reagent' || p.role === 'catalyst').map((p) => nameOf(p.ref.kind, p.ref.id));
    const limits = reaction.applicability?.limits ?? [];
    const excludes = new Set<string>(limits.flatMap((limit) => (limit.condition === undefined && 'classId' in limit.when ? [limit.when.classId] : [])));
    for (const a of from) {
      const also = [...new Set(from.filter((other) => other !== a).map((other) => nameOf('class', other)))].sort();
      const card: GridCard = { reactionId: reaction.id, name: reaction.name, reagents: [...new Set(reagents)].sort(), hasLimits: limits.length > 0, ...(also.length === 0 ? {} : { alsoWith: also }) };
      for (const b of to) edges.push({ from: a, to: b, card, excludes });
    }
  }
  return { edges, hidden };
}

export function conversionGrid(ctx: ProjectionContext, familyIds: readonly string[]): ConversionGrid {
  const describer = createDescriber(ctx.state);
  const families = familyIds.map((familyId): GridFamily => ({ familyId, name: describer.describe({ kind: 'class', id: familyId } as never)?.name ?? familyId }));
  const { edges, hidden } = edgesOf(ctx);
  // a card written for a family is the card of every family under it
  const above = new Map<string, readonly string[]>();
  const withAncestors = (id: string): readonly string[] => {
    let held = above.get(id);
    if (held === undefined) {
      held = [id, ...ctx.indexes.classAncestors(id as ClassId)];
      above.set(id, held);
    }
    return held;
  };
  const nameOf = (id: string): string => describer.describe({ kind: 'class', id } as never)?.name ?? id;
  /** Cards from `from` (or above it) to `to`; failing those, cards written for a family below one of them, marked as only for that family. */
  const oneStep = (from: string, to: string, below = true): GridCard[] => {
    const sources = new Set(withAncestors(from));
    const exact = new Map<string, GridCard>();
    const partial = new Map<string, GridCard>();
    for (const edge of edges) {
      // the data says the card does not fit this family (a limit with no condition): it is not offered, never shown as a way
      if (withAncestors(from).some((one) => edge.excludes.has(one))) continue;
      if (edge.to === to && sources.has(edge.from)) exact.set(edge.card.reactionId, edge.card);
      else if (below && withAncestors(edge.from).includes(from as ClassId) && edge.from !== from && (edge.to === to || withAncestors(edge.to).includes(to as ClassId))) partial.set(edge.card.reactionId, { ...edge.card, onlyFor: edge.to === to ? nameOf(edge.from) : `${nameOf(edge.from)} to ${nameOf(edge.to)}` });
      else if (below && edge.to !== to && sources.has(edge.from) && withAncestors(edge.to).includes(to as ClassId)) partial.set(edge.card.reactionId, { ...edge.card, onlyFor: `makes ${nameOf(edge.to)}` });
    }
    const pick = exact.size > 0 ? exact : partial;
    return [...pick.values()].sort(byName);
  };
  // the families something goes to and comes from, to look for a middle family
  const middles = [...new Set(edges.flatMap((e) => [e.from, e.to]))].sort((a, b) => byName({ name: describer.describe({ kind: 'class', id: a } as never)?.name ?? a }, { name: describer.describe({ kind: 'class', id: b } as never)?.name ?? b }));
  const cells = families.map((row) =>
    families.map((column): GridCell => {
      if (row.familyId === column.familyId) return { kind: 'none' };
      const direct = oneStep(row.familyId, column.familyId);
      if (direct.length > 0) return { kind: 'one_step', cards: direct };
      for (const middle of middles) {
        if (middle === row.familyId || middle === column.familyId) continue;
        const first = oneStep(row.familyId, middle, false)[0];
        const second = first === undefined ? undefined : oneStep(middle, column.familyId, false)[0];
        if (first !== undefined && second !== undefined) return { kind: 'two_step', via: { familyId: middle, name: describer.describe({ kind: 'class', id: middle } as never)?.name ?? middle }, first, second };
      }
      return { kind: 'none' };
    }),
  );
  return { families, cells, hidden };
}

/** The families to show first: those with the most general cards into or out of them, then by name; at most `n`. */
export function defaultGridFamilies(ctx: ProjectionContext, n: number): readonly string[] {
  const describer = createDescriber(ctx.state);
  const counts = new Map<string, number>();
  for (const edge of edgesOf(ctx).edges) {
    counts.set(edge.from, (counts.get(edge.from) ?? 0) + 1);
    counts.set(edge.to, (counts.get(edge.to) ?? 0) + 1);
  }
  const name = (id: string): string => describer.describe({ kind: 'class', id } as never)?.name ?? id;
  return [...counts.keys()]
    .sort((a, b) => (counts.get(b) as number) - (counts.get(a) as number) || compare(fold(name(a)), fold(name(b))) || compare(a, b))
    .slice(0, n);
}
