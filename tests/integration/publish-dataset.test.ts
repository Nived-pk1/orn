/**
 * `npm run publish:dataset -- <file>` (scripts/publish-dataset.mjs, studio step E4), run as a real process over fixtures the test makes
 * with the export builders: it accepts a valid file and writes data/published/ (the file and a manifest with sha256, publishedAt from an
 * injected clock, and the counts); it refuses an L1 ERROR, a rejected asset and a missing file, and then writes nothing; the manifest is
 * deterministic. Nothing is published for real: every run writes into a temporary folder (ORN_PUBLISH_DIR).
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createIdFactory } from '@/core/dataset';
import { migrationRunner } from '@/core/migrations';
import { emptyRecordTables } from '@/core/schema';
import { checkForPublish } from '@/io/publish';
import { manifestOf } from '@/io/publish-manifest';
import { demoState } from '@/test-support/app-boot-kit';
import { withSyntheticAssets } from '@/test-support/asset-kit';
import { exportBytes } from '@/test-support/import-kit';

const SCRIPT = fileURLToPath(new URL('../../scripts/publish-dataset.mjs', import.meta.url));
const NOW = '2026-10-21T09:30:00.000Z';
const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

let valid: Uint8Array;
let withPictures: Uint8Array;
let brokenL1: Uint8Array;
let badAsset: Uint8Array;
let valid2: Uint8Array;
beforeAll(async () => {
  valid = await exportBytes(demoState());
  const base = demoState();
  const mechanism = Object.keys(base.records.mechanism).sort()[0] as string;
  const made = await withSyntheticAssets(base, { count: 1, bytesEach: 64, attachTo: () => ({ kind: 'mechanism', id: mechanism }) });
  const provider = async (id: string) => made.bytes.get(id);
  withPictures = await exportBytes(made.state, 'json', 'embed', provider as never);
  const pkg = JSON.parse(new TextDecoder().decode(valid)) as { records: { species: { names: { canonical: string } }[] } };
  Object.assign(pkg.records.species[0]?.names ?? {}, { canonical: '' });
  brokenL1 = new TextEncoder().encode(JSON.stringify(pkg));
  const bad = JSON.parse(new TextDecoder().decode(withPictures)) as { embeddedAssets: { base64: string }[] };
  Object.assign(bad.embeddedAssets[0] ?? {}, { base64: Buffer.from(new Uint8Array(64).fill(3)).toString('base64') });
  badAsset = new TextEncoder().encode(JSON.stringify(bad));
  valid2 = await exportBytes(demoState(), 'pkg');
  for (const [bytes, name] of [[valid, 'study.orn.json'], [withPictures, 'study.orn.json'], [valid2, 'study.ornpkg']] as const) allowed.set(bytes, await allowFor(bytes, name));
});

/** The demo fixtures are not all verified: a run that should be accepted passes the exact count (S7). `allow: null` passes none. */
const allowFor = async (bytes: Uint8Array, fileName: string): Promise<number> => {
  const nowMs = Date.parse(NOW);
  const iso = new Date(nowMs).toISOString();
  const empty = { meta: { datasetId: 'orn-publish-check', title: 'Untitled dataset', createdAt: iso, updatedAt: iso }, records: emptyRecordTables() };
  const verdict = await checkForPublish({ fileName, bytes }, { store: { getState: () => empty, getRevision: () => 0 }, ids: createIdFactory({ nowMs: () => nowMs }, { next: () => 0.5 }), runner: migrationRunner });
  return verdict.ok ? verdict.unreviewed.total : (verdict.unreviewed?.total ?? 0);
};
const allowed = new Map<Uint8Array, number>();

/** What the script asks of the pipeline with `--allow-unreviewed n`, in this process. */
const checkAllowing = (n: number) => {
  const nowMs = Date.parse(NOW);
  const iso = new Date(nowMs).toISOString();
  const empty = { meta: { datasetId: 'orn-publish-check', title: 'Untitled dataset', createdAt: iso, updatedAt: iso }, records: emptyRecordTables() };
  return checkForPublish({ fileName: 'study.orn.json', bytes: valid }, { store: { getState: () => empty, getRevision: () => 0 }, ids: createIdFactory({ nowMs: () => nowMs }, { next: () => 0.5 }), runner: migrationRunner }, { allowUnreviewed: n });
};

/** Step 9.10: a case folder of the test's own. The repository's cases ask about the real data, which the demo does not hold. */
const caseFolder = (cases: readonly object[]): string => {
  const dir = mkdtempSync(join(tmpdir(), 'orn-cases-'));
  dirs.push(dir);
  writeFileSync(join(dir, 'cases-test.json'), JSON.stringify(cases));
  writeFileSync(join(dir, 'known-failing.json'), JSON.stringify({ maxCount: 0, cases: [] }));
  return dir;
};
/** Real names of the demo: one route the demo does offer. */
const offered = { id: 'tst-001', from: 'Ethanol', to: 'Ethanal', source: { book: 'test', page: '1' }, note: 'test' };

