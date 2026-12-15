/** Case kind any_compound: pass, fail with the data's answer, and not runnable for a compound that is not in the data. */
import { describe, expect, it } from 'vitest';
import { demoState } from './app-boot-kit';
import { runAnyCompoundCase, type AnyCompoundCase } from './any-compound-bank';
import { contextOf } from './graph-state';

const state = demoState();
const ctx = contextOf(state);
const base = { id: 'ac-x', compound: 'Ethanol', reagent: 'Potassium permanganate', reacts: [] as string[], does_not_react: [] as string[] } satisfies AnyCompoundCase;

describe('the any_compound runner', () => {
  it('a compound that is not in the data is not runnable, and the case says which name', () => {
    const r = runAnyCompoundCase(state, ctx, { ...base, compound: 'ethyl 3-oxobutanoate' });
    expect(r.verdict).toBe('NOT_RUNNABLE');
    expect(r.detail).toContain('ethyl 3-oxobutanoate');
  });
  it('a family that is named but is not a row of the map fails and says what the data holds', () => {
    const r = runAnyCompoundCase(state, ctx, { ...base, reacts: ['Families that are not in the data'] });
    expect(r.verdict).toBe('FAIL');
    expect(r.detail).toContain('no such row');
  });
  it('a case that asks nothing passes', () => {
    expect(runAnyCompoundCase(state, ctx, base).verdict).toBe('PASS');
  });
});
