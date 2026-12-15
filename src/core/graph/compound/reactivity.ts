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
import { type CardLine, compoundView, familiesHeld } from './view';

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

export interface Reagent {
  readonly ids: ReadonlySet<string>;
  readonly species: readonly string[];
  readonly families: ReadonlySet<string>;
}

/** What the asked-for reagent is: its record, the compound it is (and the reagent records of that compound), and its families. */
export function reagentOf(ctx: ProjectionContext, ref: RecordRef): Reagent {
  const ids = new Set<string>([ref.id]);
  const species = new Set<string>();
  const families = new Set<string>();
  const reagents = ctx.state.records.reagent;
  if (ref.kind === 'species') species.add(ref.id);
  for (const record of Object.values(reagents)) {
    const speciesId = record.speciesId as string | undefined;
    if (record.id !== ref.id && speciesId !== ref.id) continue;
    ids.add(record.id);
    if (speciesId !== undefined) {
      ids.add(speciesId);
      species.add(speciesId);
    }
    for (const id of record.classIds) for (const one of [id, ...ctx.indexes.classAncestors(id)]) families.add(one);
  }
  return { ids, species: [...species], families };
}

/** Whether a participant's substance is this reagent: the reagent itself, the compound it is, or a family it is in. */
export function participantIsReagent(ctx: ProjectionContext, ref: RecordRef, reagent: Reagent): boolean {
  return reagent.ids.has(ref.id) || (ref.kind === 'class' && (reagent.families.has(ref.id) || reagent.species.some((id) => holdsClass(verdictContextOf(ctx), ref.id, id) === true)));
}

/** The role of the participant of `reaction` (other than the carried family) that is this reagent, if any. */
function roleOfReagent(ctx: ProjectionContext, reaction: Reaction, carriedFamily: string, reagent: Reagent): ParticipantRole | undefined {
  let skipped = false;
  for (const p of reaction.participants) {
    if (!skipped && p.role === 'reactant' && p.ref.id === carriedFamily) {
      skipped = true;
      continue;
    }
    if (p.role === 'spectator') continue;
    if (participantIsReagent(ctx, p.ref, reagent)) return p.role;
  }
  return undefined;
}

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
      return reaction !== undefined && roleOfReagent(ctx, reaction, family.familyId, reagent) !== undefined;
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
  const out: PairCard[] = [];
  for (const family of compoundView(ctx, carriedId).families) {
    for (const card of family.cards) {
      const reaction = ctx.state.records.reaction[card.reactionId as never] as Reaction | undefined;
      const role = reaction === undefined ? undefined : roleOfReagent(ctx, reaction, family.familyId, other);
      if (role !== undefined) out.push({ ...card, family: family.name, role });
    }
  }
  return out.sort((a, b) => (a.reactionId < b.reactionId ? -1 : a.reactionId > b.reactionId ? 1 : 0) || fold(a.family).localeCompare(fold(b.family)));
}

export function pairView(ctx: ProjectionContext, aId: string, bId: string): PairView {
  return { aWith: cardsWith(ctx, aId, bId), bWith: cardsWith(ctx, bId, aId), map: reactivityMap(ctx, aId, { kind: 'species', id: bId } as RecordRef) };
}
