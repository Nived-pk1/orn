/**
 * Step 9.3d (reviewer answer 2): a target that is not simply the main product is said by its role, in words of its own. Walks the schema's
 * role list, so a new role cannot arrive without words. Hand-made records.
 */
import { describe, expect, it } from 'vitest';
import { PRODUCT_ROLES, type Reaction } from '@/core/schema';
import { chemClass, contextOf, reaction, sp, species, stateOf } from '@/test-support/graph-state';
import { judgeRoute } from './applicability';
import type { RouteStepDraft } from './rank';
import { stepWarningWords } from './words';

type Role = (typeof PRODUCT_ROLES)[number];
const NAMES: Readonly<Record<string, string>> = { 'spc_propan-2-ol': 'Propan-2-ol' };

/** The step Propene to Propan-1-ol by a card that gives the target in `role` (a main one only in a minor outcome), propan-2-ol being main. */
function saidFor(role: Role): string {
  const products = [
    ...(role === 'main' ? [] : [{ ref: sp('propan-2-ol'), role: 'main' as const }]),
    { ref: sp('propan-1-ol'), role },
  ];
  const card: Reaction = reaction({ slug: 'card', name: 'Card', scope: 'specific', participants: [{ ref: sp('propene'), role: 'reactant' }], outcomes: [{ sel: role === 'main' ? 'minor' : 'major', products }] });
  const ctx = contextOf(stateOf(chemClass('alkene', 'Alkenes', 'functional_group'), species('propene', 'Propene', { classes: ['alkene'] }), species('propan-1-ol', 'Propan-1-ol'), species('propan-2-ol', 'Propan-2-ol'), card));
  const step: RouteStepDraft = { reactionId: card.id, outcomeId: card.outcomes[0]?.id as RouteStepDraft['outcomeId'], conditionVariantIds: [], carriedIn: sp('propene'), carriedOut: sp('propan-1-ol'), sideInputs: [], warnings: [], selectivity: 'major', lifecycle: 'published' };
  const judged = judgeRoute(ctx, [step], sp('propene'));
  const shown = judged.ok ? judged.steps[0] : undefined;
  const alongside = shown?.alongside?.map((ref) => NAMES[ref.id] ?? ref.id).join(' and ');
  return (shown?.warnings ?? []).map((warning) => stepWarningWords(warning, { compound: 'Propene', product: 'Propan-1-ol', ...(alongside === undefined ? {} : { alongside }) })).join(' ');
}

const WORDS: Readonly<Record<Role, string>> = {
  main: 'Gives Propan-1-ol only as a minor product.',
  coproduct: 'Gives Propan-1-ol alongside Propan-2-ol.',
  byproduct: 'Gives Propan-1-ol only as a by-product.',
};

describe('words by product role', () => {
  it.each(PRODUCT_ROLES)('%s', (role) => {
    expect(saidFor(role)).toBe(WORDS[role]);
  });
  it('no two roles share their words', () => {
    expect(new Set(PRODUCT_ROLES.map(saidFor)).size).toBe(PRODUCT_ROLES.length);
  });
});
