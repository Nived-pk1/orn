/** Step 9.3, design step 3: the job that asks the chem worker. A made-up engine: a "match" is the pattern's text appearing in the SMILES. */
import { describe, expect, it } from 'vitest';
import { MAX_CHECK_BATCH } from '@/chem/checks/contracts';
import type { FactNeeds } from '@/core/applicability';
import { createFactsTable, FACTS_BATCH, type FactsEngine } from './applicability-table';

const smiles = (value: string) => ({ format: 'smiles' as const, value });
const needs = (values: readonly string[], patterns: readonly string[]): FactNeeds => ({
  species: values.map((value, i) => ({ id: `spc_n${i}`, structure: smiles(value) })),
  patterns: patterns.map((smarts) => ({ smarts, speciesIds: values.map((_, i) => `spc_n${i}`) })),
});

function engine(down = false) {
  const asked = { parse: 0, probes: 0, batches: [] as number[] };
  const fake: FactsEngine = {
    parse: async (structure) => {
      asked.parse += 1;
      if (down) return { ok: false, reason: 'unavailable', error: 'down' };
      if (structure.value === '?') return { ok: false, reason: 'invalid', problem: 'unreadable', error: 'unreadable' };
      return { ok: true, facts: { carbonCount: [...structure.value].filter((c) => c === 'C').length } } as never;
    },
    matches: async (probes) => {
      if (down) return { ok: false, reason: 'unavailable', error: 'down' };
      asked.probes += probes.length;
      asked.batches.push(probes.length);
      const outcomes = probes.map((p) => (p.smarts === 'bad(' ? ({ ok: false, reason: 'invalid_smarts', error: 'cannot be read' } as const) : ({ ok: true, matches: p.structure.value.includes(p.smarts) } as const)));
      return { ok: true, value: { toolkit: { name: 'fake', version: '1' }, outcomes } };
    },
  };
  return { fake, asked };
}

describe('the facts table', () => {
  it('answers carbon counts and patterns by species ID', async () => {
    const { fake } = engine();
    const answer = await createFactsTable(fake)(needs(['CCO', 'O'], ['O', 'N']));
    expect(answer.data.carbon).toEqual({ spc_n0: 2, spc_n1: 0 });
    expect(answer.data.matches).toEqual({ N: { spc_n0: false, spc_n1: false }, O: { spc_n0: true, spc_n1: true } });
    expect(answer).toMatchObject({ problems: [], unavailable: false, unasked: 0 });
  });
  it('a pattern the engine rejects is a listed problem and has NO answers, never "no match"', async () => {
    const { fake } = engine();
    const answer = await createFactsTable(fake)(needs(['CC'], ['bad(', 'C']));
    expect(answer.problems).toEqual([{ smarts: 'bad(', message: 'cannot be read' }]);
    expect(answer.data.matches['bad(']).toBeUndefined();
    expect(answer.data.matches['C']).toEqual({ spc_n0: true });
  });
  it('a structure that cannot be read has no answer', async () => {
    const { fake } = engine();
    const answer = await createFactsTable(fake)(needs(['?'], []));
    expect(answer.data.carbon).toEqual({});
  });
  it('an engine that is down answers nothing, says so, and is not asked again and again', async () => {
    const { fake, asked } = engine(true);
    const answer = await createFactsTable(fake)(needs(['CC', 'CO', 'O'], ['C']));
    expect(answer).toMatchObject({ unavailable: true, data: { carbon: {}, matches: {} } });
    expect(asked.parse).toBe(1);
  });
  it('asks in bounded batches, and asks again only for what changed', async () => {
    const { fake, asked } = engine();
    const table = createFactsTable(fake);
    const values = Array.from({ length: 100 }, (_, i) => 'C'.repeat(i + 1));
    await table(needs(values, ['CC']));
    expect(FACTS_BATCH).toBe(MAX_CHECK_BATCH);
    expect(asked.batches).toEqual([64, 36]);
    await table(needs([...values, 'CCN'], ['CC']));
    expect(asked.parse).toBe(101);
    expect(asked.probes).toBe(101);
  });
  it('a cancelled job stops asking', async () => {
    const { fake, asked } = engine();
    const abort = new AbortController();
    abort.abort();
    await createFactsTable(fake)(needs(['CC'], ['C']), abort.signal);
    expect(asked).toMatchObject({ parse: 0, probes: 0 });
  });
});

describe('what step 9.5 asks of a structure', () => {
  it('gives the elements (not C, H or O) of the formula and the carbon of one ion of a salt', async () => {
    const answers: Record<string, { formula: string; canonicalSmiles: string; carbonCount: number }> = {
      salt: { formula: 'C4H6CaO4', canonicalSmiles: 'CC(=O)[O-].CC(=O)[O-].[Ca+2]', carbonCount: 4 },
      halide: { formula: 'CH2BrCl', canonicalSmiles: 'ClCBr', carbonCount: 1 },
      mixed: { formula: 'C3H5ClO2', canonicalSmiles: 'CC(=O)[O-].C.[Cl-]', carbonCount: 3 },
    };
    const table = createFactsTable({
      parse: async (structure) => ({ ok: true, facts: { ...(answers[structure.value] as (typeof answers)[string]), atomMaps: [], warnings: [] } }),
      matches: async () => ({ ok: true, value: { outcomes: [], toolkit: { name: 'x', version: '0' } } }),
    });
    const species = Object.keys(answers).map((value) => ({ id: value, structure: { format: 'smiles' as const, value } }));
    const { data } = await table({ species, patterns: [] });
    expect(data.elements).toEqual({ salt: 'Ca', halide: 'Br Cl', mixed: 'Cl' });
    expect(data.ionCarbon).toEqual({ salt: 2 });
  });
});
