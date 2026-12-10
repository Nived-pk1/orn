/**
 * "Does not react: <reason>" (step 4c, G6) for a species, a family or a reagent, with the other half of the pair and the condition. Nothing is
 * drawn when there is no fact. In the views chunk, not in the first paint.
 */
import { useMemo } from 'react';
import { factsAbout } from '@/core/applicability/facts-about';
import type { RecordRef } from '@/core/schema';
import { useInspectorEnv } from './env';
import { RecordLink, RichText } from './rich-text';
import styles from './inspector.module.css';

export function NoReactionFacts(props: { readonly target: RecordRef }) {
  const env = useInspectorEnv();
  const facts = useMemo(() => factsAbout(env.state, env.ports.indexes.current(), props.target), [env, props.target]);
  if (facts.length === 0) return null;
  return (
    <section aria-label="Does not react">
      <h5 className={styles.subheading}>Does not react</h5>
      <ul>
        {facts.map(({ fact, other }) => (
          <li key={fact.id}>
            <RecordLink kind={other.kind} id={other.id} />
            <RichText source={`Does not react: ${fact.reason}`} />
            {fact.condition === undefined ? null : (
              <span className={styles.muted}>
                <RichText source={fact.condition} />
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
