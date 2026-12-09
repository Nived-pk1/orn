/**
 * Step 4a: the batch against the dataset. Each entry is checked and, when it is sound, written into a table of records to add or change; the
 * references of every written record are then checked, and the whole batch is tried on a store of its own, so a preview says what the real
 * commit would say. Any problem at all means no command.
 */
import { createCanonicalStore } from '@/core/commands/store';
import type { DomainCommand } from '@/core/commands/contracts';
import { referenceEngine } from '@/core/references';
import { LIMITS, type AnyRecord, type CanonicalState, type Reaction, type RecordKind } from '@/core/schema';
import { richTextPlain } from '@/core/text';
import { collect, type Collected } from './collect';
import type { ContentFile, ContentPlan, ContentPorts, ContentProblem, ContentRow } from './contracts';
import { possibleContradictions } from './contradictions';
import { exampleReports, nameOf } from './examples';

interface Written {
  readonly file: string;
  readonly change: 'added' | 'changed';
  record: AnyRecord;
  readonly details: string[];
}

interface Batch {
  readonly state: CanonicalState;
  readonly stamp: string;
  readonly written: Map<string, Written>;
  readonly problems: ContentProblem[];
  readonly nestedIds: Set<string>;
}

/** Every written record carries the day's tag: the review queue filters by it, so the owner finds exactly what an import wrote. */
const tagged = (batch: Batch, tags: readonly string[]): string[] => [...new Set([...tags, `content-${batch.stamp.slice(0, 10)}`])];

const stored = (state: CanonicalState, kind: RecordKind, id: string): AnyRecord | undefined => (state.records[kind] as Record<string, AnyRecord>)[id];
const find = (batch: Batch, kind: RecordKind, id: string): AnyRecord | undefined => batch.written.get(id)?.record ?? stored(batch.state, kind, id);
const problem = (batch: Batch, file: string, id: string, message: string): void => void batch.problems.push({ file, id, message });

/** A new record: the ID must be free; it is imported now, to be reviewed. */
function add(batch: Batch, file: string, record: AnyRecord, detail: string): void {
  if (find(batch, record.kind, record.id) !== undefined) return problem(batch, file, record.id, 'this ID is used already');
  const fresh = record as AnyRecord & { review: { reasons: string[] } };
  const next = {
    ...fresh,
    tags: tagged(batch, (fresh as unknown as { tags: string[] }).tags),
    provenance: { origin: 'import', createdAt: batch.stamp, updatedAt: batch.stamp },
    review: { ...fresh.review, status: 'review_required', reasons: fresh.review.reasons.length > 0 ? fresh.review.reasons : [`Imported from ${file}`] },
  } as unknown as AnyRecord;
  batch.written.set(record.id, { file, change: 'added', record: next, details: [detail] });
}

/** A change to a record: its lifecycle stays, its review reasons are kept and added to, and it is to be reviewed again. */
function change(batch: Batch, file: string, kind: RecordKind, id: string, detail: string, reasons: readonly string[], patch: (record: AnyRecord) => Partial<Record<string, unknown>>): void {
  const current = find(batch, kind, id) as (AnyRecord & { review: { reasons: string[]; reviewedAt?: string }; provenance: object }) | undefined;
  if (current === undefined) return problem(batch, file, id, `${kind} ${id} does not exist`);
  const all = [...new Set([...current.review.reasons, ...reasons, `Accuracy import (${file}): ${detail}`])];
  if (all.length > LIMITS.reviewReasons) return problem(batch, file, id, `more than ${LIMITS.reviewReasons} review reasons`);
  const { reviewedAt: _gone, ...review } = current.review as { reviewedAt?: string };
  const next = { ...current, ...patch(current), tags: tagged(batch, (current as unknown as { tags: string[] }).tags), provenance: { ...current.provenance, updatedAt: batch.stamp }, review: { ...review, status: 'review_required', reasons: all } } as unknown as AnyRecord;
  const before = batch.written.get(id);
  if (before === undefined) batch.written.set(id, { file, change: 'changed', record: next, details: [detail] });
  else {
    before.record = next;
    before.details.push(detail);
  }
}

const newMeta = (batch: Batch, citations: readonly unknown[] | undefined, reasons: readonly string[] | undefined) => ({
  tags: [],
  citations: citations ?? [],
  provenance: { origin: 'import', createdAt: batch.stamp, updatedAt: batch.stamp },
  review: { lifecycle: 'draft', status: 'review_required', reasons: [...(reasons ?? [])] },
});

