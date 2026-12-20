/**
 * "Made directly from" (step 7.2a C1; ADR-042 DIRECT references only): the reactions that name a target as an outcome product, grouped by
 * the substrate each carries through (`primarySubstrateOf`, as the family page does). A class target also matches reactions that name a
 * family under it, as route search does (step 9.12): the family's own come first, and each other one says which family it makes. Route
 * search, not this list, also finds the class's members. The by-product count is the class's own. Derived on demand, never stored.
 */
import { primarySubstrateOf } from '../../indexes/navigator-rollup';
import type { Reaction, RecordRef } from '../../schema';
import { fold } from '../../text/normalizer';
import type { ProjectionContext } from '../contracts';
import { createDescriber } from '../family/describe';
import { CHILD_FAMILY_WARNING } from '../route/moves';
import { stepWarningWords } from '../route/words';

/** The words of the group that holds reactions with no carried substrate. */
export const NO_STARTING_MATERIAL = 'No starting material marked';

export interface DirectReaction {
  readonly reactionId: string;
  readonly name: string;
  /** Outside the chosen exam scope (marked, never hidden). */
  readonly outside: boolean;
  /** Step 9.12: the reaction makes a family under the one asked for, said in words; absent for the family's own reactions. */
  readonly childFamilyWords?: string;
}

export interface DirectGroup {
  /** The carried substrate's ID, or "none". */
  readonly key: string;
  readonly substrate: RecordRef | null;
  readonly name: string;
  readonly reactions: readonly DirectReaction[];
}

export interface DirectPrecursors {
  readonly target: RecordRef;
  readonly groups: readonly DirectGroup[];
  /** Distinct reactions in all the groups. */
  readonly reactionCount: number;
  /** Reactions that form the target ONLY as a by-product (not listed in the groups; the view says how many and offers the list), sorted by ID. */
  readonly byproductOnly: readonly string[];
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const NONE = 'none';

export function directPrecursors(ctx: ProjectionContext, target: RecordRef, scopeOf: ProjectionContext['scopeOf']): DirectPrecursors {
  const describer = createDescriber(ctx.state);
  const seen = new Set<string>();
  const madeIn = new Set<string>();
  const own = ctx.indexes.productionsOf(target);
  for (const production of own) if (production.productRole !== 'byproduct') madeIn.add(production.reactionId);
  const words = new Map<string, string>();
  const ofChildren: (typeof own)[number][] = [];
  const nameOf = (ref: RecordRef): string => describer.describe(ref)?.name ?? ref.id;
  for (const id of target.kind === 'class' ? [...ctx.indexes.descendantsOf('class', target.id)].sort() : []) {
    for (const production of ctx.indexes.productionsOf({ kind: 'class', id })) {
      if (production.productRole === 'byproduct' || madeIn.has(production.reactionId)) continue;
      madeIn.add(production.reactionId);
      ofChildren.push(production);
      words.set(production.reactionId, stepWarningWords(CHILD_FAMILY_WARNING, { madeFamily: nameOf({ kind: 'class', id }), product: nameOf(target) }));
    }
  }
  const byproductOnly = new Set<string>();
  const byKey = new Map<string, { substrate: RecordRef | null; name: string; reactions: DirectReaction[] }>();
  for (const production of [...own, ...ofChildren]) {
    if (seen.has(production.reactionId)) continue;
    if (!madeIn.has(production.reactionId)) {
      if (ctx.state.records.reaction[production.reactionId] !== undefined) byproductOnly.add(production.reactionId);
      continue;
    }
    const reaction = ctx.state.records.reaction[production.reactionId] as Reaction | undefined;
    if (reaction === undefined) continue;
    seen.add(production.reactionId);
    const carried = primarySubstrateOf(ctx.indexes, reaction);
    const substrate: RecordRef | null = carried === undefined ? null : { kind: carried.ref.kind, id: carried.ref.id };
    const key = substrate === null ? NONE : substrate.id;
    let group = byKey.get(key);
    if (group === undefined) {
      group = { substrate, name: substrate === null ? NO_STARTING_MATERIAL : (describer.describe(substrate)?.name ?? substrate.id), reactions: [] };
      byKey.set(key, group);
    }
    const childFamilyWords = words.get(reaction.id);
    group.reactions.push({ reactionId: reaction.id, name: reaction.name, outside: scopeOf({ kind: 'reaction', id: reaction.id }) === 'outside', ...(childFamilyWords === undefined ? {} : { childFamilyWords }) });
  }
  const childOnly = (group: { readonly reactions: readonly DirectReaction[] }): number => (group.reactions.every((one) => one.childFamilyWords !== undefined) ? 1 : 0);
  const childLast = (a: DirectReaction, b: DirectReaction): number => (a.childFamilyWords === undefined ? 0 : 1) - (b.childFamilyWords === undefined ? 0 : 1);
  const groups = [...byKey.entries()]
    .map(([key, group]): DirectGroup => ({ key, ...group, reactions: group.reactions.sort((a, b) => childLast(a, b) || compare(fold(a.name), fold(b.name)) || compare(a.reactionId, b.reactionId)) }))
    .sort((a, b) => childOnly(a) - childOnly(b) || (a.key === NONE ? 1 : 0) - (b.key === NONE ? 1 : 0) || compare(fold(a.name), fold(b.name)) || compare(a.key, b.key));
  return { target: { kind: target.kind, id: target.id }, groups, reactionCount: seen.size, byproductOnly: [...byproductOnly].sort(compare) };
}
