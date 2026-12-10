/** Step 9.3 design step 4c: three importer additions. Hand-made records; no real names are read. */
import { describe, expect, it } from 'vitest';
import type { AnyRecord, CanonicalState, Reaction } from '@/core/schema';
import { chemClass, cl, reaction, reagent, rg, sp, species, stateOf } from '@/test-support/graph-state';
import type { ContentPorts } from './contracts';
import { planContentImport } from './plan';

const NOW = '2026-12-10T10:00:00.000Z';
const alkenes = chemClass('alkene', 'Alkenes', 'functional_group');
const alcohols = chemClass('alcohol', 'Alcohols', 'functional_group');
const propene = species('propene', 'Propene', { classes: ['alkene'] });
const ethene = species('ethene', 'Ethene', { classes: ['alkene'] });
const water = species('water', 'Water');
const acid = reagent('acid', 'Acid', { families: ['acid'] });

const card = reaction({
  slug: 'card',
  name: 'Hydration',
  scope: 'generic',
  participants: [{ ref: cl('alkene'), role: 'reactant' }, { ref: rg('acid'), role: 'reagent' }],
  outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }],
});
const part = card.participants[0]?.id ?? '';
const withLimits = (...limits: unknown[]): Reaction => ({ ...card, applicability: { limits } }) as unknown as Reaction;
const limit = (when: unknown) => ({ id: 'lim_one', participantId: part, when, effect: 'no_reaction', note: 'Too crowded.' });
const example: Reaction = {
  ...reaction({ slug: 'example', name: 'Propene example', scope: 'specific', participants: [{ ref: sp('propene'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: sp('water') }] }] }),
  instanceOfId: card.id,
};

const meta = { tags: [], citations: [], provenance: card.provenance, review: card.review };
const record = (value: Record<string, unknown>): AnyRecord => ({ ...meta, ...value }) as unknown as AnyRecord;
const exam = record({ id: 'exm_main', kind: 'exam', name: 'Main' });
const topic = record({ id: 'top_alkenes', kind: 'topic', name: 'Alkenes', aliases: [], topicKind: 'topic', order: 1 });

const state = (...extra: AnyRecord[]): CanonicalState => stateOf(alkenes, alcohols, propene, ethene, water, acid, exam, topic, ...extra);
const ports: ContentPorts = { now: () => NOW, parseSmiles: () => Promise.resolve({ ok: true }), checkSmarts: () => Promise.resolve({ ok: true }) };
const plan = (body: unknown, from: CanonicalState, over: Partial<ContentPorts> = {}) => planContentImport(from, [{ name: 'x.json', text: JSON.stringify(body) }], { ...ports, ...over });
const cards = (over: Record<string, unknown>) => ({ schemaVersion: 'card-changes-1', ...over });

const newCard = reaction({ slug: 'new', name: 'New card', scope: 'generic', participants: [{ ref: cl('alkene'), role: 'reactant' }], outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }] });
const relevance = record({ id: 'erl_new', kind: 'exam_relevance', target: { kind: 'reaction', id: newCard.id }, examId: 'exm_main', examVersionIds: [], scope: 'official' });
const mapping = record({ id: 'tmp_new', kind: 'topic_mapping', topicId: 'top_alkenes', target: { kind: 'class', id: 'cls_alkene' }, role: 'core' });
const adds = (newRecords: unknown[]) => cards({ changes: [{ id: 'chg-001', op: 'add', newCards: [newCard] }], newRecords });

