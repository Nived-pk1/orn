/** The name reader (T1): a structure that equals a stored compound's is that compound (review of 15 Dec, F10). Ports are fakes; nothing here knows RDKit. */
import { describe, expect, it } from 'vitest';
import { species } from '@/test-support/graph-state';
import { stateOf } from '@/test-support/graph-state';
import { readCompound, type NameReaderPorts } from './read-compound';

const ethanol = { ...species('ethanol', 'Ethanol'), structure: { format: 'smiles', value: 'OCC' } } as never;
const twinA = { ...species('twin-a', 'Twin A'), structure: { format: 'smiles', value: 'C(C)Cl' } } as never;
const twinB = { ...species('twin-b', 'Twin B'), structure: { format: 'smiles', value: 'ClCC' } } as never;
const state = stateOf(ethanol, twinA, twinB);
const canon: Readonly<Record<string, string>> = { CCO: 'CCO', OCC: 'CCO', 'CC(O)': 'CCO', CCCl: 'CCCl', 'C(C)Cl': 'CCCl', ClCC: 'CCCl', CCC: 'CCC' };
const ports = (stored?: NameReaderPorts['stored']): NameReaderPorts => ({ canonical: async (smiles) => (canon[smiles] === undefined ? { ok: false, error: 'no' } : { ok: true, smiles: canon[smiles] as string }), ...(stored === undefined ? {} : { stored }) });
const byCode = (code: string) => ({ CCO: ['spc_ethanol'], CCCl: ['spc_twin-a', 'spc_twin-b'] })[code as 'CCO'] ?? [];

describe('readCompound: a structure that is a stored compound', () => {
  it('a structure code that equals a stored compound is that compound, as if its name had been typed', async () => {
    const read = await readCompound('CCO', state, ports(async (code) => byCode(code)));
    expect(read).toMatchObject({ ok: true, source: 'data', recordId: 'spc_ethanol' });
  });
  it('the compound is the stored one, not a typed copy: its own structure comes back', async () => {
    const read = await readCompound('CCO', state, ports(async (code) => byCode(code)));
    expect(read.ok && read.structure).toEqual({ format: 'smiles', value: 'OCC' });
  });
  it('a structure that is no stored compound stays a typed structure', async () => {
    expect(await readCompound('CCC', state, ports(async (code) => byCode(code)))).toMatchObject({ ok: true, source: 'smiles' });
  });
  it('without the lookup (the engine is not there) it stays typed, as before', async () => {
    expect(await readCompound('CCO', state, ports())).toMatchObject({ ok: true, source: 'smiles' });
  });
  it('a stored id the data no longer holds is ignored', async () => {
    expect(await readCompound('CCO', state, ports(async () => ['spc_gone']))).toMatchObject({ ok: true, source: 'smiles' });
  });
  it('two stored compounds with the structure are not guessed between: a refusal in words', async () => {
    const read = await readCompound('CCCl', state, ports(async (code) => byCode(code)));
    expect(read.ok).toBe(false);
    expect(!read.ok && read.problems.join(' ')).toContain('more than one compound in the data');
  });
  it('a lookup that fails leaves the structure typed, never a blank', async () => {
    expect(await readCompound('CCO', state, ports(async () => { throw new Error('down'); }))).toMatchObject({ ok: true, source: 'smiles' });
  });
});