async function substances(batch: Batch, entries: Collected, ports: ContentPorts): Promise<void> {
  for (const { file, value } of entries.classes) {
    if (value.smarts !== undefined) {
      const answer = await ports.checkSmarts(value.smarts);
      if (!answer.ok) problem(batch, file, value.id, `SMARTS: ${answer.error}`);
    }
    const record = {
      id: value.id,
      kind: 'class',
      names: { canonical: value.name, common: [], aliases: [] },
      classKind: 'compound_class',
      parentIds: value.parentIds,
      ...(value.smarts === undefined ? {} : { generic: { smarts: value.smarts } }),
      exampleSpeciesIds: [],
      ...(value.description === undefined ? {} : { description: value.description }),
      ...newMeta(batch, value.citations, value.reasons),
    } as unknown as AnyRecord;
    add(batch, file, record, 'new family');
  }
  for (const { file, value } of entries.species) {
    const answer = await ports.parseSmiles(value.smiles);
    if (!answer.ok) {
      problem(batch, file, value.id, `SMILES "${value.smiles}": ${answer.error}`);
      continue;
    }
    const record = {
      id: value.id,
      kind: 'species',
      names: { canonical: value.name, common: [], aliases: [] },
      speciesKind: value.speciesKind ?? 'molecule',
      structure: { format: 'smiles', value: value.smiles },
      ...(answer.formula === undefined ? {} : { formula: answer.formula }),
      ...(answer.charge === undefined || answer.charge === 0 ? {} : { charge: answer.charge }),
      classIds: value.classIds,
      properties: [],
      ...newMeta(batch, value.citations, value.reasons),
    } as unknown as AnyRecord;
    add(batch, file, record, 'new compound');
  }
}

function memberships(batch: Batch, entries: Collected): void {
  for (const { file, value } of entries.memberships) {
    const current = find(batch, 'species', value.speciesId) as { classIds: string[] } | undefined;
    const absent = current === undefined ? [] : (value.remove ?? []).filter((id) => !current.classIds.includes(id));
    if (absent.length > 0) {
      problem(batch, file, value.speciesId, `cannot remove ${absent.join(', ')}: the compound is not in it`);
      continue;
    }
    const named = (ids: readonly string[]): string => ids.map((id) => nameOf(batch.state, { kind: 'class', id } as never)).join(', ');
    const detail = [value.add?.length ? `added to ${named(value.add)}` : '', value.remove?.length ? `removed from ${named(value.remove)}` : ''].filter((x) => x !== '').join('; ');
    change(batch, file, 'species', value.speciesId, detail || 'families unchanged', value.reasons ?? [], (record) => {
      const ids = (record as unknown as { classIds: string[] }).classIds.filter((id) => !(value.remove ?? []).includes(id as never));
      return { classIds: [...new Set([...ids, ...(value.add ?? [])])] };
    });
  }
}

/** The general reaction an entry is about, or a problem. */
function general(batch: Batch, file: string, reactionId: string): Reaction | undefined {
  const reaction = find(batch, 'reaction', reactionId) as Reaction | undefined;
  if (reaction === undefined) return void problem(batch, file, reactionId, `reaction ${reactionId} does not exist`);
  return reaction;
}

async function limits(batch: Batch, entries: Collected, ports: ContentPorts): Promise<void> {
  for (const { file, value } of entries.limits) {
    const reaction = general(batch, file, value.reactionId);
    if (reaction === undefined) continue;
    const found = batch.problems.length;
    if (reaction.scope !== 'generic') problem(batch, file, value.reactionId, 'limits belong to a general reaction only');
    for (const limit of value.applicability.limits) {
      const about = reaction.participants.find((p) => p.id === limit.participantId);
      if (about === undefined) problem(batch, file, limit.id, `participant ${limit.participantId} is not part of ${reaction.id}`);
      else if (about.role !== 'reactant') problem(batch, file, limit.id, `participant ${limit.participantId} is not a reactant`);
      if (batch.nestedIds.has(limit.id)) problem(batch, file, limit.id, 'this limit ID is used already');
      batch.nestedIds.add(limit.id);
      if (limit.insteadReactionId !== undefined && find(batch, 'reaction', limit.insteadReactionId) === undefined) problem(batch, file, limit.id, `"instead" reaction ${limit.insteadReactionId} does not exist`);
      if ('smarts' in limit.when) {
        const answer = await ports.checkSmarts(limit.when.smarts);
        if (!answer.ok) problem(batch, file, limit.id, `SMARTS: ${answer.error}`);
      }
    }
    if (batch.problems.length > found) continue;
    const count = value.applicability.limits.length;
    change(batch, file, 'reaction', value.reactionId, `${count} limit${count === 1 ? '' : 's'} added`, value.review?.reasons ?? [], (record) => {
      const current = (record as Reaction).applicability;
      const complete = value.applicability.complete ?? current?.complete;
      return { applicability: { ...(complete === undefined ? {} : { complete }), limits: [...(current?.limits ?? []), ...value.applicability.limits] } };
    });
  }
}

