/** Step 4a: the content importer's plan. Hand-made records; no real names are read. */
import { describe, expect, it } from 'vitest';
import { createCanonicalStore } from '@/core/commands/store';
import type { CanonicalState, Reaction, Species } from '@/core/schema';
import { chemClass, cl, reaction, rg, reagent, sp, species, stateOf } from '@/test-support/graph-state';
import type { ContentFile, ContentPorts } from './contracts';
import { planContentImport } from './plan';

const alkenes = chemClass('alkene', 'Alkenes', 'functional_group');
const alcohols = chemClass('alcohol', 'Alcohols', 'functional_group');
const propene = species('propene', 'Propene', { classes: ['alkene'] });
const propanol = species('propan-2-ol', 'Propan-2-ol', { classes: ['alcohol'] });
const water = species('water', 'Water');
const acid = reagent('acid', 'Acid', { families: ['acid'] });
const hydration = reaction({
  slug: 'hydration',
  name: 'Acid hydration',
  scope: 'generic',
  participants: [{ ref: cl('alkene'), role: 'reactant' }, { ref: sp('water'), role: 'reactant' }, { ref: rg('acid'), role: 'reagent' }],
  outcomes: [{ sel: 'major', products: [{ ref: cl('alcohol') }] }],
});
const base: CanonicalState = stateOf(alkenes, alcohols, propene, propanol, water, acid, hydration);
const part = hydration.participants[0]?.id ?? '';
const productId = hydration.outcomes[0]?.products[0]?.id ?? '';

const NOW = '2026-12-08T10:00:00.000Z';
const ports: ContentPorts = {
  now: () => NOW,
  parseSmiles: (smiles) => Promise.resolve(smiles === 'bad' ? { ok: false, error: 'cannot be read' } : { ok: true, formula: 'C4H8' }),
  checkSmarts: (smarts) => Promise.resolve(smarts === 'bad' ? { ok: false, error: 'not a pattern' } : { ok: true }),
};

const file = (body: unknown, name = 'a.json'): ContentFile => ({ name, text: JSON.stringify(body) });
const content = (over: Record<string, unknown>) => ({ schemaVersion: 4, ...over });
const limit = (over: Record<string, unknown> = {}) => ({ id: 'lim_one', participantId: part, when: { classId: 'cls_branched' }, effect: 'no_reaction', note: 'Too crowded.', ...over });
const limits = (...list: unknown[]) => ({ reactionId: hydration.id, applicability: { limits: list }, review: { lifecycle: 'draft', status: 'review_required', reasons: ['lim_one: SURE'] } });
const newClass = { id: 'cls_branched', name: 'Branched alkenes', parentIds: ['cls_alkene'], smarts: '[CX3]=C(C)C' };
const newSpecies = { id: 'spc_methylpropene', name: '2-Methylpropene', smiles: 'CC(=C)C', classIds: ['cls_branched'] };

const example = (slug: string, over: { reagent?: boolean } = {}): Reaction => ({
  ...reaction({
    slug,
    name: `Example ${slug}`,
    scope: 'specific',
    participants: [{ ref: sp('propene'), role: 'reactant' }, { ref: sp('water'), role: 'reactant' }, ...(over.reagent === false ? [] : [{ ref: rg('acid'), role: 'reagent' as const }])],
    outcomes: [{ sel: 'major', products: [{ ref: sp('propan-2-ol') }] }],
  }),
  instanceOfId: hydration.id,
});

const fact = (id: string) => ({
  id,
  kind: 'no_reaction_fact',
  reactant: sp('propene'),
  reagent: rg('acid'),
  reason: 'Because.',
  tags: [],
  citations: [],
  provenance: { origin: 'import', createdAt: NOW, updatedAt: NOW },
  review: { lifecycle: 'draft', status: 'verified', reasons: ['SURE'] },
});

const plan = (...files: ContentFile[]) => planContentImport(base, files, ports);
const messages = async (...files: ContentFile[]) => (await plan(...files)).problems.map((p) => `${p.id}: ${p.message}`).join('\n');

const full = () =>
  file(
    content({
      classes: [newClass],
      species: [newSpecies],
      memberships: [{ speciesId: 'spc_propene', add: ['cls_branched'] }],
      reactions: [example('propene-hydration')],
      limits: [limits(limit())],
      carbonChange: [{ reactionId: hydration.id, carbonChange: [{ reactantParticipantId: part, productId, delta: 0 }] }],
      noReactionFacts: [fact('nrf_propene-acid')],
    }),
  );

