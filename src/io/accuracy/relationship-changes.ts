/**
 * Step 9.5e: the relationship sections of a `card-changes-1` file. A retarget moves an end of a relationship that exists, leaving the rest
 * of it (type, note, tags, citations, review) as it is; a new relationship is written like every imported record. Whether the result is
 * allowed is the store's own rules' business (REL-001 to REL-006), tried with the whole batch.
 */
import { RECORD_KINDS, type AnyRecord, type RecordRef, type Relationship } from '@/core/schema';
import { add, find, problem, type Batch } from './batch';
import type { CardWork } from './collected';
import type { CardChangeReport } from './contracts';

const report = (file: string, id: string, op: string, over: Partial<CardChangeReport>): CardChangeReport => ({
  file,
  id,
  op,
  written: [],
  moved: [],
  copied: [],
  deleted: [],
  handWork: [],
  links: [],
  ...over,
});

const refOf = (batch: Batch, id: string): RecordRef | undefined => {
  // a record this batch wrote is found under any kind asked for, so its own kind is what counts
  const found = batch.written.get(id)?.record ?? RECORD_KINDS.map((one) => find(batch, one, id)).find((record) => record !== undefined);
  return found === undefined ? undefined : ({ kind: found.kind, id } as RecordRef);
};

function retarget(batch: Batch, file: string, one: CardWork['relationshipRetargets'][number]): string[] {
  const id = one.relationshipId as string;
  const current = find(batch, 'relationship', id) as Relationship | undefined;
  if (current === undefined) return (problem(batch, file, id, `retarget: there is no relationship ${id}`), []);
  if (one.from === undefined && one.to === undefined) return (problem(batch, file, id, 'retarget: it names neither from nor to'), []);
  const ends: Partial<Record<'from' | 'to', RecordRef>> = {};
  const moved: string[] = [];
  const why = (one.reasons ?? []).join(' ');
  for (const end of ['from', 'to'] as const) {
    const wanted = one[end];
    if (wanted === undefined) continue;
    const ref = refOf(batch, wanted);
    if (ref === undefined) return (problem(batch, file, id, `retarget: ${wanted} does not exist`), []);
    ends[end] = ref;
    moved.push(`${id} ${end}: ${current[end].id} to ${wanted}${why === '' ? '' : ` (${why})`}`);
  }
  const next = { ...current, ...ends, provenance: { ...current.provenance, updatedAt: batch.stamp } } as unknown as AnyRecord;
  const before = batch.written.get(id);
  if (before === undefined) batch.written.set(id, { file, change: 'changed', record: next, details: moved.map((line) => `end moved, ${line.slice(id.length + 1)}`) });
  else before.record = next;
  return moved;
}

export function relationshipChanges(batch: Batch, work: CardWork): CardChangeReport[] {
  const { file } = work;
  const reports: CardChangeReport[] = [];
  if (work.relationshipRetargets.length > 0) {
    const moved = work.relationshipRetargets.flatMap((one) => retarget(batch, file, one));
    reports.push(report(file, 'relationship retargets', 'retarget', { moved }));
  }
  if (work.newRelationships.length > 0) {
    for (const { reasons, ...value } of work.newRelationships) {
      const record = {
        ...value,
        kind: 'relationship',
        tags: [],
        citations: [],
        review: { lifecycle: 'draft', status: 'review_required', reasons: [...(reasons ?? [])] },
      } as unknown as AnyRecord;
      add(batch, file, record, `new relationship: ${value.from.id} ${value.type} ${value.to.id}`);
    }
    const written = work.newRelationships.map((one) => one.id as string).filter((id) => batch.written.get(id)?.change === 'added');
    reports.push(report(file, 'new relationships', 'add', { written }));
  }
  return reports;
}
