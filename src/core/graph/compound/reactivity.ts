/**
 * Feature T2: the reactivity map (pick a reagent: each group of the compound reacts, does not, or is not known) and two compounds together.
 * Both use the cards and verdicts of `compoundView`, and the data's "does not react" facts. A family nothing speaks about is "not known",
 * never "does not react". Several groups reacting is said; which goes first is not decided here. Derived, never stored.
 *
 * Review of 15 Dec, F3, F4, F5, F11. A row is decided in this order: (a) a usable card whose needs the reagent meets: reacts (a fact for the
 * pair is added, with its condition); (b) a fact: does not react, with its condition (a fact on the compound itself is one row for the
 * compound); (c) an excluded card whose needs are met: by the limit's effect, does not react or reacts another way (a carbon or element
 * refusal is not known); (d) a usable card that needs more: only together with it; (e) not known (a parent whose child family reacts says
 * "See" it). Cards written for the compound are rows too.
 */
import { reactantVerdict } from '../../applicability';
import type { ClassId, NoReactionFact, ParticipantRole, Reaction, RecordRef } from '../../schema';
import { fold } from '../../text/normalizer';
import type { ProjectionContext } from '../contracts';
import { createDescriber } from '../family/describe';
import { verdictContextOf } from '../route/applicability';
import { doesNotReactWords, factPartsOf, notWhenWords } from './fact-words';
import { participantIsReagent, reagentOf, type Reagent } from './reagent';
import { stepNeeds } from './step-needs';
import { type CardLine, compoundView, familiesHeld } from './view';

export { participantIsReagent, reagentOf, type Reagent };

export type Reactivity = 'reacts' | 'doesnt' | 'other_way' | 'together' | 'unknown';

export interface MapRow {
  readonly familyId: string;
  readonly name: string;
  readonly result: Reactivity;
  /** The data's words: why it does not, what is needed besides, or what is not checked when it does. Empty for "not known". */
  readonly reason: string;
  readonly cardId?: string;
}

export interface ReactivityMap {
  readonly rows: readonly MapRow[];
  /** Groups that react by their own cards: a family and the family under it count once. */
  readonly reactingCount: number;
  readonly note?: string;
}

export const SEVERAL_REACT_WORDS = 'Several groups react; which goes first is not decided here.';

/** The facts that say a compound (or a family of it) does not react with the reagent, in id order. */
function factsFor(ctx: ProjectionContext, reagent: Reagent): NoReactionFact[] {
  const verdicts = verdictContextOf(ctx);
  return Object.keys(ctx.state.records.no_reaction_fact)
    .sort()
    .map((id) => ctx.state.records.no_reaction_fact[id as never] as NoReactionFact)
    .filter((fact) => {
      const theirs = fact.reagent;
      return participantIsReagent(ctx, theirs, reagent) || reagent.ids.has(theirs.id) || (theirs.kind === 'class' && reagent.species.some((one) => verdicts.isMember(theirs.id, one)));
    });
}

/**
 * The "does not react" fact for this compound and reagent, in the data's words with its condition: the one written for the compound itself,
 * else one written for a family it is in. `onCompound` says which: a fact on a family never outweighs a card that works for the compound.
 */
export function doesNotReactFact(ctx: ProjectionContext, compoundId: string, reagentRef: RecordRef): { readonly words: string; readonly onCompound: boolean } | undefined {
  const parts = factPartsOf(ctx);
  const facts = factsFor(ctx, reagentOf(ctx, reagentRef));
  const onIt = facts.find((fact) => fact.reactant.id === compoundId);
  if (onIt !== undefined) return { words: doesNotReactWords(parts(onIt)), onCompound: true };
  for (const family of familiesHeld(ctx, compoundId)) {
    const above = new Set<string>([family, ...ctx.indexes.classAncestors(family as ClassId)]);
    const found = facts.find((fact) => above.has(fact.reactant.id));
    if (found !== undefined) return { words: doesNotReactWords(parts(found)), onCompound: false };
  }
  return undefined;
}

/** Why the data says this compound does not react with the reagent (a "does not react" fact on it or a family it is in), in the data's words. */
export const reasonItDoesNotReact = (ctx: ProjectionContext, compoundId: string, reagentRef: RecordRef): string | undefined => doesNotReactFact(ctx, compoundId, reagentRef)?.words;