function run(bytes: Uint8Array | null, over: { name?: string; args?: string[]; out?: string; now?: string; allow?: number | null; cases?: string | null } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'orn-publish-'));
  dirs.push(root);
  const file = join(root, over.name ?? 'study.orn.json');
  if (bytes !== null) writeFileSync(file, bytes);
  const out = over.out ?? join(root, 'published');
  const result = spawnSync(process.execPath, [SCRIPT, ...(over.args ?? [file, ...allowArgs(bytes, over.allow)])], { encoding: 'utf8', env: { ...process.env, ORN_NOW: over.now ?? NOW, ORN_PUBLISH_DIR: out, ...(over.cases === null ? {} : { ORN_CASES_DIR: over.cases ?? caseFolder([{ ...offered, expect: 'must_offer' }]) }) } });
  return { status: result.status, out: result.stdout + result.stderr, dir: out, file };
}
const allowArgs = (bytes: Uint8Array | null, allow: number | null | undefined): string[] => {
  const n = allow === undefined ? (bytes === null ? undefined : allowed.get(bytes)) : (allow ?? undefined);
  return n === undefined || n === 0 ? [] : ['--allow-unreviewed', String(n)];
};
const files = (dir: string): string[] => (existsSync(dir) ? readdirSync(dir).sort() : []);
const sha = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');

