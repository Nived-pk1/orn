/**
 * What the data says about ONE compound for ONE way of a test, and how the ways of one row are put together (review of 15 Dec, F9). The order
 * of what speaks, strongest first: a card or a named example written for the compound; a "does not react" fact on the compound itself; the
 * card's own statement for the whole family (marked complete); a limit of the card; a fact on a family; "expected for the family"; unknown.
 * A fact on a FAMILY never outweighs a card that is positive for the compound. Every text is the data's. Pure.
 */
import { holdsClass, reactantVerdict, takersOf } from '../../applicability';
import type { Outcome, Reaction, RecordRef } from '../../schema';
import { richTextPlain } from '../../text';
import { doesNotReactFact } from '../compound/reactivity';
import type { ProjectionContext } from '../contracts';
import type { createDescriber } from '../family/describe';
import { verdictContextOf } from '../route/applicability';
import type { TestWay } from './ways';

export type CellKind = 'positive' | 'negative' | 'expected' | 'unknown';

export interface TestCell {
  readonly compound: RecordRef;
  readonly kind: CellKind;
  /** What is seen, for a positive cell, from an outcome label of the data; absent when the data records none. */
  readonly observation?: string;
  /** Why not (a negative cell: the limit's note or the fact's reason), or what is expected (an expected cell). */
  readonly reason?: string;
  /** The named example that states it, when there is one. */
  readonly exampleId?: string;
}

type Tier = 'own' | 'fact_own' | 'general' | 'limit' | 'fact_family' | 'expected';
export interface Piece {
  readonly tier: Tier;
  readonly cell: TestCell;
}

/** What is seen under this way: the label of the outcome of its variant, else of any outcome. */
const seenBy = (outcomes: readonly Outcome[], variantId: string | undefined): string | undefined => {
  const mine = outcomes.filter((o) => variantId === undefined || o.conditionVariantIds.length === 0 || o.conditionVariantIds.some((id) => id === variantId));
  return [...mine, ...outcomes].find((o) => o.label !== undefined && o.label !== '')?.label;
};

type Describer = ReturnType<typeof createDescriber>;

/** Whether an example was written for this way: it uses what only this way uses, when this way has such things. */
const fits = (way: TestWay, example: Reaction): boolean => way.own.length === 0 || way.own.some((p) => example.participants.some((q) => q.ref.id === p.ref.id));

export function pieceOf(ctx: ProjectionContext, describer: Describer, way: TestWay, compound: RecordRef): Piece | undefined {
  const { test, carried } = way;
  if (carried === undefined) return undefined;
  const verdicts = verdictContextOf(ctx);
  const plain = (text: Parameters<typeof richTextPlain>[0]): string => richTextPlain(text, (ref) => describer.describe(ref)?.name);
  const takers = takersOf(verdicts, test, carried.id, compound.id);
  const example = takers.find((taker) => taker.id !== test.id && fits(way, taker));
  if (example !== undefined || carried.ref.id === compound.id) {
    const seen = seenBy(example?.outcomes ?? [], way.variantId) ?? seenBy(test.outcomes, way.variantId);
    return { tier: 'own', cell: { compound, kind: 'positive', ...(seen === undefined ? {} : { observation: seen }), ...(example === undefined ? {} : { exampleId: example.id }) } };
  }
  // a fact is about ONE reagent: it speaks for a way only when that is the way's only reagent (a way of two reagents needs both)
  const only = way.reagents.length === 1 ? way.reagents[0] : undefined;
  const fact = only === undefined ? undefined : doesNotReactFact(ctx, compound.id, only.ref);
  if (fact?.onCompound === true) return { tier: 'fact_own', cell: { compound, kind: 'negative', reason: fact.words } };
  const verdict = reactantVerdict(verdicts, test, carried.id, compound.id);
  if (verdict.verdict === 'excluded') return { tier: 'limit', cell: { compound, kind: 'negative', reason: plain(verdict.limit.note) } };
  if (verdict.verdict === 'applies') {
    const seen = seenBy(test.outcomes, way.variantId);
    return { tier: 'general', cell: { compound, kind: 'positive', ...(seen === undefined ? {} : { observation: seen }) } };
  }
  if (fact !== undefined) return { tier: 'fact_family', cell: { compound, kind: 'negative', reason: fact.words } };
  if (carried.ref.kind === 'class' && holdsClass(verdicts, carried.ref.id, compound.id) === true) {
    const family = describer.describe(carried.ref)?.name ?? carried.ref.id;
    return { tier: 'expected', cell: { compound, kind: 'expected', reason: `Expected for ${family}, not checked for ${describer.describe(compound)?.name ?? compound.id}.` } };
  }
  return undefined;
}

const ORDER: Readonly<Record<Tier, number>> = { own: 0, fact_own: 1, general: 2, limit: 3, fact_family: 4, expected: 5 };

/** The ways of one row, put together for one compound. A positive anywhere beats a family's refusal; the strongest speaker wins. */
export function mergePieces(compound: RecordRef, pieces: readonly (Piece | undefined)[]): TestCell {
  const spoken = pieces.filter((p): p is Piece => p !== undefined);
  const positive = spoken.filter((p) => p.cell.kind === 'positive');
  const own = spoken.find((p) => p.tier === 'own');
  const factOwn = spoken.find((p) => p.tier === 'fact_own');
  if (own !== undefined) return own.cell;
  if (factOwn !== undefined) return factOwn.cell;
  if (positive.length > 0) return positive.sort((a, b) => ORDER[a.tier] - ORDER[b.tier])[0]?.cell ?? { compound, kind: 'unknown' };
  const rest = spoken.sort((a, b) => ORDER[a.tier] - ORDER[b.tier])[0];
  return rest?.cell ?? { compound, kind: 'unknown' };
}
