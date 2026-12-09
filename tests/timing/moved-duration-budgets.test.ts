/**
 * Wall-clock budgets moved out of correctness tests (load-proof step, reviewer amendment 2026-12-09; `npm run check:speed`, NOT `npm run check`).
 * Each test is the timed original of a test whose functional part stays in its colocated file under a title without the time claim; the
 * budgets are unchanged. The scope-cost budget (median 20 ms) moved whole to `scope-cost.test.ts` in this folder.
 */
import { describe, expect, it } from 'vitest';
import { createRowFinder } from '@/core/editing/review-find';
import type { QueueRow } from '@/core/editing/review-queue';
import type { CanonicalState } from '@/core/schema';
import { normalizeLegacyData } from '@/io/legacy-v6';
import { MAX_LAYOUT_EDGES, MAX_LAYOUT_NODES } from '@/layout/contracts';
import { layoutFallback } from '@/layout/fallback';
import { randomRequest } from '@/test-support/layout-kit';
import { PALETTE_INPUT_CAP, parsePalette } from '@/search/palette/parse';


describe('review row finder', () => {
  it('is fast with thousands of rows', () => {
    const many: Record<string, unknown> = {};
    const manyRows: QueueRow[] = [];
    const row = (kind: string, id: string): QueueRow => ({ ref: { kind, id } as QueueRow['ref'], name: id, kindWords: kind, status: 'unreviewed', statusWords: '', reasons: [], errors: 0, warnings: 0 }) as unknown as QueueRow;
    for (let i = 0; i < 4836; i += 1) {
      many[`spc_${i}`] = { kind: 'species', id: `spc_${i}`, names: { canonical: `Compound number ${i}`, aliases: [`alias ${i}`] }, formulaText: `C${i}H2` };
      manyRows.push(row('species', `spc_${i}`));
    }
    const state = { records: { species: many, reaction: {}, class: {}, reagent: {} } } as unknown as CanonicalState;
    const big = createRowFinder(state, manyRows);
    const started = performance.now();
    expect(big('number 4835').map((r) => r.ref.id)).toEqual(['spc_4835']);
    for (const text of ['n', 'nu', 'num', 'numb']) big(text);
    expect(performance.now() - started).toBeLessThan(1500);
  });
});

describe('legacy v6 normaliser', () => {
  it('is bounded: 20,000 reactions against 5,000 compounds convert without a per-reaction scan of the compounds (name lookup is a map)', () => {
    const compounds = Array.from({ length: 5_000 }, (_, i) => ({ id: `c${i}`, name: `Compound ${i}` }));
    const reactions = Array.from({ length: 20_000 }, (_, i) => ({ id: `r${i}`, start: `c${i % 5_000}`, end: `c${(i + 1) % 5_000}`, reagent: `Compound ${(i * 7) % 5_000}, KOH, then H3O+`, condition: 'heat' }));
    const started = performance.now();
    const result = normalizeLegacyData({ compounds, reactions });
    expect(result.ok).toBe(true);
    expect(performance.now() - started).toBeLessThan(20_000);
  });
});

describe('fallback layout', () => {
  it('the caps: 2,000 nodes and 4,000 edges are laid out, well inside a second', () => {
    const req = randomRequest({ nodes: MAX_LAYOUT_NODES, edges: MAX_LAYOUT_EDGES, seed: 9, selfLoops: 20, parallel: 40 });
    const began = performance.now();
    layoutFallback(req, 'elk_error', () => 0);
    expect(performance.now() - began).toBeLessThan(1_000);
  });
});

describe('palette grammar', () => {
  it('reads no more than the cap of a huge input', () => {
    const huge = `r: ${'word '.repeat(2_000_000)}`;
    const began = performance.now();
    parsePalette(huge);
    expect(performance.now() - began).toBeLessThan(200);
    expect(PALETTE_INPUT_CAP).toBeLessThan(2_000);
  });
});
