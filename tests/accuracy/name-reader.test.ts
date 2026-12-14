/**
 * Feature T1, the oracle of the name reader: every species of the demo data, and of the newest owner export in `User content/` (skipped when there
 * is none, as in CI), that has a name and a structure. The name is read; the reading must EQUAL the species' structure (the flat structure: the
 * names the reader refuses to read for their stereo words are not at issue) or the name must be REFUSED. A WRONG reading fails the step.
 * Coverage is printed per chapter. `fable-work/accuracy/cases-names.json`, when it exists, is read the same way: [{ name, smiles }].
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createRdkitToolkit, loadRdkit } from '@/chem';
import { readName, type NameReaderPorts } from '@/chem/names';
import { buildChapterIndex } from '@/core/chapters';
import { documentToState } from '@/core/dataset';
import { migrationRunner } from '@/core/migrations';
import type { CanonicalState } from '@/core/schema';
import { parseImportSource } from '@/io';
import { buildDemoDocument } from '@/test-support/demo';
import { stateOfRecords } from '@/test-support/legacy-map-kit';

const toolkit = createRdkitToolkit({ load: loadRdkit });
const ports: NameReaderPorts = {
  canonical: async (smiles) => {
    const done = await toolkit.parse({ format: 'smiles', value: smiles });
    return done.ok && done.facts.canonicalSmiles !== undefined ? { ok: true, smiles: done.facts.canonicalSmiles } : { ok: false, error: done.ok ? 'no canonical form' : 'not a structure' };
  },
};
/** The flat structure: stereo marks off, then RDKit's canonical code. */
const flat = async (smiles: string): Promise<string | undefined> => {
  const answer = await ports.canonical(smiles.replace(/[@/\\]/g, ''));
  return answer.ok ? answer.smiles : undefined;
};

interface Tally {
  read: number;
  refused: number;
  wrong: string[];
}
const empty = (): Tally => ({ read: 0, refused: 0, wrong: [] });

async function check(name: string, structure: string, tally: Tally): Promise<void> {
  const want = await flat(structure);
  if (want === undefined) return; // the data's own structure is not one RDKit reads: nothing to compare with
  const reading = await readName(name, ports);
  if (!reading.ok) tally.refused += 1;
  else if ((await flat(reading.smiles)) === want) tally.read += 1;
  else tally.wrong.push(`${name}: read as ${reading.smiles}, the data has ${structure}`);
}

async function stateOfExport(file: string): Promise<CanonicalState | undefined> {
  const parsed = await parseImportSource({ fileName: 'x.orn.json', bytes: new Blob([readFileSync(file)]) }, { runner: migrationRunner });
  return parsed.ok ? stateOfRecords(Object.values(parsed.result.records).flat()) : undefined;
}

const folder = join(process.cwd(), 'User content');
const exports = existsSync(folder) ? readdirSync(folder).filter((name) => /^ORN-export-.*\.orn\.json$/.test(name)).sort() : [];
const newest = exports.at(-1);

async function oracle(label: string, state: CanonicalState): Promise<Tally> {
  const index = buildChapterIndex(state);
  const titles = new Map(index.chapters.map((chapter) => [chapter.id, chapter.title]));
  const perChapter = new Map<string, Tally>();
  const total = empty();
  for (const species of Object.values(state.records.species)) {
    if (species.structure === undefined || species.structure.format !== 'smiles') continue;
    const chapter = index.membershipsOf({ kind: 'species', id: species.id })[0]?.chapterId;
    const tally = perChapter.get(chapter === undefined ? 'No chapter yet' : (titles.get(chapter) ?? chapter)) ?? empty();
    perChapter.set(chapter === undefined ? 'No chapter yet' : (titles.get(chapter) ?? chapter), tally);
    for (const name of new Set([species.names.canonical, ...(species.names.iupac === undefined ? [] : [species.names.iupac])])) {
      for (const one of [tally, total]) await check(name, species.structure.value, one);
    }
  }
  const lines = [...perChapter.entries()].sort().map(([title, t]) => `  ${title.padEnd(34)} read ${String(t.read).padStart(4)}  refused ${String(t.refused).padStart(4)}  wrong ${t.wrong.length}`);
  console.log([`name reader on ${label}: read ${total.read}, refused ${total.refused}, wrong ${total.wrong.length}`, ...lines].join('\n'));
  return total;
}

describe('the name reader: never a wrong reading', () => {
  it('on the demo data', async () => {
    const parsed = documentToState(buildDemoDocument());
    if (!parsed.ok) throw new Error('the demo has duplicate ids');
    const total = await oracle('the demo data', parsed.state);
    expect(total.wrong).toEqual([]);
    expect(total.read).toBeGreaterThan(0);
  }, 300_000);

  it.skipIf(newest === undefined)('on the newest owner export', async () => {
    const state = await stateOfExport(join(folder, newest as string));
    if (state === undefined) throw new Error('the export did not parse');
    const total = await oracle(`${newest}`, state);
    expect(total.wrong).toEqual([]);
    expect(total.read).toBeGreaterThan(0);
  }, 600_000);

  const cases = resolve(process.cwd(), '..', 'fable-work', 'accuracy', 'cases-names.json');
  it.skipIf(!existsSync(cases))('on the content chat\'s name cases', async () => {
    const tally = empty();
    for (const one of JSON.parse(readFileSync(cases, 'utf8')) as { name: string; smiles: string | null }[]) if (one.smiles !== null) await check(one.name, one.smiles, tally);
    console.log(`name cases: read ${tally.read}, refused ${tally.refused}, wrong ${tally.wrong.length}`);
    expect(tally.wrong).toEqual([]);
  }, 300_000);
});
