/** The Performance page (step 9.9, Studio only): the last 100 times of each timed stage, as numbers. Read only. */
import { useState } from 'react';
import { Button } from '@/ui/primitives';
import styles from './diagnostics.module.css';

export interface TimedStage {
  readonly name: string;
  /** Milliseconds, oldest first. */
  readonly samples: readonly number[];
}

/** The value a share of the samples do not exceed (nearest rank). */
export function percentile(samples: readonly number[], share: number): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(sorted.length * share) - 1)] ?? 0;
}

const ms = (n: number): string => `${n.toFixed(1)} ms`;

export function PerformanceView(props: { readonly read: () => readonly TimedStage[] }) {
  const [stages, setStages] = useState(props.read);
  return (
    <section aria-label="Performance">
      <p className={styles.lead}>Times measured in this tab since it opened, at most the last 100 of each. Open the map or change something, then read again.</p>
      <Button onClick={() => setStages(props.read())}>Read again</Button>
      <ul className={styles.list} aria-label="Timed stages">
        {stages.map(({ name, samples }) => (
          <li key={name} className={styles.card} aria-label={name}>
            <h3 className={styles.cardTitle}>{name}</h3>
            {samples.length === 0 ? (
              <p className={styles.meta}>No sample yet.</p>
            ) : (
              <>
                <p className={styles.state}>
                  {samples.length} {samples.length === 1 ? 'sample' : 'samples'}: median {ms(percentile(samples, 0.5))}, p95 {ms(percentile(samples, 0.95))}, worst {ms(Math.max(...samples))}.
                </p>
                <p className={styles.meta}>Newest first: {samples.slice(-10).reverse().map(ms).join(', ')}</p>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
