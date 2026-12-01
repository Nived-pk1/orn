/**
 * The family page as it prints (step 8.6 B): the screen's list is virtualised and holds only what is near the window, so printing gets
 * every item, in the page's order. Bounded like "Whole page (SVG only)": what is left out is said on paper.
 */
import type { ReactNode } from 'react';
import type { FamilyItem } from './family-items';

export const MAX_PRINT_CARDS = 500;

export function PrintList(props: { readonly items: readonly FamilyItem[]; readonly renderItem: (item: FamilyItem) => ReactNode; readonly label: string }) {
  let cards = 0;
  let cut = props.items.length;
  props.items.forEach((item, index) => {
    if (item.kind !== 'card') return;
    cards += 1;
    if (cards === MAX_PRINT_CARDS + 1) cut = index;
  });
  const left = cards - MAX_PRINT_CARDS;
  return (
    <ul data-print-list="" aria-label={props.label}>
      {props.items.slice(0, cut).map((item) => (
        <li key={item.key}>{props.renderItem(item)}</li>
      ))}
      {left > 0 ? <li>{`${left} more reaction ${left === 1 ? 'card is' : 'cards are'} not printed: one printout holds at most ${MAX_PRINT_CARDS}.`}</li> : null}
    </ul>
  );
}
