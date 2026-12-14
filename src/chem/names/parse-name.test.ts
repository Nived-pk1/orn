/**
 * Feature T1 (name reader): a systematic name read into candidate structures. Textbook compounds only. The reading is compared as RDKit's canonical
 * SMILES, so the way the text is written does not matter. A name that cannot be read, or that reads two ways, is refused with the word it stopped at.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { createRdkitToolkit, loadRdkit } from '@/chem';
import { parseName } from './parse-name';

const toolkit = createRdkitToolkit({ load: loadRdkit });
const canon = async (smiles: string): Promise<string> => {
  const done = await toolkit.parse({ format: 'smiles', value: smiles });
  if (!done.ok || done.facts.canonicalSmiles === undefined) throw new Error(`not a structure: ${smiles}`);
  return done.facts.canonicalSmiles;
};
/** The set of distinct structures the name reads as (canonical); [] when it reads as none. */
const readings = async (name: string): Promise<string[]> => {
  const done = parseName(name);
  return done.ok ? [...new Set(await Promise.all(done.smiles.map(canon)))].sort() : [];
};
const expectRead = async (name: string, smiles: string): Promise<void> => expect(await readings(name), name).toEqual([await canon(smiles)]);

let warm = false;
beforeAll(async () => {
  warm = (await canon('C')) !== '';
}, 60_000);

describe('chains, rings and the groups on them', () => {
  const table: readonly (readonly [string, string])[] = [
    ['Methane', 'C'], ['Ethane', 'CC'], ['Butane', 'CCCC'], ['Cyclohexane', 'C1CCCCC1'], ['Cyclohexene', 'C1=CCCCC1'],
    ['Propan-2-ol', 'CC(C)O'], ['Ethanol', 'CCO'], ['Methanol', 'CO'], ['2-Methylpropan-2-ol', 'CC(C)(C)O'], ['Propane-1,2,3-triol', 'OCC(O)CO'], ['Ethane-1,2-diol', 'OCCO'],
    ['Butan-2-one', 'CCC(C)=O'], ['Propanone', 'CC(C)=O'], ['Pentane-2,4-dione', 'CC(=O)CC(C)=O'], ['Ethanal', 'CC=O'], ['Methanal', 'C=O'],
    ['Ethanoic acid', 'CC(O)=O'], ['Butanedioic acid', 'OC(=O)CCC(O)=O'], ['Propanenitrile', 'CCC#N'], ['Ethanamide', 'CC(N)=O'], ['N-Methylethanamide', 'CC(=O)NC'],
    ['Ethanamine', 'CCN'], ['Propan-1-amine', 'CCCN'], ['N-Methylethanamine', 'CCNC'], ['N,N-Dimethylethanamine', 'CCN(C)C'], ['Ethanoyl chloride', 'CC(Cl)=O'], ['Ethanoic anhydride', 'CC(=O)OC(C)=O'],
    ['But-1-ene', 'C=CCC'], ['But-2-ene', 'CC=CC'], ['Buta-1,3-diene', 'C=CC=C'], ['Propyne', 'CC#C'], ['But-1-yne', 'C#CCC'], ['Ethene', 'C=C'], ['Pent-1-en-3-yne', 'C=CC#CC'],
    ['Chloroethane', 'CCCl'], ['1,2-Dibromoethane', 'BrCCBr'], ['2-Chloro-2-methylpropane', 'CC(C)(C)Cl'], ['1,1,2,2-Tetrachloroethane', 'ClC(Cl)C(Cl)Cl'], ['Trichloromethane', 'ClC(Cl)Cl'],
    ['Nitromethane', 'C[N+](=O)[O-]'], ['Methoxyethane', 'CCOC'], ['Ethoxyethane', 'CCOCC'], ['2-Methylbutane', 'CCC(C)C'], ['3-Ethyl-2-methylpentane', 'CCC(CC)C(C)C'],
    ['2-(1-Methylethyl)pentane', 'CCCC(C)C(C)C'], ['(1-Methylethyl)benzene', 'CC(C)c1ccccc1'], ['2-Chloro-3-methylbutan-1-ol', 'OCC(Cl)C(C)C'], ['Methyl ethanoate', 'COC(C)=O'], ['Ethyl ethanoate', 'CCOC(C)=O'],
    ['Methyl 2-methylpropanoate', 'COC(=O)C(C)C'], ['Cyclohexanol', 'OC1CCCCC1'], ['Cyclohexanone', 'O=C1CCCCC1'], ['1-Chloro-2-methylcyclohexane', 'ClC1CCCCC1C'],
  ];
  it.each(table)('%s', async (name, smiles) => expectRead(name, smiles));
});

