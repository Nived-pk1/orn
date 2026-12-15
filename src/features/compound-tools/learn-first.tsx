/**
 * Learn these first (G2): the general cards that the most conversions between the main families go through (the conversion grid's own
 * conversions), the top 25 with a coverage line, each linked to its card. The count is how many conversions of the grid a card is in, so a card
 * written for a broad family counts for every family under it. Derived from the data; nothing is stored.
 */
import { useMemo } from 'react';
import { defaultGridFamilies, hubReactions } from '@/core/graph';
import type { ToolsPorts } from './contracts';
import { useWorld } from './use-world';
import styles from './tools.module.css';

const FAMILIES = 30;
const TOP = 25;
const NO_LINES: readonly string[] = [];

export function LearnFirst(props: { readonly ports: ToolsPorts }) {
  const { ports } = props;
  const world = useWorld(ports, NO_LINES);
  const hubs = useMemo(() => hubReactions(world.ctx, defaultGridFamilies(world.ctx, FAMILIES), TOP), [world.ctx]);
  if (hubs.ranked.length === 0) return <p className={styles.muted}>The data has no general cards that link the main families, so there is nothing to rank.</p>;
  const percent = hubs.conversions === 0 ? 0 : Math.round((100 * hubs.covered) / hubs.conversions);
  return (
    <div className={styles.section}>
      <p className={styles.notice} role="status">
        These {hubs.ranked.length} cards are in {percent}% of the {hubs.conversions} conversions the grid finds between its {hubs.families} main families.
      </p>
      <ol className={styles.list} aria-label="Cards to learn first">
        {hubs.ranked.map((hub) => (
          <li key={hub.reactionId} className={styles.card}>
            <button type="button" className={styles.cardName} onClick={() => ports.select(hub.reactionId)}>
              {hub.name}
            </button>
            <span className={styles.words}>In {hub.count} conversions.</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
