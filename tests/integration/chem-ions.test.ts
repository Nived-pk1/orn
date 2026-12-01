/**
 * Step 8.7 on real RDKit: a species made of several unbonded ions (MgBr2, ZnI2, NaOH as ions) is drawn with the ions apart, so no label ever
 * lies on another, in every structures mode. By the bonds of the molecule only, never by a name.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { createRdkitToolkit, loadRdkit, type StructureToolkit } from '@/chem';
import { STRUCTURE_MODES } from '@/chem/contracts';

let toolkit: StructureToolkit;
beforeAll(async () => {
  const shared = await loadRdkit();
  toolkit = createRdkitToolkit({ load: async () => shared });
  await toolkit.ready();
}, 60_000);

interface Box {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
}
/** The box of each labelled atom of a drawing (its glyphs together). */
function labels(svg: string): Box[] {
  const boxes = new Map<string, Box>();
  for (const m of svg.matchAll(/<path\s[^>]*?class=['"](atom-\d+)['"][^>]*?\sd=['"]([^'"]+)['"]/g)) {
    const n = (m[2] ?? '').match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
    const xs = n.filter((_, i) => i % 2 === 0);
    const ys = n.filter((_, i) => i % 2 === 1);
    const was = boxes.get(m[1] as string) ?? { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    boxes.set(m[1] as string, { x0: Math.min(was.x0, ...xs), x1: Math.max(was.x1, ...xs), y0: Math.min(was.y0, ...ys), y1: Math.max(was.y1, ...ys) });
  }
  return [...boxes.values()];
}
/** Air between two labels, in drawing units (a bond is 54): less reads as one word. */
const AIR = 6;
const touching = (a: Box, b: Box): boolean => a.x0 < b.x1 + AIR && b.x0 < a.x1 + AIR && a.y0 < b.y1 + AIR && b.y0 < a.y1 + AIR;

const SALTS = ['[Mg+2].[Br-].[Br-]', '[Zn+2].[I-].[I-]', '[Na+].[OH-]', '[K+].[K+].[O-]C(=O)C(=O)[O-]', '[Ca+2].[O-]C(=O)C.[O-]C(=O)C'];

describe('ions drawn apart (step 8.7)', () => {
  for (const mode of STRUCTURE_MODES) {
    it(`${mode}: every salt's labels keep clear of each other and are all inside the picture`, async () => {
      const problems: string[] = [];
      for (const value of SALTS) {
        const out = await toolkit.depict({ format: 'smiles', value }, { width: 120, height: 80, showAtomMaps: false, fixedScale: true, mode, bondPx: 28 });
        if (!out.ok) throw new Error(`${value}: ${out.error}`);
        const found = labels(out.depiction.svg);
        expect(found.length, `${value}: labels`).toBeGreaterThan(1);
        found.forEach((a, i) => {
          for (const b of found.slice(i + 1)) if (touching(a, b)) problems.push(`${value}: two labels touch at ${Math.round(a.x0)},${Math.round(a.y0)}`);
          if (a.x0 < 0 || a.y0 < 0 || a.x1 > out.depiction.width || a.y1 > out.depiction.height) problems.push(`${value}: a label leaves the picture`);
        });
      }
      expect(problems).toEqual([]);
    });
  }
});
