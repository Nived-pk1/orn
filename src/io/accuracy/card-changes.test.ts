/** Step 9.3 design step 4b: the card-changes plan. Hand-made records; no real names are read. */
import { describe, expect, it } from 'vitest';
import { createCanonicalStore } from '@/core/commands/store';
import type { AnyRecord, CanonicalState, Reaction } from '@/core/schema';
import { chemClass, cl, reaction, reagent, rg, sp, species, stateOf } from '@/test-support/graph-state';
import type { ContentFile, ContentPorts } from './contracts';
import { planContentImport } from './plan';

const NOW = '2026-12-10T10:00:00.000Z';
const alkenes = chemClass('alkene', 'Alkenes', 'functional_group');
const alcohols = chemClass('alcohol', 'Alcohols', 'functional_group');
const propene = species('propene', 'Propene', { classes: ['alkene'] });
const water = species('water', 'Water');
const acid = reagent('acid', 'Acid', { families: ['acid'] });

const general = (slug: string): Reaction =>
  reaction({
    slug,
    name: `Card ${slug}`,
    scope: 'generic',
    participants: [{ ref: cl('alkene'), role: 'reactant' }, { ref: sp('water'), role: 'reactant' }, { ref: rg('acid'), role: 'reagent' }],
    outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }],
  });
const oldPlain = general('old');
const part = (card: Reaction): string => card.participants[0]?.id ?? '';
const limit = (id: string, card: Reaction, over: Record<string, unknown> = {}) => ({ id, participantId: part(card), when: { classId: 'cls_alkene' }, effect: 'no_reaction', note: 'Too crowded.', ...over });
const withLimits = (card: Reaction, ...limits: unknown[]): Reaction => ({ ...card, applicability: { limits } }) as unknown as Reaction;
const oldCard = withLimits(oldPlain, limit('lim_one', oldPlain), limit('lim_two', oldPlain));
const otherPlain = general('other');
const otherCard = withLimits(otherPlain, limit('lim_pointer', otherPlain, { effect: 'other_reaction', insteadReactionId: 'rxn_old' }));
const example: Reaction = {
  ...reaction({
    slug: 'propene-example',
    name: 'Propene example',
    scope: 'specific',
    participants: [{ ref: sp('propene'), role: 'reactant' }],
    outcomes: [{ sel: 'major', products: [{ ref: sp('water') }] }],
  }),
  instanceOfId: oldPlain.id,
};

const meta = { tags: [], citations: [], provenance: oldPlain.provenance, review: oldPlain.review };
const record = (value: Record<string, unknown>): AnyRecord => ({ ...meta, ...value }) as unknown as AnyRecord;
const exam = record({ id: 'exm_main', kind: 'exam', name: 'Main' });
const topic = record({ id: 'top_alkenes', kind: 'topic', name: 'Alkenes', aliases: [], topicKind: 'topic', order: 1 });
const relevance = record({ id: 'erl_old', kind: 'exam_relevance', target: { kind: 'reaction', id: 'rxn_old' }, examId: 'exm_main', examVersionIds: [], scope: 'official', importance: 4 });
const mapping = record({ id: 'tmp_old', kind: 'topic_mapping', topicId: 'top_alkenes', target: { kind: 'reaction', id: 'rxn_old' }, role: 'core' });

const base = stateOf(alkenes, alcohols, propene, water, acid, oldCard, otherCard, example, exam, topic, relevance, mapping);

const ports: ContentPorts = {
  now: () => NOW,
  parseSmiles: () => Promise.resolve({ ok: true, formula: 'C3H6' }),
  checkSmarts: () => Promise.resolve({ ok: true }),
};

const cardA = general('new-a');
const cardB = general('new-b');
const retarget = { file: 'x.json', reactionId: 'rxn_other', limitId: 'lim_pointer', field: 'insteadReactionId', from: 'rxn_old', to: 'rxn_new-a' };
const split = (over: Record<string, unknown> = {}) => ({
  id: 'chg-001',
  op: 'split',
  oldCardId: 'rxn_old',
  retireOldCard: true,
  newCards: [cardA, cardB],
  movedExamples: [{ exampleId: 'rxn_propene-example', toCardId: 'rxn_new-a', note: 'Fix roles by hand.' }],
  limits: [{ reactionId: 'rxn_new-a', applicability: { limits: [limit('lim_one', cardA)] }, review: { lifecycle: 'draft', status: 'review_required', reasons: ['lim_one: SURE'] } }],
  carbonChange: [],
  note: 'One card per kind.',
  ...over,
});
const doc = (over: Record<string, unknown> = {}) => ({ schemaVersion: 'card-changes-1', changes: [split()], limitRetargets: [retarget], retiredCards: ['rxn_old'], ...over });
const file = (body: unknown, name = 'card-changes.json'): ContentFile => ({ name, text: JSON.stringify(body) });
const plan = (body: unknown = doc(), state: CanonicalState = base, over: Partial<ContentPorts> = {}) => planContentImport(state, [file(body)], { ...ports, ...over });
const messages = async (body: unknown, state: CanonicalState = base, over: Partial<ContentPorts> = {}) =>
  (await plan(body, state, over)).problems.map((p) => `${p.id}: ${p.message}`).join('\n');
