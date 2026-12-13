/**
 * Step 4b: what only a `card-changes-1` file does, after its records are in the batch: examples move, limits are retargeted, exam relevance
 * and topic mappings are copied, condition variants are added, and a retired card is deleted once nothing at all refers to it.
 */
import { countRecordRichTextLinks, expandRecordRichTextLinks, referenceEngine } from '@/core/references';
import type { AnyRecord, Reaction } from '@/core/schema';
import { add, change, find, previewOf, problem, type Batch } from './batch';
import type { CardChange, CardWork } from './collected';
import { relationshipChanges } from './relationship-changes';
import type { CardChangeReport, IdMapEntry } from './contracts';

interface Report extends CardChangeReport {
  readonly written: string[];
  readonly moved: string[];
  readonly copied: string[];
  readonly deleted: string[];
  readonly handWork: string[];
  readonly links: string[];
}

const COPIED_KINDS = ['exam_relevance', 'topic_mapping'] as const;
type Copied = AnyRecord & { target: { kind: string; id: string }; review: { reasons: string[]; reviewedAt?: string } };

const reportOf = (file: string, id: string, op: string): Report => ({ file, id, op, written: [], moved: [], copied: [], deleted: [], handWork: [], links: [] });

export const retiredCards = (work: readonly CardWork[]): string[] => work.flatMap((one) => one.changes.flatMap((c) => (c.retire && c.oldCardId !== undefined ? [c.oldCardId] : [])));

function moves(batch: Batch, file: string, card: CardChange, report: Report): void {
  for (const { exampleId, toCardId, note } of card.moved) {
    const example = find(batch, 'reaction', exampleId) as Reaction | undefined;
    if (example === undefined) problem(batch, file, exampleId, `${card.id} moves it, but it does not exist`);
    // a split hands its examples to its own new cards; an add may also give a parentless example an existing general card
    else if (toCardId === null) {
      const was = example.instanceOfId === undefined ? '' : ` (was ${example.instanceOfId})`;
      change(batch, file, 'reaction', exampleId, `no longer an example of a general card${was}`, [], () => ({ instanceOfId: undefined }));
      report.moved.push(`${exampleId} to no general card${was}`);
    } else if (card.retire && !card.newIds.includes(toCardId)) problem(batch, file, exampleId, `${card.id} moves it to ${toCardId}, which is not one of its new cards`);
    else if (find(batch, 'reaction', toCardId) === undefined) problem(batch, file, exampleId, `${card.id} moves it to ${toCardId}, which does not exist`);
    else {
      const from = example.instanceOfId;
      change(batch, file, 'reaction', exampleId, `now an example of ${toCardId}${from === undefined ? '' : ` (was ${from})`}`, [], () => ({ instanceOfId: toCardId }));
      report.moved.push(`${exampleId} to ${toCardId}`);
    }
    if (note !== undefined && note !== '') report.handWork.push(`${exampleId}: ${note}`);
  }
}

function retargets(batch: Batch, work: CardWork, report: Report): void {
  const { file } = work;
  for (const { reactionId, limitId, from, to } of work.retargets) {
    const reaction = find(batch, 'reaction', reactionId) as Reaction | undefined;
    const limit = reaction?.applicability?.limits.find((one) => one.id === limitId);
    if (reaction === undefined || limit === undefined) problem(batch, file, limitId, `retarget: there is no limit ${limitId} on ${reactionId}`);
    else if (limit.insteadReactionId !== from) problem(batch, file, limitId, `retarget: it points at ${limit.insteadReactionId ?? 'nothing'}, not at ${from}`);
    else if (find(batch, 'reaction', to) === undefined) problem(batch, file, limitId, `retarget: reaction ${to} does not exist`);
    else {
      change(batch, file, 'reaction', reactionId, `limit ${limitId} now points at ${to}`, [], (record) => {
        const current = (record as Reaction).applicability;
        return { applicability: { ...current, limits: (current?.limits ?? []).map((one) => (one.id === limitId ? { ...one, insteadReactionId: to } : one)) } };
      });
      report.moved.push(`limit ${limitId} on ${reactionId}: ${from} to ${to}`);
    }
  }
}

function freeId(batch: Batch, kind: (typeof COPIED_KINDS)[number], source: string, index: number): string {
  const [prefix, body] = [source.slice(0, 4), source.slice(4, 58)];
  for (let n = index; ; n += 1) {
    const id = `${prefix}${body}-${n}`;
    if (find(batch, kind, id) === undefined) return id;
  }
}