export function reactivityMap(ctx: ProjectionContext, compoundId: string, reagentRef: RecordRef): ReactivityMap {
  const describer = createDescriber(ctx.state);
  const parts = factPartsOf(ctx);
  const verdicts = verdictContextOf(ctx);
  const reagent = reagentOf(ctx, reagentRef);
  const facts = factsFor(ctx, reagent);
  const view = compoundView(ctx, compoundId);
  const reactionOf = (card: CardLine): Reaction | undefined => ctx.state.records.reaction[card.reactionId as never] as Reaction | undefined;
  /** How a card stands with this reagent as the only thing listed: runs exactly, needs more (what), or does not use it. */
  const standing = (card: CardLine, carriedId: string): { readonly runs: boolean; readonly missing: readonly string[] } | undefined => {
    const reaction = reactionOf(card);
    if (reaction === undefined) return undefined;
    const fits = stepNeeds(ctx, reaction, carriedId, [reagent]).fits.filter((fit) => fit.needs.some((p) => participantIsReagent(ctx, p.ref, reagent)));
    if (fits.some((fit) => fit.missing.length === 0 && fit.unused.length === 0)) return { runs: true, missing: [] };
    const nearest = [...fits].sort((x, y) => x.missing.length - y.missing.length)[0];
    return nearest === undefined ? undefined : { runs: false, missing: nearest.missing.map((p) => describer.describe(p.ref)?.name ?? p.ref.id) };
  };
  const effectOf = (card: CardLine, carriedId: string): string | undefined => {
    const reaction = reactionOf(card);
    const participant = reaction?.participants.find((p) => p.role === 'reactant' && p.ref.id === carriedId);
    if (reaction === undefined || participant === undefined) return undefined;
    const verdict = reactantVerdict(verdicts, reaction, participant.id, compoundId);
    return verdict.verdict === 'excluded' ? verdict.limit.effect : undefined;
  };

  const ownFact = facts.find((fact) => fact.reactant.id === compoundId);
  const rows: MapRow[] = [];
  // the compound itself: the cards written for it, and a fact written for it (one row, whatever its families)
  const ownRuns = view.own.filter((card) => standing(card, compoundId)?.runs === true);
  if (ownRuns.length > 0 || ownFact !== undefined) {
    const name = describer.describe({ kind: 'species', id: compoundId } as RecordRef)?.name ?? compoundId;
    const first = ownRuns[0];
    const row: MapRow =
      first !== undefined
        ? { familyId: compoundId, name, result: 'reacts', reason: [`Written for this compound: ${ownRuns.map((card) => card.name).join(', ')}.`, ...(ownFact === undefined ? [] : [notWhenWords(parts(ownFact))])].join(' '), cardId: first.reactionId }
        : { familyId: compoundId, name, result: 'doesnt', reason: doesNotReactWords(parts(ownFact as NoReactionFact)) };
    rows.push(row);
  }
  for (const family of view.families) {
    const ancestors = new Set<string>([family.familyId, ...ctx.indexes.classAncestors(family.familyId as ClassId)]);
    const fact = facts.find((one) => one.reactant.id !== compoundId && ancestors.has(one.reactant.id));
    const usable = family.cards.filter((card) => card.verdict !== 'excluded');
    const works = usable.filter((card) => standing(card, family.familyId)?.runs === true);
    const best = works.find((card) => card.verdict === 'applies') ?? works[0];
    const make = (result: Reactivity, reason: string, cardId?: string): MapRow => ({ familyId: family.familyId, name: family.name, result, reason, ...(cardId === undefined ? {} : { cardId }) });
    if (best !== undefined) {
      rows.push(make('reacts', [...best.words, ...(fact === undefined ? [] : [notWhenWords(parts(fact))])].join(' '), best.reactionId));
      continue;
    }
    if (fact !== undefined) {
      rows.push(make('doesnt', doesNotReactWords(parts(fact))));
      continue;
    }
    const refused = family.cards.filter((card) => card.verdict === 'excluded' && standing(card, family.familyId)?.runs === true).map((card) => ({ card, effect: effectOf(card, family.familyId) }));
    const refusal = refused.find((one) => one.effect === 'no_reaction') ?? refused.find((one) => one.effect !== undefined);
    if (refusal !== undefined) {
      rows.push(make(refusal.effect === 'no_reaction' ? 'doesnt' : 'other_way', refusal.card.words.join(' '), refusal.card.reactionId));
      continue;
    }
    if (refused.length > 0) {
      rows.push(make('unknown', refused[0]?.card.words.join(' ') ?? '', refused[0]?.card.reactionId));
      continue;
    }
    const needing = usable.map((card) => ({ card, stand: standing(card, family.familyId) })).find((one) => one.stand !== undefined && !one.stand.runs && one.stand.missing.length > 0);
    if (needing?.stand !== undefined) {
      rows.push(make('together', `Only together with ${needing.stand.missing.join(' and ')}.`, needing.card.reactionId));
      continue;
    }
    rows.push(make('unknown', ''));
  }
  // a family above one that reacts is NOT said to react: the card of the family below may be about another group (a keto ester is a ketone and
  // an ester; its card reduces the ketone). It stays "not known" and says to see the family below
  const through = rows.map((row): MapRow => {
    if (row.result !== 'unknown') return row;
    const below = rows.find((other) => other.result === 'reacts' && other.familyId !== row.familyId && ctx.indexes.classAncestors(other.familyId as ClassId).includes(row.familyId as ClassId));
    return below === undefined ? row : { familyId: row.familyId, name: row.name, result: 'unknown', reason: `Not stated for this family itself. See ${below.name}.`, ...(below.cardId === undefined ? {} : { cardId: below.cardId }) };
  });
  // groups, not rows: a family and the family under it are one group; the compound's own card is not a group
  const reacting = through.filter((row) => row.result === 'reacts' && row.familyId !== compoundId);
  const reactingCount = reacting.filter((row) => !reacting.some((other) => other.familyId !== row.familyId && ctx.indexes.classAncestors(row.familyId as ClassId).includes(other.familyId as ClassId))).length;
  return { rows: through, reactingCount, ...(reactingCount >= 2 ? { note: SEVERAL_REACT_WORDS } : {}) };
}

