/**
 * How the hero equation of the inspector fits its box (step 8.1, review decision 0 and 1). Pure arithmetic on measured numbers: no
 * chemistry, no DOM. The hero NEVER wraps: one row (reactants, arrow with its words, products), scaled down to the width while the scale
 * stays at the FLOOR of the one size rule (size-rule.ts, step 8.5d); otherwise the vertical layout the phone card uses. In the sheet's peek it is one row at most
 * PEEK_MAX_HEIGHT high, scaled to fit, and when it cannot be read that way (more than two reactants or two products, or drawings under
 * PEEK_MIN_DRAWING_PX after scaling) the one-line text equation is shown instead.
 */
import { FLOOR } from './size-rule';

/** With no drawing (formulas only) the row may shrink to this fraction of its size. */
export const MIN_FORMULA_SCALE = 0.6;
export const PEEK_MAX_HEIGHT = 64;
export const PEEK_MIN_DRAWING_PX = 40;

export interface HeroMeasure {
  /** The width the hero may use. */
  readonly available: number;
  /** The natural width and height of the one-row equation at scale 1. */
  readonly width: number;
  readonly height: number;
  /** The tallest structure drawing in the row at scale 1 (0: no drawing). */
  readonly drawingHeight: number;
}
export type HeroFit = { readonly mode: 'row'; readonly scale: number } | { readonly mode: 'stacked' } | { readonly mode: 'text' };

export function fitHero(measure: HeroMeasure, peek?: { readonly peek: true; readonly reactants: number; readonly products: number }): HeroFit {
  const { available, width, height, drawingHeight } = measure;
  if (width <= 0 || height <= 0 || available <= 0) return { mode: 'row', scale: 1 };
  if (peek !== undefined) {
    if (peek.reactants > 2 || peek.products > 2) return { mode: 'text' };
    const scale = Math.min(1, available / width, PEEK_MAX_HEIGHT / height);
    return drawingHeight * scale < (drawingHeight === 0 ? 0 : PEEK_MIN_DRAWING_PX) ? { mode: 'text' } : { mode: 'row', scale };
  }
  const scale = Math.min(1, available / width);
  if (scale >= 1) return { mode: 'row', scale: 1 };
  const legible = scale >= (drawingHeight === 0 ? MIN_FORMULA_SCALE : FLOOR);
  return legible ? { mode: 'row', scale } : { mode: 'stacked' };
}

/** A width that moved by less than this (a scrollbar's edge, a rounding) is the same width: the fit is not asked again for it (step 8.4m2, B3). */
export const MIN_WIDTH_CHANGE_PX = 4;
export const settledWidth = (seen: number, now: number): number => (Math.abs(now - seen) >= MIN_WIDTH_CHANGE_PX ? now : seen);
/** Step 9.10: the width to fit to is never more than the box is NOW: a few pixels of the remembered width would stick out. */
export const usableWidth = (seen: number, now: number): number => (seen > 0 ? Math.min(seen, now) : now);

/** A growth of the scale smaller than this is not worth another render. */
const SCALE_STEP = 0.005;
/**
 * Step 9.10: whether what is shown stays. A SMALLER scale is always taken, however little smaller: at 380 px a step of 0.005 is 2 px, and
 * keeping the larger scale left the peek's equation and its title sticking out of their box. Only a tiny growth is ignored.
 */
export function keepFit(before: HeroFit, next: HeroFit): boolean {
  if (before.mode !== next.mode) return false;
  if (before.mode !== 'row' || next.mode !== 'row') return true;
  const grew = next.scale - before.scale;
  return grew >= 0 && grew < SCALE_STEP;
}
