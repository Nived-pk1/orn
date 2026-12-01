/** The words on an arrow's chip (step 8.2b, D): one reaction shows its reagent words, more show the number; a chip that would overlap keeps the number. Pure. */
import { describe, expect, it } from 'vitest';
import type { ArrowTextPart } from '@/core/graph';
import { CHIP_LINE_MAX, chipTextOf, clipRuns, clipWords, resolveChips, wrapRuns, type ChipWish } from './chip-words';

const formula = (text: string): ArrowTextPart => ({ text, kind: 'formula' });
const name = (text: string): ArrowTextPart => ({ text, kind: 'name' });
const written = (runs: readonly { readonly text: string }[] | undefined): string => (runs ?? []).map((run) => run.text).join('');

describe('clipWords', () => {
  it('keeps 14 characters or fewer as they are and cuts longer words at 14 with an ellipsis', () => {
    expect(clipWords('PCC')).toBe('PCC');
    expect(clipWords('12345678901234')).toBe('12345678901234');
    expect(clipWords('123456789012345')).toBe('12345678901234…');
  });
});

describe('chipTextOf', () => {
  it('one reaction with words: the words; the name carries them whole', () => {
    expect(chipTextOf(1, 'PCC')).toEqual({ text: 'PCC', name: 'PCC' });
    expect(chipTextOf(1, 'a very long reagent name')).toEqual({ text: 'a very long re…', name: 'a very long reagent name' });
  });
  it('one reaction without words, or several reactions: the number', () => {
    expect(chipTextOf(1, undefined)).toEqual({ text: '1', name: '1 reaction' });
    expect(chipTextOf(3, 'PCC')).toEqual({ text: '3', name: '3 reactions' });
  });
});

describe('a picture of the map never cuts words (step 8.7): they are wrapped', () => {
  const lines = (runs: ReturnType<typeof wrapRuns>): string[] => runs.map(written);

  it('breaks at spaces into lines no longer than the limit, keeping every word and its typography', () => {
    const runs = [{ text: 'CH' }, { text: '3', position: 'sub' as const }, { text: 'MgBr, Diethyl ether, then dilute acid' }];
    const out = wrapRuns(runs);
    expect(out.length).toBeGreaterThan(1);
    for (const line of lines(out)) expect([...line].length).toBeLessThanOrEqual(CHIP_LINE_MAX);
    expect(lines(out).join(' ')).toBe('CH3MgBr, Diethyl ether, then dilute acid');
    expect(out[0]?.[1]).toEqual({ text: '3', position: 'sub' });
  });

  it('a single word longer than a line is broken, never cut', () => {
    const out = wrapRuns([{ text: 'a'.repeat(CHIP_LINE_MAX * 2 + 3) }]);
    expect(lines(out).join('')).toBe('a'.repeat(CHIP_LINE_MAX * 2 + 3));
    expect(out).toHaveLength(3);
  });

  it('the chip of a picture holds the whole words as lines', () => {
    const chip = chipTextOf(1, 'Acidified potassium dichromate', undefined, true);
    expect(chip.text).toBe('Acidified potassium dichromate');
    expect(chip.lines?.map(written).join(' ')).toBe('Acidified potassium dichromate');
    expect(chipTextOf(1, 'PCC', undefined, true)).toEqual({ text: 'PCC', name: 'PCC' });
    expect(chipTextOf(3, 'PCC', undefined, true)).toEqual({ text: '3', name: '3 reactions' });
  });

  it('is placed as a taller chip and keeps the no-overlap rule', () => {
    const route = [{ x: 0, y: 0 }, { x: 400, y: 0 }];
    const long: ChipWish = { key: 'a', at: { x: 200, y: 0 }, route, count: 1, words: 'Acidified potassium dichromate' };
    expect(resolveChips([long], [], 1, true).get('a')?.lines?.length).toBeGreaterThan(1);
    expect(resolveChips([long], [], 1).get('a')?.text).toContain('…');
    // a box just above the line leaves room for one line of a chip but not for two
    const low = [{ x: 0, y: -40, width: 400, height: 28 }];
    const numbered = resolveChips([{ ...long, base: 'none' }], low, 1, true).get('a');
    expect(numbered?.lines).toBeUndefined();
    expect(numbered).toMatchObject({ text: '[1]', note: 1 }); // 8.7b C1: the words go under the picture, never dropped
  });
});