export interface PairCard extends CardLine {
  readonly family: string;
  /** What the other compound is in this card. */
  readonly role: ParticipantRole;
  /** What else the card needs besides the two compounds, by name; empty when the two are enough. */
  readonly alsoNeeds: readonly string[];
}

export interface PairView {
  /** Cards that carry the first compound with the second beside it. */
  readonly aWith: readonly PairCard[];
  /** Cards that carry the second compound with the first beside it. */
  readonly bWith: readonly PairCard[];
  /** The reactivity map of the second compound on the first. */
  readonly map: ReactivityMap;
}

function cardsWith(ctx: ProjectionContext, carriedId: string, otherId: string): PairCard[] {
  const other = reagentOf(ctx, { kind: 'species', id: otherId } as RecordRef);
  const describer = createDescriber(ctx.state);
  const out: PairCard[] = [];
  for (const family of compoundView(ctx, carriedId).families) {
    for (const card of family.cards) {
      const reaction = ctx.state.records.reaction[card.reactionId as never] as Reaction | undefined;
      if (reaction === undefined) continue;
      // the ways that use the other compound at all; the nearest says what else the card needs
      const using = stepNeeds(ctx, reaction, family.familyId, [other]).fits.filter((fit) => !fit.unused.includes(0));
      const nearest = [...using].sort((x, y) => x.missing.length - y.missing.length)[0];
      const role = nearest?.needs.find((p) => participantIsReagent(ctx, p.ref, other))?.role ?? reaction.participants.find((p) => p.role !== 'spectator' && p.ref.id !== family.familyId && participantIsReagent(ctx, p.ref, other))?.role;
      if (nearest !== undefined && role !== undefined) out.push({ ...card, family: family.name, role, alsoNeeds: nearest.missing.map((p) => describer.describe(p.ref)?.name ?? p.ref.id) });
    }
  }
  return out.sort((a, b) => (a.reactionId < b.reactionId ? -1 : a.reactionId > b.reactionId ? 1 : 0) || fold(a.family).localeCompare(fold(b.family)));
}

export function pairView(ctx: ProjectionContext, aId: string, bId: string): PairView {
  return { aWith: cardsWith(ctx, aId, bId), bWith: cardsWith(ctx, bId, aId), map: reactivityMap(ctx, aId, { kind: 'species', id: bId } as RecordRef) };
}
