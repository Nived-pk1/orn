/**
 * What a student's listed "reagent" is: its record, the compound it is (and the reagent records of that compound), and its families; and
 * whether a participant of a card is that thing. Shared by the reagent table, the answer check and the pair view. Derived, never stored.
 */
import { holdsClass } from '../../applicability';
import type { RecordRef } from '../../schema';
import type { ProjectionContext } from '../contracts';
import { verdictContextOf } from '../route/applicability';

export interface Reagent {
  readonly ids: ReadonlySet<string>;
  readonly species: readonly string[];
  readonly families: ReadonlySet<string>;
}

/** What the asked-for reagent is: its record, the compound it is (and the reagent records of that compound), and its families. */
export function reagentOf(ctx: ProjectionContext, ref: RecordRef): Reagent {
  const ids = new Set<string>([ref.id]);
  const species = new Set<string>();
  const families = new Set<string>();
  const reagents = ctx.state.records.reagent;
  if (ref.kind === 'species') species.add(ref.id);
  for (const record of Object.values(reagents)) {
    const speciesId = record.speciesId as string | undefined;
    if (record.id !== ref.id && speciesId !== ref.id) continue;
    ids.add(record.id);
    if (speciesId !== undefined) {
      ids.add(speciesId);
      species.add(speciesId);
    }
    for (const id of record.classIds) for (const one of [id, ...ctx.indexes.classAncestors(id)]) families.add(one);
  }
  return { ids, species: [...species], families };
}

/** Whether a participant's substance is this reagent: the reagent itself, the compound it is, or a family it is in. */
export function participantIsReagent(ctx: ProjectionContext, ref: RecordRef, reagent: Reagent): boolean {
  return reagent.ids.has(ref.id) || (ref.kind === 'class' && (reagent.families.has(ref.id) || reagent.species.some((id) => holdsClass(verdictContextOf(ctx), ref.id, id) === true)));
}
