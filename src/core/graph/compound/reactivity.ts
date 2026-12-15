/**
 * Feature T2: the reactivity map (pick a reagent: each group of the compound reacts, does not, or is not known) and two compounds together.
 * Both use the cards and verdicts of `compoundView`, and the data's "does not react" facts. A family nothing speaks about is "not known",
 * never "does not react". Several groups reacting is said; which goes first is not decided here. Derived, never stored.
 */
import { holdsClass } from '../../applicability';
import type { ClassId, NoReactionFact, ParticipantRole, Reaction, RecordRef } from '../../schema';
import { richTextPlain } from '../../text';
import { fold } from '../../text/normalizer';
import type { ProjectionContext } from '../contracts';
import { createDescriber } from '../family/describe';
import { verdictContextOf } from '../route/applicability';
import { participantIsReagent, reagentOf, type Reagent } from './reagent';
import { stepNeeds } from './step-needs';
import { type CardLine, compoundView, familiesHeld } from './view';

export { participantIsReagent, reagentOf, type Reagent };

export type Reactivity = 'reacts' | 'doesnt' | 'unknown';

export interface MapRow {
  readonly familyId: string;
  readonly name: string;
  readonly result: Reactivity;
  /** The data's words: why it does not, or what is not checked when it does. Empty for "not known". */
  readonly reason: string;
  readonly cardId?: string;
}

export interface ReactivityMap {
  readonly rows: readonly MapRow[];
  readonly reactingCount: number;
  readonly note?: string;
}

export const SEVERAL_REACT_WORDS = 'Several groups react; which goes first is not decided here.';

/** The facts that say a family of the compound (or the compound) does not react with the reagent: the first one, in id order. */
function factAbout(ctx: ProjectionContext, compoundId: string, familyId: string, reagent: Reagent, plain: (fact: NoReactionFact) => string): { readonly reason: string; readonly onFamily: boolean } | undefined {
  const verdicts = verdictContextOf(ctx);
  const ancestors = new Set<string>([familyId, ...ctx.indexes.classAncestors(familyId as ClassId)]);
  for (const id of Object.keys(ctx.state.records.no_reaction_fact).sort()) {
    const fact = ctx.state.records.no_reaction_fact[id as never] as NoReactionFact;
    const theirs = fact.reagent;
    const isReagent = reagent.ids.has(theirs.id) || (theirs.kind === 'class' && (reagent.families.has(theirs.id) || reagent.species.some((one) => holdsClass(verdicts, theirs.id, one) === true)));
    if (!isReagent) continue;
    if (fact.reactant.id === compoundId || fact.reactant.id === familyId) return { reason: plain(fact), onFamily: true };
    if (ancestors.has(fact.reactant.id)) return { reason: plain(fact), onFamily: false };
  }
  return undefined;
}

/** Why the data says this compound does not react with the reagent (a "does not react" fact on it or a family it is in), in the data's words. */
export function reasonItDoesNotReact(ctx: ProjectionContext, compoundId: string, reagentRef: RecordRef): string | undefined {
  const describer = createDescriber(ctx.state);
  const plain = (fact: NoReactionFact): string => richTextPlain(fact.reason, (ref) => describer.describe(ref)?.name);
  const reagent = reagentOf(ctx, reagentRef);
  for (const family of [compoundId, ...familiesHeld(ctx, compoundId)]) {
    const found = factAbout(ctx, compoundId, family, reagent, plain);
    if (found !== undefined) return found.reason;
  }
  return undefined;
}

export function reactivityMap(ctx: ProjectionContext, compoundId: string, reagentRef: RecordRef): ReactivityMap {
  const describer = createDescriber(ctx.state);
  const plain = (fact: NoReactionFact): string => richTextPlain(fact.reason, (ref) => describer.describe(ref)?.name);
  const reagent = reagentOf(ctx, reagentRef);
  const rows = compoundView(ctx, compoundId).families.map((family): MapRow => {
    const taking = family.cards.filter((card) => {
      const reaction = ctx.state.records.reaction[card.reactionId as never] as Reaction | undefined;
      return reaction !== undefined && stepNeeds(ctx, reaction, family.familyId, [reagent]).exact.length > 0;
    });
    const usable = taking.filter((card) => card.verdict !== 'excluded');
    const fact = factAbout(ctx, compoundId, family.familyId, reagent, plain);
    const best = usable.find((card) => card.verdict === 'applies') ?? usable[0];
    if (fact?.onFamily === true) return { familyId: family.familyId, name: family.name, result: 'doesnt', reason: fact.reason };
    if (best !== undefined) return { familyId: family.familyId, name: family.name, result: 'reacts', reason: best.words.join(' '), cardId: best.reactionId };
    const refused = taking[0];
    if (refused !== undefined) return { familyId: family.familyId, name: family.name, result: 'doesnt', reason: refused.words.join(' '), cardId: refused.reactionId };
    if (fact !== undefined) return { familyId: family.familyId, name: family.name, result: 'doesnt', reason: fact.reason };
    return { familyId: family.familyId, name: family.name, result: 'unknown', reason: '' };
  });
  // a family above one that reacts is NOT said to react: the card of the family below may be about another group (a keto ester is a ketone and
  // an ester; its card reduces the ketone). It stays "not known" and names the family below, so the reader sees the lead
  const through = rows.map((row): MapRow => {
    if (row.result !== 'unknown') return row;
    const below = rows.find((other) => other.result === 'reacts' && other.familyId !== row.familyId && ctx.indexes.classAncestors(other.familyId as ClassId).includes(row.familyId as ClassId));
    return below === undefined ? row : { familyId: row.familyId, name: row.name, result: 'unknown', reason: `Not stated for this family itself. ${below.name}, a family below it that this compound is in, does react: ${below.reason}`, ...(below.cardId === undefined ? {} : { cardId: below.cardId }) };
  });
  const reactingCount = rows.filter((row) => row.result === 'reacts').length; // by their own cards: a family that reacts through one below it is not a second group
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