const plus = (...extra: AnyRecord[]): CanonicalState => stateOf(...Object.values(base.records).flatMap((table) => Object.values(table) as AnyRecord[]), ...extra);
const reactionOf = (state: CanonicalState, id: string) => state.records.reaction[id as never] as Reaction | undefined;

describe('a split that retires the old card', () => {
  it('writes the new cards and deletes the old one', async () => {
    const result = await plan();
    expect(result.problems).toEqual([]);
    const after = result.after as CanonicalState;
    expect(reactionOf(after, 'rxn_old')).toBeUndefined();
    expect(reactionOf(after, 'rxn_new-a')?.review.status).toBe('review_required');
    expect(reactionOf(after, 'rxn_new-a')?.applicability?.limits.map((l) => l.id)).toEqual(['lim_one']);
    expect(reactionOf(after, 'rxn_new-b')).toBeDefined();
  });
  it('moves the examples and lists the note as hand work', async () => {
    const result = await plan();
    expect(reactionOf(result.after as CanonicalState, 'rxn_propene-example')?.instanceOfId).toBe('rxn_new-a');
    expect(result.cardChanges[0]?.handWork.join()).toContain('Fix roles by hand.');
  });
  it('retargets a limit that was already in the dataset', async () => {
    const after = (await plan()).after as CanonicalState;
    expect(reactionOf(after, 'rxn_other')?.applicability?.limits[0]?.insteadReactionId).toBe('rxn_new-a');
    expect(reactionOf(after, 'rxn_other')?.review.status).toBe('review_required');
  });
  it('copies exam relevance and topic mappings to every new card, then deletes the old ones', async () => {
    const after = (await plan()).after as CanonicalState;
    const copies = Object.values(after.records.exam_relevance);
    expect(copies.map((r) => r.target.id).sort()).toEqual(['rxn_new-a', 'rxn_new-b']);
    expect(copies.map((r) => [r.examId, r.scope, r.importance, r.review.status])).toEqual(Array(2).fill(['exm_main', 'official', 4, 'review_required']));
    expect(Object.values(after.records.topic_mapping).map((r) => r.target.id).sort()).toEqual(['rxn_new-a', 'rxn_new-b']);
    expect(after.records.exam_relevance['erl_old' as never]).toBeUndefined();
    expect(after.records.topic_mapping['tmp_old' as never]).toBeUndefined();
  });
  it('reports per change what is written, moved, copied and deleted, and the old to new map', async () => {
    const result = await plan();
    const [one, retargets] = result.cardChanges;
    expect(one?.written).toEqual(expect.arrayContaining(['rxn_new-a', 'rxn_new-b']));
    expect(one?.moved.join()).toContain('rxn_propene-example');
    expect(one?.copied).toHaveLength(4);
    expect([...(one?.deleted ?? [])].sort()).toEqual(['erl_old', 'rxn_old', 'tmp_old']);
    expect(retargets?.moved.join()).toContain('lim_pointer');
    expect(result.idMap).toEqual([{ old: 'rxn_old', news: ['rxn_new-a', 'rxn_new-b'] }]);
    expect(result.rows.filter((r) => r.change === 'deleted').map((r) => r.id).sort()).toEqual(['erl_old', 'rxn_old', 'tmp_old']);
  });
  it('warns about an old limit that no new card carries, unless the file drops it by name', async () => {
    expect((await plan()).warnings.map((w) => w.message).join()).toContain('lim_two');
    const dropped = await plan(doc({ changes: [split({ droppedLimits: [{ limitId: 'lim_two', why: 'Not true of either.' }] })] }));
    expect(dropped.warnings.map((w) => w.message).join()).not.toContain('lim_two');
    expect(dropped.problems).toEqual([]);
  });
  it('counts a limit whose ID got the new card as a suffix as carried', async () => {
    const limits = [{ reactionId: 'rxn_new-a', applicability: { limits: [limit('lim_one', cardA), limit('lim_two-new-a', cardA)] } }];
    expect((await plan(doc({ changes: [split({ limits })] }))).warnings.map((w) => w.message).join()).not.toContain('is not carried');
  });
  it('creates and changes before it deletes, and one undo restores the exact state', async () => {
    const result = await plan();
    const types = result.commands.map((c) => c.type);
    expect(types.indexOf('record.delete')).toBeGreaterThan(types.lastIndexOf('record.create'));
    expect(types.indexOf('record.delete')).toBeGreaterThan(types.lastIndexOf('record.update'));
    const store = createCanonicalStore({ initial: base });
    expect(store.dispatch({ label: 'Import content', commands: result.commands }).ok).toBe(true);
    expect(store.historyLabels().undo).toHaveLength(1);
    store.undo();
    expect(store.getState().records).toEqual(base.records);
  });
  it('is deterministic', async () => {
    expect(await plan()).toEqual(await plan());
  });
});

