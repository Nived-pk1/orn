/**
 * The words on an arrow's chip (step 8.2b, ADR-044 addendum). An arrow that carries ONE reaction shows that reaction's reagent words on its
 * chip instead of the number, cut at CHIP_WORDS_MAX characters with an ellipsis (the whole words are in the chip's accessible name and
 * tooltip). An arrow of several reactions keeps the number. A chip with words that would overlap another chip keeps the number (a lone
 * arrow, which has no number chip, then has no chip): the map never has more overlap than before. Pure; no DOM, no chemistry.
 */
import type { ArrowTextPart } from '@/core/graph';
import type { Point } from '@/layout/contracts';
import { placeChipsAtZoom, type ChipRequest } from './chip-place';
import { chipTextWidth, chipWidth, partsToRuns, type FormattedText, type TextRun } from '@/render/scene';
import { chipHeightOf } from '@/render/svg';

export const CHIP_WORDS_MAX = 14;
/** In a picture of the map nothing is cut (step 8.7): the words are wrapped into lines of at most this many characters. */
export const CHIP_LINE_MAX = 16;

export const clipWords = (words: string): string => {
  const letters = [...words];
  return letters.length <= CHIP_WORDS_MAX ? words : `${letters.slice(0, CHIP_WORDS_MAX).join('')}…`;
};

export interface ChipText {
  /** What the chip shows. */
  readonly text: string;
  /** Its accessible name and tooltip (the whole words, or "n reactions"). */
  readonly name: string;
  /** The words in the reaction card's typography (formulas with subscripts), cut like `text`; only for words. */
  readonly runs?: FormattedText;
  /** The whole words, wrapped (a picture of the map only); `text` then holds them whole. */
  readonly lines?: readonly FormattedText[];
  /** A picture of the map (step 8.7b): the words had no free place, so the chip shows this number and they are listed under the picture. */
  readonly note?: number;
  /** The words under the picture, in the card's typography. */
  readonly noteRuns?: FormattedText;
}

const countName = (n: number): string => `${n} ${n === 1 ? 'reaction' : 'reactions'}`;

/** The runs cut at CHIP_WORDS_MAX visible characters (the characters of the runs, not the markup) with an ellipsis. */
export function clipRuns(runs: FormattedText): FormattedText {
  const total = runs.reduce((sum, run) => sum + [...run.text].length, 0);
  if (total <= CHIP_WORDS_MAX) return runs;
  const out: TextRun[] = [];
  let left = CHIP_WORDS_MAX;
  for (const run of runs) {
    if (left <= 0) break;
    const letters = [...run.text];
    out.push({ ...run, text: letters.slice(0, left).join('') });
    left -= letters.length;
  }
  out.push({ text: '…' });
  return out;
}

/** The runs in lines of at most `max` visible characters, broken at spaces (a longer word is broken where the line ends). Nothing is left out. */
export function wrapRuns(runs: FormattedText, max = CHIP_LINE_MAX): FormattedText[] {
  // the words: pieces with no space in them, each piece keeping its run's typography
  const words: TextRun[][] = [[]];
  for (const run of runs) {
    run.text.split(' ').forEach((piece, at) => {
      if (at > 0) words.push([]);
      if (piece !== '') words[words.length - 1]?.push({ ...run, text: piece });
    });
  }
  const lines: TextRun[][] = [];
  let line: TextRun[] = [];
  let used = 0;
  const close = (): void => {
    if (line.length > 0) lines.push(line);
    line = [];
    used = 0;
  };
  for (const word of words.filter((one) => one.length > 0)) {
    const length = word.reduce((sum, run) => sum + [...run.text].length, 0);
    if (used > 0 && used + 1 + length > max) close();
    if (used > 0) {
      line.push({ text: ' ' });
      used += 1;
    }
    for (const run of word) {
      let letters = [...run.text];
      while (used + letters.length > max) {
        const room = max - used;
        if (room > 0) line.push({ ...run, text: letters.slice(0, room).join('') });
        letters = letters.slice(room);
        close();
      }
      if (letters.length > 0) line.push({ ...run, text: letters.join('') });
      used += letters.length;
    }
  }
  close();
  return lines;
}

/** `whole`: for a picture of the map, long words are wrapped, not cut. */
export function chipTextOf(reactions: number, words: string | undefined, parts?: readonly ArrowTextPart[], whole = false): ChipText {
  if (reactions === 1 && words !== undefined && words !== '') {
    if (whole && [...words].length > CHIP_WORDS_MAX) {
      const runs = parts === undefined || parts.length === 0 ? [{ text: words }] : partsToRuns(parts);
      return { text: words, name: words, lines: wrapRuns(runs) };
    }
    const text = clipWords(words);
    return parts === undefined || parts.length === 0 ? { text, name: words } : { text, name: words, runs: clipRuns(partsToRuns(parts)) };
  }
  return { text: String(reactions), name: countName(reactions) };
}

