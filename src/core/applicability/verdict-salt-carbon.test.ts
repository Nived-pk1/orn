/**
 * Step 9.5 C: a salt of two or more identical organic ions is counted per ion as well as whole, so that a carbon change stated for one
 * molecule does not refuse it. Hand-made records.
 */
import { describe, expect, it } from 'vitest';
import type { Reaction } from '@/core/schema';
import { chemClass, cl, contextOf, reaction, species, stateOf } from '@/test-support/graph-state';
import { verdictContextOf } from '../graph/route/applicability';
import { productVerdict } from './verdict';

const acids = chemClass('acid', 'Acids', 'functional_group');
const salts = chemClass('salt', 'Carboxylate salts', 'functional_group');
const acid = species('ethanoic', 'Ethanoic acid', { classes: ['acid'] });
const salt = species('calcium', 'Calcium ethanoate', { classes: ['salt'] });
const base = reaction({ slug: 'base', name: 'Acid with base', scope: 'generic', participants: [{ ref: cl('acid'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('salt') }] }] });
const card = { ...base, carbonChange: [{ reactantParticipantId: base.participants[0]?.id, productId: base.outcomes[0]?.products[0]?.id, delta: 0 }] } as unknown as Reaction;

const verdict = (facts: { ionCarbonOf?: (id: string) => number | undefined }) => {
  const carbon: Record<string, number> = { spc_ethanoic: 2, spc_calcium: 4 };
  const ctx = verdictContextOf({ ...contextOf(stateOf(acids, salts, acid, salt, card)), chemFacts: { carbonOf: (id) => carbon[id], ...facts } });
  return productVerdict(ctx, card, base.participants[0]?.id ?? '', 'spc_ethanoic', 'spc_calcium');
};

describe('the carbon check on a salt', () => {
  it('refuses four carbons from two when nothing says the salt holds two ions', () => {
    expect(verdict({})).toBe('refused');
  });
  it('accepts the count of one ion', () => {
    expect(verdict({ ionCarbonOf: (id) => (id === 'spc_calcium' ? 2 : undefined) })).toBe('not_checked');
  });
  it('still refuses a count that fits neither', () => {
    expect(verdict({ ionCarbonOf: (id) => (id === 'spc_calcium' ? 3 : undefined) })).toBe('refused');
  });
});
