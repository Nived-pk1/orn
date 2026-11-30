/**
 * Step 8.5h B4 and 8.6 P0: where a species' owner picture stands in for the computer drawing. The answer carries the computer drawing's
 * size and the picture's shape (the one size rule sizes it, `render/equation/picture-size.test.ts`), says "Owner's picture" and carries
 * the stored bytes to the URL the view shows. A picture whose bytes are not here leaves the computer drawing, saying so.
 */
import { describe, expect, it } from 'vitest';
import type { Asset } from '@/core/schema';
import { OWNER_WORDS, ownerAnswer, pictureShape, PICTURE_BYTES_MISSING } from './owner-picture';

describe('the shape of an owner picture', () => {
  it('its own proportions; a raster picture is bounded at 2 x its natural height, an SVG is not', () => {
    expect(pictureShape({ width: 300, height: 100, mediaType: 'image/png' })).toEqual({ ratio: 3, maxHeight: 200 });
    expect(pictureShape({ width: 47, height: 95, mediaType: 'image/svg+xml' })).toEqual({ ratio: 47 / 95 });
  });
  it('without a size of its own it is square', () => {
    expect(pictureShape({ mediaType: 'image/jpeg' })).toEqual({ ratio: 1 });
  });
});

const asset = { id: 'ast_x', mediaType: 'image/svg+xml', width: 200, height: 100 } as unknown as Asset;
const computer = Promise.resolve({ ok: true as const, svg: '<svg/>', width: 200, height: 120, allAtoms: true });

describe('the answer', () => {
  it('stands in for the computer drawing, says whose picture it is and holds the bytes for its URL', async () => {
    const held = new Map<string, Blob>();
    const out = await ownerAnswer(asset, computer, async () => new Blob(['<svg/>']), held);
    expect(out).toMatchObject({ ok: true, width: 200, height: 120, picture: { ratio: 2 }, note: OWNER_WORDS, allAtoms: true });
    if (!out.ok) return;
    expect(held.get(out.svg)?.type).toBe('image/svg+xml');
  });
  it('no computer drawing: size 0, so the context minimum applies', async () => {
    const out = await ownerAnswer(asset, Promise.resolve({ ok: false as const }), async () => new Blob(['<svg/>']), new Map());
    expect(out).toMatchObject({ ok: true, width: 0, height: 0, picture: { ratio: 2 } });
  });
  it('missing bytes: the computer drawing, and the note says the picture is missing (nothing silent)', async () => {
    const out = await ownerAnswer(asset, computer, async () => undefined, new Map());
    expect(out).toMatchObject({ ok: true, svg: '<svg/>', note: PICTURE_BYTES_MISSING });
  });
});
