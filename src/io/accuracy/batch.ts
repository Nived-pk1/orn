/** The batch an import plan builds (step 4a; split out in 4b): records to add, change or delete, and every problem and warning found. */
import { LIMITS, type AnyRecord, type CanonicalState, type Reaction, type RecordKind, type RecordRef } from '@/core/schema';
import type { ContentProblem } from './contracts';

export interface Written {
  readonly file: string;
  readonly change: 'added' | 'changed';
  record: AnyRecord;
  readonly details: string[];
}

export interface Deleted {
  readonly file: string;
  readonly ref: RecordRef;
  readonly detail: string;
}

export interface Batch {
  readonly state: CanonicalState;
  readonly stamp: string;
  readonly written: Map<string, Written>;
  readonly deleted: Map<string, Deleted>;
  readonly problems: ContentProblem[];
  readonly warnings: ContentProblem[];
  readonly nestedIds: Set<string>;
}

/** Every written record carries the day's tag: the review queue filters by it, so the owner finds exactly what an import wrote. */
const tagged = (batch: Batch, tags: readonly string[]): string[] => [...new Set([...tags, `content-${batch.stamp.slice(0, 10)}`])];

const stored = (state: CanonicalState, kind: RecordKind, id: string): AnyRecord | undefined => (state.records[kind] as Record<string, AnyRecord>)[id];
export const find = (batch: Batch, kind: RecordKind, id: string): AnyRecord | undefined => batch.written.get(id)?.record ?? stored(batch.state, kind, id);
export const problem = (batch: Batch, file: string, id: string, message: string): void => void batch.problems.push({ file, id, message });

/** A new record: the ID must be free; it is imported now, to be reviewed. */
export function add(batch: Batch, file: string, record: AnyRecord, detail: string): void {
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
export function change(batch: Batch, file: string, kind: RecordKind, id: string, detail: string, reasons: readonly string[], patch: (record: AnyRecord) => Partial<Record<string, unknown>>): void {
  const current = find(batch, kind, id) as (AnyRecord & { review: { reasons: string[]; reviewedAt?: string }; provenance: object }) | undefined;
  if (current === undefined) return problem(batch, file, id, `${kind} ${id} does not exist`);
  const all = [...new Set([...current.review.reasons, ...reasons, `Accuracy import (${file}): ${detail}`])];
  if (all.length > LIMITS.reviewReasons) return problem(batch, file, id, `more than ${LIMITS.reviewReasons} review reasons`);
  const { reviewedAt: _gone, ...review } = current.review as { reviewedAt?: string };
  const patched: Record<string, unknown> = { ...current, ...patch(current) };
  // a field patched to undefined is removed, not stored as undefined
  for (const key of Object.keys(patched)) if (patched[key] === undefined) Reflect.deleteProperty(patched, key);
  const next = { ...patched, tags: tagged(batch, (current as unknown as { tags: string[] }).tags), provenance: { ...current.provenance, updatedAt: batch.stamp }, review: { ...review, status: 'review_required', reasons: all } } as unknown as AnyRecord;
  const before = batch.written.get(id);
  if (before === undefined) batch.written.set(id, { file, change: 'changed', record: next, details: [detail] });
  else {
    before.record = next;
    before.details.push(detail);
  }
}

/** The general reaction an entry is about, or a problem. */
export function general(batch: Batch, file: string, reactionId: string): Reaction | undefined {
  const reaction = find(batch, 'reaction', reactionId) as Reaction | undefined;
  if (reaction === undefined) return void problem(batch, file, reactionId, `reaction ${reactionId} does not exist`);
  return reaction;
}

/** The dataset as the batch would leave it (written records in, deleted records out). */
export function previewOf(batch: Batch): CanonicalState {
  const tables = Object.fromEntries(Object.entries(batch.state.records).map(([kind, byId]) => [kind, { ...byId }])) as unknown as Record<RecordKind, Record<string, AnyRecord>>;
  for (const { record } of batch.written.values()) tables[record.kind][record.id] = record;
  for (const { ref } of batch.deleted.values()) Reflect.deleteProperty(tables[ref.kind], ref.id);
  return { meta: batch.state.meta, records: tables } as unknown as CanonicalState;
}
