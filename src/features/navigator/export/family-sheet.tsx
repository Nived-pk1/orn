/**
 * A family page as it goes into a picture (step 8.6 A2): the family's name and summary, its sections, groups and cards in the page's
 * order, up to `cards` cards; a footer says how many are left out. Buttons, chips, the partner strip and the toolbar are not drawn.
 */
import type { FamilyItem } from '../family-items';
import { FormulaText } from '../family-text';
import { CardSheet } from './card-sheet';
import { footerWords } from './bounds';
import page from '../family-page.module.css';
import styles from './export.module.css';

const plural = (count: number): string => `${count} ${count === 1 ? 'reaction' : 'reactions'}`;

/** The items up to the `cards`-th card, without a heading left alone at the end. */
export function itemsUpTo(items: readonly FamilyItem[], cards: number): readonly FamilyItem[] {
  let seen = 0;
  const cut = items.findIndex((item) => item.kind === 'card' && (seen += 1) > cards);
  if (cut < 0) return items;
  let end = cut;
  while (end > 0 && (items[end - 1]?.kind === 'group' || items[end - 1]?.kind === 'section')) end -= 1;
  return items.slice(0, end);
}

export interface FamilySheetProps {
  readonly items: readonly FamilyItem[];
  /** The header's one summary line, as the page says it. */
  readonly summary: string;
  readonly cards: number;
  readonly left: number;
  readonly examName: string | undefined;
  readonly outsideOf: (reactionId: string) => string | undefined;
}

export function FamilySheet(props: FamilySheetProps) {
  return (
    <>
      {itemsUpTo(props.items, props.cards).map((item) => {
        switch (item.kind) {
          case 'header': {
            const { study } = item;
            return (
              <div key={item.key}>
                <p className={styles.familyGroup}>{study.group === undefined ? 'Family' : `Family · ${study.group}`}</p>
                <h1 className={styles.familyName}>
                  {study.name}
                  {study.formula === undefined ? null : (
                    <span className={styles.familyFormula}>
                      <FormulaText formula={study.formula} />
                    </span>
                  )}
                </h1>
                <p className={styles.small}>{props.summary}</p>
              </div>
            );
          }
          case 'section':
            return (
              <div key={item.key} className={page.sectionHead}>
                <h2 className={page.sectionTitle}>{item.title}</h2>
                <span className={page.muted}>{plural(item.reactionCount)}</span>
              </div>
            );
          case 'group':
            return (
              <div key={item.key} className={page.groupHead}>
                <h3 className={page.groupTitle}>{item.title}</h3>
                <span className={page.muted}>{plural(item.count)}</span>
              </div>
            );
          case 'empty':
            return <p key={item.key} className={styles.small}>{`${item.text}.`}</p>;
          case 'hidden':
            return <p key={item.key} className={styles.small}>{`${plural(item.count)} not shown: only ${props.examName ?? 'the chosen exam'} is on.`}</p>;
          case 'card': {
            const outside = props.outsideOf(item.card.reactionId);
            return <CardSheet key={item.key} card={item.card} {...(outside === undefined ? {} : { outside })} />;
          }
        }
      })}
      {props.left === 0 ? null : (
        <p className={styles.footer} data-export-footer="">
          {footerWords(props.left)}
        </p>
      )}
    </>
  );
}
