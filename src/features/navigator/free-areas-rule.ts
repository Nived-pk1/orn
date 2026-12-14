/** The rule behind the free areas (step 8.4e, A3): pure, so it is tested without a browser. Rectangles are relative to the map area. */
import type { Insets } from '@/render/viewport';
import { FIT_FLOOR, FIT_PADDING } from '@/render/viewport';

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

interface Area {
  readonly width: number;
  readonly height: number;
}

/** The gap kept between a control and the boxes. */
export const CONTROL_GAP = 8;
/** The smallest room on the top and bottom when no control needs more (the sides keep FIT_PADDING). */
const MIN_VERTICAL = 16;
/** More controls than this are not tried both ways (2^n choices): each keeps the edge its shape suggests. */
const MAX_CHOICES = 8;

type Side = 'top' | 'right' | 'bottom' | 'left';

/** How much room a control takes from one side of the area. */
function cost(c: Box, side: Side, area: Area): number {
  switch (side) {
    case 'top':
      return Math.ceil(c.y + c.h + CONTROL_GAP);
    case 'bottom':
      return Math.ceil(area.height - c.y + CONTROL_GAP);
    case 'left':
      return Math.ceil(c.x + c.w + CONTROL_GAP);
    case 'right':
      return Math.ceil(area.width - c.x + CONTROL_GAP);
  }
}

const verticalOf = (c: Box, area: Area): Side =>
  c.y + c.h / 2 < area.height / 2 ? "top" : "bottom";
const horizontalOf = (c: Box, area: Area): Side =>
  c.x + c.w / 2 < area.width / 2 ? "left" : "right";
/** A control that fills the area's whole height (and not its whole width) is a column at a side, however wide it is: the landscape panel (step 8.4f, M2). */
const isColumn = (c: Box, area: Area): boolean =>
  c.h >= area.height - 1 && c.w < area.width - 1;
/** A control right beside a column that holds the right edge (within two gaps, sharing rows) belongs to that edge: the stack that hugs the panel (step 8.4f, M2). */
const besideColumn = (c: Box, all: readonly Box[], area: Area): boolean =>
  c.h > c.w && // a stack, not a bar
  all.some(
    (k) =>
      k !== c &&
      isColumn(k, area) &&
      horizontalOf(k, area) === "right" &&
      k.x - (c.x + c.w) <= 2 * CONTROL_GAP &&
      k.x >= c.x + c.w - 1 &&
      c.y < k.y + k.h &&
      c.y + c.h > k.y,
  );
/** The side a control must take whatever the content, if its place says so. */
const forced = (c: Box, all: readonly Box[], area: Area): Side | undefined => {
  if (isColumn(c, area)) return horizontalOf(c, area);
  return besideColumn(c, all, area) ? "right" : undefined;
};
/** By shape: a wide control is a bar (top or bottom), a tall one a stack (left or right). */
const shapeSide = (c: Box, all: readonly Box[], area: Area): Side =>
  forced(c, all, area) ??
  (c.w >= c.h ? verticalOf(c, area) : horizontalOf(c, area));

function insetsFor(taken: readonly (readonly [Box, Side])[], area: Area): Insets {
  const room = { top: MIN_VERTICAL, right: FIT_PADDING, bottom: MIN_VERTICAL, left: FIT_PADDING };
  for (const [control, side] of taken) room[side] = Math.max(room[side], cost(control, side, area));
  return room;
}

/** The zoom at which `content` fits what the insets leave (at least 0: no room at all is the worst). */
function fitScale(insets: Insets, area: Area, content: Area): number {
  const w = area.width - insets.left - insets.right;
  const h = area.height - insets.top - insets.bottom;
  return w <= 0 || h <= 0 ? 0 : Math.min(w / Math.max(1, content.width), h / Math.max(1, content.height));
}

