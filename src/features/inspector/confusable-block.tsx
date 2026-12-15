/**
 * "Don't confuse with" (step 9.10, G4): for a general reaction, the few other general reactions a student most easily mixes it up with, and
 * the one thing that decides between them, in the data's own names. Derived from the data on every view and never stored. Nothing is drawn
 * when there is none. In the views chunk, not in the first paint.
 */
import { useMemo } from 'react';
import { confusables } from '@/core/graph';
import { useStudyChrome } from '@/ui/study-chrome';
import { useInspectorEnv } from './env';
import { RecordLink } from './rich-text';
import styles from './inspector.module.css';

export function ConfusableBlock(props: { readonly reactionId: string }) {
  const env = useInspectorEnv();
  const shown = useStudyChrome().compoundTools;
  const pairs = useMemo(() => confusables({ state: env.state, indexes: env.ports.indexes.current(), scopeOf: () => 'unmapped' }, props.reactionId), [env, props.reactionId]);
  if (!shown || pairs.length === 0) return null;
  return (
    <section aria-label="Don't confuse with">
      <h4>Don't confuse with</h4>
      <ul>
        {pairs.map((pair) => (
          <li key={pair.reactionId}>
            <RecordLink kind="reaction" id={pair.reactionId} /> <span className={styles.muted}>{pair.difference}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
