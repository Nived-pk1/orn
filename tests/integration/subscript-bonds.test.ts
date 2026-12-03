/**
 * Step 8.7c B on REAL RDKit: a bond line ends clear of a label and of its subscripts. For every label with a subscript, no line of a bond
 * of that atom comes within the standard gap of any of its glyphs (RDKit itself leaves 3.2 units everywhere but at the offset line of a
 * double bond), and the two lines of the double bond stay parallel and equal.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { createRdkitToolkit, loadRdkit, type StructureToolkit } from '@/chem';
import type { StructureRep } from '@/core/schema';
import { SIZE_RULES } from '@/render/equation';
import demo from '../../data/seed/demo.orn.json';
import { AWKWARD } from '../e2e/awkward-set';

const GAP_UNITS = 3;
const STANDARDS = [SIZE_RULES.family.standard, SIZE_RULES.equation.standard, SIZE_RULES.hero.standard, SIZE_RULES.mechanism.standard];
type Point = readonly [number, number];
type Line = readonly [Point, Point];

let toolkit: StructureToolkit;
beforeAll(async () => {
  const shared = await loadRdkit();
  toolkit = createRdkitToolkit({ load: async () => shared });
  await toolkit.ready();
}, 60_000);

const numbers = (d: string): Point[] => {
  const n = d.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  return Array.from({ length: Math.floor(n.length / 2) }, (_, i): Point => [n[2 * i] as number, n[2 * i + 1] as number]);
};
const pathsOf = (svg: string) => (svg.match(/<path\s[^>]*>/g) ?? []).map((tag) => ({ cls: /class=['"]([^'"]*)['"]/.exec(tag)?.[1] ?? '', d: /\sd=['"]([^'"]*)['"]/.exec(tag)?.[1] ?? '' }));

/** Every bond line that comes within the gap of a glyph of its own atom's subscripted label, as "bond atom distance". */
function intrusions(svg: string): string[] {
  const paths = pathsOf(svg);
  const labels = new Map<string, { x0: number; x1: number; y0: number; y1: number }[]>();
  for (const { cls, d } of paths) {
    const atom = /^atom-(\d+)$/.exec(cls)?.[1];
    if (atom === undefined) continue;
    const xs = numbers(d).map((p) => p[0]);
    const ys = numbers(d).map((p) => p[1]);
    labels.set(atom, [...(labels.get(atom) ?? []), { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }]);
  }
  // a subscript hangs lower than the letters
  const subscripted = [...labels].filter(([, glyphs]) => Math.max(...glyphs.map((g) => g.y1)) - Math.min(...glyphs.map((g) => g.y1)) > 2);
  const out: string[] = [];
  for (const [atom, glyphs] of subscripted) {
    for (const { cls, d } of paths) {
      if (!cls.startsWith('bond-') || /z/i.test(d) || !cls.split(' ').includes(`atom-${atom}`)) continue;
      const points = numbers(d);
      let least = Infinity;
      for (let i = 0; i + 1 < points.length; i += 1) {
        const [a, b] = [points[i] as Point, points[i + 1] as Point];
        for (let k = 0; k <= 400; k += 1) {
          const x = a[0] + ((b[0] - a[0]) * k) / 400;
          const y = a[1] + ((b[1] - a[1]) * k) / 400;
          for (const g of glyphs) least = Math.min(least, Math.hypot(Math.max(g.x0 - x, x - g.x1, 0), Math.max(g.y0 - y, y - g.y1, 0)));
        }
      }
      if (least < GAP_UNITS - 0.11) out.push(`${cls.split(' ')[0]} atom-${atom} ${least.toFixed(1)}`);
    }
  }
  return out;
}

async function svgOf(structure: StructureRep, mode: 'skeletal' | 'condensed', bondPx: number, atomPositions = false): Promise<string | undefined> {
  const out = await toolkit.depict(structure, { width: 120, height: 80, showAtomMaps: false, mode, fixedScale: true, bondPx, atomPositions });
  return out.ok ? out.depiction.svg : undefined;
}

describe('bond lines end clear of subscripted labels (real RDKit)', () => {
  for (const value of ['C=C', 'C=CC', 'C=CCC']) {
    it(`${value}: at every standard, in Condensed and as drawn in Skeletal`, async () => {
      for (const bondPx of STANDARDS) {
        for (const mode of ['condensed', 'skeletal'] as const) {
          const svg = await svgOf({ format: 'smiles', value }, mode, bondPx);
          expect(svg).toBeDefined();
          expect(intrusions(svg as string), `${mode} ${bondPx}`).toEqual([]);
        }
      }
    });
  }
  it('ethene: the two lines of the double bond are equal and parallel', async () => {
    for (const bondPx of STANDARDS) {
      const lines = pathsOf((await svgOf({ format: 'smiles', value: 'C=C' }, 'condensed', bondPx)) as string)
        .filter((p) => p.cls.startsWith('bond-'))
        .map((p) => numbers(p.d) as unknown as Line);
      expect(lines).toHaveLength(2);
      const run = ([a, b]: Line): Point => [b[0] - a[0], b[1] - a[1]];
      const [one, two] = lines.map(run) as [Point, Point];
      expect(Math.hypot(...one)).toBeCloseTo(Math.hypot(...two), 0);
      expect(Math.abs(one[0] * two[1] - one[1] * two[0]) / (Math.hypot(...one) * Math.hypot(...two))).toBeLessThan(0.01);
    }
  });
  it('the awkward set and every demo substance, and ethene with atom positions (a mechanism step)', async () => {
    const structures: StructureRep[] = [
      ...AWKWARD.flatMap((one) => (one.smiles === undefined ? [] : [{ format: 'smiles' as const, value: one.smiles }])),
      ...(demo as unknown as { records: { species: { structure?: StructureRep }[] } }).records.species.flatMap((s) => (s.structure === undefined ? [] : [s.structure])),
    ];
    const bad: string[] = [];
    for (const structure of structures) {
      const svg = await svgOf(structure, 'condensed', SIZE_RULES.family.standard);
      if (svg !== undefined) bad.push(...intrusions(svg).map((one) => `${structure.value}: ${one}`));
    }
    expect(bad).toEqual([]);
    const step = await svgOf({ format: 'smiles', value: '[CH2:1]=[CH2:2]' }, 'condensed', SIZE_RULES.mechanism.standard, true);
    expect(step).toBeDefined();
    expect(intrusions(step as string)).toEqual([]);
  }, 60_000);
});
