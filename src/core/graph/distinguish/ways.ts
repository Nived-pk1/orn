/**
 * The ways a test can be run (review of 15 Dec, F9b, F9d): a card with alternative condition variants is one way per variant, each with its own
 * reagents; the ways of different cards that use the same set of reagents are ONE row of "Tell them apart". Pure.
 */
import type { Participant, Reaction, RecordRef } from '../../schema';
import type { ProjectionContext } from '../contracts';

const NEEDED = new Set<Participant['role']>(['reagent', 'reactant', 'catalyst']);

export interface TestWay {
  readonly test: Reaction;
  readonly variantId?: string;
  /** Set only when the card has more than one way. */
  readonly label?: string;
  /** The participant the test carries (the compound being tested). */
  readonly carried: Participant | undefined;
  /** What this way needs besides the carried compound. */
  readonly reagents: readonly Participant[];
  /** Participants only this way uses (those of its variant). */
  readonly own: readonly Participant[];
  /** The same set of reagents, whatever the card: the id of the row. */
  readonly key: string;
}

/** A substance by the record the data calls it: a compound that is a reagent's compound is that reagent. */
function substanceKey(ctx: Pick<ProjectionContext, 'state'>, ref: RecordRef): string {
  if (ref.kind !== 'species') return ref.id;
  const reagent = Object.values(ctx.state.records.reagent).find((r) => (r.speciesId as string | undefined) === ref.id);
  return reagent === undefined ? ref.id : reagent.id;
}

export function waysOf(ctx: Pick<ProjectionContext, 'state'>, test: Reaction, carried: Participant | undefined): TestWay[] {
  const others = test.participants.filter((p) => p.id !== carried?.id && NEEDED.has(p.role));
  const restricted = new Set<string>(test.conditionVariants.flatMap((v) => v.participantIds));
  const make = (variantId: string | undefined, label: string | undefined, mine: ReadonlySet<string>): TestWay => {
    const reagents = others.filter((p) => !restricted.has(p.id) || mine.has(p.id));
    const own = reagents.filter((p) => restricted.has(p.id));
    const ids = reagents.map((p) => substanceKey(ctx, p.ref)).sort();
    return { test, ...(variantId === undefined ? {} : { variantId }), ...(label === undefined ? {} : { label }), carried, reagents, own, key: ids.length === 0 ? `no-reagent:${test.id}` : ids.join('|') };
  };
  if (test.conditionVariants.length <= 1) return [make(test.conditionVariants[0]?.id, undefined, new Set(test.conditionVariants[0]?.participantIds ?? []))];
  return test.conditionVariants.map((v) => make(v.id, v.label, new Set(v.participantIds)));
}
