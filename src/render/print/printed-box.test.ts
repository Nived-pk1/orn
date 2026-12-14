import { describe, expect, it } from 'vitest';
import { printedBox } from './printed-box';

const AREA = { left: 100, top: 50, width: 1000, height: 600 };

describe('the part of the map that goes on paper (step 9.10 B, item 2)', () => {
  it('is the drawing with a margin, not the empty band around it', () => {
    expect(printedBox(AREA, { left: 300, top: 250, width: 400, height: 200 })).toEqual({ x: 184, y: 184, width: 432, height: 232 });
  });

  it('never goes past what the screen shows: a drawing zoomed into keeps the view', () => {
    expect(printedBox(AREA, { left: -500, top: -500, width: 3000, height: 3000 })).toEqual({ x: 0, y: 0, width: 1000, height: 600 });
    expect(printedBox(AREA, { left: 900, top: 400, width: 900, height: 900 })).toEqual({ x: 784, y: 334, width: 216, height: 266 });
  });

  it('is the whole area when nothing is drawn or nothing drawn is in view', () => {
    const whole = { x: 0, y: 0, width: 1000, height: 600 };
    expect(printedBox(AREA, undefined)).toEqual(whole);
    expect(printedBox(AREA, { left: 0, top: 0, width: 0, height: 0 })).toEqual(whole);
    expect(printedBox(AREA, { left: 5000, top: 5000, width: 100, height: 100 })).toEqual(whole);
  });
});
