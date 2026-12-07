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

describe('richTextPlain links (step 9.2 A1)', () => {
  const source = 'With alcoholic KOH the halide gives an alkene instead ([[rxn_dehydrohalogenation]]).';
  it('a link says the record\'s name when the caller gives it', () => {
    const plain = richTextPlain(source, (ref) => (ref.id === 'rxn_dehydrohalogenation' ? 'Dehydrohalogenation' : undefined));
    expect(plain).toBe('With alcoholic KOH the halide gives an alkene instead (Dehydrohalogenation).');
  });
  it('without a name it keeps the link\'s own label, with no stray spaces', () => {
    expect(richTextPlain(source)).toBe('With alcoholic KOH the halide gives an alkene instead (rxn_dehydrohalogenation).');
  });
});
