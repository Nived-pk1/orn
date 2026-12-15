/** Step 9.8, ruling B: the checker's warnings in the app come from the checks that already exist; what is not checked is said in words. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { deserializeDocument, documentToState } from '@/core/dataset';
import type { CanonicalState, Reaction } from '@/core/schema';
import type { NoReactionFact } from '@/core/schema';
import { possibleContradictions } from '@/io/accuracy/contradictions';
import { contentChecks, MAX_PATTERNS_CHECKED } from './content-checks';

const contradictions = (state: CanonicalState) => possibleContradictions(state, new Map(Object.keys(state.records.no_reaction_fact as Record<string, NoReactionFact>).map((id) => [id, 'dataset'] as const)));

const parsed = deserializeDocument(readFileSync(resolve(process.cwd(), 'data/fixtures/schema/v4/maximal-valid.orn.json'), 'utf8'));
if (!parsed.ok) throw new Error('the maximal fixture does not load');
const loaded = documentToState(parsed.document);
if (!loaded.ok) throw new Error('duplicate IDs');
const base: CanonicalState = loaded.state;
const generic = base.records.reaction['rxn_max-grignard-ketone-generic' as never] as Reaction;

/** The card has one condition variant called "Cold, dry ether" (added here), so a limit that says the same repeats it. */
const OWN = 'Cold, dry ether';
const withLimits = (limits: unknown[]): CanonicalState => {
  const reaction = { ...generic, conditionVariants: [{ id: 'cvr_zz-own', label: OWN, parameters: { solventCharacter: [], activation: [], other: [], parsedFields: [] }, participantIds: [] }], applicability: { limits } } as unknown as Reaction;
  return { ...base, records: { ...base.records, reaction: { ...base.records.reaction, [reaction.id]: reaction } } } as CanonicalState;
};
const participant = generic.participants.find((p) => p.role === 'reactant')?.id as string;
const limit = (id: string, extra: Record<string, unknown>) => ({ id, participantId: participant, when: { smarts: '[CX3]=O', match: 'present' }, effect: 'no_reaction', note: 'because', ...extra });

describe('contentChecks', () => {
  it('a limit whose condition repeats the card\'s own condition is listed, once, naming the limit', async () => {
    const out = await contentChecks(withLimits([limit('lim_zz-1', { condition: OWN }), limit('lim_zz-2', { condition: 'something about the compound' })]), {});
    const repeated = out.warnings.filter((w) => w.check === 'repeated_condition');
    expect(repeated).toHaveLength(1);
    expect(repeated[0]?.subject).toEqual({ kind: 'reaction', id: generic.id });
    expect(repeated[0]?.message).toContain('lim_zz-1');
  });

  it('a pattern the engine cannot read is listed; one it reads is not; without the engine the patterns are named as NOT checked', async () => {
    const state = withLimits([limit('lim_zz-3', { when: { smarts: '[[bad', match: 'present' } }), limit('lim_zz-4', {})]);
    const asked: string[] = [];
    const out = await contentChecks(state, { checkSmarts: async (s) => (asked.push(s), s.startsWith('[[') ? { state: 'invalid', message: 'unbalanced' } : { state: 'ok' }) });
    expect(out.warnings.filter((w) => w.check === 'bad_smarts').map((w) => w.message)).toEqual([expect.stringContaining('lim_zz-3')]);
    expect(asked).toContain('[[bad');
    expect(asked).toContain('[CX3]=O');
    const without = await contentChecks(state, {});
    expect(without.warnings.some((w) => w.check === 'bad_smarts')).toBe(false);
    expect(without.notChecked.join(' ')).toMatch(new RegExp(`${asked.length} limit patterns not checked`));
  });

  it('an engine that does not answer is counted in the not-checked list, never silently passed', async () => {
    const state = withLimits([limit('lim_zz-5', {})]);
    let asked = 0;
    await contentChecks(state, { checkSmarts: async () => (asked++, { state: 'ok' }) });
    const out = await contentChecks(state, { checkSmarts: async () => ({ state: 'unanswered' }) });
    expect(out.notChecked.join(' ')).toContain(`${asked} limit patterns could not be checked`);
  });

  it('only the first batch of patterns is asked, and the rest are counted', async () => {
    const state = withLimits(Array.from({ length: 5 }, (_, i) => limit(`lim_zz-m${i}`, {})));
    let asked = 0;
    const out = await contentChecks(state, { maxPatterns: 3, checkSmarts: async () => (asked++, { state: 'ok' }) });
    expect(asked).toBe(3);
    expect(out.notChecked.join(' ')).toMatch(/patterns beyond the first 3 were not checked/);
    expect(MAX_PATTERNS_CHECKED).toBe(200);
  });

  it('always says that pattern limits are not asked about when listing contradictions', async () => {
    expect((await contentChecks(base, { contradictions })).notChecked.join(' ')).toMatch(/pattern limits/);
  });
});

describe('contradictions', () => {
  it('are asked through the port the app gives, and named as not checked without it', async () => {
    const asked: number[] = [];
    const out = await contentChecks(base, { contradictions: (state) => (asked.push(Object.keys(state.records.reaction).length), [{ id: 'nrf_zz', message: 'possible contradiction: nrf_zz vs rxn_zz' }]) });
    expect(out.warnings).toEqual([{ check: 'contradiction', subject: { kind: 'no_reaction_fact', id: 'nrf_zz' }, message: 'possible contradiction: nrf_zz vs rxn_zz' }]);
    expect(asked).toHaveLength(1);
    expect((await contentChecks(base, {})).notChecked.join(' ')).toMatch(/Contradictions between/);
  });
});
