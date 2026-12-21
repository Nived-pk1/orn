/**
 * "Where it goes on the ring" (step 9.13): the words the app answers for one card and one compound, with the rule rows and their pages.
 * Shows nothing when there is nothing to say. No chemistry here.
 */
import { useEffect, useState } from 'react';
import { RING_HEADING, type RingWords } from '@/core/ring-directing';
import styles from './ring-direction.module.css';

export function RingDirection(props: { readonly load: () => Promise<RingWords | undefined>; readonly askedFor: string; readonly of?: string; readonly asOf?: unknown }) {
  const { load, askedFor, asOf } = props;
  const [held, setHeld] = useState<{ readonly key: string; readonly words: RingWords | undefined }>();
  useEffect(() => {
    let live = true;
    load().then(
      (words) => {
        if (live) setHeld({ key: askedFor, words });
      },
      () => {
        if (live) setHeld({ key: askedFor, words: { lines: ['Not sure: the structure could not be checked.'], sources: [] } });
      },
    );
    return () => {
      live = false;
    };
    // the question is named by `askedFor`; `load` is made anew on every draw
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askedFor, asOf]);
  const words = held?.key === askedFor ? held.words : undefined;
  if (words === undefined) return null;
  const heading = props.of === undefined ? RING_HEADING : `${RING_HEADING}: ${props.of}`;
  return (
    <div className={styles.ring} role="group" aria-label={heading}>
      <p className={styles.heading}>{heading}</p>
      {words.lines.map((line) => (
        <p key={line} className={styles.line}>
          {line}
        </p>
      ))}
      {words.sources.length === 0 ? null : (
        <ul className={styles.sources} aria-label="Rules used">
          {words.sources.map((source) => (
            <li key={source}>{source}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
