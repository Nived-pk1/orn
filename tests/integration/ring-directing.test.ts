/**
 * Step 9.13: the ring rules over the REAL rule table (`data/rules/eas-directing.json`) and the real structure engine, through the same
 * labelled-code asks the app makes. One compound for every row of the table, then agreement, the strongest activator, the crowded position,
 * and every "not sure".
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { createRdkitToolkit, loadRdkit } from '@/chem';
import { createChemChecks } from '@/chem/checks';
import { DirectingAppliesSchema, directingNeeds, DirectingRulesSchema, directRing, smilesGraph, type DirectingAnswer } from '@/core/ring-directing';
import { createFactsTable } from '@/workers/chem/applicability-table';

const rules = DirectingRulesSchema.parse(JSON.parse(readFileSync(join(process.cwd(), 'data/rules/eas-directing.json'), 'utf8')));
const LOOSE = DirectingAppliesSchema.parse(JSON.parse(readFileSync(join(process.cwd(), 'data/rules/eas-directing.applies.json'), 'utf8'))).ringCarbonRows;
const toolkit = createRdkitToolkit({ load: loadRdkit });
const checks = createChemChecks(toolkit);
const table = createFactsTable({ parse: (structure) => toolkit.parse(structure), matches: async (probes) => ({ ok: true, value: await checks.matches(probes) }) });

async function ask(smiles: string): Promise<DirectingAnswer> {
  const parsed = await toolkit.parse({ format: 'smiles', value: smiles });
  if (!parsed.ok || parsed.facts.canonicalSmiles === undefined) throw new Error(`not a structure: ${smiles}`);
  const code = parsed.facts.canonicalSmiles;
  const graph = smilesGraph(code);
  if (graph === undefined) return directRing(rules, 'x', graph, () => undefined, LOOSE);
  const needs = directingNeeds(rules, 'x', code, graph, LOOSE);
  const facts = needs.species.length === 0 ? undefined : await table(needs);
  return directRing(rules, 'x', graph, (smarts, id) => facts?.data.matches[smarts]?.[id], LOOSE);
}

/** Positions counted from the answer's own numbering, with the rows used. */
const short = (a: DirectingAnswer) =>
  a.kind === 'positions' ? { positions: a.positions, crowded: a.crowded, rows: [...new Set(a.groups.flatMap((g) => g.rules.map((r) => r.id)))].sort() } : a.kind === 'not_sure' ? a.reason : 'none';

beforeAll(async () => {
  await toolkit.ready();
}, 60_000);

describe('one group: every row of the table', () => {
  const orthoPara = [2, 4, 6];
  const meta = [3, 5];
  const each: readonly (readonly [string, string, readonly number[]])[] = [
    ['eas-o-minus', '[O-]c1ccccc1', orthoPara],
    ['eas-nr2', 'CN(C)c1ccccc1', orthoPara],
    ['eas-nh2', 'Nc1ccccc1', orthoPara],
    ['eas-nhr', 'CNc1ccccc1', orthoPara],
    ['eas-oh', 'Oc1ccccc1', orthoPara],
    ['eas-or', 'COc1ccccc1', orthoPara],
    ['eas-nhcor', 'CC(=O)Nc1ccccc1', orthoPara],
    ['eas-ocor', 'CC(=O)Oc1ccccc1', orthoPara],
    ['eas-alkyl', 'CCc1ccccc1', orthoPara],
    ['eas-halogen', 'Clc1ccccc1', orthoPara],
    ['eas-nr3', 'C[N+](C)(C)c1ccccc1', meta],
    ['eas-nh3', '[NH3+]c1ccccc1', meta],
    ['eas-no2', 'O=[N+]([O-])c1ccccc1', meta],
    ['eas-cx3', 'FC(F)(F)c1ccccc1', meta],
    ['eas-so3h', 'OS(=O)(=O)c1ccccc1', meta],
    ['eas-cn', 'N#Cc1ccccc1', meta],
    ['eas-cho', 'O=Cc1ccccc1', meta],
    ['eas-cor', 'CC(=O)c1ccccc1', meta],
    ['eas-cocl', 'O=C(Cl)c1ccccc1', meta],
    ['eas-cooh', 'O=C(O)c1ccccc1', meta],
    ['eas-coor', 'COC(=O)c1ccccc1', meta],
    ['eas-conh2', 'NC(=O)c1ccccc1', meta],
  ];
  it.each(each)('%s', async (row, smiles, positions) => {
    expect(short(await ask(smiles))).toEqual({ positions, crowded: [], rows: [row] });
  });

  it('every row but aryl is in the list above; aryl is biphenyl, two rings alike', async () => {
    expect(each.map(([row]) => row).concat('eas-aryl').sort()).toEqual(rules.rules.map((r) => r.id).sort());
    const answer = await ask('c1ccc(-c2ccccc2)cc1');
    expect(short(answer)).toEqual({ positions: [2, 4, 6], crowded: [], rows: ['eas-aryl'] });
    expect(answer.kind === 'positions' && answer.rings).toBe(2);
  });
});

