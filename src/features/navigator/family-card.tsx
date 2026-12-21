/**
 * One card of the family page (step 5.5b; ADR-037): a reaction in one group, drawn as a textbook scheme. Per GROUP of outcomes (the
 * outcomes that share their condition-variant set) one scheme: substrate → arrow → the main products of each outcome, the arrow text above
 * and below the arrow, each product's word (selectivity, and regiochemistry) under it. A card with several groups puts each in a bordered
 * block headed by its conditions in words. On a phone the
 * scheme is drawn top to bottom (reactants in a row, a downward arrow with the reagents beside it and the conditions under them, the
 * products in a row). Outcomes of the same reaction that land in other groups are counted and linked ("Also gives → Alkenes (443 K)"); nothing is hidden. The card shows what the
 * study says and decides nothing. The name is a button (the keyboard way to select the reaction); a click anywhere on the card
 * selects it too.
 */
import { Fragment, memo, useContext, useId, type ReactNode } from 'react';
import type { FamilyCard } from '@/core/graph';
import { ReviewMark } from '@/ui/study-chrome';
import { CardMenu } from './card-menu';
import { FamilyEnvContext } from './family-env';
import { GroupScheme } from './group-scheme';
import type { ScopeChip } from './scope-chip';
import styles from './family-page.module.css';

const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

export interface FamilyCardProps {
  readonly card: FamilyCard;
  readonly selected: boolean;
  readonly onSelect: (reactionId: string) => void;
  /** Bring the reader to the same reaction's card in another group. */
  readonly onGoToGroup: (hubId: string, reactionId: string) => void;
  /** Set when the reaction is outside the chosen exam scope: the words ("outside JEE Main"). The scheme is dimmed, the words are not. */
  readonly outside?: string;
  /** "Extra" or "Background" (step 8.3b, B2): the reaction is enrichment or prerequisite for the chosen exam. */
  readonly scopeChip?: ScopeChip;
  /** The outside words of an example folded under this card (7.3a C5); undefined for one that is inside the scope or when no scope is chosen. */
  readonly outsideOf?: (reactionId: string) => string | undefined;
  /** The selected reaction, so an example inside the disclosure shows it is selected. */
  readonly selectedId?: string | null;
  /** An example drawn inside its general reaction's disclosure: its title is one level down. */
  readonly nested?: boolean;
  /** One line about why this card is in the list, under its name ("Makes X, a kind of Y."). */
  readonly note?: string;
  /** A named reaction whose badge is left out: the card is drawn on that named reaction's own page (7.6 A3). */
  readonly hideNamedId?: string;
}