describe('a clean batch', () => {
  it('lists every record as added or changed, with no problem', async () => {
    const result = await plan(full());
    expect(result.problems).toEqual([]);
    expect(result.rows.map((r) => `${r.change} ${r.id}`).sort()).toEqual([
      'added cls_branched', 'added nrf_propene-acid', 'added rxn_propene-hydration', 'added spc_methylpropene', 'changed rxn_hydration', 'changed spc_propene',
    ]);
  });
  it('sets every written record to review_required and keeps the lifecycle of a changed one', async () => {
    const after = (await plan(full())).after as CanonicalState;
    const written = [after.records.class['cls_branched' as never], after.records.species['spc_methylpropene' as never], after.records.species[propene.id], after.records.no_reaction_fact['nrf_propene-acid' as never], after.records.reaction['rxn_propene-hydration' as never], after.records.reaction[hydration.id]];
    expect(written.map((r) => (r as { review: { status: string } } | undefined)?.review.status)).toEqual(Array(6).fill('review_required'));
    const changed = after.records.reaction[hydration.id] as Reaction;
    expect(changed.review.lifecycle).toBe(hydration.review.lifecycle);
    expect(changed.review.reasons).toContain('lim_one: SURE');
    expect(changed.applicability?.limits).toHaveLength(1);
    expect(changed.carbonChange).toHaveLength(1);
  });
  it('tags every written record with the day, so the review queue can show exactly this batch', async () => {
    const result = await plan(full());
    const after = result.after as CanonicalState;
    const tags = result.rows.map((row) => (after.records[row.kind] as unknown as Record<string, { tags: string[] }>)[row.id]?.tags);
    expect(tags).toEqual(Array(6).fill(['content-2026-12-08']));
  });
  it('builds a new species from its SMILES', async () => {
    const after = (await plan(full())).after as CanonicalState;
    const made = after.records.species['spc_methylpropene' as never] as Species;
    expect(made.structure).toEqual({ format: 'smiles', value: 'CC(=C)C' });
    expect(made.formula).toBe('C4H8');
  });
  it('is one command batch that one undo removes exactly', async () => {
    const result = await plan(full());
    const store = createCanonicalStore({ initial: base });
    expect(store.dispatch({ label: 'Import content', commands: result.commands }).ok).toBe(true);
    expect(store.historyLabels().undo).toHaveLength(1);
    store.undo();
    expect(store.getState().records).toEqual(base.records);
  });
});

describe('all or nothing', () => {
  it('gives no command when one thing is wrong', async () => {
    const result = await plan(full(), file(content({ memberships: [{ speciesId: 'spc_nobody', add: ['cls_alkene'] }] }), 'b.json'));
    expect(result.commands).toEqual([]);
    expect(result.after).toBeUndefined();
    expect(result.problems.map((p) => p.file)).toEqual(['b.json']);
  });
});

describe('refused', () => {
  it('an unknown key, in the file and in an entry', async () => {
    expect(await messages(file(content({ extra: 1 })))).toContain('extra');
    expect(await messages(file(content({ classes: [{ ...newClass, colour: 'red' }] })))).toContain('colour');
  });
  it('another schema version, text that is not JSON, and a list that is not facts', async () => {
    expect(await messages(file({ schemaVersion: 3 }))).toContain('schemaVersion');
    expect(await messages({ name: 'x.md', text: '# notes' })).toContain('not JSON');
    expect(await messages(file([{ hello: 1 }]))).not.toBe('');
  });
  it('a family, species, book or reaction that does not exist', async () => {
    expect(await messages(file(content({ limits: [limits(limit({ when: { classId: 'cls_nowhere' } }))] })))).toContain('cls_nowhere');
    expect(await messages(file(content({ classes: [{ ...newClass, parentIds: ['cls_nowhere'] }] })))).toContain('cls_nowhere');
    expect(await messages(file(content({ noReactionFacts: [{ ...fact('nrf_xx'), citations: [{ referenceId: 'ref_nowhere' }] }] })))).toContain('ref_nowhere');
    expect(await messages(file(content({ limits: [{ ...limits(limit()), reactionId: 'rxn_nowhere' }] })))).toContain('rxn_nowhere');
  });
  it('a participant or product of another reaction, and a missing "instead" reaction', async () => {
    const classes = [newClass];
    expect(await messages(file(content({ classes, limits: [limits(limit({ participantId: 'prt_other-1' }))] })))).toContain('prt_other-1');
    expect(await messages(file(content({ carbonChange: [{ reactionId: hydration.id, carbonChange: [{ reactantParticipantId: part, productId: 'pdt_other-1-1', delta: 1 }] }] })))).toContain('pdt_other-1-1');
    expect(await messages(file(content({ classes, limits: [limits(limit({ effect: 'other_reaction', insteadReactionId: 'rxn_nowhere' }))] })))).toContain('rxn_nowhere');
  });
  it('an example of a specific reaction, and limits on a specific reaction', async () => {
    const wrong = { ...example('second'), instanceOfId: 'rxn_first' };
    expect(await messages(file(content({ reactions: [example('first'), wrong] })))).toContain('general');
    expect(await messages(file(content({ classes: [newClass], reactions: [example('first')], limits: [{ ...limits(limit()), reactionId: 'rxn_first' }] })))).toContain('general');
  });
  it('an id that is used already, in the dataset or twice in the batch', async () => {
    expect(await messages(file(content({ classes: [{ ...newClass, id: 'cls_alkene' }] })))).toContain('already');
    expect(await messages(file(content({ classes: [newClass] })), file(content({ classes: [newClass] }), 'b.json'))).toContain('already');
    expect(await messages(file(content({ classes: [newClass], limits: [limits(limit(), limit())] })))).toContain('already');
    expect(await messages(file(content({ noReactionFacts: [fact('nrf_aa'), fact('nrf_aa')] })))).toContain('already');
  });
  it('a SMILES or a SMARTS that does not parse, listed, never skipped', async () => {
    expect(await messages(file(content({ species: [{ ...newSpecies, smiles: 'bad', classIds: [] }] })))).toContain('cannot be read');
    expect(await messages(file(content({ classes: [{ ...newClass, smarts: 'bad' }] })))).toContain('not a pattern');
    expect(await messages(file(content({ classes: [newClass], limits: [limits(limit({ when: { smarts: 'bad', match: 'present' } }))] })))).toContain('not a pattern');
  });
  it('removing a family the species is not in, and a second, different carbon change for one pair', async () => {
    expect(await messages(file(content({ memberships: [{ speciesId: 'spc_propene', remove: ['cls_alcohol'] }] })))).toContain('cls_alcohol');
    const change = (delta: number) => ({ reactionId: hydration.id, carbonChange: [{ reactantParticipantId: part, productId, delta }] });
    expect(await messages(file(content({ carbonChange: [change(0), change(1)] })))).toContain('carbon');
  });
  it('too many files', async () => {
    expect(await messages(...Array.from({ length: 33 }, (_, i) => file(content({}), `f${i}.json`)))).toContain('32');
  });
});