function carbon(batch: Batch, entries: Collected): void {
  for (const { file, value } of entries.carbonChange) {
    const reaction = general(batch, file, value.reactionId);
    if (reaction === undefined) continue;
    const products = new Set<string>(reaction.outcomes.flatMap((o) => o.products.map((p) => p.id)));
    const next = [...(reaction.carbonChange ?? [])];
    const found = batch.problems.length;
    for (const one of value.carbonChange) {
      if (!reaction.participants.some((p) => p.id === one.reactantParticipantId && p.role === 'reactant')) problem(batch, file, reaction.id, `carbon change: ${one.reactantParticipantId} is not a reactant of this reaction`);
      if (!products.has(one.productId)) problem(batch, file, reaction.id, `carbon change: product ${one.productId} is not part of this reaction`);
      const same = next.find((c) => c.reactantParticipantId === one.reactantParticipantId && c.productId === one.productId);
      if (same === undefined) next.push(one);
      else if (same.delta !== one.delta) problem(batch, file, reaction.id, `carbon change for ${one.productId} is ${same.delta} already; this says ${one.delta}`);
    }
    if (batch.problems.length > found) continue;
    change(batch, file, 'reaction', reaction.id, 'carbon change stated', value.review?.reasons ?? [], () => ({ carbonChange: next }));
  }
}

/** Every ID a written record names must exist, in the dataset or in this batch. */
function references(batch: Batch): void {
  for (const { file, record } of batch.written.values()) {
    for (const ref of referenceEngine.extract(record)) {
      if (ref.targetKind === undefined || find(batch, ref.targetKind, ref.targetId) !== undefined) continue;
      const index = /^applicability\.limits\[(\d+)\]/.exec(ref.path)?.[1];
      const limit = index === undefined ? undefined : (record as Reaction).applicability?.limits[Number(index)];
      problem(batch, file, record.id, `${limit === undefined ? ref.path : limit.id}: ${ref.targetKind} ${ref.targetId} does not exist`);
    }
    const instanceOf = (record as { instanceOfId?: string }).instanceOfId;
    const parent = instanceOf === undefined ? undefined : (find(batch, 'reaction', instanceOf) as Reaction | undefined);
    if (parent !== undefined && parent.scope !== 'generic') problem(batch, file, record.id, `instanceOfId ${parent.id} is not a general reaction`);
  }
}

const rowOf = (after: CanonicalState, { file, change: how, record, details }: Written): ContentRow => ({
  file,
  kind: record.kind,
  id: record.id,
  name: record.kind === 'no_reaction_fact' ? `${nameOf(after, record.reactant)} + ${nameOf(after, record.reagent)}: does not react` : nameOf(after, { kind: record.kind, id: record.id } as never),
  change: how,
  detail: details.join('; '),
});

/** The batch tried on a store of its own: what the real commit would refuse or warn about. */
function dryRun(batch: Batch, commands: readonly DomainCommand[], warnings: ContentProblem[]): CanonicalState | undefined {
  if (commands.length === 0) return batch.state;
  const store = createCanonicalStore({ initial: batch.state, validateInitial: false });
  const result = store.dispatch({ label: 'Content check', commands });
  const found = result.ok ? result.findings : (result.error.findings ?? []);
  for (const finding of found) {
    const written = batch.written.get(finding.subject.id);
    // every imported record is to be reviewed: saying so once per record would bury the real warnings
    if (written === undefined || finding.ruleId === 'RVW-001') continue;
    (finding.severity === 'error' ? batch.problems : warnings).push({ file: written.file, id: finding.subject.id, message: `${finding.ruleId}: ${finding.message}` });
  }
  if (!result.ok && batch.problems.length === 0) problem(batch, '', 'batch', result.error.message);
  return result.ok ? store.getState() : undefined;
}

