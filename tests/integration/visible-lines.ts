/**
 * The test's own reader (step 8.5h C2): how much line of each bond between two atom labels is drawn. The length is measured along the
 * line from one label's centre to the other's: for a stroked bond the shortest of its lines (both lines of a double bond must show), for
 * a wedge or a hash the whole shape.
 */
type Point = readonly [number, number];
export interface VisibleLine {
  readonly bond: string;
  /** Length of line shown, in SVG units. */
  readonly units: number;
}

const numbers = (d: string): Point[] => {
  const n = d.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  return Array.from({ length: Math.floor(n.length / 2) }, (_, i): Point => [n[2 * i] as number, n[2 * i + 1] as number]);
};

export function visibleLines(svg: string): VisibleLine[] {
  const labels = new Map<string, Point[]>();
  const bonds = new Map<string, { ends: [string, string]; paths: { points: Point[]; filled: boolean }[] }>();
  for (const tag of svg.match(/<path\s[^>]*>/g) ?? []) {
    const cls = /class=['"]([^'"]*)['"]/.exec(tag)?.[1] ?? '';
    const d = /\sd=['"]([^'"]*)['"]/.exec(tag)?.[1] ?? '';
    const atom = /^atom-(\d+)$/.exec(cls)?.[1];
    if (atom !== undefined) labels.set(atom, [...(labels.get(atom) ?? []), ...numbers(d)]);
    const found = /^bond-(\d+) atom-(\d+) atom-(\d+)/.exec(cls);
    if (found === null) continue;
    const bond = bonds.get(found[1] as string) ?? { ends: [found[2] as string, found[3] as string], paths: [] };
    bond.paths.push({ points: numbers(d), filled: /z/i.test(d) });
    bonds.set(found[1] as string, bond);
  }
  const centre = (points: readonly Point[]): Point => {
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  };
  const out: VisibleLine[] = [];
  for (const [index, bond] of bonds) {
    const [one, other] = bond.ends.map((end) => labels.get(end));
    if (one === undefined || other === undefined) continue; // not between two labels
    const from = centre(one);
    const to = centre(other);
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    const u: Point = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
    const along = (p: Point): number => (p[0] - from[0]) * u[0] + (p[1] - from[1]) * u[1];
    const aside = (p: Point): number => (p[1] - from[1]) * u[0] - (p[0] - from[0]) * u[1];
    const extent = (points: readonly Point[]): number => Math.max(...points.map(along)) - Math.min(...points.map(along));
    const everything = bond.paths.flatMap((path) => path.points);
    const strokes = bond.paths.filter((path) => !path.filled && path.points.length >= 2);
    const lengthwise = strokes.filter((path) => {
      const [a, b] = [path.points[0] as Point, path.points[path.points.length - 1] as Point];
      return Math.abs(along(b) - along(a)) > Math.abs(aside(b) - aside(a));
    });
    if (lengthwise.length < strokes.length || strokes.length === 0) {
      out.push({ bond: index, units: extent(everything) }); // a wedge or a hash
      continue;
    }
    const lines = new Map<number, Point[]>();
    for (const path of lengthwise) {
      const offset = aside(path.points[0] as Point);
      const key = [...lines.keys()].find((k) => Math.abs(k - offset) < 3) ?? offset;
      lines.set(key, [...(lines.get(key) ?? []), ...path.points]);
    }
    out.push({ bond: index, units: Math.min(...[...lines.values()].map(extent)) });
  }
  return out;
}
