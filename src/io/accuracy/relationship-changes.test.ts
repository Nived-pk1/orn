/** Step 9.5e: the two relationship sections of a `card-changes-1` file. Hand-made records; no real names are read. */
import { describe, expect, it } from 'vitest';
import { createCanonicalStore } from '@/core/commands/store';
import type { AnyRecord, CanonicalState, Relationship } from '@/core/schema';
import { chemClass, cl, reaction, sp, species, stateOf } from '@/test-support/graph-state';
import type { ContentPorts } from './contracts';
import { planContentImport } from './plan';

const NOW = '2026-12-13T08:00:00.000Z';
const alkenes = chemClass('alkene', 'Alkenes', 'functional_group');
const water = species('water', 'Water');

const card = (slug: string) =>
  reaction({ slug, name: `Card ${slug}`, scope: 'generic', participants: [{ ref: cl('alkene'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp('water') }] }] });
const oldCard = card('old');
const before = card('before');
const cardA = card('new-a');

const relationship = (slug: string, type: Relationship['type'], from: string, to: string, over: Record<string, unknown> = {}): AnyRecord =>
  ({
    id: `rel_${slug}`,
    kind: 'relationship',
    type,
    from: { kind: 'reaction', id: from },
    to: { kind: 'reaction', id: to },
    note: 'Keep this note.',
    tags: ['mine'],
    citations: [],
    provenance: oldCard.provenance,
    review: oldCard.review,
    ...over,
  }) as unknown as AnyRecord;

const follows = relationship('follows-old', 'follows', 'rxn_old', 'rxn_before');
const base = stateOf(alkenes, water, oldCard, before, follows);

const ports: ContentPorts = {
  now: () => NOW,
  parseSmiles: () => Promise.resolve({ ok: true, formula: 'C3H6' }),
  checkSmarts: () => Promise.resolve({ ok: true }),
};

const split = { id: 'chg-001', op: 'split', oldCardId: 'rxn_old', retireOldCard: true, newCards: [cardA] };
const retarget = { relationshipId: 'rel_follows-old', from: 'rxn_new-a', reasons: ['Only the card end moves.'] };
const fresh = (over: Record<string, unknown> = {}) => ({
  id: 'rel_fresh',
  type: 'alternative_to',
  from: { kind: 'reaction', id: 'rxn_new-a' },
  to: { kind: 'reaction', id: 'rxn_before' },
  note: 'Same type of change.',
  reasons: ['Twin of another pair.'],
  ...over,
});
const doc = (over: Record<string, unknown> = {}) => ({ schemaVersion: 'card-changes-1', changes: [split], retiredCards: ['rxn_old'], relationshipRetargets: [retarget], ...over });
const plan = (body: unknown, state: CanonicalState = base) => planContentImport(state, [{ name: 'card-changes.json', text: JSON.stringify(body) }], ports);
const messages = async (body: unknown, state: CanonicalState = base) => (await plan(body, state)).problems.map((p) => `${p.id}: ${p.message}`).join('\n');
const relOf = (state: CanonicalState, id: string) => state.records.relationship[id as never] as Relationship | undefined;

describe('relationshipRetargets', () => {
  it('without it, a relationship that names the retired card refuses the file', async () => {
    expect(await messages(doc({ relationshipRetargets: [] }))).toContain('rel_follows-old: from refers to rxn_old');
  });

  it('moves an end onto a new card of the same file, so the old card can be retired', async () => {
    const result = await plan(doc());
    expect(result.problems).toEqual([]);
    const after = result.after as CanonicalState;
    expect(after.records.reaction['rxn_old' as never]).toBeUndefined();
    const moved = relOf(after, 'rel_follows-old');
    expect(moved?.from).toEqual({ kind: 'reaction', id: 'rxn_new-a' });
    expect(moved?.to).toEqual({ kind: 'reaction', id: 'rxn_before' });
    const was = follows as unknown as Relationship;
    expect({ type: moved?.type, note: moved?.note, tags: moved?.tags, citations: moved?.citations, review: moved?.review }).toEqual({
      type: was.type,
      note: was.note,
      tags: was.tags,
      citations: was.citations,
      review: was.review,
    });
    const report = result.cardChanges.find((one) => one.id === 'relationship retargets');
    expect(report?.moved).toEqual(['rel_follows-old from: rxn_old to rxn_new-a (Only the card end moves.)']);
    expect(result.rows.find((row) => row.id === 'rel_follows-old')?.change).toBe('changed');
  });

  it('may move both ends in one row', async () => {
    const both = { ...retarget, to: 'rxn_new-b' };
    const result = await plan(doc({ changes: [{ ...split, newCards: [cardA, card('new-b')] }], relationshipRetargets: [both] }));
    expect(result.problems).toEqual([]);
    expect(relOf(result.after as CanonicalState, 'rel_follows-old')?.to).toEqual({ kind: 'reaction', id: 'rxn_new-b' });
  });

  it('refuses a missing record, a missing relationship and a row that moves nothing', async () => {
    expect(await messages(doc({ relationshipRetargets: [{ ...retarget, from: 'rxn_nowhere' }] }))).toContain('rel_follows-old: retarget: rxn_nowhere does not exist');
    expect(await messages(doc({ relationshipRetargets: [retarget, { ...retarget, relationshipId: 'rel_absent' }] }))).toContain('rel_absent: retarget: there is no relationship rel_absent');
    expect(await messages(doc({ relationshipRetargets: [{ relationshipId: 'rel_follows-old', reasons: [] }] }))).toContain('neither from nor to');
  });

  it("goes through the store's relationship rules", async () => {
    expect(await messages(doc({ relationshipRetargets: [{ ...retarget, from: 'spc_water' }] }))).toContain('REL-001');
    expect(await messages(doc({ relationshipRetargets: [{ ...retarget, from: 'rxn_before' }] }))).toContain('REL-002');
  });
});

