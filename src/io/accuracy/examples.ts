/** Step 4a: for each named example in the batch, whether the 9.3 narrowing rule can use it against a wrong product, in words. */
import { unusedByExample } from '@/core/applicability';
import { indexEngine } from '@/core/indexes';
import type { CanonicalState, ClassId, Reaction, RecordRef } from '@/core/schema';
import type { ExampleReport } from './contracts';
import type { Entry } from './collected';

export function nameOf(state: CanonicalState, ref: RecordRef): string {
  const record = (state.records[ref.kind] as Record<string, { name?: string; names?: { canonical: string } }>)[ref.id];
  return record?.names?.canonical ?? record?.name ?? ref.id;
}

export function exampleReports(state: CanonicalState, examples: readonly Entry<Reaction>[]): ExampleReport[] {
  const indexes = indexEngine.build(state, 0);
  const holds = (ref: RecordRef, speciesId: string): boolean =>
    ref.id === speciesId || (ref.kind === 'class' && indexes.speciesInClass(ref.id as ClassId, { transitive: true }).some((m) => m.id === speciesId));
  return examples.flatMap(({ file, value }) => {
    const general = value.instanceOfId === undefined ? undefined : state.records.reaction[value.instanceOfId];
    if (general === undefined) return [];
    const report = (why: string): ExampleReport[] => [{ file, id: value.id, name: value.name, qualifies: why === '', why }];
    // the compound the example is about: its primary substrate first
    const own = value.participants.filter((p) => p.role === 'reactant').sort((a, b) => Number(b.isPrimarySubstrate === true) - Number(a.isPrimarySubstrate === true));
    const carriedBy = general.participants.filter((p) => p.role === 'reactant');
    for (const compound of own) {
      const carried = carriedBy.find((p) => p.ref.kind === 'class' && holds(p.ref as RecordRef, compound.ref.id)) ?? carriedBy.find((p) => p.ref.id === compound.ref.id);
      if (carried === undefined) continue;
      const missing = unusedByExample(general, carried.id, value).map((ref) => nameOf(state, ref));
      return report(missing.length === 0 ? '' : `the example does not list ${missing.join(', ')} (from "${general.name}")`);
    }
    const families = carriedBy.map((p) => nameOf(state, p.ref as RecordRef)).join(', ');
    return report(`its reactant is not in a reactant family of "${general.name}" (${families || 'none'})`);
  });
}