const plainWords = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** A limit whose condition is the card's own condition (a condition variant label, the stage label, or a stage or variant qualifier or text) says nothing about the compound: listed, never refused. */
function repeatedConditions(preview: CanonicalState, limits: Collected['limits']): ContentProblem[] {
  const found: ContentProblem[] = [];
  for (const { file, value } of limits) {
    const reaction = preview.records.reaction[value.reactionId as never] as Reaction | undefined;
    if (reaction === undefined) continue;
    const parameters = [...reaction.stages.map((s) => s.parameters), ...reaction.conditionVariants.map((v) => v.parameters)];
    const own = new Set(
      [
        ...reaction.conditionVariants.map((v) => v.label),
        ...reaction.stages.flatMap((s) => (s.label === undefined ? [] : [s.label])),
        ...parameters.flatMap((p) => [...p.other, ...(p.text === undefined ? [] : [p.text])]),
      ].map(plainWords),
    );
    own.delete('');
    for (const limit of value.applicability.limits) {
      if (limit.condition === undefined) continue;
      const text = plainWords(richTextPlain(limit.condition, () => undefined));
      if (text !== '' && own.has(text)) {
        found.push({ file, id: limit.id as string, message: "this limit's condition repeats the card's own condition, so it says nothing about the compound: state what is true of the compound, or drop the condition" });
      }
    }
  }
  return found;
}

export async function planContentImport(state: CanonicalState, files: readonly ContentFile[], ports: ContentPorts): Promise<ContentPlan> {
  const entries = collect(files);
  const nestedIds = new Set<string>(Object.values(state.records.reaction).flatMap((r) => (r.applicability?.limits ?? []).map((l) => l.id)));
  const batch: Batch = { state, stamp: ports.now(), written: new Map(), problems: entries.problems, nestedIds };
  await substances(batch, entries, ports);
  for (const { file, value } of entries.reactions) add(batch, file, value, value.instanceOfId === undefined ? 'new reaction' : 'new named example');
  memberships(batch, entries);
  await limits(batch, entries, ports);
  carbon(batch, entries);
  for (const { file, value } of entries.facts) add(batch, file, value, 'new "does not react" fact');
  references(batch);

  const writes = [...batch.written.values()];
  const commands: DomainCommand[] = writes.map((w) => ({ type: w.change === 'added' ? 'record.create' : 'record.update', record: w.record }));
  const warnings: ContentProblem[] = [];
  // a batch with a broken reference is not tried: the store would only say the same again
  const after = batch.problems.length === 0 ? dryRun(batch, commands, warnings) : undefined;

  // the dataset as the sound entries would leave it, to name records and judge the examples
  const tables = Object.fromEntries(Object.entries(state.records).map(([kind, byId]) => [kind, { ...byId }])) as unknown as Record<RecordKind, Record<string, AnyRecord>>;
  for (const { record } of writes) tables[record.kind][record.id] = record;
  const preview = { meta: state.meta, records: tables } as unknown as CanonicalState;

  const clean = batch.problems.length === 0 && after !== undefined;
  const refused = new Set(batch.problems.map((p) => p.id));
  const conditions = entries.limits.flatMap(({ file, value }) =>
    value.applicability.limits.flatMap((limit) =>
      limit.condition === undefined ? [] : [{ file, reactionId: value.reactionId as string, limitId: limit.id as string, condition: richTextPlain(limit.condition, () => undefined) }],
    ),
  );
  warnings.push(...repeatedConditions(preview, entries.limits));
  warnings.push(...possibleContradictions(preview, new Map(writes.map((w) => [w.record.id, w.file] as const))));
  return {
    problems: batch.problems,
    warnings,
    rows: writes.filter((w) => !refused.has(w.record.id)).map((w) => rowOf(preview, w)),
    leftOut: entries.leftOut,
    examples: exampleReports(preview, entries.reactions),
    conditions,
    commands: clean ? commands : [],
    ...(clean ? { after } : {}),
  };
}