describe('two groups', () => {
  it('agree: those positions', async () => {
    expect(short(await ask('O=[N+]([O-])c1cccc([N+](=O)[O-])c1'))).toEqual({ positions: [5], crowded: [], rows: ['eas-no2'] });
  });

  it('disagree: the strongest activator wins, and the position between meta groups is crowded', async () => {
    expect(short(await ask('Cc1cccc([N+](=O)[O-])c1'))).toEqual({ positions: [4, 6], crowded: [2], rows: ['eas-alkyl', 'eas-no2'] });
    // OH (rank 80) against NH2 (rank 90), para: position 1 is the carbon with NH2, so beside it are 2 and 6
    expect(short(await ask('Nc1ccc(O)cc1'))).toEqual({ positions: [2, 6], crowded: [], rows: ['eas-nh2', 'eas-oh'] });
  });

  it('two identical groups para: the four free positions are alike', async () => {
    expect(short(await ask('Cc1ccc(C)cc1'))).toEqual({ positions: [2, 3, 5, 6], crowded: [], rows: ['eas-alkyl'] });
    expect(short(await ask('Clc1ccc(Cl)cc1'))).toEqual({ positions: [2, 3, 5, 6], crowded: [], rows: ['eas-halogen'] });
  });

  it.each(['CCc1ccc(C)cc1', 'CC(C)(C)c1ccc(C)cc1', 'CC(C)c1ccc(CCC)cc1', 'Clc1ccc(Br)cc1'])('two different groups of one row are not alike: %s', async (smiles) => {
    expect(short(await ask(smiles))).not.toEqual(expect.objectContaining({ positions: [2, 3, 5, 6] }));
  });

  it('two rings with different groups of one row are not called alike', async () => {
    expect(short(await ask('CC(C)(Cc1ccccc1)c1ccccc1'))).toBe('rings_differ');
  });

  it.each(['[O-]C(=O)c1ccccc1', 'CSC(=O)c1ccccc1', 'O=C(Br)c1ccccc1'])('the ring carbon never counts as the carbon of a ketone: %s', async (smiles) => {
    expect(short(await ask(smiles))).toBe('group_not_in_table');
  });
});

describe('not sure, never a guess', () => {
  it.each([
    ['neighbours of one row', 'Cc1ccccc1C', 'no_tie_breaker'],
    ['two deactivating groups that disagree', 'O=C(O)c1ccc([N+](=O)[O-])cc1', 'no_tie_breaker'],
    ['a halogen against a meta director', 'O=[N+]([O-])c1cccc(Cl)c1', 'no_tie_breaker'],
    ['a group that is not in the table', 'C[Si](C)(C)c1ccccc1', 'group_not_in_table'],
    ['CH2Cl is not an alkyl row', 'ClCc1ccccc1', 'group_not_in_table'],
    ['a fused ring', 'c1ccc2ccccc2c1', 'aromatic_not_benzene'],
    ['a ring with nitrogen', 'c1ccncc1', 'aromatic_not_benzene'],
    ['two different rings', 'O=C(Oc1ccccc1)c1ccccc1', 'rings_differ'],
  ])('%s', async (_name, smiles, reason) => {
    expect(short(await ask(smiles))).toBe(reason);
  });

  it('a ring with no group, or no ring, has nothing to say', async () => {
    expect(short(await ask('c1ccccc1'))).toBe('none');
    expect(short(await ask('CCO'))).toBe('none');
  });

  it('a question the engine did not answer is not sure', () => {
    expect(directRing(rules, 'x', smilesGraph('Cc1ccccc1'), () => undefined, LOOSE)).toEqual({ kind: 'not_sure', reason: 'not_checked' });
  });
});