describe('newRecords: exam relevance and topic mappings for the file’s own cards', () => {
  it('writes them as review_required', async () => {
    const result = await plan(adds([relevance, mapping]), state());
    expect(result.problems).toEqual([]);
    const after = result.after as CanonicalState;
    expect(after.records.exam_relevance['erl_new' as never]?.review.status).toBe('review_required');
    expect(after.records.topic_mapping['tmp_new' as never]?.review.status).toBe('review_required');
    expect(result.rows.map((r) => r.id)).toEqual(expect.arrayContaining(['erl_new', 'tmp_new']));
    expect(result.cardChanges.flatMap((c) => c.written)).toEqual(expect.arrayContaining(['erl_new', 'tmp_new']));
  });
  it('refuses a target that is not a card or a class', async () => {
    const wrong = { ...relevance, target: { kind: 'species', id: 'spc_propene' } };
    const result = await plan(adds([wrong]), state());
    expect(result.problems.map((p) => p.message).join()).toContain('a card or a family');
    expect(result.commands).toEqual([]);
  });
  it('refuses a card that is neither in the file nor in the app', async () => {
    const result = await plan(adds([{ ...relevance, target: { kind: 'reaction', id: 'rxn_nowhere' } }]), state());
    expect(result.problems.map((p) => p.message).join()).toContain('rxn_nowhere');
    expect(result.commands).toEqual([]);
  });
  it('refuses any other kind of record', async () => {
    const result = await plan(adds([{ ...(exam as unknown as Record<string, unknown>), id: 'exm_other' }]), state());
    expect(result.problems.length).toBeGreaterThan(0);
    expect(result.commands).toEqual([]);
  });
});

describe('movedExamples with toCardId null', () => {
  const orphan = cards({ changes: [{ id: 'chg-002', op: 'add', movedExamples: [{ exampleId: example.id, toCardId: null }] }] });
  it('makes the example parentless and lists it', async () => {
    const result = await plan(orphan, state(card, example));
    expect(result.problems).toEqual([]);
    const after = result.after?.records.reaction[example.id as never] as Reaction;
    expect(Object.hasOwn(after, 'instanceOfId')).toBe(false);
    expect(after.review.status).toBe('review_required');
    expect(result.cardChanges[0]?.moved).toEqual([`${example.id} to no general card (was ${card.id})`]);
  });
  it('refuses an example that does not exist', async () => {
    const result = await plan(orphan, state(card));
    expect(result.problems.map((p) => p.id)).toContain(example.id);
  });
});

describe('possible contradiction: pairs the dataset’s limits exclude are not listed', () => {
  const fact = (reactant: { kind: string; id: string }) => ({
    id: 'nrf_pair',
    kind: 'no_reaction_fact',
    reactant,
    reagent: { kind: 'reagent', id: 'rgt_acid' },
    reason: 'Nothing happens.',
    tags: [],
    citations: [],
    provenance: card.provenance,
    review: card.review,
  });
  const facts = (reactant: { kind: string; id: string }) => ({ schemaVersion: 4, noReactionFacts: [fact(reactant)] });
  const found = async (from: CanonicalState, reactant = { kind: 'species', id: 'spc_propene' }, over: Partial<ContentPorts> = {}) =>
    (await plan(facts(reactant), from, over)).warnings.filter((w) => w.message.startsWith('possible contradiction'));
  const strained = chemClass('strained', 'Strained', 'functional_group', { parents: ['alkene'] });

  it('lists the pair while no limit excludes it', async () => {
    expect(await found(state(card))).toHaveLength(1);
  });
  it('skips a pair a hard limit excludes', async () => {
    expect(await found(state(withLimits(limit({ classId: 'cls_alkene' }))))).toEqual([]);
  });
  it('keeps a pair whose limit only warns', async () => {
    expect(await found(state(withLimits({ ...limit({ classId: 'cls_alkene' }), condition: 'in the cold' })))).toHaveLength(1);
  });
  it('skips a family fact only when every member is excluded', async () => {
    const family = { kind: 'class', id: 'cls_alkene' };
    expect(await found(state(withLimits(limit({ classId: 'cls_alkene' }))), family)).toEqual([]);
    const some = species('cyclopropene', 'Cyclopropene', { classes: ['strained'] });
    expect(await found(state(strained, some, withLimits(limit({ classId: 'cls_strained' }))), family)).toHaveLength(1);
  });
  it('asks the structure checks about a pattern limit', async () => {
    const pattern = state(withLimits(limit({ smarts: 'C=C', match: 'present' })));
    expect(await found(pattern)).toHaveLength(1);
    const chemFacts = () => Promise.resolve({ carbon: {}, matches: { 'C=C': { spc_propene: true, spc_ethene: true } } });
    expect(await found(pattern, { kind: 'species', id: 'spc_propene' }, { chemFacts })).toEqual([]);
  });
});
