/** Step 8.7b C2: the line under a picture or printout of the map says what its arrows are. */
import { describe, expect, it } from 'vitest';
import type { Scene } from '@/render/scene';
import { captionOf } from './map-caption';

const scene = (edges: number): Scene => ({ nodes: [{ id: 'cls_a', label: [{ text: 'Alco' }, { text: 'hols' }] }], edges: Array.from({ length: edges }, () => ({})) }) as unknown as Scene;

describe('captionOf', () => {
  it('arrows of a chosen family are named', () => {
    expect(captionOf(scene(3), 'cls_a')).toBe('Arrows: links of Alcohols');
  });
  it('nothing chosen and nothing drawn: boxes only', () => {
    expect(captionOf(scene(0), null)).toBe('No family selected: boxes only');
  });
  it('a chosen family whose arrows are not drawn (too many) does not claim arrows', () => {
    expect(captionOf(scene(0), 'cls_a')).toBe('Boxes only: the links of Alcohols are not drawn');
  });
  it('arrows that come from no family (a chapter, a path) are given no family caption', () => {
    expect(captionOf(scene(2), null)).toBeUndefined();
  });
});
