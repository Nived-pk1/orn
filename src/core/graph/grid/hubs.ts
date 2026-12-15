/**
 * Feature G2, "Learn these first" (derived, never stored). The conversions are the cells of the conversion grid that have a card (one step) or a
 * path of two. A card's count is the number of those conversions it is in; the ranking is by count, then by folded name. `covered` is how many
 * conversions have at least one of the chosen cards. It uses the grid's own cells, so the same data gives the same answer, and it says how many
 * families and conversions it looked at. (The design sampled pairs of named compounds with route search; the grid answers the same question
 * between families, at once and with no worker.)
 */
import { fold } from '../../text/normalizer';
import type { ProjectionContext } from '../contracts';
import { conversionGrid, type GridCard } from './conversion-grid';

export interface Hub {
  readonly reactionId: string;
  readonly name: string;
  /** Conversions of the grid this card is in. */
  readonly count: number;
}

export interface Hubs {
  readonly ranked: readonly Hub[];
  /** Conversions with a card or a two-step path. */
  readonly conversions: number;
  /** Of those, the ones that have at least one ranked card. */
  readonly covered: number;
  /** Families the grid was made over. */
  readonly families: number;
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export function hubReactions(ctx: ProjectionContext, familyIds: readonly string[], n: number): Hubs {
  const grid = conversionGrid(ctx, familyIds);
  const paths: (readonly GridCard[])[] = [];
  for (const row of grid.cells) {
    for (const cell of row) {
      if (cell.kind === 'one_step') paths.push(cell.cards);
      else if (cell.kind === 'two_step') paths.push([cell.first, cell.second]);
    }
  }
  const counts = new Map<string, { name: string; count: number }>();
  for (const cards of paths) {
    for (const card of new Map(cards.map((one) => [one.reactionId, one])).values()) {
      const held = counts.get(card.reactionId) ?? { name: card.name, count: 0 };
      counts.set(card.reactionId, { name: held.name, count: held.count + 1 });
    }
  }
  const ranked = [...counts.entries()]
    .map(([reactionId, { name, count }]): Hub => ({ reactionId, name, count }))
    .sort((a, b) => b.count - a.count || compare(fold(a.name), fold(b.name)) || compare(a.reactionId, b.reactionId))
    .slice(0, n);
  const chosen = new Set(ranked.map((hub) => hub.reactionId));
  return { ranked, conversions: paths.length, covered: paths.filter((cards) => cards.some((card) => chosen.has(card.reactionId))).length, families: grid.families.length };
}