describe('scripts/publish-dataset.mjs', () => {
  // step 9.10 A3: one process start (the script's own refusal), the other two counts through the same check the script calls; three starts timed out under load
  it('the review gate: unverified records with no flag are refused with the count; a wrong N refuses; the exact N accepts (S7)', async () => {
    const total = allowed.get(valid) as number;
    expect(total).toBeGreaterThan(0);
    const none = run(valid, { allow: null });
    expect(none.status).toBe(1);
    expect(none.out).toContain(`--allow-unreviewed ${total}`);
    expect(files(none.dir)).toEqual([]);
    const wrong = await checkAllowing(total + 1);
    expect(wrong.ok).toBe(false);
    expect(wrong.ok ? '' : wrong.reasons.join(' ')).toContain('does not match');
    const exact = await checkAllowing(total);
    expect(exact.ok, exact.ok ? '' : exact.reasons.join(' ')).toBe(true);
  });

  it('accepts a valid file: prints counts and findings, copies it to the folder with a manifest', () => {
    const { status, out, dir } = run(valid);
    expect(status, out).toBe(0);
    expect(out).toContain('publish: accepted');
    // the accuracy bank's results are printed with the verdict (step 9.2, G9)
    expect(out).toContain('accuracy bank:');
    expect(out).toMatch(/quarantined on parse: \d+; records \d+/);
    expect(out).toMatch(/species\s+\d+/);
    expect(files(dir)).toEqual(['dataset.orn.json', 'manifest.json']);
    expect(sha(readFileSync(join(dir, 'dataset.orn.json')))).toBe(sha(valid));
    const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as Record<string, unknown>;
    expect(manifest).toMatchObject({ manifestVersion: 1, file: 'dataset.orn.json', format: 'orn.dataset', sha256: sha(valid), bytes: valid.length, publishedAt: NOW });
    expect((manifest.recordCounts as Record<string, number>).species).toBe(Object.keys(demoState().records.species).length);
    expect(manifest.recordTotal).toBe(Object.values(manifest.recordCounts as Record<string, number>).reduce((a, b) => a + b, 0));
  });

  it('the manifest is deterministic: the same file and the same injected clock give the same bytes; another clock changes only publishedAt', async () => {
    // in process (7.3b A3): the script builds its manifest with `manifestOf`, so the property is checked on that function over the real
    // verdict of the same pipeline, with no process spawned (three spawns made this test depend on how loaded the machine was)
    const nowMs = Date.parse(NOW);
    const iso = new Date(nowMs).toISOString();
    const empty = { meta: { datasetId: 'orn-publish-check', title: 'Untitled dataset', createdAt: iso, updatedAt: iso }, records: emptyRecordTables() };
    const verdictOf = async () => {
      const verdict = await checkForPublish({ fileName: 'study.orn.json', bytes: valid }, { store: { getState: () => empty, getRevision: () => 0 }, ids: createIdFactory({ nowMs: () => nowMs }, { next: () => 0.5 }), runner: migrationRunner }, { allowUnreviewed: allowed.get(valid) });
      if (!verdict.ok) throw new Error(verdict.reasons.join('; '));
      return verdict;
    };
    const a = manifestOf(await verdictOf(), valid, sha(valid), NOW);
    const b = manifestOf(await verdictOf(), valid, sha(valid), NOW);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a).toMatchObject({ manifestVersion: 1, file: 'dataset.orn.json', format: 'orn.dataset', sha256: sha(valid), bytes: valid.length, publishedAt: NOW });
    const later = manifestOf(await verdictOf(), valid, sha(valid), '2027-01-02T03:04:05.000Z');
    expect({ ...later, publishedAt: a.publishedAt }).toEqual(a);
    expect(later.publishedAt).toBe('2027-01-02T03:04:05.000Z');
    // the real script still writes exactly this (one process, in the first test above)
    const written = run(valid);
    expect(JSON.parse(readFileSync(join(written.dir, 'manifest.json'), 'utf8'))).toEqual(a);
  });

  it('runs in ONE process: the bank is not a second Node start with a second compile (step 9.3c)', () => {
    expect(readFileSync(SCRIPT, 'utf8')).not.toContain('node:child_process');
  });

  it('accepts pictures embedded in the file, and a package (.ornpkg: the file takes the format\'s own name)', () => {
    const pictures = run(withPictures);
    expect(pictures.status, pictures.out).toBe(0);
    expect(JSON.parse(readFileSync(join(pictures.dir, 'manifest.json'), 'utf8')).recordCounts.asset).toBe(1);
    const pkg = run(valid2, { name: 'study.ornpkg' });
    expect(pkg.status, pkg.out).toBe(0);
    expect(files(pkg.dir)).toEqual(['dataset.ornpkg', 'manifest.json']);
    expect(JSON.parse(readFileSync(join(pkg.dir, 'manifest.json'), 'utf8')).format).toBe('orn.package');
  });

  it('publishing a package after a .orn.json leaves only the new dataset file in the folder', () => {
    const first = run(valid);
    const second = run(valid2, { name: 'study.ornpkg', out: first.dir });
    expect(second.status, second.out).toBe(0);
    expect(files(first.dir)).toEqual(['dataset.ornpkg', 'manifest.json']);
  });

  it('REFUSES an L1 ERROR: exit 1, the reason in words, nothing written', () => {
    const { status, out, dir } = run(brokenL1);
    expect(status).toBe(1);
    expect(out).toContain('publish: refused');
    expect(out).toMatch(/failed validation|L1/);
    expect(files(dir)).toEqual([]);
  });

  it('REFUSES a rejected asset: exit 1, nothing written', () => {
    const { status, out, dir } = run(badAsset);
    expect(status).toBe(1);
    expect(out).toContain('rejected asset');
    expect(files(dir)).toEqual([]);
  });

  it('REFUSES a missing file and a call with no file: nothing written', () => {
    const missing = run(null);
    expect(missing.status).toBe(1);
    expect(missing.out).toContain('publish: cannot read');
    expect(files(missing.dir)).toEqual([]);
    const none = run(valid, { args: [] });
    expect(none.status).toBe(2);
    expect(none.out).toContain('usage: npm run publish:dataset -- <file>');
  });

  it('REFUSES when a must_not_offer case fails: the case is named and nothing is written (step 9.10)', () => {
    const { status, out, dir } = run(valid, { cases: caseFolder([{ ...offered, expect: 'must_not_offer' }]) });
    expect(status, out).toBe(1);
    expect(out).toContain('publish: refused');
    expect(out).toContain('tst-001');
    expect(files(dir)).toEqual([]);
  });

  it('REFUSES two cases with the same id, in one file or across files; nothing is written (step 9.10)', () => {
    const one = { ...offered, expect: 'must_offer' };
    const within = run(valid, { cases: caseFolder([one, one]) });
    expect(within.status, within.out).toBe(1);
    expect(within.out).toContain('tst-001');
    expect(files(within.dir)).toEqual([]);
    const folder = caseFolder([one]);
    writeFileSync(join(folder, 'cases-zz.json'), JSON.stringify([one]));
    const across = run(valid, { cases: folder });
    expect(across.status, across.out).toBe(1);
    expect(across.out).toContain('same id');
    expect(across.out).toContain('tst-001');
    expect(files(across.dir)).toEqual([]);
  });

  it('REFUSES when a case cannot run; a failing must_offer case is printed and refuses nothing', () => {
    const unrunnable = run(valid, { cases: caseFolder([{ ...offered, id: 'tst-002', from: 'No Such Compound', expect: 'must_offer' }]) });
    expect(unrunnable.status, unrunnable.out).toBe(1);
    expect(unrunnable.out).toContain('tst-002');
    expect(files(unrunnable.dir)).toEqual([]);
    const missed = run(valid, { cases: caseFolder([{ ...offered, id: 'tst-003', from: 'Ethanal', to: 'Ethanol', reagent: 'PCC', expect: 'must_offer' }]) });
    expect(missed.status, missed.out).toBe(0);
    expect(missed.out).toContain('tst-003');
  });

  it("without ORN_CASES_DIR the repository's cases are checked, so the demo (which lacks their compounds) is refused", () => {
    const { status, out, dir } = run(valid, { cases: null });
    expect(status, out).toBe(1);
    expect(out).toContain('cannot run');
    expect(files(dir)).toEqual([]);
  });

  it('a refusal leaves a previously published dataset exactly as it was', () => {
    const ok = run(valid);
    const before = readFileSync(join(ok.dir, 'manifest.json'), 'utf8');
    const refused = run(brokenL1, { out: ok.dir });
    expect(refused.status).toBe(1);
    expect(readFileSync(join(ok.dir, 'manifest.json'), 'utf8')).toBe(before);
    expect(files(ok.dir)).toEqual(['dataset.orn.json', 'manifest.json']);
  });
});
