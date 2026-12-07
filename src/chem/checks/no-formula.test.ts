/** Step 9.6: a species the written-formula rule applies to (no carbon, or a salt with one) and that has no entered formula gets the finding CHEM-010. */
import { describe, expect, it } from 'vitest';
import type { StructureFacts, StructureToolkit } from '../contracts';
import { checkOneSpecies } from './species';

type Facts = Partial<StructureFacts>;
const toolkit = (facts: Facts): StructureToolkit => ({ parse: () => Promise.resolve({ ok: true, facts: { atomMaps: [], warnings: [], ...facts } }) }) as unknown as StructureToolkit;
const structure = { format: 'smiles', value: 'x' } as const;
const ids = async (facts: Facts, over: object = {}) => (await checkOneSpecies(toolkit(facts), { id: 'spc_x', structure, ...over })).drafts.map((d) => d.ruleId);

describe('CHEM-010 no written formula', () => {
  it('no carbon and no formula: the finding', async () => {
    expect(await ids({ carbonCount: 0, formula: 'H2O4S' }, { speciesKind: 'molecule' })).toEqual(['CHEM-010']);
  });
  it('a salt with one carbon and no formula: the finding; a molecule with one carbon: none', async () => {
    expect(await ids({ carbonCount: 1, formula: 'CKN' }, { speciesKind: 'salt' })).toEqual(['CHEM-010']);
    expect(await ids({ carbonCount: 1, formula: 'CH4O' }, { speciesKind: 'molecule' })).toEqual([]);
  });
  it('with a written formula, or with more carbon, or when the carbons are unknown: none', async () => {
    expect(await ids({ carbonCount: 0, formula: 'H2O' }, { formula: 'H2O' })).toEqual([]);
    expect(await ids({ carbonCount: 2, formula: 'C2H3NaO2' }, { speciesKind: 'salt' })).toEqual([]);
    expect(await ids({ formula: 'H2O' })).toEqual([]);
  });
  it('the message says the drawing stays and no formula is made up', async () => {
    const result = await checkOneSpecies(toolkit({ carbonCount: 0 }), { id: 'spc_x', structure });
    expect(result.drafts[0]?.message).toMatch(/no written formula/i);
    expect(result.drafts[0]?.path).toBe('formula');
  });
});
