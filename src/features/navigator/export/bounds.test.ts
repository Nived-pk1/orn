/** Step 8.6 A2: a family picture holds at most 60 cards and is at most 16,000 px tall; what is left out is counted and said. */
import { describe, expect, it } from 'vitest';
import { firstPart, footerWords, MAX_PICTURE_CARDS, MAX_PICTURE_HEIGHT, oversizeWords } from './bounds';

const bottoms = (n: number, each: number): number[] => Array.from({ length: n }, (_, i) => 200 + (i + 1) * each);

describe('the bound of a family picture', () => {
  it('is 60 cards and 16,000 px', () => {
    expect([MAX_PICTURE_CARDS, MAX_PICTURE_HEIGHT]).toEqual([60, 16_000]);
  });
  it('within both bounds: everything', () => {
    expect(firstPart(bottoms(60, 200), 60)).toEqual({ cards: 60, left: 0 });
  });
  it('more than 60 cards: the first 60, the rest counted', () => {
    expect(firstPart(bottoms(60, 200), 75)).toEqual({ cards: 60, left: 15 });
  });
  it('taller than 16,000 px: the cards that end above it (room for the footer)', () => {
    // card i ends at 200 + 500 i: the 31st ends at 15,700, the 32nd at 16,200
    expect(firstPart(bottoms(40, 500), 40)).toEqual({ cards: 31, left: 9 });
  });
  it('says so in words, in the dialog and in the footer', () => {
    expect(oversizeWords(75)).toBe('This page has 75 reaction cards. One picture holds at most 60 cards and 16,000 px. "Whole page (SVG only)" holds at most 500 cards.');
    expect(oversizeWords(501)).toContain('"Whole page (SVG only)" holds at most 500 cards, so it is not offered here.');
    expect(footerWords(15)).toBe('15 more reaction cards are not in this picture.');
    expect(footerWords(1)).toBe('1 more reaction card is not in this picture.');
  });
});
