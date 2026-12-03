/**
 * Bond lines end clear of a condensed label and its subscript (step 8.7c B). RDKit leaves 3.2 SVG units between a bond and the labels of
 * its atoms, except at the offset line of a double bond, which can run into the "2" of "CH2". Only such a line is shortened, and the other
 * lines of that bond end level with it, so a double bond stays two equal lines. Pure; reads only RDKit's own class names; a drawing with
 * no line too close comes back as it was.
 */

/** Air between a bond line and a glyph, SVG units (the air the curved arrows keep). */
export const SUBSCRIPT_GAP = 3;
/** The step a line is walked in, SVG units; a line longer than `MAX_STEPS` steps is left alone. */
const STEP = 0.1;
const MAX_STEPS = 5_000;

type Point = readonly [number, number];
interface Box {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
}

const PATH = /<path\s[^>]*>/g;
const STRAIGHT = /(\sd=')M (-?[\d.]+),(-?[\d.]+) L (-?[\d.]+),(-?[\d.]+)(')/;
const classOf = (tag: string): string => /\sclass='([^']*)'/.exec(tag)?.[1] ?? '';

function glyphsOf(tags: readonly string[], atoms: ReadonlySet<string>): ReadonlyMap<string, Box[]> {
  const found = new Map<string, Box[]>();
  for (const tag of tags) {
    const atom = /^atom-(\d+)$/.exec(classOf(tag))?.[1];
    if (atom === undefined || !atoms.has(atom)) continue;
    const numbers = (/\sd='([^']*)'/.exec(tag)?.[1] ?? '').match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
    const xs = numbers.filter((_, i) => i % 2 === 0);
    const ys = numbers.filter((_, i) => i % 2 === 1);
    if (ys.length === 0) continue;
    found.set(atom, [...(found.get(atom) ?? []), { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }]);
  }
  return found;
}

const distance = (p: Point, boxes: readonly Box[]): number => Math.min(...boxes.map((b) => Math.hypot(Math.max(b.x0 - p[0], p[0] - b.x1, 0), Math.max(b.y0 - p[1], p[1] - b.y1, 0))));

/** How far along the line from `from` it is last too close to a glyph; undefined when it never is, or when nothing of it would be left. */
function lastClose(from: Point, to: Point, boxes: readonly Box[]): number | undefined {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const steps = Math.ceil(length / STEP);
  if (length === 0 || steps > MAX_STEPS) return undefined;
  let last: number | undefined;
  for (let k = 0; k <= steps; k += 1) {
    const s = (length * k) / steps;
    if (distance([from[0] + ((to[0] - from[0]) * s) / length, from[1] + ((to[1] - from[1]) * s) / length], boxes) < SUBSCRIPT_GAP) last = s;
  }
  return last === undefined || last + STEP >= length ? undefined : last + STEP;
}

interface Line {
  readonly at: number;
  readonly ends: [Point, Point];
}

/** Moves the ends of one bond's lines that lie at one atom, so that none is too close and all end level. */
function clearEnd(lines: readonly Line[], boxes: readonly Box[]): void {
  const first = boxes[0] as Box;
  const centre: Point = [(first.x0 + first.x1) / 2, (first.y0 + first.y1) / 2];
  const far = (p: Point): number => Math.hypot(p[0] - centre[0], p[1] - centre[1]);
  const sides = lines.map((line) => ({ line, near: far(line.ends[0]) <= far(line.ends[1]) ? 0 : 1 }));
  const base = sides[0];
  if (base === undefined) return;
  const origin = base.line.ends[base.near] as Point;
  const other = base.line.ends[1 - base.near] as Point;
  const length = Math.hypot(other[0] - origin[0], other[1] - origin[1]) || 1;
  const u: Point = [(other[0] - origin[0]) / length, (other[1] - origin[1]) / length];
  const along = (p: Point): number => (p[0] - origin[0]) * u[0] + (p[1] - origin[1]) * u[1];
  // the furthest place along the bond where any line is still too close
  let level: number | undefined;
  for (const { line, near } of sides) {
    const from = line.ends[near] as Point;
    const to = line.ends[1 - near] as Point;
    const close = lastClose(from, to, boxes);
    if (close === undefined) continue;
    const step = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const reached = along([from[0] + ((to[0] - from[0]) * close) / step, from[1] + ((to[1] - from[1]) * close) / step]);
    level = level === undefined ? reached : Math.max(level, reached);
  }
  if (level === undefined) return;
  for (const { line, near } of sides) {
    const from = line.ends[near] as Point;
    const to = line.ends[1 - near] as Point;
    const run = along(to) - along(from);
    const t = run === 0 ? 0 : (level - along(from)) / run;
    if (t > 0 && t < 1) line.ends[near] = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
  }
}

/** `atomLabels` are the labels the drawing was made with: only the atoms whose label has a subscript are looked at. */
export function clearOfSubscripts(svg: string, atomLabels: Readonly<Record<number, string>>): string {
  const atoms = new Set(Object.entries(atomLabels).flatMap(([index, label]) => (label.includes('<sub>') ? [index] : [])));
  if (atoms.size === 0) return svg;
  const tags = svg.match(PATH) ?? [];
  const glyphs = glyphsOf(tags, atoms);
  const lines = new Map<number, Line>();
  const bonds = new Map<string, Line[]>();
  tags.forEach((tag, at) => {
    const cls = classOf(tag);
    const found = STRAIGHT.exec(tag);
    if (!cls.startsWith('bond-') || found === null) return; // a wedge or a hash is a filled shape, not a line
    const line: Line = { at, ends: [[Number(found[2]), Number(found[3])], [Number(found[4]), Number(found[5])]] };
    lines.set(at, line);
    bonds.set(cls, [...(bonds.get(cls) ?? []), line]);
  });
  for (const [cls, own] of bonds) {
    for (const word of cls.split(' ').slice(1)) {
      const boxes = glyphs.get(word.slice('atom-'.length));
      if (boxes !== undefined) clearEnd(own, boxes);
    }
  }
  const n = (value: number): string => value.toFixed(1);
  let at = -1;
  return svg.replace(PATH, (tag) => {
    at += 1;
    const line = lines.get(at);
    if (line === undefined) return tag;
    const [[x1, y1], [x2, y2]] = line.ends;
    return tag.replace(STRAIGHT, (whole, open: string, a: string, b: string, c: string, d: string, close: string) =>
      Number(a) === x1 && Number(b) === y1 && Number(c) === x2 && Number(d) === y2 ? whole : `${open}M ${n(x1)},${n(y1)} L ${n(x2)},${n(y2)}${close}`,
    );
  });
}
