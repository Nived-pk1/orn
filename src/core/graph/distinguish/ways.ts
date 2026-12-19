/**
 * The ways a test can be run (review of 15 Dec, F9b, F9d): a card with alternative condition variants is one way per variant, each with its own
 * reagents; the ways of different cards that use the same set of reagents, each with the same profile, are ONE row of "Tell them apart". The row
 * is titled by those reagents, not by one of its cards (review of 19 Dec). Pure.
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
  /** The same set of reagents and reagent profiles, whatever the card: the id of the row. */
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
    const ids = reagents.map((p) => `${substanceKey(ctx, p.ref)}${p.profileId === undefined ? '' : `@${p.profileId}`}`).sort();
    return { test, ...(variantId === undefined ? {} : { variantId }), ...(label === undefined ? {} : { label }), carried, reagents, own, key: ids.length === 0 ? `no-reagent:${test.id}` : ids.join('|') };
  };
  if (test.conditionVariants.length <= 1) return [make(test.conditionVariants[0]?.id, undefined, new Set(test.conditionVariants[0]?.participantIds ?? []))];
  return test.conditionVariants.map((v) => make(v.id, v.label, new Set(v.participantIds)));
}

const profileLabel = (ctx: Pick<ProjectionContext, 'state'>, p: Participant): string | undefined =>
  p.profileId === undefined ? undefined : Object.values(ctx.state.records.reagent).find((r) => r.id === p.ref.id)?.profiles.find((one) => one.id === p.profileId)?.label;

/**
 * The title of a row: its reagents, each with its profile, then the variant when the ways that have one agree on it. A test with no reagent has
 * only its card to be named by.
 */
export function rowTitle(ctx: Pick<ProjectionContext, 'state'>, ways: readonly TestWay[], nameOf: (ref: RecordRef) => string): string {
  const first = ways[0] as TestWay;
  const parts = first.reagents.map((p) => {
    const profile = profileLabel(ctx, p);
    return profile === undefined ? nameOf(p.ref) : `${nameOf(p.ref)}, ${profile}`;
  });
  const title = parts.length === 0 ? first.test.name : parts.join(' and ');
  const variants = [...new Set(ways.flatMap((way) => (way.label === undefined ? [] : [way.label])))];
  const only = variants.length === 1 ? variants[0] : undefined;
  return only === undefined || first.reagents.some((p) => profileLabel(ctx, p) === only) ? title : `${title} (${only})`;
}
