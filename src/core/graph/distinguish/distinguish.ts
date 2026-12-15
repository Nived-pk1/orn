/**
 * Feature F2, "Tell them apart": the data's qualitative tests (reactions whose purposes include `qualitative_test` or `distinction_test`)
 * judged for each chosen compound. Positive: the data states the test fits the compound (the card is written for it, a named example takes it,
 * or the card says it is complete for the family); its observation is an outcome label of the data. Negative: an excluding limit or a "does not
 * react" fact, with its reason. Anything else is unknown, never counted as a difference. A test is decisive only when every compound is known
 * and the results are not all alike. Every text is the data's. Pure, deterministic. Derived, never stored.
 */
import { reactantVerdict, takersOf } from '../../applicability';
import { primarySubstrateOf } from '../../indexes/navigator-rollup';
import type { Outcome, Reaction, RecordRef } from '../../schema';
import { richTextPlain } from '../../text';
import { fold } from '../../text/normalizer';
import { reasonItDoesNotReact } from '../compound/reactivity';
import type { ProjectionContext } from '../contracts';
import { createDescriber } from '../family/describe';
import { verdictContextOf } from '../route/applicability';

export type CellKind = 'positive' | 'negative' | 'unknown';

export interface TestCell {
  readonly compound: RecordRef;
  readonly kind: CellKind;
  /** What is seen, for a positive cell, from an outcome label of the data; absent when the data records none. */
  readonly observation?: string;
  /** Why not, for a negative cell: the limit's note or the fact's reason. */
  readonly reason?: string;
  /** The named example that states it, when there is one. */
  readonly exampleId?: string;
}

export interface TestRow {
  readonly reactionId: string;
  readonly name: string;
  /** The reagents of the test, by name. */
  readonly reagents: readonly string[];
  /** The same reagents as records (the bank finds a test by the reagent a case names). */
  readonly reagentRefs: readonly RecordRef[];
  readonly cells: readonly TestCell[];
  readonly decisive: boolean;
}

export interface Distinguished {
  readonly rows: readonly TestRow[];
  /** Tests the data holds that say nothing about any of these compounds. */
  readonly unchecked: number;
}

const PURPOSES: readonly string[] = ['qualitative_test', 'distinction_test'];
const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

const labelOf = (outcomes: readonly Outcome[]): string | undefined => outcomes.find((o) => o.label !== undefined && o.label !== '')?.label;

export function distinguish(ctx: ProjectionContext, compounds: readonly RecordRef[]): Distinguished {
  const describer = createDescriber(ctx.state);
  const nameOf = (ref: RecordRef): string => describer.describe(ref)?.name ?? ref.id;
  const plain = (text: Parameters<typeof richTextPlain>[0]): string => richTextPlain(text, (ref) => describer.describe(ref)?.name);
  const verdicts = verdictContextOf(ctx);
  const all = Object.values(ctx.state.records.reaction) as Reaction[];
  const isTest = (r: Reaction): boolean => r.purposes.some((p) => PURPOSES.includes(p));
  // an example folds under the general test it is written for; the general test speaks for it
  const tests = all.filter((r) => isTest(r) && !(r.scope === 'specific' && r.instanceOfId !== undefined && ctx.state.records.reaction[r.instanceOfId] !== undefined && isTest(ctx.state.records.reaction[r.instanceOfId] as Reaction)));

  const cellOf = (test: Reaction, carriedId: string | undefined, compound: RecordRef): TestCell => {
    const unknown: TestCell = { compound, kind: 'unknown' };
    if (carriedId === undefined) return unknown;
    const verdict = reactantVerdict(verdicts, test, carriedId, compound.id);
    if (verdict.verdict === 'excluded') return { compound, kind: 'negative', reason: plain(verdict.limit.note) };
    if (verdict.verdict === 'applies') {
      const takers = takersOf(verdicts, test, carriedId, compound.id);
      const example = takers.find((taker) => taker.id !== test.id && labelOf(taker.outcomes) !== undefined) ?? takers.find((taker) => taker.id !== test.id);
      const seen = labelOf(example?.outcomes ?? []) ?? labelOf(test.outcomes);
      return { compound, kind: 'positive', ...(seen === undefined ? {} : { observation: seen }), ...(example === undefined ? {} : { exampleId: example.id }) };
    }
    // a fact is about ONE reagent: it speaks for the test only when that is the test's only reagent (a test of two reagents needs both)
    const needed = test.participants.filter((part) => part.id !== carriedId && (part.role === 'reagent' || part.role === 'reactant'));
    const only = needed.length === 1 ? needed[0] : undefined;
    const reason = only === undefined ? undefined : reasonItDoesNotReact(ctx, compound.id, only.ref);
    return reason === undefined ? unknown : { compound, kind: 'negative', reason };
  };

  let unchecked = 0;
  const rows: TestRow[] = [];
  for (const test of tests) {
    const carried = primarySubstrateOf(ctx.indexes, test);
    const cells = compounds.map((compound) => cellOf(test, carried?.id, compound));
    if (cells.every((c) => c.kind === 'unknown')) {
      unchecked += 1;
      continue;
    }
    const kinds = new Set(cells.map((c) => c.kind));
    const decisive = !kinds.has('unknown') && kinds.has('positive') && kinds.has('negative');
    const beside = test.participants.filter((p) => p.id !== carried?.id && (p.role === 'reagent' || p.role === 'reactant' || p.role === 'catalyst')).map((p) => p.ref);
    rows.push({ reactionId: test.id, name: test.name, reagents: beside.map(nameOf), reagentRefs: beside.map((ref) => ({ kind: ref.kind, id: ref.id }) as RecordRef), cells, decisive });
  }
  const known = (row: TestRow): number => row.cells.filter((c) => c.kind !== 'unknown').length;
  const positives = (row: TestRow): number => row.cells.filter((c) => c.kind === 'positive').length;
  rows.sort((a, b) => Number(b.decisive) - Number(a.decisive) || known(b) - known(a) || positives(b) - positives(a) || compare(fold(a.name), fold(b.name)) || compare(a.reactionId, b.reactionId));
  return { rows, unchecked };
}
