/**
 * Step 8.6 P0: an owner picture has a minimum height. Shown height = the larger of the computer drawing's height and the context's
 * minimum (card 160 px, equation 180 px, hero 240 px); the width follows the picture's own proportions; it is made smaller only to fit
 * the available width; a raster picture is never shown above 2 x its natural size.
 */
import { describe, expect, it } from 'vitest';
import { FIXED_SCALE_BOND_UNITS } from '@/chem/contracts';
import { PICTURE_MIN_HEIGHT, SIZE_RULES, sizeDrawing } from './size-rule';

/** The computer drawing the picture stands in for, in drawing units: `px` tall on the page in that context. */
const computer = (px: number, standard: number): { width: number; height: number } => ({ width: 4 * FIXED_SCALE_BOND_UNITS, height: (px * FIXED_SCALE_BOND_UNITS) / standard });
const FISCHER = { ratio: 47 / 95 };
const family = SIZE_RULES.family.standard;

describe('the size of an owner picture on the page', () => {
  it('the minimums are card 160, equation 180, hero 240', () => {
    expect(PICTURE_MIN_HEIGHT).toMatchObject({ family: 160, equation: 180, hero: 240 });
  });
  it.each(['family', 'equation', 'hero'] as const)('a flat computer drawing: the %s minimum is the height, the width follows the proportions', (context) => {
    const fit = sizeDrawing(computer(30, SIZE_RULES[context].standard), context, { available: 900, picture: FISCHER });
    expect(fit.height).toBe(PICTURE_MIN_HEIGHT[context]);
    expect(fit.width).toBe(Math.round(PICTURE_MIN_HEIGHT[context] * FISCHER.ratio));
    expect(fit.mode).toBe('standard');
  });
  it('a taller computer drawing wins over the minimum', () => {
    expect(sizeDrawing(computer(300, family), 'family', { available: 900, picture: FISCHER }).height).toBe(300);
  });
  it('wider than the space: scaled down to fit it (below the floor and the minimum if need be), never a scroll box', () => {
    const fit = sizeDrawing(computer(30, family), 'family', { available: 200, picture: { ratio: 3 } });
    expect(fit).toMatchObject({ width: 200, height: 67, boxWidth: 200, mode: 'shrunk' });
  });
  it('a raster picture is never shown above 2 x its natural height', () => {
    expect(sizeDrawing(computer(30, family), 'family', { available: 900, picture: { ratio: 1.5, maxHeight: 128 } })).toMatchObject({ width: 192, height: 128 });
  });
  it('without a computer drawing (size 0) the minimum is used', () => {
    expect(sizeDrawing({ width: 0, height: 0 }, 'family', { available: 900, picture: { ratio: 1 } })).toMatchObject({ width: 160, height: 160 });
  });
});