/** Exam relevance and topic mappings of a retired card go to every new card of its change; the originals are deleted with it. */
function copies(batch: Batch, file: string, card: CardChange, report: Report): void {
  const old = card.oldCardId as string;
  for (const kind of COPIED_KINDS) {
    for (const source of Object.values(batch.state.records[kind]) as unknown as Copied[]) {
      if (source.target.kind !== 'reaction' || source.target.id !== old) continue;
      card.newIds.forEach((to, index) => {
        const id = freeId(batch, kind, source.id, index + 1);
        const { reviewedAt: _gone, ...review } = source.review;
        const copy = { ...source, id, target: { kind: 'reaction', id: to }, review: { ...review, reasons: [...review.reasons, `Copied from ${source.id} (on ${old}) by ${card.id}`].slice(-32) } };
        add(batch, file, copy as unknown as AnyRecord, `copied from ${source.id} to ${to}`);
        report.copied.push(`${id} from ${source.id} to ${to}`);
      });
      batch.deleted.set(source.id, { file, ref: { kind, id: source.id } as never, detail: `copied to the new cards of ${card.id}` });
      report.deleted.push(source.id);
    }
  }
}

function variants(batch: Batch, file: string, card: CardChange, used: Set<string>, report: Report): void {
  const wanted = card.variants;
  if (wanted === undefined) return;
  const reaction = find(batch, 'reaction', wanted.reactionId) as Reaction | undefined;
  if (reaction === undefined) return problem(batch, file, wanted.reactionId, `reaction ${wanted.reactionId} does not exist`);
  const found = batch.problems.length;
  for (const variant of wanted.list) {
    if (used.has(variant.id)) problem(batch, file, variant.id, 'this condition variant ID is used already');
    used.add(variant.id);
    for (const id of variant.participantIds) if (!reaction.participants.some((p) => p.id === id)) problem(batch, file, variant.id, `participant ${id} is not part of ${reaction.id}`);
    if (variant.stageId !== undefined && !reaction.stages.some((s) => s.id === variant.stageId)) problem(batch, file, variant.id, `stage ${variant.stageId} is not part of ${reaction.id}`);
  }
  if (batch.problems.length > found) return;
  const count = wanted.list.length;
  change(batch, file, 'reaction', reaction.id, `${count} condition variant${count === 1 ? '' : 's'} added`, wanted.reasons, (record) => ({
    conditionVariants: [...(record as Reaction).conditionVariants, ...wanted.list],
  }));
  report.written.push(...wanted.list.map((variant) => `${variant.id} on ${reaction.id}`));
}

/** A limit of a retired card is carried when a new card has it, under its ID or under its ID with the new card as a suffix. */
function oldLimits(batch: Batch, file: string, card: CardChange, droppedByFile: readonly string[], report: Report): void {
  const old = batch.state.records.reaction[card.oldCardId as never] as Reaction | undefined;
  const limits: readonly string[] = (old?.applicability?.limits ?? []).map((l) => l.id);
  for (const id of card.dropped) if (!limits.includes(id)) problem(batch, file, id, `droppedLimits: it is not a limit of ${card.oldCardId}`);
  for (const id of limits) {
    if (card.dropped.includes(id) || droppedByFile.includes(id) || card.limitIds.some((next) => next === id || next.startsWith(`${id}-`))) continue;
    batch.warnings.push({ file, id, message: `${id}, a limit of ${card.oldCardId}, is not carried to a new card (${card.id} neither writes it nor drops it by name)` });
    report.handWork.push(`${id}: not carried to a new card`);
  }
}

interface Retiring {
  readonly file: string;
  readonly change: string;
  readonly news: readonly string[];
  readonly report: Report;
}

/** A text link to a retired card becomes a link to every new card of its change, in the app's notes and in the file's alike; each is listed. */
function relink(batch: Batch, retiring: ReadonlyMap<string, Retiring>): void {
  const map = new Map([...retiring].map(([old, one]) => [old, one.news] as const));
  for (const table of Object.values(previewOf(batch).records)) {
    for (const record of Object.values(table) as AnyRecord[]) {
      // a record with no review fields cannot wait for review: its link is left, and refuses below
      if (map.has(record.id) || !('review' in record)) continue;
      const result = expandRecordRichTextLinks(record, map);
      if (result.found.length === 0) continue;
      const olds = [...new Set(result.found)];
      const file = (retiring.get(olds[0] as string) as Retiring).file;
      change(batch, file, record.kind, record.id, `text links to ${olds.join(', ')} now point at the new cards`, [], () => result.record as unknown as Record<string, unknown>);
      for (const old of olds) {
        const one = retiring.get(old) as Retiring;
        const count = result.found.filter((id) => id === old).length;
        one.report.links.push(`${record.id}: ${old} to ${one.news.join(', ')} (${count} link${count === 1 ? '' : 's'})`);
      }
    }
  }
}

