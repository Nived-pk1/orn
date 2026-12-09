/**
 * Route answers under a time budget are repeatable with an injected counting clock (load-proof step, 2026-12-09; settles the step 9.10 item
 * "9 or 10 routes": the browser's real clock is the only source of the difference). Product behaviour is unchanged: with no clock the search is not
 * time-limited, a roomy budget gives the same routes as no budget, and a tight one still stops with `time_budget`.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_TRAVERSAL_LIMITS, type RouteQuery } from '..';
import { countingClock } from '@/test-support/counting-clock';
import { contextOf, reaction, sp, species, stateOf } from '@/test-support/graph-state';
import { searchRoutes } from '.';

const step = (slug: string, from: string, to: string) =>
  reaction({ slug, name: slug, scope: 'specific' as const, participants: [{ ref: sp(from), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp(to) }] }] });

// five stages of a diamond: two ways through each stage, so there are 32 routes of 10 steps to find
const STAGES = 5;
const names = ['s0', ...Array.from({ length: STAGES }, (_, i) => [`a${i}`, `b${i}`, `s${i + 1}`]).flat()];
const reactions = Array.from({ length: STAGES }, (_, i) => [step(`ra${i}`, `s${i}`, `a${i}`), step(`rb${i}`, `s${i}`, `b${i}`), step(`ca${i}`, `a${i}`, `s${i + 1}`), step(`cb${i}`, `b${i}`, `s${i + 1}`)]).flat();
const ctx = contextOf(stateOf(...names.map((n) => species(n, n.toUpperCase())), ...reactions));

const query = (budget: number): RouteQuery => ({
  target: sp(`s${STAGES}`),
  startFrom: [sp('s0')],
  maxSteps: 2 * STAGES,
  maxRoutes: 64,
  assumption: 'side_inputs_available',
  limits: { ...DEFAULT_TRAVERSAL_LIMITS, maxDepth: 12, maxNodes: 100_000, maxEdges: 100_000, timeBudgetMs: budget },
});
const keyOf = (budget: number, clock: (() => number) | undefined): string => {
  const result = searchRoutes(ctx, query(budget), clock === undefined ? {} : { now: clock });
  return JSON.stringify({ routes: result.routes.map((r) => r.steps.map((s) => s.reactionId)), truncation: result.truncation?.reason ?? null, explored: result.explored });
};

describe('a time-limited route search with a counting clock', () => {
  it.each([1, 3, 8, 20, 60, 200])('gives the same answer every run (budget %i ms)', (budget) => {
    const first = keyOf(budget, countingClock());
    for (let run = 0; run < 5; run += 1) expect(keyOf(budget, countingClock())).toBe(first);
  });

  it('a tight budget stops with time_budget and a roomy one finds everything, as with no clock at all', () => {
    expect(JSON.parse(keyOf(2, countingClock())).truncation).toBe('time_budget');
    const roomy = JSON.parse(keyOf(1_000_000, countingClock())) as { routes: unknown[]; truncation: string | null };
    const unlimited = JSON.parse(keyOf(1_000_000, undefined)) as { routes: unknown[]; truncation: string | null };
    expect(roomy).toEqual(unlimited);
    expect(roomy.truncation).toBeNull();
    expect(roomy.routes).toHaveLength(32);
  });

  it('a larger budget never finds fewer routes than a smaller one', () => {
    const counts = [2, 6, 20, 80, 400].map((b) => (JSON.parse(keyOf(b, countingClock())) as { routes: unknown[] }).routes.length);
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
  });
});