export interface ChipWish {
  /** A stable key (the edge id, plus ":back" for the other end of a pair). */
  readonly key: string;
  readonly at: { readonly x: number; readonly y: number };
  /** The line the chip sits on and where on it it would like to be (step 8.4b); absent: the single point `at`. */
  readonly route?: readonly Point[] | undefined;
  readonly start?: number | undefined;
  /** The reactions this chip counts. */
  readonly count: number;
  /** Reagent words, when the arrow carries one reaction that has some. */
  readonly words?: string | undefined;
  /** The parts of those words (name or formula), for the typography. */
  readonly parts?: readonly ArrowTextPart[] | undefined;
  /** `none`: a lone arrow, which has no number chip (so, with no words that fit, no chip). Default `number`. */
  readonly base?: 'number' | 'none';
  /** A step of a chain (1, 2, 3): the chip is numbered, "2" or "2: PCC". */
  readonly step?: number;
}

const stepped = (wish: ChipWish, chip: ChipText, words: boolean): ChipText => {
  if (wish.step === undefined) return chip;
  const prefix = `${wish.step}: `;
  return {
    text: words ? prefix + chip.text : String(wish.step),
    name: `step ${wish.step}: ${chip.name}`,
    ...(words && chip.runs !== undefined ? { runs: [{ text: prefix }, ...chip.runs] } : {}),
    ...(words && chip.lines !== undefined ? { lines: chip.lines.map((line, at) => (at === 0 ? [{ text: prefix }, ...line] : line)) } : {}),
  };
};
const widthOf = (chip: ChipText): number => {
  if (chip.lines !== undefined) return Math.max(...chip.lines.map((line) => chipTextWidth(line.map((run) => run.text).join(''))));
  return /^[0-9]+$/.test(chip.text) ? chipWidth(Number(chip.text)) : chipTextWidth(chip.text);
};

/** A chip's place is chosen in screen pixels (chip-place.ts), at the zoom given; a chip with no free place is not in the answer (step 8.4b, A). */
export function resolveChips(
  wishes: readonly ChipWish[],
  obstacles: readonly { readonly x: number; readonly y: number; readonly width: number; readonly height: number }[] = [],
  zoom = 1,
  whole = false,
  /** Filled for a picture: key to words that got neither a place nor a number (nothing is left out silently). */
  unmarked?: Map<string, { readonly name: string; readonly noteRuns: FormattedText }>,
): Map<string, ChipText & { readonly at: Point }> {
  const ordered = [...wishes].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const texts = new Map<string, ChipText>();
  for (const wish of ordered) if (wish.base !== 'none') texts.set(wish.key, stepped(wish, chipTextOf(wish.count, undefined), false));
  const requests = (): ChipRequest[] => ordered.flatMap((wish) => {
    const chip = texts.get(wish.key);
    return chip === undefined ? [] : [{ key: wish.key, route: wish.route ?? [wish.at, wish.at], width: widthOf(chip), start: wish.start ?? 0.5, ...(chip.lines === undefined ? {} : { height: chipHeightOf(chip.lines.length) }) }];
  });
  let places = placeChipsAtZoom(requests(), obstacles, zoom);
  let notes = 0;
  /** Takes the text if it gets a place and no other chip loses its own. */
  const take = (key: string, chip: ChipText): boolean => {
    texts.set(key, chip);
    const trial = placeChipsAtZoom(requests(), obstacles, zoom);
    if (!trial.has(key) || ![...places.keys()].every((other) => trial.has(other))) return false;
    places = trial;
    return true;
  };
  for (const wish of ordered) {
    if (wish.words === undefined || wish.words === '') continue;
    const number = texts.get(wish.key);
    // the words are kept only where they get a place and no other chip loses its own
    if (take(wish.key, stepped(wish, chipTextOf(1, wish.words, wish.parts, whole), true))) continue;
    // a picture says them under itself, by a number on the arrow
    // in brackets: a bare number on a chip is a count of reactions
    const noteRuns = wish.parts === undefined || wish.parts.length === 0 ? [{ text: wish.words }] : partsToRuns(wish.parts);
    if (whole && take(wish.key, { text: `[${notes + 1}]`, name: wish.words, note: notes + 1, noteRuns })) {
      notes += 1;
      continue;
    }
    if (whole) unmarked?.set(wish.key, { name: wish.words, noteRuns });
    if (number === undefined) texts.delete(wish.key);
    else texts.set(wish.key, number);
  }
  // a count with no free place is said under the picture too (8.7c): paper has no tooltip
  if (whole)
    for (const wish of ordered)
      if (wish.base !== 'none' && !places.has(wish.key) && !unmarked?.has(wish.key)) unmarked?.set(wish.key, { name: countName(wish.count), noteRuns: [{ text: countName(wish.count) }] });
  const out = new Map<string, ChipText & { readonly at: Point }>();
  for (const [key, at] of places) {
    const chip = texts.get(key);
    if (chip !== undefined) out.set(key, { ...chip, at });
  }
  return out;
}
