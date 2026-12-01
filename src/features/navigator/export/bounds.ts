/** The bound of a family picture (step 8.6 A2). Pure. What does not fit is counted and said in the dialog and in the picture. */
export const MAX_PICTURE_CARDS = 60;
export const MAX_PICTURE_HEIGHT = 16_000;
/** The most cards "Whole page (SVG only)" lays out at once (everything bounded, CLAUDE.md section 1). */
export const MAX_WHOLE_CARDS = 500;
/** Room kept under the last card for the footer. */
const FOOTER_ROOM = 100;

/** `bottoms`: where each laid-out card ends, in order; `total`: how many cards the page has. */
export function firstPart(bottoms: readonly number[], total: number): { readonly cards: number; readonly left: number } {
  const limit = Math.min(MAX_PICTURE_CARDS, bottoms.length);
  const all = limit === total && (bottoms[limit - 1] ?? 0) <= MAX_PICTURE_HEIGHT;
  let cards = 0;
  while (cards < limit && (bottoms[cards] as number) <= MAX_PICTURE_HEIGHT - (all ? 0 : FOOTER_ROOM)) cards += 1;
  return { cards, left: total - cards };
}

export const oversizeWords = (total: number): string => `This page has ${total} reaction cards. One picture holds at most ${MAX_PICTURE_CARDS} cards and ${MAX_PICTURE_HEIGHT.toLocaleString('en-US')} px. "Whole page (SVG only)" holds at most ${MAX_WHOLE_CARDS} cards${total > MAX_WHOLE_CARDS ? ', so it is not offered here' : ''}.`;
export const footerWords = (left: number): string => `${left} more reaction ${left === 1 ? 'card is' : 'cards are'} not in this picture.`;
