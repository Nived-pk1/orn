// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { FamilyItem } from './family-items';
import { MAX_PRINT_CARDS, PrintList } from './print-list';

const items = (cards: number): FamilyItem[] => [
  { key: 'section', kind: 'section', title: 'Reactions', reactionCount: cards, exampleCount: 0 } as unknown as FamilyItem,
  ...Array.from({ length: cards }, (_, i) => ({ key: `card-${i}`, kind: 'card' }) as unknown as FamilyItem),
];

describe('the printed family page (step 8.6 B)', () => {
  afterEach(cleanup);

  it('holds every item, in order, not only what is on screen', () => {
    render(<PrintList label="Alcohols" items={items(120)} renderItem={(item) => item.key} />);
    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(121);
    expect(rows[120]?.textContent).toBe('card-119');
    expect(screen.queryByText(/not printed/)).toBeNull();
  });

  it('is bounded, and says how many cards were left out', () => {
    render(<PrintList label="Alcohols" items={items(MAX_PRINT_CARDS + 2)} renderItem={(item) => item.key} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(MAX_PRINT_CARDS + 2); // the section, the cards, the line
    expect(screen.getByText('2 more reaction cards are not printed: one printout holds at most 500.')).toBeTruthy();
    expect(screen.queryByText(`card-${MAX_PRINT_CARDS}`)).toBeNull();
  });
});
