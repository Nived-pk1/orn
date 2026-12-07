/**
 * Step 9.2 B4: the accuracy bank inside `npm run check`, on the DEMO dataset (cases about real data are NOT RUNNABLE here, which is counted and
 * printed). Every file data/accuracy/cases-*.json is read, strictly; a case that runs and fails must be on data/accuracy/known-failing.json with a
 * written reason; that list may only shrink. The owner's export is never read here (`npm run accuracy -- <export>` does that by hand).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { documentToState } from '@/core/dataset';
import { buildDemoDocument } from '@/test-support/demo';
import { CaseFileSchema, KnownFailingSchema, reportLines, runBank, type Case } from '@/test-support/accuracy-bank';

const dir = join(process.cwd(), 'data', 'accuracy');
const files = readdirSync(dir).filter((name) => /^cases-.*\.json$/.test(name)).sort();
const cases: Case[] = files.flatMap((name) => CaseFileSchema.parse(JSON.parse(readFileSync(join(dir, name), 'utf8'))));
const known = KnownFailingSchema.parse(JSON.parse(readFileSync(join(dir, 'known-failing.json'), 'utf8')));
const parsed = documentToState(buildDemoDocument());
if (!parsed.ok) throw new Error('demo dataset has duplicate IDs');
const report = runBank(parsed.state, cases, known);

describe('the accuracy bank on the demo dataset', () => {
  it('has at least the haloalkane file, and every case id is unique', () => {
    expect(files).toContain('cases-haloalkanes.json');
    expect(new Set(cases.map((one) => one.id)).size).toBe(cases.length);
  });
  it('prints its counts and the known-failing list', () => {
    const lines = reportLines(report, known);
    console.log(lines.join('\n'));
    expect(lines[0]).toContain(`${cases.length} cases`);
    expect(Object.values(report.counts).reduce((a, b) => a + b, 0)).toBe(cases.length);
  });
  it('no case that runs fails unless it is known failing, and known failing only shrinks', () => {
    expect(report.newFailures.map((r) => `${r.id}: ${r.detail}`)).toEqual([]);
    expect(report.nowPassing).toEqual([]);
    expect(report.unknownKnown).toEqual([]);
    expect(known.cases.length).toBeLessThanOrEqual(known.maxCount);
  });
});
