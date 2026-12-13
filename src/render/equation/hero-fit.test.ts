import { describe, expect, it } from 'vitest';
import { fitHero, keepFit, PEEK_MAX_HEIGHT, settledWidth, usableWidth } from './hero-fit';
import { FLOOR } from './size-rule';

describe('fitHero (step 8.1 review decision 0): the hero equation never wraps', () => {
  it('one row at full size when it fits', () => {
    expect(fitHero({ available: 400, width: 380, height: 140, drawingHeight: 100 })).toEqual({ mode: 'row', scale: 1 });
  });

  it('one row scaled down to the width while the scale stays at the floor (85 %, 8.5e: labels stay 11 px or more)', () => {
    const fit = fitHero({ available: 360, width: 400, height: 140, drawingHeight: 120 });
    expect(fit).toEqual({ mode: 'row', scale: 0.9 });
    expect(0.9).toBeGreaterThanOrEqual(FLOOR);
    expect(fitHero({ available: 360, width: 400, height: 140, drawingHeight: 100 })).toEqual({ mode: 'row', scale: 0.9 });
  });

  it('the vertical layout when the row would shrink below the floor of 85 %', () => {
    expect(fitHero({ available: 300, width: 400, height: 140, drawingHeight: 100 })).toEqual({ mode: 'stacked' });
  });

  it('formulas only (no drawing): scaled down to 0.6, else vertical', () => {
    expect(fitHero({ available: 250, width: 400, height: 40, drawingHeight: 0 })).toEqual({ mode: 'row', scale: 0.625 });
    expect(fitHero({ available: 200, width: 400, height: 40, drawingHeight: 0 })).toEqual({ mode: 'stacked' });
  });

  it('nothing measured yet: a row at full size (the first paint is measured again)', () => {
    expect(fitHero({ available: 0, width: 0, height: 0, drawingHeight: 0 })).toEqual({ mode: 'row', scale: 1 });
  });
});

describe('fitHero in the peek: one row at most PEEK_MAX_HEIGHT high, else the one-line text', () => {
  it('a small equation is one row, scaled to the height and the width', () => {
    expect(fitHero({ available: 340, width: 300, height: 160, drawingHeight: 110 }, { peek: true, reactants: 1, products: 1 })).toEqual({ mode: 'row', scale: PEEK_MAX_HEIGHT / 160 });
  });

  it('more than two reactants or two products: the text', () => {
    expect(fitHero({ available: 340, width: 300, height: 100, drawingHeight: 80 }, { peek: true, reactants: 3, products: 1 })).toEqual({ mode: 'text' });
    expect(fitHero({ available: 340, width: 300, height: 100, drawingHeight: 80 }, { peek: true, reactants: 1, products: 3 })).toEqual({ mode: 'text' });
  });

  it('too small to read after scaling (drawings under 40 px): the text', () => {
    expect(fitHero({ available: 340, width: 1200, height: 160, drawingHeight: 120 }, { peek: true, reactants: 2, products: 2 })).toEqual({ mode: 'text' });
  });
});

describe('settledWidth (step 8.4m2, B3, rule 3)', () => {
  it('keeps the width seen for a change of a few pixels and takes a real one', () => {
    expect(settledWidth(453, 452)).toBe(453);
    expect(settledWidth(453, 456)).toBe(453);
    expect(settledWidth(453, 449)).toBe(449);
    expect(settledWidth(0, 453)).toBe(453);
  });
});

describe('a fit is never kept when it would stick out (step 9.10: the 2 px phone title and the 1 px peek equation)', () => {
  it('takes a smaller scale however small the step, and keeps only a growth too small to see', () => {
    // 0.0053 of a 380 px row is 2 px: the old rule kept the larger scale and the equation stuck out by that much
    expect(keepFit({ mode: 'row', scale: 0.9 }, { mode: 'row', scale: 0.897 })).toBe(false);
    expect(keepFit({ mode: 'row', scale: 0.9 }, { mode: 'row', scale: 0.904 })).toBe(true);
    expect(keepFit({ mode: 'row', scale: 0.9 }, { mode: 'row', scale: 0.92 })).toBe(false);
    expect(keepFit({ mode: 'row', scale: 0.9 }, { mode: 'row', scale: 0.9 })).toBe(true);
    expect(keepFit({ mode: 'stacked' }, { mode: 'stacked' })).toBe(true);
    expect(keepFit({ mode: 'row', scale: 1 }, { mode: 'text' })).toBe(false);
  });

  it('fits to the box as it is when it is narrower than the width remembered', () => {
    expect(usableWidth(380, 378)).toBe(378);
    // the remembered width still stands for a box that grew by a few pixels (rule 3 of 8.4m2)
    expect(usableWidth(378, 380)).toBe(378);
    expect(usableWidth(0, 380)).toBe(380);
  });
});