describe('anything else that still refers to the old card refuses', () => {
  it('a relationship', async () => {
    const rel = record({ id: 'rel_one', kind: 'relationship', type: 'related_to', from: { kind: 'reaction', id: 'rxn_old' }, to: { kind: 'reaction', id: 'rxn_other' } });
    const result = await plan(doc(), plus(rel));
    expect(result.commands).toEqual([]);
    expect(result.problems.map((p) => p.id)).toEqual(['rel_one']);
    expect(result.problems[0]?.message).toContain('rxn_old');
  });
  it('a limit elsewhere that is not retargeted, naming the limit', async () => {
    expect(await messages(doc({ limitRetargets: [] }))).toMatch(/rxn_other: .*lim_pointer/);
  });
  it('an example that is not moved', async () => {
    expect(await messages(doc({ changes: [split({ movedExamples: [] })] }))).toContain('rxn_propene-example');
  });
  it('a saved (starred) record', async () => {
    expect(await messages(doc(), base, { savedIds: () => ['rxn_old'] })).toContain('starred');
  });
});

describe('text links to a retired card', () => {
  const linked = { ...general('linked'), studyNotes: 'See [[rxn_old]], or [[rxn_old|the old one]]. Not [[rxn_other]].' } as unknown as AnyRecord;

  it('become links to every new card, listed, and the record waits for review', async () => {
    const result = await plan(doc(), plus(linked));
    expect(result.problems).toEqual([]);
    const after = reactionOf(result.after as CanonicalState, 'rxn_linked') as Reaction;
    expect(after.studyNotes).toBe('See [[rxn_new-a]], [[rxn_new-b]], or [[rxn_new-a|the old one]], [[rxn_new-b|the old one]]. Not [[rxn_other]].');
    expect(after.review.status).toBe('review_required');
    expect(result.cardChanges[0]?.links).toEqual(['rxn_linked: rxn_old to rxn_new-a, rxn_new-b (2 links)']);
    expect(result.rows.find((r) => r.id === 'rxn_linked')?.change).toBe('changed');
  });
  it('in a new card of the file too', async () => {
    const card = { ...cardB, studyNotes: 'Was [[rxn_old]].' };
    const result = await plan(doc({ changes: [split({ newCards: [cardA, card] })] }));
    expect(result.problems).toEqual([]);
    expect(reactionOf(result.after as CanonicalState, 'rxn_new-b')?.studyNotes).toBe('Was [[rxn_new-a]], [[rxn_new-b]].');
    expect(result.cardChanges[0]?.links).toEqual(['rxn_new-b: rxn_old to rxn_new-a, rxn_new-b (1 link)']);
  });
});

describe('refused', () => {
  it('an unknown field, with its path, and still checks the rest', async () => {
    const bad = { ...cardA, conditionVariants: [{ id: 'cvr_one', label: 'Hot', parameters: { solventCharacter: [], activation: [], other: [], parsedFields: [] }, participantIds: [], scopeSmarts: 'c=O' }] };
    const found = (await plan(doc({ changes: [split({ newCards: [bad, cardB] })] }))).problems;
    expect(found).toHaveLength(1);
    expect(found[0]?.message).toContain('changes[0].newCards[0].conditionVariants.0');
    expect(found[0]?.message).toContain('scopeSmarts');
    expect(await messages(doc({ extra: 1 }))).toContain('extra');
    expect(await messages(doc({ changes: [split({ colour: 'red' })] }))).toContain('colour');
  });
  it('an ID that is used already', async () => {
    expect(await messages(doc({ changes: [split({ newCards: [cardA, general('other')] })] }))).toMatch(/rxn_other: this ID is used already/);
    const limits = [{ reactionId: 'rxn_new-a', applicability: { limits: [limit('lim_pointer', cardA)] } }];
    expect(await messages(doc({ changes: [split({ limits })] }))).toContain('lim_pointer');
  });
  it('a retarget whose limit does not point where the file says, a move to a card of another change, a wrong retired list', async () => {
    expect(await messages(doc({ limitRetargets: [{ ...retarget, from: 'rxn_new-b' }] }))).toContain('lim_pointer');
    expect(await messages(doc({ limitRetargets: [retarget, { ...retarget, limitId: 'lim_none' }] }))).toContain('lim_none');
    expect(await messages(doc({ changes: [split({ movedExamples: [{ exampleId: 'rxn_propene-example', toCardId: 'rxn_other' }] })] }))).toContain('rxn_other');
    expect(await messages(doc({ retiredCards: [] }))).toContain('retiredCards');
    expect(await messages(doc({ changes: [split({ droppedLimits: [{ limitId: 'lim_zzz', why: 'x' }] })] }))).toContain('lim_zzz');
  });
});

