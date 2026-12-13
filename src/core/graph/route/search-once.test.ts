/**
 * Step 9.10, item 1: the search walks one step deeper at a time, so it meets the same substance many times. What can make it is worked out
 * once per search, so that the larger state budget (the same answer on every machine) costs no time a student notices.
 */
import { describe, expect, it } from 'vitest';
import { documentToState } from '@/core/dataset';
import type { RecordRef } from '@/core/schema';
import { buildDemoDocument } from '@/test-support/demo';
import { contextOf, sp } from '@/test-support/graph-state';
import { DEFAULT_ROUTE_LIMITS, DEFAULT_ROUTE_MAX_ROUTES, DEFAULT_ROUTE_MAX_STEPS } from '..';
import { searchRoutes } from '.';

describe('route search works out the moves into a substance once', () => {
  it('asks for what makes the target once, however many depths it walks', () => {
    const parsed = documentToState(buildDemoDocument());
    if (!parsed.ok) throw new Error('demo dataset has duplicate IDs');
    const ctx = contextOf(parsed.state);
    const target = sp('propan-2-ol');
    let asked = 0;
    const indexes = new Proxy(ctx.indexes, {
      get(inner, name) {
        const value: unknown = Reflect.get(inner, name, inner);
        if (typeof value !== 'function') return value;
        return (...args: unknown[]): unknown => {
          if (name === 'productionsOf' && (args[0] as RecordRef).id === target.id) asked += 1;
          return (value as (...a: unknown[]) => unknown).apply(inner, args);
        };
      },
    });
    const result = searchRoutes({ ...ctx, indexes }, { target, startFrom: [sp('ethanol')], maxSteps: DEFAULT_ROUTE_MAX_STEPS, maxRoutes: DEFAULT_ROUTE_MAX_ROUTES, assumption: 'side_inputs_available', limits: DEFAULT_ROUTE_LIMITS });
    expect(result.routes).toHaveLength(2);
    expect(asked).toBe(1);
  });
});
