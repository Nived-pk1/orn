/**
 * Step 8.5h B4: where a species' owner picture stands in for the computer drawing. Its size is the computer drawing's height in that
 * context, its own proportions, capped (never clipped: a very wide picture is made smaller); the answer says "Owner's picture" and carries
 * the stored bytes to the URL the view shows. A picture whose bytes are not here leaves the computer drawing, saying so.
 */
import { describe, expect, it } from 'vitest';
import type { Asset } from '@/core/schema';
import { OWNER_WORDS, ownerAnswer, ownerDrawingSize, PICTURE_BYTES_MISSING } from './owner-picture';

describe('the size of an owner picture (drawing units; one bond is 54)', () => {
  it('has the computer drawing’s height and its own proportions', () => {
    expect(ownerDrawingSize({ width: 300, height: 100 }, { width: 200, height: 120 })).toEqual({ width: 360, height: 120 });
    expect(ownerDrawingSize({ width: 50, height: 100 }, { width: 200, height: 120 })).toEqual({ width: 60, height: 120 });
  });
  it('is never lower than a bond and a half (a flat zigzag), never higher than 8 bonds', () => {
    expect(ownerDrawingSize({ width: 100, height: 100 }, { width: 200, height: 30 })).toEqual({ width: 81, height: 81 });
    expect(ownerDrawingSize({ width: 100, height: 100 }, { width: 900, height: 900 })).toEqual({ width: 432, height: 432 });
  });
  it('a very wide picture is capped at 10 bonds wide and keeps its proportions', () => {
    expect(ownerDrawingSize({ width: 1000, height: 100 }, { width: 200, height: 120 })).toEqual({ width: 540, height: 54 });
  });
  it('without a computer drawing, or without a size of its own, it is a square-safe default', () => {
    expect(ownerDrawingSize({ width: 200, height: 100 }, undefined)).toEqual({ width: 324, height: 162 });
    expect(ownerDrawingSize({}, { width: 200, height: 120 })).toEqual({ width: 120, height: 120 });
  });
});

const asset = { id: 'ast_x', mediaType: 'image/svg+xml', width: 200, height: 100 } as unknown as Asset;
const computer = Promise.resolve({ ok: true as const, svg: '<svg/>', width: 200, height: 120, allAtoms: true });

describe('the answer', () => {
  it('stands in for the computer drawing, says whose picture it is and holds the bytes for its URL', async () => {
    const held = new Map<string, Blob>();
    const out = await ownerAnswer(asset, computer, async () => new Blob(['<svg/>']), held);
    expect(out).toMatchObject({ ok: true, width: 240, height: 120, note: OWNER_WORDS, allAtoms: true });
    if (!out.ok) return;
    expect(held.get(out.svg)?.type).toBe('image/svg+xml');
  });
  it('missing bytes: the computer drawing, and the note says the picture is missing (nothing silent)', async () => {
    const out = await ownerAnswer(asset, computer, async () => undefined, new Map());
    expect(out).toMatchObject({ ok: true, svg: '<svg/>', note: PICTURE_BYTES_MISSING });
  });
});
