/**
 * What of the map goes on paper (step 9.10 B, item 2): the drawing that is on screen, with a small margin, without the empty band of
 * the map area around it, so that the page scales the drawing (and its text) up. Never more than the screen shows. Pure.
 */
export interface ScreenRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

const MARGIN = 16;

/** In the coordinates of the map area (its top left is 0, 0), whole pixels. The whole area when nothing drawn is in view. */
export function printedBox(area: ScreenRect, drawing: ScreenRect | undefined): { x: number; y: number; width: number; height: number } {
  const whole = { x: 0, y: 0, width: Math.round(area.width), height: Math.round(area.height) };
  if (drawing === undefined || drawing.width <= 0 || drawing.height <= 0) return whole;
  const left = drawing.left - area.left;
  const top = drawing.top - area.top;
  const x = Math.max(0, Math.floor(left - MARGIN));
  const y = Math.max(0, Math.floor(top - MARGIN));
  const right = Math.min(whole.width, Math.ceil(left + drawing.width + MARGIN));
  const bottom = Math.min(whole.height, Math.ceil(top + drawing.height + MARGIN));
  return right <= x || bottom <= y ? whole : { x, y, width: right - x, height: bottom - y };
}