/** How many px of `content` at the zoom `floor` do not fit what the insets leave (0 when it fits, or when there is no floor). */
function cutAt(insets: Insets, area: Area, content: Area, floor: number): number {
  if (floor <= 0 || fitScale(insets, area, content) >= floor) return 0;
  const w = area.width - insets.left - insets.right;
  const h = area.height - insets.top - insets.bottom;
  return Math.max(0, content.width * floor - w) + Math.max(0, content.height * floor - h);
}

/**
 * The room Fit leaves on each side. Without `content` (the size of what Fit shows, in map units) each control takes the edge its shape
 * suggests. With it, a control that sits in a corner may take either of its two edges: the choice that lets the content fit LARGEST wins
 * (a map limited by its width gives the zoom stack the bottom, one limited by its height gives it the right side), ties going to the
 * smaller total. Any choice keeps every control clear of the content, so the rule of A3 holds either way.
 * `floor` (step 8.4m, M4) is the zoom Fit never goes below (ADR-037): when the content cannot fit at it, something is cut, and then the
 * choice that CUTS LEAST wins before the largest zoom does (a control that took the left edge left an empty strip there while the right was cut).
 */
export function insetsOf(controls: readonly Box[], area: Area, content?: Area, floor = 0): Insets {
  const shown = controls.filter((c) => c.w > 0 && c.h > 0);
  const shaped = shown.map((c): readonly [Box, Side] => [
    c,
    shapeSide(c, shown, area),
  ]);
  if (content === undefined || shown.length > MAX_CHOICES)
    return insetsFor(shaped, area);
  let best = insetsFor(shaped, area);
  let bestScale = fitScale(best, area, content);
  let bestCut = cutAt(best, area, content, floor);
  const total = (i: Insets): number => i.top + i.right + i.bottom + i.left;
  for (let mask = 0; mask < 1 << shown.length; mask += 1) {
    const taken = shown.map((c, at): readonly [Box, Side] => [
      c,
      forced(c, shown, area) ??
        ((mask >> at) & 1 ? horizontalOf(c, area) : verticalOf(c, area)),
    ]);
    const insets = insetsFor(taken, area);
    const scale = fitScale(insets, area, content);
    const cut = cutAt(insets, area, content, floor);
    if (cut > bestCut + 1e-9) continue;
    if (cut < bestCut - 1e-9 || scale > bestScale + 1e-9 || (Math.abs(scale - bestScale) <= 1e-9 && total(insets) < total(best))) {
      best = insets;
      bestScale = scale;
      bestCut = cut;
    }
  }
  return best;
}

/**
 * The room before the wide screen's toolbar has arrived (step 9.10): its controls where `map-float.module.css` puts them at rest, so the first
 * fit is already the one the measured controls give and the drawing does not jump. The bar on the right drops under the left one when the two do
 * not fit one row (the hint slot asks for 464 px).
 */
export function restingInsets(area: Area, content: Area): Insets {
  const rowH = 42;
  const barW = 537;
  const oneRow = area.width >= barW + 464 + 3 * CONTROL_GAP;
  const slot: Box = oneRow ? { x: barW + 2 * CONTROL_GAP, y: CONTROL_GAP, w: area.width - barW - 3 * CONTROL_GAP, h: rowH } : { x: CONTROL_GAP, y: rowH + 2 * CONTROL_GAP, w: area.width - 2 * CONTROL_GAP, h: rowH };
  const stack: Box = { x: area.width - 50, y: area.height - 127, w: rowH, h: 119 };
  const keys: Box = { x: CONTROL_GAP, y: area.height - 50, w: 556, h: rowH };
  return insetsOf([{ x: CONTROL_GAP, y: CONTROL_GAP, w: barW, h: rowH }, slot, stack, keys], area, content, FIT_FLOOR);
}

/** The smallest family title as DRAWN, in map units (a box drawn bigger carries its text with it); `nominal` when no family is drawn. */
export function titleUnitsOf(nodes: readonly { readonly box: string; readonly scale?: number | undefined }[], nominal: number): number {
  const sizes = nodes.filter((node) => node.box === 'hub').map((node) => nominal * (node.scale ?? 1));
  return sizes.length === 0 ? nominal : Math.min(...sizes);
}
