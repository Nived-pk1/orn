/**
 * Feature F2, "Tell them apart": the data's qualitative tests (reactions whose purposes include `qualitative_test` or `distinction_test`)
 * judged for each chosen compound. A row is one SET OF REAGENTS (a card with alternative variants is a row per variant; cards of one test
 * written for several families meet in one row). Positive: the data states the test fits the compound; negative: an excluding limit or a
 * "does not react" fact, with its reason and condition; expected: the compound is in the test's family but the data does not state it; else
 * unknown. A test is decisive only when every compound is known (not expected, not unknown) and the results differ, or all react but what is
 * seen differs. Every text is the data's. Pure, deterministic. Derived, never stored.
 */
import { primarySubstrateOf } from '../../indexes/navigator-rollup';
import type { Reaction, RecordRef } from '../../schema';
import { fold } from '../../text/normalizer';
import type { ProjectionContext } from '../contracts';
import { createDescriber } from '../family/describe';
import { mergePieces, pieceOf, type CellKind, type TestCell } from './cell';
import { rowTitle, waysOf, type TestWay } from './ways';

export type { CellKind, TestCell };

export interface TestRow {
  /** The reagents and profiles of the row; no two rows share it. */
  readonly key: string;
  /** The first card of the row (by name). */
  readonly reactionId: string;
  /** Every card that speaks in this row. */
  readonly reactionIds: readonly string[];
  /** The same cards with their names; the page links each. */
  readonly cards: readonly { readonly id: string; readonly name: string }[];
  /** The title: the reagents, with the profile or variant where there is one. */
  readonly name: string;
  /** The reagents of the test, by name. */
  readonly reagents: readonly string[];
  /** The same reagents as records (the bank finds a test by the reagent a case names). */
  readonly reagentRefs: readonly RecordRef[];
  readonly cells: readonly TestCell[];
  readonly decisive: boolean;
  /** Decisive only because what is seen differs, both reacting: the page shows what you see, not "Positive". */
  readonly bySight: boolean;
}

export interface Distinguished {
  readonly rows: readonly TestRow[];
  /** Tests the data holds that say nothing about any of these compounds. */
  readonly unchecked: number;
}

const PURPOSES: readonly string[] = ['qualitative_test', 'distinction_test'];
const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export function distinguish(ctx: ProjectionContext, compounds: readonly RecordRef[]): Distinguished {
  const describer = createDescriber(ctx.state);
  const nameOf = (ref: RecordRef): string => describer.describe(ref)?.name ?? ref.id;
  const all = Object.values(ctx.state.records.reaction) as Reaction[];
  const isTest = (r: Reaction): boolean => r.purposes.some((p) => PURPOSES.includes(p));
  // an example folds under the general test it is written for; the general test (and the example, for its own compound) speaks
  const tests = all.filter((r) => isTest(r) && !(r.scope === 'specific' && r.instanceOfId !== undefined && ctx.state.records.reaction[r.instanceOfId] !== undefined && isTest(ctx.state.records.reaction[r.instanceOfId] as Reaction)));

  const groups = new Map<string, TestWay[]>();
  for (const test of [...tests].sort((a, b) => compare(fold(a.name), fold(b.name)) || compare(a.id, b.id))) {
    for (const way of waysOf(ctx, test, primarySubstrateOf(ctx.indexes, test))) groups.set(way.key, [...(groups.get(way.key) ?? []), way]);
  }

  let unchecked = 0;
  const rows: TestRow[] = [];
  for (const ways of groups.values()) {
    const cells = compounds.map((compound) => mergePieces(compound, ways.map((way) => pieceOf(ctx, describer, way, compound))));
    if (cells.every((c) => c.kind === 'unknown')) {
      unchecked += 1;
      continue;
    }
    const kinds = new Set(cells.map((c) => c.kind));
    const settled = !kinds.has('unknown') && !kinds.has('expected');
    const seen = cells.map((c) => (c.kind === 'positive' ? c.observation : undefined));
    const differBySight = settled && !kinds.has('negative') && seen.every((s) => s !== undefined) && new Set(seen.map((s) => fold(s as string))).size > 1;
    const decisive = settled && ((kinds.has('positive') && kinds.has('negative')) || differBySight);
    const first = ways[0] as TestWay;
    const reagents = first.reagents.map((p) => p.ref);
    const cards = [...new Map(ways.map((way) => [way.test.id, way.test.name])).entries()].map(([id, name]) => ({ id, name }));
    rows.push({ key: first.key, reactionId: first.test.id, reactionIds: cards.map((c) => c.id), cards, name: rowTitle(ctx, ways, nameOf), reagents: reagents.map(nameOf), reagentRefs: reagents.map((ref) => ({ kind: ref.kind, id: ref.id }) as RecordRef), cells, decisive, bySight: differBySight });
  }
  const known = (row: TestRow): number => row.cells.filter((c) => c.kind === 'positive' || c.kind === 'negative').length;
  const positives = (row: TestRow): number => row.cells.filter((c) => c.kind === 'positive').length;
  rows.sort((a, b) => Number(b.decisive) - Number(a.decisive) || known(b) - known(a) || positives(b) - positives(a) || compare(fold(a.name), fold(b.name)) || compare(a.reactionId, b.reactionId));
  return { rows, unchecked };
}
