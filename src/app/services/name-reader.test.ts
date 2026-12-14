import { describe, expect, it } from 'vitest';
import { createRdkitToolkit, loadRdkit } from '@/chem';
import { documentToState } from '@/core/dataset';
import { buildDemoDocument } from '@/test-support/demo';
import { createNameReader } from './name-reader';

const toolkit = createRdkitToolkit({ load: loadRdkit });
const parsed = documentToState(buildDemoDocument());
if (!parsed.ok) throw new Error('the demo has duplicate ids');
const reader = createNameReader({ parse: (structure) => toolkit.parse(structure) });

describe('the name reader port', () => {
  it('reads a name from the data first, then a structure code, then a systematic name', async () => {
    const species = Object.values(parsed.state.records.species).find((one) => one.structure !== undefined);
    if (species === undefined) throw new Error('the demo has no drawn species');
    const fromData = await reader.read(species.names.canonical, parsed.state);
    expect(fromData).toMatchObject({ ok: true, source: 'data', recordId: species.id });
    expect(await reader.read('CCO', parsed.state)).toMatchObject({ ok: true, source: 'smiles', structure: { format: 'smiles', value: 'CCO' } });
    expect(await reader.read('2-chloropropane', parsed.state)).toMatchObject({ ok: true, source: 'name', structure: { value: 'CC(C)Cl' } });
  });

  it('refuses, naming the word, instead of guessing', async () => {
    const unknown = await reader.read('foobarane', parsed.state);
    expect(unknown.ok).toBe(false);
    expect(unknown.problems.join(' ')).toContain('foobarane');
    const missing = await reader.read('chloropropane', parsed.state);
    expect(missing.ok).toBe(false);
    expect(missing.problems.join(' ')).toContain('locant');
    expect((await reader.read('', parsed.state)).ok).toBe(false);
  });
});