/** Anything left that names a retired card refuses the change, naming the record: nothing may dangle. */
function dangling(batch: Batch, from: ReadonlyMap<string, { file: string; change: string }>, saved: readonly string[]): void {
  const ids = new Set(from.keys());
  const preview = previewOf(batch);
  for (const table of Object.values(preview.records)) {
    for (const record of Object.values(table) as AnyRecord[]) {
      if (ids.has(record.id)) continue;
      for (const ref of referenceEngine.extract(record)) {
        const why = from.get(ref.targetId);
        if (why === undefined) continue;
        const index = /^applicability\.limits\[(\d+)\]/.exec(ref.path)?.[1];
        const limit = index === undefined ? undefined : (record as Reaction).applicability?.limits[Number(index)];
        problem(batch, why.file, record.id, `${limit === undefined ? ref.path : `limit ${limit.id}`} refers to ${ref.targetId}, which ${why.change} deletes: retarget, move or remove it first`);
      }
      if (countRecordRichTextLinks(record, ids) === 0) continue;
      for (const [id, why] of from) {
        if (countRecordRichTextLinks(record, new Set([id])) > 0) problem(batch, why.file, record.id, `a text link refers to ${id}, which ${why.change} deletes`);
      }
    }
  }
  for (const id of saved) {
    const why = from.get(id);
    if (why !== undefined) problem(batch, why.file, id, `a saved item: the record is starred, and ${why.change} deletes it; remove the star first`);
  }
}

/** Everything in the order of ruling 8: moves and retargets, then copies, then variants, then deletions. */
export function cardOperations(batch: Batch, work: readonly CardWork[], saved: readonly string[]): { reports: CardChangeReport[]; idMap: IdMapEntry[] } {
  const reports: CardChangeReport[] = [];
  const idMap: IdMapEntry[] = [];
  const retiring = new Map<string, Retiring>();
  const used = new Set<string>(Object.values(batch.state.records.reaction).flatMap((r) => r.conditionVariants.map((v) => v.id as string)));
  const written = (ids: readonly string[]) => ids.filter((id) => batch.written.get(id)?.change === 'added');

  for (const one of work) {
    const { file } = one;
    const own = one.changes.map((card) => ({ card, report: reportOf(file, card.id, card.op) }));
    if (one.prerequisiteIds.length > 0) reports.push({ ...reportOf(file, 'prerequisites', 'before the changes'), written: written(one.prerequisiteIds) });
    reports.push(...own.map(({ report }) => report));
    if (one.extraIds.length > 0) reports.push({ ...reportOf(file, 'new examples, facts and records', 'as in other content files'), written: written(one.extraIds) });

    for (const { card, report } of own) {
      report.written.push(...written(card.newIds), ...card.limitIds);
      moves(batch, file, card, report);
    }
    if (one.retargets.length > 0) {
      const report = reportOf(file, 'limit retargets', 'retarget');
      reports.push(report);
      retargets(batch, one, report);
    }
    // before any old card is retired: an end that stays on it would refuse the file
    reports.push(...relationshipChanges(batch, one));
    for (const { card, report } of own) {
      if (!card.retire || card.oldCardId === undefined) continue;
      if (batch.state.records.reaction[card.oldCardId as never] === undefined) {
        problem(batch, file, card.oldCardId, `${card.id} splits it, but it does not exist`);
        continue;
      }
      retiring.set(card.oldCardId, { file, change: card.id, news: card.newIds, report });
      idMap.push({ old: card.oldCardId, news: card.newIds });
      copies(batch, file, card, report);
      oldLimits(batch, file, card, one.dropped, report);
    }
    for (const { card, report } of own) variants(batch, file, card, used, report);

    const listed = one.retiredCards;
    const retired = retiredCards([one]);
    const onRetired = new Set<string>(retired.flatMap((id) => ((batch.state.records.reaction[id as never] as Reaction | undefined)?.applicability?.limits ?? []).map((l) => l.id as string)));
    for (const id of one.dropped) if (!onRetired.has(id)) problem(batch, file, id, 'droppedLimits: it is not a limit of a retired card');
    if (listed !== undefined) {
      const differ = [...listed.filter((id) => !retired.includes(id)), ...retired.filter((id) => !listed.includes(id))];
      if (differ.length > 0) problem(batch, file, file, `retiredCards does not match the changes: ${differ.join(', ')}`);
    }
    for (const { card, report } of own) {
      if (card.oldCardId === undefined || !retiring.has(card.oldCardId)) continue;
      batch.deleted.set(card.oldCardId, { file, ref: { kind: 'reaction', id: card.oldCardId } as never, detail: `replaced by ${card.newIds.join(', ')}` });
      report.deleted.push(card.oldCardId);
    }
  }
  if (retiring.size > 0) {
    relink(batch, retiring);
    dangling(batch, retiring, saved);
  }
  return { reports, idMap };
}
