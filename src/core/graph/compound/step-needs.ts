/**
 * The reagents of a step, one shared function (review of 15 Dec, F1, F2, F3, F8). For a card, the participant it carries and the things a
 * student listed: which condition variants have EVERY participant they need (reagent, reactant, catalyst) listed, what is missing for the
 * nearest one, and which listed things the variant does not use. The answer check, the reagent table and the pair view all ask this and
 * nothing else; nobody guesses from "some participant matches". Pure, derived, never stored.
 */
import type { Participant, Reaction } from '../../schema';
import type { ProjectionContext } from '../contracts';
import { participantIsReagent, type Reagent } from './reagent';

const NEEDED = new Set<Participant['role']>(['reagent', 'reactant', 'catalyst']);

export interface VariantFit {
  /** Absent for a card with no condition variants: it is one way. */
  readonly variantId?: string;
  readonly label?: string;
  /** Participants this way needs besides the carried one, in the card's order. */
  readonly needs: readonly Participant[];
  /** Needed participants that none of the listed things is. */
  readonly missing: readonly Participant[];
  /** Places, in the listed things, of those this way does not use. */
  readonly unused: readonly number[];
}

export interface StepNeeds {
  readonly fits: readonly VariantFit[];
  /** The variants with nothing missing. */
  readonly satisfied: readonly VariantFit[];
  /** The variants with nothing missing and nothing listed that they do not use: the ways these listed things run the card exactly. */
  readonly exact: readonly VariantFit[];
  /** The way closest to being run: fewest missing, then fewest unused, then the card's order. */
  readonly nearest: VariantFit | undefined;
}

export function stepNeeds(ctx: ProjectionContext, reaction: Reaction, carriedRefId: string, supply: readonly Reagent[]): StepNeeds {
  const carried = reaction.participants.find((p) => p.role === 'reactant' && p.ref.id === carriedRefId);
  const others = reaction.participants.filter((p) => p !== carried && p.role !== 'spectator');
  const restricted = new Set<string>(reaction.conditionVariants.flatMap((v) => v.participantIds));
  const ways: readonly { readonly id?: string; readonly label?: string; readonly mine: ReadonlySet<string> }[] =
    reaction.conditionVariants.length === 0 ? [{ mine: new Set<string>() }] : reaction.conditionVariants.map((v) => ({ id: v.id, label: v.label, mine: new Set<string>(v.participantIds) }));
  const fits = ways.map((way): VariantFit => {
    const active = others.filter((p) => !restricted.has(p.id) || way.mine.has(p.id));
    const needs = active.filter((p) => NEEDED.has(p.role));
    const missing = needs.filter((p) => !supply.some((one) => participantIsReagent(ctx, p.ref, one)));
    const unused = supply.flatMap((one, at) => (active.some((p) => participantIsReagent(ctx, p.ref, one)) ? [] : [at]));
    return { ...(way.id === undefined ? {} : { variantId: way.id }), ...(way.label === undefined ? {} : { label: way.label }), needs, missing, unused };
  });
  const satisfied = fits.filter((fit) => fit.missing.length === 0);
  const exact = satisfied.filter((fit) => fit.unused.length === 0);
  const nearest = [...fits].sort((a, b) => a.missing.length - b.missing.length || a.unused.length - b.unused.length)[0];
  return { fits, satisfied, exact, nearest };
}
