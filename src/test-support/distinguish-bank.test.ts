/** Case kind `must_distinguish` (feature F2): "test T separates A and B", run with `distinguish`. NOT RUNNABLE when a name is not in the data. */
import { describe, expect, it } from 'vitest';
import type { Reaction } from '@/core/schema';
import { chemClass, cl, contextOf, reaction, reagent, rg, sp, species, stateOf } from './graph-state';
import { DistinguishFileSchema, runDistinguishCase, type DistinguishCase } from './distinguish-bank';

const aldehyde = chemClass('aldehyde', 'Aldehydes', 'functional_group');
const ketone = chemClass('ketone', 'Ketones', 'functional_group');
const tollens = reagent('tollens', "Tollens' reagent", { families: ['oxidant'] });
const ethanal = species('ethanal', 'Ethanal', { classes: ['aldehyde'] });
const propanone = species('propanone', 'Propanone', { classes: ['ketone'] });
const card = { ...reaction({ slug: 'tollens-test', name: "Tollens' test", scope: 'generic', participants: [{ ref: cl('aldehyde'), role: 'reactant' }, { ref: rg('tollens'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('ethanal') }] }] }), purposes: ['qualitative_test'], applicability: { complete: true, limits: [] } } as unknown as Reaction;
const limited = { ...card, applicability: { complete: true, limits: [{ id: 'lim_k', participantId: card.participants[0]?.id, when: { classId: 'cls_ketone' }, effect: 'no_reaction', note: 'Ketones are not oxidised.' }] } } as unknown as Reaction;
const state = stateOf(aldehyde, ketone, tollens, ethanal, propanone, limited);
const ctx = contextOf(state);
const one = (over: Partial<DistinguishCase>): DistinguishCase => ({ id: 'd-1', kind: 'must_distinguish', a: 'ethanal', b: 'propanone', test: "Tollens' reagent", expect: { a: 'positive', b: 'negative' }, source: { book: 'x', page: '1' }, ...over });

describe('the must_distinguish case kind', () => {
  it('the file schema is strict about the kind and the expected sides', () => {
    expect(DistinguishFileSchema.safeParse([one({})]).success).toBe(true);
    expect(DistinguishFileSchema.safeParse([{ ...one({}), kind: 'other' }]).success).toBe(false);
    expect(DistinguishFileSchema.safeParse([{ ...one({}), expect: { a: 'maybe', b: 'negative' } }]).success).toBe(false);
  });
  it('passes when the test gives the expected sides', () => {
    expect(runDistinguishCase(state, ctx, one({}))).toMatchObject({ verdict: 'PASS' });
  });
  it('fails, with what the data says, when a side differs or is not known', () => {
    expect(runDistinguishCase(state, ctx, one({ expect: { a: 'negative', b: 'positive' } }))).toMatchObject({ verdict: 'FAIL' });
    const unknown = runDistinguishCase(stateOf(aldehyde, ketone, tollens, ethanal, propanone, card), contextOf(stateOf(aldehyde, ketone, tollens, ethanal, propanone, card)), one({}));
    expect(unknown.verdict).toBe('FAIL');
    expect(unknown.detail).toContain('propanone: unknown');
  });
  it('is not runnable when a name or the test is not in the data', () => {
    expect(runDistinguishCase(state, ctx, one({ a: 'not a compound' }))).toMatchObject({ verdict: 'NOT_RUNNABLE' });
    expect(runDistinguishCase(state, ctx, one({ test: 'Not a reagent' }))).toMatchObject({ verdict: 'NOT_RUNNABLE' });
  });
});

describe('the must_distinguish case kind: by what you see, WRONG and NOT KNOWN', () => {
  const dye = reagent('dye', 'A dye', { families: ['oxidant'] });
  const general = { ...reaction({ slug: 'dye-test', name: 'Dye test', scope: 'generic', participants: [{ ref: cl('aldehyde'), role: 'reactant' }, { ref: rg('dye'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('ethanal') }] }] }), purposes: ['qualitative_test'] } as unknown as Reaction;
  const seen = (slug: string, who: string, what: string) => ({ ...reaction({ slug, name: `Seen on ${who}`, scope: 'specific', participants: [{ ref: sp(who), role: 'reactant' }, { ref: rg('dye'), role: 'reagent' }], outcomes: [{ sel: 'major', products: [{ ref: sp('ethanal') }] }] }), outcomes: [{ ...reaction({ slug, name: 'x', scope: 'specific', participants: [{ ref: sp(who), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp('ethanal') }] }] }).outcomes[0], label: what }], purposes: ['qualitative_test'], instanceOfId: general.id }) as unknown as Reaction;
  const ketones = chemClass('ketone2', 'Ketones too', 'functional_group');
  const s = stateOf(aldehyde, ketone, ketones, dye, ethanal, propanone, general, seen('dye-eth', 'ethanal', 'Orange'), seen('dye-pro', 'propanone', 'Green'));
  const c = contextOf(s);
  const case_ = (over: Partial<DistinguishCase>): DistinguishCase => ({ id: 'd-2', kind: 'must_distinguish', a: 'ethanal', b: 'propanone', test: 'A dye', expect: { a: 'positive', b: 'positive' }, by: 'observation', source: { book: 'x', page: '1' }, ...over });
  it('"by": "observation" passes when both react and what is seen differs', () => {
    expect(runDistinguishCase(s, c, case_({}))).toMatchObject({ verdict: 'PASS' });
  });
  it('without "by" two positives are not a pass for positive and negative, and the FAIL says WRONG', () => {
    const r = runDistinguishCase(s, c, case_({ by: undefined, expect: { a: 'positive', b: 'negative' } }));
    expect(r.verdict).toBe('FAIL');
    expect(r.detail.startsWith('WRONG')).toBe(true);
  });
  it('a side the data does not state is NOT KNOWN', () => {
    const only = stateOf(aldehyde, ketone, ketones, dye, ethanal, propanone, general);
    const r = runDistinguishCase(only, contextOf(only), case_({ by: undefined, expect: { a: 'positive', b: 'negative' } }));
    expect(r.detail.startsWith('NOT KNOWN')).toBe(true);
  });
});
