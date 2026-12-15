/**
 * The reagent box of Check my answer and of the reagent table finds reagents AND compounds (water, ammonia, hydrogen are compounds in the
 * data, and many cards need them). Each substance is listed once: a reagent and the compound it is count as one. Pure.
 */
import type { RecordRef } from '../../schema';
import type { ProjectionContext } from '../contracts';

export interface SubstanceHitLike {
  readonly ref: RecordRef;
  readonly title: string;
}

export function onePerSubstance<T extends SubstanceHitLike>(ctx: Pick<ProjectionContext, 'state'>, hits: readonly T[]): T[] {
  const reagents = ctx.state.records.reagent;
  const compoundOfReagent = new Set<string>();
  for (const hit of hits) {
    const speciesId = hit.ref.kind === 'reagent' ? (reagents[hit.ref.id as never]?.speciesId as string | undefined) : undefined;
    if (speciesId !== undefined) compoundOfReagent.add(speciesId);
  }
  const seen = new Set<string>();
  return hits.filter((hit) => {
    if (hit.ref.kind !== 'reagent' && hit.ref.kind !== 'species') return false;
    if (hit.ref.kind === 'species' && compoundOfReagent.has(hit.ref.id)) return false;
    const key = `${hit.ref.kind}:${hit.ref.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