describe('the benzene family', () => {
  const table: readonly (readonly [string, string])[] = [
    ['Benzene', 'c1ccccc1'], ['Chlorobenzene', 'Clc1ccccc1'], ['Nitrobenzene', 'O=[N+]([O-])c1ccccc1'], ['1,3-Dichlorobenzene', 'Clc1cccc(Cl)c1'], ['Ethylbenzene', 'CCc1ccccc1'],
    ['Toluene', 'Cc1ccccc1'], ['4-Nitrotoluene', 'Cc1ccc(cc1)[N+](=O)[O-]'], ['Phenol', 'Oc1ccccc1'], ['2-Nitrophenol', 'Oc1ccccc1[N+](=O)[O-]'], ['Aniline', 'Nc1ccccc1'], ['N,N-Dimethylaniline', 'CN(C)c1ccccc1'],
    ['Benzoic acid', 'OC(=O)c1ccccc1'], ['Benzaldehyde', 'O=Cc1ccccc1'], ['Acetophenone', 'CC(=O)c1ccccc1'], ['Styrene', 'C=Cc1ccccc1'], ['Anisole', 'COc1ccccc1'], ['4-Bromoanisole', 'COc1ccc(Br)cc1'],
    ['Methyl benzoate', 'COC(=O)c1ccccc1'], ['Benzoyl chloride', 'ClC(=O)c1ccccc1'], ['Benzonitrile', 'N#Cc1ccccc1'], ['Benzamide', 'NC(=O)c1ccccc1'], ['2-Phenylpropane', 'CC(C)c1ccccc1'], ['(4-Nitrophenyl)ethane', 'CCc1ccc(cc1)[N+](=O)[O-]'],
  ];
  it.each(table)('%s', async (name, smiles) => expectRead(name, smiles));
});

describe('the older, radicofunctional names', () => {
  const table: readonly (readonly [string, string])[] = [
    ['Ethyl chloride', 'CCCl'], ['Methyl iodide', 'CI'], ['Diethyl ether', 'CCOCC'], ['Ethyl methyl ether', 'CCOC'], ['Methyl ethyl ketone', 'CCC(C)=O'], ['tert-Butyl chloride', 'CC(C)(C)Cl'], ['Isopropyl bromide', 'CC(C)Br'],
  ];
  it.each(table)('%s', async (name, smiles) => expectRead(name, smiles));
});

describe('never guessed', () => {
  it('a missing locant that matters: two structures, so the reader refuses', async () => {
    expect(warm).toBe(true);
    for (const name of ['Propanol', 'Butene', 'Chloropropane', 'Dichloroethane', 'Pentanone', 'Methylbutane']) expect((await readings(name)).length, name).toBeGreaterThan(1);
  });
  it('a missing locant that does not matter is not a problem', async () => {
    for (const name of ['Chloroethane', 'Propanone', 'Butanone', 'Methylbenzene', 'Chlorocyclohexane']) expect((await readings(name)).length, name).toBe(1);
  });
  it('an unknown word is named, and a stereo word is not read', () => {
    const unknown = parseName('Foobarane');
    expect(unknown.ok).toBe(false);
    expect(unknown.ok ? '' : unknown.problems.join(' ')).toContain('foobarane');
    for (const name of ['(R)-Butan-2-ol', 'trans-But-2-ene', '(E)-But-2-ene', 'Sodium chloride', '', '   ']) expect(parseName(name).ok, name).toBe(false);
  });
  it('a name whose groups do not fit has no reading', () => {
    for (const name of ['2,2,2-Trimethylmethane', '3-Chloroethane', '1,1-Dimethylbenzene', 'Ethan-3-ol', 'Propane-2,2,2-triol']) {
      const done = parseName(name);
      expect(done.ok ? done.smiles : [], name).toEqual([]);
    }
  });
});