describe('resolveChips: words unless they would overlap another chip', () => {
  const wish = (key: string, x: number, over: Partial<ChipWish> = {}): ChipWish => ({ key, at: { x, y: 0 }, count: 1, words: 'PCC', ...over });
  it('chips far apart all take their words', () => {
    const out = resolveChips([wish('a', 0), wish('b', 300)]);
    expect(out.get('a')?.text).toBe('PCC');
    expect(out.get('b')?.text).toBe('PCC');
  });
  it('a words chip that would overlap another chip falls back to the number (the later key; the first keeps its words)', () => {
    const out = resolveChips([wish('a', 0), wish('b', 40)]); // 40 apart: a's words fit beside b's number, b's words would not
    expect(out.get('a')?.text).toBe('PCC');
    expect(out.get('b')?.text).toBe('1');
  });
  it('a lone arrow (no number chip today) whose words would overlap gets no chip at all', () => {
    const out = resolveChips([wish('a', 0, { count: 2, words: undefined }), wish('b', 10, { base: 'none' })]);
    expect(out.get('a')?.text).toBe('2');
    expect(out.has('b')).toBe(false);
  });
  it('a chip with no words keeps its number and is checked for nothing', () => {
    expect(resolveChips([wish('a', 0, { words: undefined, count: 4 })]).get('a')?.text).toBe('4');
  });
  it('is deterministic: the same wishes in another order give the same answer', () => {
    const wishes = [wish('a', 0), wish('b', 30), wish('c', 60)];
    const one = resolveChips(wishes);
    const two = resolveChips([...wishes].reverse());
    expect([...one.entries()].sort()).toEqual([...two.entries()].sort());
  });
});

describe('resolveChips: words never cover a box', () => {
  it('a words chip that would overlap a box keeps its number', () => {
    const out = resolveChips([{ key: 'a', at: { x: 0, y: 0 }, count: 1, words: 'PCC' }], [{ x: 14, y: -10, width: 100, height: 20 }]);
    expect(out.get('a')?.text).toBe('1');
  });
});

describe('resolveChips in a chain: numbered chips', () => {
  it('a step shows "2" or "2: PCC", and the name says the step', () => {
    const out = resolveChips([
      { key: 'a', at: { x: 0, y: 0 }, count: 3, step: 1 },
      { key: 'b', at: { x: 300, y: 0 }, count: 1, step: 2, words: 'PCC' },
    ]);
    expect(out.get('a')).toMatchObject({ text: '1', name: 'step 1: 3 reactions' });
    expect(out.get('b')).toMatchObject({ text: '2: PCC', name: 'step 2: PCC' });
  });
});

describe('chip words in the reaction card typography (step 8.3, A3)', () => {
  it('a formula part gets subscripts and a name stays plain, as on the reaction card; the name and the tooltip stay the plain words', () => {
    const chip = chipTextOf(1, 'H2SO4, Pd/C', [formula('H2SO4'), name('Pd/C')]);
    expect(chip.text).toBe('H2SO4, Pd/C');
    expect(chip.name).toBe('H2SO4, Pd/C');
    expect(chip.runs).toEqual([{ text: 'H' }, { text: '2', script: 'sub' }, { text: 'SO' }, { text: '4', script: 'sub' }, { text: ', Pd/C' }]);
  });
  it('the cut counts visible characters: 14 of them, then an ellipsis; the subscripts survive in the part that is kept', () => {
    const parts = [formula('CH3MgBr'), name('Diethyl ether')];
    const chip = chipTextOf(1, 'CH3MgBr, Diethyl ether', parts);
    expect(chip.text).toBe('CH3MgBr, Dieth…');
    expect(written(chip.runs)).toBe('CH3MgBr, Dieth…');
    expect(chip.runs).toContainEqual({ text: '3', script: 'sub' });
    expect(written(clipRuns([{ text: '12345678901234' }])).length).toBe(14);
    expect(written(clipRuns([{ text: '1234567' }, { text: '89', script: 'sub' }, { text: '0123456' }]))).toBe('12345678901234…');
  });
  it('no parts, or several reactions: no runs (the number, or plain words)', () => {
    expect(chipTextOf(1, 'PCC').runs).toBeUndefined();
    expect(chipTextOf(3, 'H2O', [formula('H2O')]).runs).toBeUndefined();
  });
  it('a chain step keeps the subscripts after its number: "2: H2O"', () => {
    const out = resolveChips([{ key: 'a', at: { x: 0, y: 0 }, count: 1, words: 'H2O', parts: [formula('H2O')], step: 2 }]);
    expect(out.get('a')?.text).toBe('2: H2O');
    expect(written(out.get('a')?.runs)).toBe('2: H2O');
    expect(out.get('a')?.runs).toContainEqual({ text: '2', script: 'sub' });
  });
});
