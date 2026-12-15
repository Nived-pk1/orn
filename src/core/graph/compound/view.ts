/**
 * Feature T2, "Any compound": what the data says about one compound, family by family. A family the compound is in (stated, or by pattern for a
 * compound that is not stored: `withCompound`) lists the general cards that take it, each with the verdict route search gives it for this
 * compound (`familyTakes`, never a second judging path): applies, not checked, or excluded with the data's own words. Derived, never stored.
 */
import type { ChemicalClass, ClassId, Reaction, RecordRef } from '../../schema';
import { fold } from '../../text/normalizer';
import type { ProjectionContext } from '../contracts';
import { familyTakes } from '../route/family-uses';

export type CardVerdict = 'applies' | 'not_checked' | 'excluded';

export interface CardLine {
  readonly reactionId: string;
  readonly name: string;
  readonly verdict: CardVerdict;
  /** What is and is not known, in route search's words; for an excluded card, the reason. */
  readonly words: readonly string[];
}

export interface FamilyCards {
  readonly familyId: string;
  readonly name: string;
  /** The nearest family above it that the compound is in too: the page folds this one under it. */
  readonly parentId?: string;
  readonly cards: readonly CardLine[];
}

export interface CompoundView {
  readonly compoundId: string;
  /** Parents before the families under them, then by name. */
  readonly families: readonly FamilyCards[];
  /** Cards written for this very compound (a stored compound only). */
  readonly own: readonly CardLine[];
  /** General cards over the bound, not judged. */
  readonly more: number;
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** The families of a compound: the stated ones with every family above them. */
export function familiesHeld(ctx: Pick<ProjectionContext, 'indexes'>, speciesId: string): readonly ClassId[] {
  const record = ctx.indexes.get(speciesId);
  if (record?.kind !== 'species') return [];
  return [...new Set(record.classIds.flatMap((id) => [id, ...ctx.indexes.classAncestors(id)]))];
}

export function compoundView(ctx: ProjectionContext, compoundId: string): CompoundView {
  const held = familiesHeld(ctx, compoundId);
  const heldSet = new Set<string>(held);
  const uses = familyTakes(ctx, compoundId);
  const nameOf = (id: string): string => ctx.state.records.class[id as ClassId]?.names.canonical ?? id;
  const lines = new Map<string, CardLine[]>(held.map((id) => [id, []]));
  for (const row of uses.rows) {
    const unchecked = row.unchecked || row.lines.length > 0;
    lines.get(row.familyId ?? '')?.push({ reactionId: row.reactionId, name: row.name, verdict: unchecked ? 'not_checked' : 'applies', words: row.lines });
  }
  for (const row of uses.refused) lines.get(row.familyId ?? '')?.push({ reactionId: row.reactionId, name: row.name, verdict: 'excluded', words: [row.reason] });
  const above = (id: string): ClassId[] => ctx.indexes.classAncestors(id as ClassId).filter((one) => heldSet.has(one));
  const families = held
    .map((id): FamilyCards => {
      const family = ctx.state.records.class[id] as ChemicalClass | undefined;
      const parent = family?.parentIds.find((one) => heldSet.has(one)) ?? above(id)[0];
      const cards = (lines.get(id) ?? []).sort((a, b) => compare(fold(a.name), fold(b.name)) || compare(a.reactionId, b.reactionId));
      return { familyId: id, name: nameOf(id), ...(parent === undefined ? {} : { parentId: parent }), cards };
    })
    .sort((a, b) => above(a.familyId).length - above(b.familyId).length || compare(fold(a.name), fold(b.name)) || compare(a.familyId, b.familyId));
  const own: CardLine[] = [];
  for (const part of ctx.indexes.participationsOf({ kind: 'species', id: compoundId } as RecordRef)) {
    if (part.role !== 'reactant') continue;
    const reaction = ctx.state.records.reaction[part.reactionId] as Reaction | undefined;
    if (reaction !== undefined && !own.some((line) => line.reactionId === reaction.id)) own.push({ reactionId: reaction.id, name: reaction.name, verdict: 'applies', words: [] });
  }
  own.sort((a, b) => compare(fold(a.name), fold(b.name)) || compare(a.reactionId, b.reactionId));
  return { compoundId, families, own, more: uses.more };
}
