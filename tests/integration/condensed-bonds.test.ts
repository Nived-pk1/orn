/**
 * Step 8.5h C2 on REAL RDKit: in Condensed every bond between two atom labels stays visible, at least 12 px of line (both lines of a
 * double bond, the whole wedge or hash) at the family card's standard, the smallest standard there is. Condensed bonds are
 * `CONDENSED_BOND_FACTOR` times the standard, in cards and in mechanism steps.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { createRdkitToolkit, loadRdkit, type StructureToolkit } from '@/chem';
import { CONDENSED_BOND_FACTOR, FIXED_SCALE_BOND_UNITS } from '@/chem/contracts';
import type { StructureRep } from '@/core/schema';
import { SIZE_RULES } from '@/render/equation';
import demo from '../../data/seed/demo.orn.json';
import { AWKWARD } from '../e2e/awkward-set';
import { visibleLines } from './visible-lines';

const VISIBLE_PX = 12;
let toolkit: StructureToolkit;
beforeAll(async () => {
  const shared = await loadRdkit();
  toolkit = createRdkitToolkit({ load: async () => shared });
  await toolkit.ready();
}, 60_000);

/** The visible length, in px as shown at `bondPx` per standard bond, of every bond between two labels. */
async function shown(structure: StructureRep, bondPx: number, positions = false): Promise<number[]> {
  const out = await toolkit.depict(structure, { width: 120, height: 80, showAtomMaps: false, mode: 'condensed', fixedScale: true, bondPx, atomPositions: positions });
  if (!out.ok) {
    if (out.reason === 'invalid') return []; // the demo carries one broken structure on purpose
    throw new Error(`${structure.value}: ${out.error}`);
  }
  return visibleLines(out.depiction.svg).map((line) => (line.units * bondPx) / FIXED_SCALE_BOND_UNITS);
}

const NAMED: readonly (readonly [string, string, number])[] = [
  ['but-2-ene', 'CC=CC', 3],
  ['but-1-ene', 'C=CCC', 3],
  ['(R)-2-bromobutane', 'CC[C@@H](C)Br', 4],
  ['(S)-butan-2-ol', 'CC[C@H](C)O', 4],
  ['hexane (the worst chain)', 'CCCCCC', 5],
];

describe('Condensed bonds between two labels (real RDKit, family standard)', () => {
  it('the factor is 1.8', () => expect(CONDENSED_BOND_FACTOR).toBe(1.8));
  for (const [name, smiles, bonds] of NAMED) {
    it(`${name}: every one of its ${bonds} bonds shows at least ${VISIBLE_PX} px`, async () => {
      const lengths = await shown({ format: 'smiles', value: smiles }, SIZE_RULES.family.standard);
      expect(lengths).toHaveLength(bonds);
      expect(Math.min(...lengths)).toBeGreaterThanOrEqual(VISIBLE_PX);
    });
  }
  it('a structure with no bond at all is not spread out: its condensed drawing is its skeletal one (a salt of two ions)', async () => {
    const draw = async (mode: 'condensed' | 'skeletal') => {
      const out = await toolkit.depict({ format: 'smiles', value: '[Mg+2].[Br-].[Br-]' }, { width: 120, height: 80, showAtomMaps: false, mode, fixedScale: true, bondPx: 28 });
      return out.ok ? out.depiction.svg : out.error;
    };
    expect(await draw('condensed')).toBe(await draw('skeletal'));
  });
  it('the awkward set and every demo substance', async () => {
    const structures: StructureRep[] = [
      ...AWKWARD.flatMap((one) => (one.smiles === undefined ? [] : [{ format: 'smiles' as const, value: one.smiles }])),
      ...(demo as unknown as { records: { species: { structure?: StructureRep }[] } }).records.species.flatMap((s) => (s.structure === undefined ? [] : [s.structure])),
    ];
    const short: string[] = [];
    for (const structure of structures) {
      const least = Math.min(...(await shown(structure, SIZE_RULES.family.standard)));
      if (least < VISIBLE_PX) short.push(`${least.toFixed(1)} ${structure.value}`);
    }
    expect(short).toEqual([]);
  }, 60_000);
  it('the species of every demo mechanism step with movements, at the mechanism standard with atom positions', async () => {
    type Step = { species: { structure?: StructureRep }[]; electronMovements?: unknown[] };
    type Mechanism = { variants: { steps: Step[] }[]; record?: Mechanism };
    const steps = (demo as unknown as { records: { mechanism: Mechanism[] } }).records.mechanism.flatMap((m) => (m.record ?? m).variants.flatMap((v) => v.steps)).filter((s) => (s.electronMovements ?? []).length > 0);
    expect(steps.length).toBeGreaterThanOrEqual(4);
    const lengths = (await Promise.all(steps.flatMap((s) => s.species.flatMap((x) => (x.structure === undefined ? [] : [shown(x.structure, SIZE_RULES.mechanism.standard, true)]))))).flat();
    expect(lengths.length).toBeGreaterThan(0);
    expect(Math.min(...lengths)).toBeGreaterThanOrEqual(VISIBLE_PX);
  }, 60_000);
});
