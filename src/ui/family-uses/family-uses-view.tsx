/**
 * The block of general reactions of a compound's families (step 9.3e), drawn for the direct list and the species inspector. It only draws
 * what the core judged: Study folds the unchecked rows under one counted line; refused rows are apart in a closed section, with the reason
 * and what happens instead, and nothing to press that would use them.
 */
import { droppedWords, foldedRoutesWords, type FamilyRow, type FamilyUses } from '@/core/graph';
import { useStudyChrome } from '@/ui/study-chrome';
import styles from './family-uses.module.css';

export function FamilyUsesView(props: {
  readonly heading: string;
  readonly level: 3 | 4;
  readonly uses: FamilyUses;
  /** The compound the unchecked words are about, when there is one. */
  readonly compound?: string | undefined;
  /** The reaction's arrow in words, so that a row says what it makes. */
  readonly lineOf: (reactionId: string) => string;
  readonly onOpen: (reactionId: string) => void;
}) {
  const { uses, heading } = props;
  const fold = useStudyChrome().uncheckedRoutes === 'folded';
  if (uses.rows.length === 0 && uses.refused.length === 0 && uses.more === 0 && uses.broader === 0) return null;
  const listed = fold ? uses.rows.filter((row) => !row.unchecked) : uses.rows;
  const folded = fold ? uses.rows.filter((row) => row.unchecked) : [];
  const Title = props.level === 3 ? 'h3' : 'h4';
  const refusedFor = new Set(uses.refused.map((row) => row.compound));
  const refusedName = refusedFor.size === 1 ? [...refusedFor][0] : 'the chosen compounds';
  const list = (rows: readonly FamilyRow[], label: string) =>
    rows.length === 0 ? null : (
      <ul className={styles.list} aria-label={label}>
        {rows.map((row) => {
          const line = props.lineOf(row.reactionId);
          return (
            <li key={row.reactionId} className={styles.row} data-reaction-id={row.reactionId}>
              <button type="button" className={styles.name} onClick={() => props.onOpen(row.reactionId)}>
                {row.name}
              </button>
              {line === '' ? null : <p className={styles.line}>{line}</p>}
              {row.lines.map((words) => (
                <p key={words} className={styles.verdict} data-line="verdict">
                  {words}
                </p>
              ))}
            </li>
          );
        })}
      </ul>
    );
  return (
    <section className={styles.block} aria-label={heading}>
      <Title className={styles.heading}>{heading}</Title>
      {list(listed, heading)}
      {folded.length === 0 ? null : (
        <details className={styles.fold}>
          <summary>{foldedRoutesWords(folded.length, listed.length, props.compound, 'reaction')}</summary>
          {list(folded, `${heading}: not checked`)}
        </details>
      )}
      {uses.more === 0 ? null : <p className={styles.muted}>{`${uses.more} more are not listed.`}</p>}
      {droppedWords({ broader: uses.broader, stated: 0 }).map((words) => (
        <p key={words} className={styles.muted}>
          {words}
        </p>
      ))}
      {uses.refused.length === 0 ? null : (
        <details className={styles.fold} data-refused="">
          <summary>{`Doesn't work for ${refusedName} (${uses.refused.length})`}</summary>
          <ul className={styles.list}>
            {uses.refused.map((row) => (
              <li key={row.reactionId} className={styles.refused}>
                <span>{row.name}</span>
                <p className={styles.verdict}>{row.reason}</p>
                {row.instead === undefined ? null : (
                  <p className={styles.verdict}>
                    {'What happens instead: '}
                    <button type="button" className={styles.link} onClick={() => props.onOpen(row.instead?.reactionId ?? '')}>
                      {row.instead.name}
                    </button>
                  </p>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
