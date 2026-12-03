/**
 * The chips of the drawn arrows (step 8.2b, D and C2): the words of an arrow that carries one reaction, or the step numbers of a chain, decided
 * by `resolveChips` so a chip that would overlap another keeps its number. Pure: edges and marks in, edges' marks out.
 */
import { createElement, type ReactNode } from 'react';
import type { ArrowTextPart } from '@/core/graph';
import { ARROW_SIZE, headFactor, type EdgeMark, type MapMarks } from '@/render/svg';
import type { FormattedText, Scene, SceneEdge } from '@/render/scene';
import { resolveChips, type ChipWish } from './chip-words';

export interface PairFacts {
  readonly reactions: number;
  readonly words?: string | undefined;
  readonly parts?: readonly ArrowTextPart[] | undefined;
}

export interface Drawn {
  readonly edge: SceneEdge;
  readonly mark: EdgeMark;
}

type Facts = ((from: string, to: string) => PairFacts | undefined) | undefined;

/** The words are there only when the arrow is ONE reaction card (an example folded under its general reaction is not another card). */
const wordsOf = (facts: Facts, from: string, to: string): { readonly words: string | undefined; readonly parts: readonly ArrowTextPart[] | undefined } => {
  const found = facts?.(from, to);
  return { words: found?.words, parts: found?.parts };
};

/** Where along a line of a two-way pair its chip sits: near its own head, so the two chips of a pair are at opposite ends (step 8.4c, C). */
const NEAR_HEAD = 0.78;

/** The room each arrowhead takes at the end of its line (map units): a picture's chips keep off it (step 8.7b). */
export const headRoom = (zoom: number): number => (ARROW_SIZE * headFactor(zoom)) / (zoom > 0 ? zoom : 1);
const headsOf = (drawn: readonly Drawn[], size: number) =>
  drawn.flatMap(({ edge }) => {
    const end = edge.points[edge.points.length - 1];
    const before = edge.points[edge.points.length - 2];
    if (edge.arrowHead === 'none' || end === undefined || before === undefined) return [];
    const run = Math.hypot(end.x - before.x, end.y - before.y) || 1;
    const x = end.x - ((end.x - before.x) / run) * (size / 2);
    const y = end.y - ((end.y - before.y) / run) * (size / 2);
    return [{ x: x - size / 2, y: y - size / 2, width: size, height: size }];
  });

/** One line under a picture of the map: what it stands for, and the words. */
export interface Footnote {
  readonly lead: string;
  readonly runs: FormattedText;
}

/** The lines as they are written under the map, in a picture and on paper. */
export const footnoteLines = (scene: Pick<Scene, 'nodes' | 'edges'>, marks: MapMarks | undefined, className?: string): ReactNode =>
  footnotesOf(scene, marks).map((line, at) => createElement('p', { key: at, className }, `${line.lead} `, ...line.runs.map((run, k) => (run.script === 'sub' || run.script === 'sup' ? createElement(run.script, { key: k }, run.text) : run.text))));

/** What a picture of the map lists under itself: the numbered words, in order, then any that could not even be marked (with their arrow). */
export function footnotesOf(scene: Pick<Scene, 'nodes' | 'edges'>, marks: MapMarks | undefined): Footnote[] {
  const nameOf = (id: string): string => scene.nodes.find((node) => node.id === id)?.label.map((run) => run.text).join('') ?? '';
  const numbered: (Footnote & { readonly at: number })[] = [];
  const loose: Footnote[] = [];
  for (const edge of scene.edges) {
    const mark = marks?.edges.get(edge.id);
    const chip: object | undefined = mark?.chip;
    if (chip === undefined || mark?.chip === undefined) continue;
    const runs = 'noteRuns' in chip ? (chip.noteRuns as FormattedText) : [{ text: mark.chip.name }];
    if ('note' in chip && typeof chip.note === 'number') numbered.push({ at: chip.note, lead: `[${chip.note}]`, runs });
    else if ('unmarked' in chip) loose.push({ lead: `Not marked on the arrow from ${nameOf(edge.from)} to ${nameOf(edge.to)}:`, runs });
  }
  return [...numbered.sort((a, b) => a.at - b.at).map(({ lead, runs }) => ({ lead, runs })), ...loose];
}

/**
 * The same arrows with the chip marks added: words or numbers, placed in SCREEN pixels at `zoom` (step 8.4b, A); a chip with no free place is marked
 * hidden (its words stay in the arrow's name). `chain`: every arrow is a numbered step (in the order given) and has a chip.
 */
export function withChips(drawn: readonly Drawn[], facts: Facts, chain: boolean, nodes: readonly { readonly x: number; readonly y: number; readonly width: number; readonly height: number }[] = [], zoom = 1, whole = false): Drawn[] {
  if (facts === undefined && !chain) return [...drawn];
  const wishes: ChipWish[] = [];
  drawn.forEach((d, at) => {
    const { edge, mark } = d;
    const reactions = facts?.(edge.from, edge.to)?.reactions;
    const pair = mark.paired === true;
    wishes.push({
      key: edge.id,
      at: edge.labelAt,
      route: edge.points,
      start: pair ? NEAR_HEAD : 0.5,
      count: chain ? (reactions ?? edge.bundleSize ?? 1) : (edge.bundleSize ?? 1),
      ...wordsOf(facts, edge.from, edge.to),
      base: chain || pair || edge.bundleSize !== undefined ? 'number' : 'none', // each line of a pair has its own chip (step 8.4c, C)
      ...(chain ? { step: at + 1 } : {}),
    });
  });
  const unmarked = new Map<string, { readonly name: string; readonly noteRuns: FormattedText }>();
  const chips = resolveChips(wishes, whole ? [...nodes, ...headsOf(drawn, headRoom(zoom))] : nodes, zoom, whole, unmarked);
  return drawn.map((d) => {
    const own = chips.get(d.edge.id);
    const lost = unmarked.get(d.edge.id);
    if (lost !== undefined) return { edge: d.edge, mark: { ...d.mark, chip: { text: '', ...lost, at: d.edge.labelAt, unmarked: true }, chipHidden: true } };
    const wanted = d.edge.bundleSize !== undefined || chain || own !== undefined || d.mark.chip !== undefined;
    return {
      edge: d.edge,
      mark: {
        ...d.mark,
        ...(own !== undefined ? { chip: own } : wanted && (d.edge.bundleSize !== undefined || chain) ? { chipHidden: true } : {}),
      },
    };
  });
}