export const FamilyCardView = memo(function FamilyCardView({ card, selected, onSelect, onGoToGroup, outside, scopeChip, outsideOf, selectedId, nested, hideNamedId, note }: FamilyCardProps) {
  const titleId = useId();
  const env = useContext(FamilyEnvContext);
  const openNamed = env?.openNamed;
  const confusable = env?.confusablesOf?.(card.reactionId) ?? [];
  return (
    <article className={styles.card} aria-labelledby={titleId} data-reaction-id={card.reactionId} data-selected={selected ? '' : undefined} data-outside={outside === undefined ? undefined : ''} onClick={() => onSelect(card.reactionId)}>
      <header className={styles.cardHeader}>
        <Title id={titleId} nested={nested === true} className={styles.cardTitle}>
          <button type="button" aria-pressed={selected} onClick={(event) => (event.stopPropagation(), onSelect(card.reactionId))}>
            {card.name}
          </button>
        </Title>
        {selected ? <span className={styles.chip}>Selected</span> : null}
        {outside === undefined ? null : <span className={`${styles.chip} ${styles.outsideChip}`}>{outside}</span>}
        {scopeChip === undefined ? null : <span className={styles.chip} data-scope-chip="">{scopeChip}</span>}
        {card.namedReactions.filter((named) => named.id !== hideNamedId).map((named) => (
          openNamed === undefined ? (
            <span key={named.id} className={styles.chip}>
              {named.name}
            </span>
          ) : (
            <button key={named.id} type="button" className={`${styles.chip} ${styles.chipButton}`} onClick={(event) => (event.stopPropagation(), openNamed(named.id))}>
              {named.name}
            </button>
          )
        ))}
        <ReviewMark status={card.reviewStatus} />
        {card.caveatCount === 0 ? null : <span className={styles.chip}>{plural(card.caveatCount, 'caveat', 'caveats')}</span>}
        <CardMenu card={card} {...(outside === undefined ? {} : { outside })} />
      </header>
      {note === undefined ? null : (
        <p className={styles.exampleOf} data-line="child-family">
          {note}
        </p>
      )}
      {card.exampleOf === undefined ? null : (
        <p className={styles.exampleOf}>
          {'Example of '}
          <button type="button" className={styles.link} onClick={(event) => (event.stopPropagation(), onSelect(card.exampleOf?.reactionId ?? ''))}>
            {card.exampleOf.name}
          </button>
        </p>
      )}
      {card.limitations === undefined ? null : (
        <p className={styles.limitations} data-limitations="">
          <strong>Limits: </strong>
          {card.limitations}
        </p>
      )}
      <div className={outside === undefined ? undefined : styles.dimmedScheme}>
        {card.groups.length === 1 ? (
          card.groups.map((group) => <GroupScheme key={group.key} card={card} group={group} />)
        ) : (
          card.groups.map((group) => (
            <section key={group.key} className={styles.groupBlock} aria-label={group.heading} data-outcome-group={group.key}>
              <h5 className={styles.groupHeading}>{group.heading}</h5>
              <GroupScheme card={card} group={group} />
            </section>
          ))
        )}
      </div>
      {card.elsewhere.length === 0 ? null : (
        <p className={styles.elsewhere}>
          {card.elsewhere.map((place, index) => (
            <Fragment key={place.hubId}>
              {index > 0 ? ' ' : null}
              <button type="button" className={styles.link} onClick={(event) => (event.stopPropagation(), onGoToGroup(place.hubId, card.reactionId))}>
                {`Also gives → ${place.name}${place.conditionText === '' ? '' : ` (${place.conditionText})`}`}
              </button>
            </Fragment>
          ))}
        </p>
      )}
      {confusable.length === 0 ? null : (
        <div className={styles.elsewhere} role="group" aria-label={`Don't confuse ${card.name} with`}>
          <strong>Don't confuse with: </strong>
          <ul>
            {confusable.map((pair) => (
              <li key={pair.reactionId}>
                <button type="button" className={styles.link} onClick={(event) => (event.stopPropagation(), onSelect(pair.reactionId))}>
                  {pair.name}
                </button>{' '}
                {pair.difference}
              </li>
            ))}
          </ul>
        </div>
      )}
      {(card.examples ?? []).length === 0 ? null : (
        <details className={styles.examples} data-examples="" onClick={(event) => event.stopPropagation()}>
          <summary>{`Examples (${card.examples?.length ?? 0})`}</summary>
          {(card.examples ?? []).map((example) => {
            const words = outsideOf?.(example.reactionId);
            return <FamilyCardView key={example.key} card={example} nested selected={selectedId === example.reactionId} onSelect={onSelect} onGoToGroup={onGoToGroup} {...(words === undefined ? {} : { outside: words })} {...(selectedId === undefined ? {} : { selectedId })} />;
          })}
        </details>
      )}
    </article>
  );
});

/** The card's title: an h4 on its own, an h5 inside a general reaction's "Examples" (7.3a C1). */
function Title(props: { readonly id: string; readonly nested: boolean; readonly className: string | undefined; readonly children: ReactNode }) {
  return props.nested ? (
    <h5 id={props.id} className={props.className}>
      {props.children}
    </h5>
  ) : (
    <h4 id={props.id} className={props.className}>
      {props.children}
    </h4>
  );
}
