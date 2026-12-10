/** Step 4b: an imported content file is frozen; the checker warns when a file differs from what the export holds of it. */
import { describe, expect, it } from 'vitest';
import type { Reaction } from '@/core/schema';
import { chemClass, cl, reaction, stateOf } from '@/test-support/graph-state';
import { frozenWarnings } from './frozen';

const alkenes = chemClass('alkene', 'Alkenes', 'functional_group');
const plain = reaction({
  slug: 'card',
  name: 'Card',
  scope: 'generic',
  participants: [{ ref: cl('alkene'), role: 'reactant' }],
  outcomes: [{ sel: 'major', products: [{ ref: cl('alkene') }] }],
});
const limit = (id: string, note: string) => ({ id, participantId: plain.participants[0]?.id, when: { classId: 'cls_alkene' }, effect: 'no_reaction', note });
const card = { ...plain, applicability: { limits: [limit('lim_aa', 'Old words.'), limit('lim_bb', 'Kept.')] } } as unknown as Reaction;
const state = stateOf(alkenes, card);
const file = (...limits: unknown[]) => ({ name: 'limits.json', text: JSON.stringify({ schemaVersion: 4, limits: [{ reactionId: 'rxn_card', applicability: { limits } }] }) });

describe('the frozen-file rule', () => {
  it('says nothing for a file that matches the export, or one not imported at all', () => {
    expect(frozenWarnings(state, [file(limit('lim_aa', 'Old words.'), limit('lim_bb', 'Kept.'))])).toEqual([]);
    expect(frozenWarnings(state, [file(limit('lim_xx', 'New.'))])).toEqual([]);
  });
  it('names an entry that differs and one that was added after the import', () => {
    const found = frozenWarnings(state, [file(limit('lim_aa', 'New words.'), limit('lim_bb', 'Kept.'), limit('lim_cc', 'Later.'))]);
    expect(found.map((w) => w.id)).toEqual(['lim_aa', 'lim_cc']);
    expect(found[0]?.message).toContain('note');
    expect(found[1]?.message).toContain('not in the export');
  });
  it('ignores files it cannot read, and card changes', () => {
    expect(frozenWarnings(state, [{ name: 'a.json', text: '{' }, { name: 'c.json', text: JSON.stringify({ schemaVersion: 'card-changes-1' }) }])).toEqual([]);
  });
});
