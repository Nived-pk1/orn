/**
 * ONE scheme of a reaction card (step 5.5b; moved out of family-card in step 8.6 so that a picture of the card draws the same thing):
 * substrate, arrow with its text, the products, and the group's full equation unless the caller leaves it out.
 */
import { Fragment } from 'react';
import { shownWordOf, type ArrowText, type FamilyCard, type FamilyOutcomeGroup } from '@/core/graph';
import { useStudyChrome } from '@/ui/study-chrome';
import { FullEquationView } from './family-equation';
import { useFamilyEnv } from './family-env';
import { Structure } from './family-structure';
import { ArrowSide, sideText } from './family-text';
import scheme from './family-scheme.module.css';

/**
 * The phone's arrow: a downward arrow CENTRED on the column (under the reactants), at least 48 px and as tall as the text beside it plus
 * 16 px; the reagents sit to its right, left-aligned, the conditions under them, the text block vertically centred on the arrow.
 */
function DownArrow(props: { readonly arrowText: ArrowText }) {
  const { above, below } = props.arrowText;
  return (
    <div className={scheme.downArrow} data-arrow="" data-direction="down">
      <span aria-hidden="true" />
      <div className={scheme.downArrowShaft} data-arrow-line="" aria-hidden="true">
        <span className={scheme.downArrowStem} />
        <svg className={scheme.downArrowHead} width="14" height="9" viewBox="0 0 14 9" focusable="false">
          <path d="M2 1 L7 8 L12 1" />
        </svg>
      </div>
      <div className={scheme.downArrowText} data-arrow-text="">
        <div className={scheme.arrowAbove}>{above.length === 0 ? null : <ArrowSide parts={above} />}</div>
        <div className={scheme.arrowBelow}>{below.length === 0 ? null : <ArrowSide parts={below} />}</div>
      </div>
    </div>
  );
}

function Arrow(props: { readonly arrowText: ArrowText }) {
  const { above, below } = props.arrowText;
  return (
    <div className={scheme.arrow} data-arrow="">
      <div className={scheme.arrowAbove}>{above.length === 0 ? null : <ArrowSide parts={above} />}</div>
      <svg className={scheme.arrowLine} width="96" height="10" viewBox="0 0 96 10" aria-hidden="true" focusable="false">
        <path d="M0 5 H92 M85 1 L93 5 L85 9" />
      </svg>
      <div className={scheme.arrowBelow}>{below.length === 0 ? null : <ArrowSide parts={below} />}</div>
    </div>
  );
}

/**
 * ONE scheme for a group of outcomes (outcome groups step): the carried substrate and the arrow once, then the main products of EACH
 * outcome of the group, each with its word under it. On the desktop the outcomes' products are a column right of the arrow (the major on
 * top); on a phone they are tiles side by side in a row that wraps, under the downward arrow. The full equation of the group is under it.
 */
export function GroupScheme(props: { readonly card: FamilyCard; readonly group: FamilyOutcomeGroup; readonly withEquation?: boolean }) {
  const env = useFamilyEnv();
  const { exclusiveWord } = useStudyChrome();
  const { card, group } = props;
  const substrate = env.describe(card.substrate)?.name ?? card.substrate.id;
  const products = group.outcomes.flatMap((outcome) => outcome.products).map((p) => env.describe(p.ref)?.name ?? p.ref.id);
  const conditions = [sideText(group.arrowText.above), sideText(group.arrowText.below)].filter((text) => text !== '');
  const name = `${substrate} to ${products.join(' and ')}${conditions.length === 0 ? '' : `, ${conditions.join('; ')}`}`;
  return (
    <>
      <div className={scheme.scheme} data-scheme="" role="group" aria-label={name} data-outcome-ids={group.outcomes.map((outcome) => outcome.outcomeId).join(' ')}>
        {env.layout === 'phone' ? (
          <div className={scheme.reactants}>
            <Structure substance={card.substrate} {...(card.substrateWrittenAs === undefined ? {} : { writtenAs: card.substrateWrittenAs })} />
          </div>
        ) : (
          <Structure substance={card.substrate} {...(card.substrateWrittenAs === undefined ? {} : { writtenAs: card.substrateWrittenAs })} />
        )}
        {env.layout === 'phone' ? <DownArrow arrowText={group.arrowText} /> : <Arrow arrowText={group.arrowText} />}
        <div className={scheme.products}>
          {group.outcomes.map((outcome) => (
            <div key={outcome.outcomeId} className={scheme.outcomeProducts} data-outcome-id={outcome.outcomeId}>
              {outcome.products.map((product, index) => (
                <Fragment key={product.productId}>
                  {index > 0 ? <span className={scheme.plus} aria-hidden="true">+</span> : null}
                  <Structure substance={product.ref} {...(shownWordOf(outcome.word, exclusiveWord) === null ? {} : { caption: shownWordOf(outcome.word, exclusiveWord) as string })} {...(product.writtenAs === undefined ? {} : { writtenAs: product.writtenAs })} />
                </Fragment>
              ))}
            </div>
          ))}
        </div>
      </div>
      {group.equation === undefined || props.withEquation === false ? null : <FullEquationView equation={group.equation} />}
    </>
  );
}
