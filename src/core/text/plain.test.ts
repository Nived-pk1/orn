/** Step 9.2 A1: a rich text as plain words (for a card's limitations line): marks and links drop out, their words stay. */
import { describe, expect, it } from 'vitest';
import { richTextPlain } from '.';

describe('richTextPlain', () => {
  it('keeps the words of bold, italic, sub and sup', () => {
    expect(richTextPlain('Not for **tertiary** halides, *only* CO_2 here')).toContain('tertiary');
  });
  it('turns bullets into one line of items and never throws on odd markup', () => {
    expect(richTextPlain('- one\n- two')).toBe('one; two');
    expect(() => richTextPlain('**unclosed [[link')).not.toThrow();
  });
  it('an empty text is empty', () => {
    expect(richTextPlain('')).toBe('');
  });
});
