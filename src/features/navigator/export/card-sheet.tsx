/**
 * A reaction card as it goes into a picture (step 8.6 A2): the title, the status words of a reaction that is not verified (never hidden),
 * its limits in the same words and order as the card, and the scheme of each group as on screen. No buttons, chips or menus. What the card folds away is counted in words.
 */
import { reviewMarkOf } from '@/ui/study-chrome';
import type { FamilyCard } from '@/core/graph';
import { GroupScheme } from '../group-scheme';
import page from '../family-page.module.css';
import styles from './export.module.css';

export function CardSheet({ card, outside }: { readonly card: FamilyCard; readonly outside?: string }) {
  const mark = reviewMarkOf('studio', card.reviewStatus);
  const examples = card.examples?.length ?? 0;
  const words = [mark.kind === 'none' ? undefined : mark.label, outside].filter((word) => word !== undefined);
  return (
    <article className={styles.card} data-export-card="">
      <h4 className={page.cardTitle}>{card.name}</h4>
      {words.length === 0 ? null : <p className={styles.small}>{words.join(' · ')}</p>}
      {card.exampleOf === undefined ? null : <p className={styles.small}>{`Example of ${card.exampleOf.name}`}</p>}
      {card.limitations === undefined ? null : (
        <p className={page.limitations} data-limitations="">
          <strong>Limits: </strong>
          {card.limitations}
        </p>
      )}
      {card.groups.length === 1
        ? card.groups.map((group) => <GroupScheme key={group.key} card={card} group={group} withEquation={false} />)
        : card.groups.map((group) => (
            <section key={group.key} className={page.groupBlock}>
              <h5 className={page.groupHeading}>{group.heading}</h5>
              <GroupScheme card={card} group={group} withEquation={false} />
            </section>
          ))}
      {examples === 0 ? null : <p className={styles.small}>{`${examples} ${examples === 1 ? 'example is' : 'examples are'} not in this picture.`}</p>}
    </article>
  );
}