describe('what is said', () => {
  it('accepts a bare list of "does not react" facts', async () => {
    expect((await plan(file([fact('nrf_aa')]))).rows.map((r) => r.id)).toEqual(['nrf_aa']);
  });
  it('leaves a test-case file out and says so', async () => {
    const result = await plan(file([{ id: 'x-1', from: 'a', to: 'b', expect: 'must_offer', source: { book: 'b', page: '1' } }], 'cases-x.json'));
    expect(result.problems).toEqual([]);
    expect(result.leftOut.map((l) => l.file)).toEqual(['cases-x.json']);
  });
  it('lists every limit with a condition', async () => {
    const result = await plan(file(content({ classes: [newClass], limits: [limits(limit({ condition: 'cold' }))] })));
    expect(result.conditions).toEqual([{ file: 'a.json', reactionId: hydration.id, limitId: 'lim_one', condition: 'cold' }]);
  });
  it("warns, never refuses, when a limit's condition is the card's own condition", async () => {
    const variant = { id: 'cvr_hot', label: 'In hot acid', parameters: { solventCharacter: [], activation: [], other: [], parsedFields: [] }, participantIds: [] };
    const withVariant = { ...hydration, conditionVariants: [variant] } as unknown as Reaction;
    const state = stateOf(alkenes, alcohols, propene, propanol, water, acid, withVariant);
    const body = content({ classes: [newClass], limits: [limits(limit({ condition: 'in hot acid.' }), limit({ id: 'lim_two', condition: 'cold' }))] });
    const result = await planContentImport(state, [file(body)], ports);
    expect(result.problems).toEqual([]);
    const repeated = result.warnings.filter((w) => w.message.includes("repeats the card's own condition"));
    expect(repeated.map((w) => w.id)).toEqual(['lim_one']);
    expect(result.commands.length).toBeGreaterThan(0);
  });
  it('warns, never refuses, when a "does not react" fact contradicts a card that uses the same reagent', async () => {
    const contradicting = { ...fact('nrf_propene-acid') }; // propene is a stated member of Alkenes, a reactant of the card; Acid is on the card
    const harmless = { ...fact('nrf_propanol-acid'), reactant: sp('propan-2-ol') }; // Alcohols is not a reactant of the card
    const result = await plan(file(content({ noReactionFacts: [contradicting, harmless] })));
    expect(result.problems).toEqual([]);
    const found = result.warnings.filter((w) => w.message.startsWith('possible contradiction'));
    expect(found.map((w) => w.message)).toEqual(['possible contradiction: nrf_propene-acid vs rxn_hydration']);
    expect(found[0]?.id).toBe('nrf_propene-acid');
    expect(result.commands.length).toBeGreaterThan(0);
  });
  it('says which examples can count against a wrong product', async () => {
    const result = await plan(file(content({ reactions: [example('with-everything'), example('no-acid', { reagent: false })] })));
    expect(result.examples.map((e) => [e.id, e.qualifies])).toEqual([['rxn_with-everything', true], ['rxn_no-acid', false]]);
    expect(result.examples[1]?.why).toContain('Acid');
  });
  it('names the limit that points at a missing family', async () => {
    expect(await messages(file(content({ limits: [limits(limit({ when: { classId: 'cls_nowhere' } }))] })))).toContain('lim_one');
  });
  it('does not warn that an imported record needs review: every one does', async () => {
    expect((await plan(full())).warnings.filter((w) => w.message.startsWith('RVW-001'))).toEqual([]);
  });
  it('is deterministic', async () => {
    expect(await plan(full())).toEqual(await plan(full()));
  });
});
