/** One card of a list: its name opens it in the inspector, and the data's words say what is and is not known. */
import type { CardLine } from '@/core/graph';
import styles from './tools.module.css';

const VERDICT: Readonly<Record<CardLine['verdict'], string>> = { applies: 'Applies', not_checked: 'Not fully checked', excluded: 'Does not apply' };

export function CardRow(props: { readonly line: CardLine; readonly onSelect: (reactionId: string) => void }) {
  const { line } = props;
  return (
    <li className={`${styles.card} ${line.verdict === 'excluded' ? styles.excluded : ''}`}>
      <button type="button" className={styles.cardName} onClick={() => props.onSelect(line.reactionId)}>
        {line.name}
      </button>
      <span className={styles.verdict}>{VERDICT[line.verdict]}</span>
      {line.words.map((word, i) => (
        <p key={i} className={styles.words}>
          {word}
        </p>
      ))}
    </li>
  );
}