describe('the shapes of note 09c', () => {
  it('takes droppedLimits for the whole file, and the comment key parentlessNotMoved', async () => {
    const result = await plan(doc({ droppedLimits: [{ limitId: 'lim_two', why: 'Not true of either.' }], parentlessNotMoved: { reason: 'none fits' } }));
    expect(result.problems).toEqual([]);
    expect(result.warnings.map((w) => w.message).join()).not.toContain('is not carried');
    expect(await messages(doc({ droppedLimits: [{ limitId: 'lim_zzz', why: 'x' }] }))).toContain('lim_zzz');
  });
  it('lets an add with no new card move an example to an existing general card', async () => {
    const move = { id: 'chg-009', op: 'add', newCards: [], limits: [], carbonChange: [], movedExamples: [{ exampleId: 'rxn_propene-example', toCardId: 'rxn_other' }] };
    const result = await plan({ schemaVersion: 'card-changes-1', changes: [move] });
    expect(result.problems).toEqual([]);
    expect(reactionOf(result.after as CanonicalState, 'rxn_propene-example')?.instanceOfId).toBe('rxn_other');
    const bad = { ...move, movedExamples: [{ exampleId: 'rxn_propene-example', toCardId: 'rxn_none' }] };
    expect(await messages({ schemaVersion: 'card-changes-1', changes: [bad] })).toContain('rxn_none');
  });
});

describe('add, add-variants and prerequisites', () => {
  const variant = { id: 'cvr_hot', label: 'In hot acid', parameters: { solventCharacter: [], activation: [], other: [], parsedFields: [] }, participantIds: [] };
  const addVariants = (over: Record<string, unknown> = {}) => ({ id: 'chg-002', op: 'add-variants', reactionId: 'rxn_other', variants: [variant], reasons: ['LIKELY - the book'], ...over });
  const only = (...changes: unknown[]) => ({ schemaVersion: 'card-changes-1', changes });

  it('adds condition variants and their reasons to an existing card', async () => {
    const result = await plan(only(addVariants()));
    expect(result.problems).toEqual([]);
    const after = reactionOf(result.after as CanonicalState, 'rxn_other') as Reaction;
    expect(after.conditionVariants.map((v) => v.id)).toEqual(['cvr_hot']);
    expect(after.review.reasons).toContain('LIKELY - the book');
    expect(after.review.status).toBe('review_required');
  });
  it('refuses parameters that do not fit, an unknown participant, and a used variant ID', async () => {
    expect(await messages(only(addVariants({ variants: [{ ...variant, parameters: { medium: 'wet' } }] })))).toContain('parameters');
    expect(await messages(only(addVariants({ variants: [{ ...variant, participantIds: ['prt_none-1'] }] })))).toContain('prt_none-1');
    expect(await messages(only(addVariants({ variants: [variant, variant] })))).toContain('already');
    expect(await messages(only(addVariants({ reactionId: 'rxn_none' })))).toContain('rxn_none');
  });
  it('adds a card with limits, one on an existing card, and writes the prerequisites first', async () => {
    const add = {
      id: 'chg-003',
      op: 'add',
      oldCardId: null,
      retireOldCard: false,
      newCards: [cardA],
      movedExamples: [],
      limits: [{ reactionId: 'rxn_other', applicability: { limits: [limit('lim_more', otherPlain, { when: { classId: 'cls_root' } })] } }],
      carbonChange: [],
    };
    const result = await plan({
      ...only(add),
      prerequisites: {
        newClasses: [{ id: 'cls_root', name: 'A root family', parentIds: [], smarts: null }],
        memberships: [{ speciesId: 'spc_propene', add: ['cls_root'] }],
        newSpecies: [{ id: 'spc_new', name: 'New compound', smiles: 'CCC', classIds: ['cls_root'] }],
        newReagents: [{ id: 'rgt_new', name: 'New reagent', formulaText: 'X', families: ['test_reagent'], description: 'A test.' }],
        alsoNeeded: 'nothing',
      },
    });
    expect(result.problems).toEqual([]);
    expect(result.commands[0]?.type).toBe('record.create');
    const after = result.after as CanonicalState;
    expect(after.records.reagent['rgt_new' as never]).toBeDefined();
    expect(after.records.class['cls_root' as never]).toBeDefined();
    expect(reactionOf(after, 'rxn_other')?.applicability?.limits.map((l) => l.id)).toEqual(['lim_pointer', 'lim_more']);
    expect(result.idMap).toEqual([]);
  });
});
