/**
 * Step 8.7b C1: in a PICTURE of the map a chip never covers an arrowhead, a family box or another chip; words with no free place on their
 * arrow become a number on the arrow and a numbered line under the picture.
 */
import { describe, expect, it } from 'vitest';
import type { Scene, SceneEdge } from '@/render/scene';
import type { MapMarks } from '@/render/svg';
import { footnotesOf, headRoom, withChips, type Drawn } from './map-chips';

const edge = (id: string, from: string, to: string, x0: number, y0: number, x1: number, y1: number): Drawn => ({
  edge: { id, from, to, points: [{ x: x0, y: y0 }, { x: x1, y: y1 }], labelAt: { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, arrowHead: 'filled' } as unknown as SceneEdge,
  mark: { role: 'makes' },
});
const WORDS = 'Acidified potassium dichromate';
/** The box the arrow leaves. */
const FROM_BOX = { x: -100, y: -50, width: 100, height: 100 };
const lines = (drawn: readonly Drawn[]): string[] => footnotesOf({ nodes: ['a', 'b'].map((id) => ({ id, label: [{ text: id.toUpperCase() }] })) as unknown as Scene['nodes'], edges: drawn.map((one) => one.edge) }, { edges: new Map(drawn.map((one) => [one.edge.id, one.mark])) } as unknown as MapMarks).map((one) => `${one.lead} ${one.runs.map((run) => run.text).join('')}`);
const facts = () => ({ reactions: 1, words: WORDS });

describe('chips of a picture of the map', () => {
  it('words with room are written whole on the arrow, and nothing goes under the picture', () => {
    const out = withChips([edge('e1', 'a', 'b', 0, 0, 600, 0)], facts, false, [], 1, true);
    expect(out[0]?.mark.chip?.lines?.length).toBeGreaterThan(1);
    expect(lines(out)).toEqual([]);
  });

  it('words that would cover the arrowhead are a number, listed under the picture', () => {
    const out = withChips([edge('e1', 'a', 'b', 0, 0, 60, 0)], facts, false, [FROM_BOX], 1, true);
    const chip = out[0]?.mark.chip;
    expect(chip?.text).toBe('[1]'); // in brackets: a bare number is a count of reactions
    expect(chip?.lines).toBeUndefined();
    expect(lines(out)).toEqual([`[1] ${WORDS}`]);
    // the number's own chip keeps off the head (10 units at the end of the line)
    expect((chip?.at?.x ?? 60) + 10).toBeLessThanOrEqual(50);
  });

  it('an arrow too short even for a number still has its words listed', () => {
    const out = withChips([edge('e1', 'a', 'b', 0, 0, 14, 0)], facts, false, [FROM_BOX], 1, true);
    expect(out[0]?.mark.chipHidden).toBe(true);
    expect(lines(out)).toEqual([`Not marked on the arrow from A to B: ${WORDS}`]);
  });

  it('a count of reactions with no free place is listed too: nothing is left out silently', () => {
    const out = withChips([{ edge: { ...edge('e1', 'a', 'b', 0, 0, 14, 0).edge, bundleSize: 2 }, mark: { role: 'makes' } }], () => ({ reactions: 2 }), false, [FROM_BOX], 1, true);
    expect(out[0]?.mark.chipHidden).toBe(true);
    expect(lines(out)).toEqual(['Not marked on the arrow from A to B: 2 reactions']);
  });

  it('the room kept for a head is the size it is drawn at: 10 px on screen, so more map units when zoomed out', () => {
    expect(headRoom(1)).toBe(10);
    expect(headRoom(0.5)).toBe(20);
    expect(headRoom(2)).toBe(8); // at most 1.6 x 10 px
  });

  it('on screen nothing changes: no numbers, nothing listed', () => {
    const out = withChips([edge('e1', 'a', 'b', 0, 0, 90, 0)], facts, false, [], 1);
    expect(lines(out)).toEqual([]);
  });
});