describe('newRelationships', () => {
  it('writes the relationship as review_required', async () => {
    const result = await plan(doc({ newRelationships: [fresh()] }));
    expect(result.problems).toEqual([]);
    const written = relOf(result.after as CanonicalState, 'rel_fresh');
    expect(written?.note).toBe('Same type of change.');
    expect(written?.review.status).toBe('review_required');
    expect(written?.review.reasons).toEqual(['Twin of another pair.']);
    expect(written?.provenance.origin).toBe('import');
    expect(result.cardChanges.find((one) => one.id === 'new relationships')?.written).toEqual(['rel_fresh']);
    expect(result.rows.find((row) => row.id === 'rel_fresh')?.change).toBe('added');
  });

  it.each([
    ['an end its type does not allow', { type: 'follows', from: { kind: 'species', id: 'spc_water' } }, 'REL-001'],
    ['a self-link', { to: { kind: 'reaction', id: 'rxn_new-a' } }, 'REL-002'],
    ['reverse_of with no reverse kind', { type: 'reverse_of' }, 'REL-004'],
    ['a retired card as an end', { to: { kind: 'reaction', id: 'rxn_old' } }, 'refers to rxn_old'],
    ['a missing end', { to: { kind: 'reaction', id: 'rxn_nowhere' } }, 'rxn_nowhere does not exist'],
    ['an ID that is used already', { id: 'rel_follows-old' }, 'this ID is used already'],
    ['an unknown key', { weight: 1 }, 'weight'],
  ])('refuses %s', async (_name, over, words) => {
    const result = await plan(doc({ newRelationships: [fresh(over)] }));
    expect(result.problems.map((p) => p.message).join('\n')).toContain(words);
    expect(result.commands).toEqual([]);
  });

  it('accepts reverse_of with its kind', async () => {
    const result = await plan(doc({ newRelationships: [fresh({ type: 'reverse_of', reverseKind: 'synthetic' })] }));
    expect(result.problems).toEqual([]);
  });

  it('refuses a cycle of an acyclic type', async () => {
    const one = relationship('first', 'prerequisite_of', 'rxn_before', 'rxn_new-a');
    const result = await messages(doc({ newRelationships: [fresh({ type: 'prerequisite_of' })] }), stateOf(alkenes, water, oldCard, before, cardA, one));
    // the new card is already there, so the split itself is refused as well; the cycle must be named too
    expect(result).toContain('this ID is used already');
    const second = fresh({ id: 'rel_second', type: 'prerequisite_of', from: { kind: 'reaction', id: 'rxn_before' }, to: { kind: 'reaction', id: 'rxn_new-a' } });
    expect(await messages(doc({ newRelationships: [fresh({ type: 'prerequisite_of' }), second] }))).toContain('REL-005');
  });
});

describe('one import, one undo', () => {
  it('takes back the retarget and the new relationship together', async () => {
    const result = await plan(doc({ newRelationships: [fresh()] }));
    const store = createCanonicalStore({ initial: base, validateInitial: false });
    expect(store.dispatch({ label: 'Import', commands: [...result.commands] }).ok).toBe(true);
    expect(relOf(store.getState(), 'rel_fresh')).toBeDefined();
    store.undo();
    expect(store.getState().records.relationship).toEqual(base.records.relationship);
    expect(store.getState().records.reaction).toEqual(base.records.reaction);
  });
});
