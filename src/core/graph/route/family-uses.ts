/**
 * Step 9.3e: the general reactions written for a compound's FAMILIES, which name no compound and so are listed by neither "Made directly
 * from" nor the species inspector. Each row is judged with route search's own verdicts and words. A refused row (excluded, another product,
 * carbon count) is returned apart with its reason. Bounded: the first `MAX_FAMILY_ROWS` by name, the rest counted. Derived, never stored.
 */
import { reactantVerdict, takersOf } from '../../applicability';
import type { ClassId, Participant, Reaction, RecordRef } from '../../schema';
import { richTextPlain } from '../../text';
import { fold } from '../../text/normalizer';
import type { ProjectionContext } from '../contracts';
import { createDescriber } from '../family/describe';
import { judgeRoute, verdictContextOf, type Refusal } from './applicability';
import { CLASS_LEVEL_MATCH_WARNING } from './moves';
import type { RouteStepDraft } from './rank';
import { alsoReactsWords, conditionalLimitWords, elementWords, refusalWords, stepWarningWords, type StepWordsAbout } from './words';

/** Step 9.3e: measured on the export of 10 December, the most rows one compound has is 54 (taking) and 50 (making). */
export const MAX_FAMILY_ROWS = 100;

type Data = Pick<ProjectionContext, 'state' | 'indexes' | 'chemFacts'>;

export interface FamilyRow {
  readonly reactionId: string;
  readonly name: string;
  /** Route search's words for what is and is not known; empty when the data states the answer. */
  readonly lines: readonly string[];
  /** Nothing states which product forms: Study folds these. */
  readonly unchecked: boolean;
  /** The family of the compound the card is written for (set by `familyTakes`). */
  readonly familyId?: string;
}

export interface RefusedFamilyRow {
  readonly reactionId: string;
  readonly name: string;
  /** The compound the refusal is about: the species itself, or the chosen starting compound. */
  readonly compound: string;
  readonly reason: string;
  /** What happens instead, when the data names it. */
  readonly instead?: { readonly reactionId: string; readonly name: string };
  /** The family of the compound the card is written for (set by `familyTakes`). */
  readonly familyId?: string;
}

export interface FamilyUses {
  readonly rows: readonly FamilyRow[];
  readonly refused: readonly RefusedFamilyRow[];
  /** Reactions over the cap, not judged and not listed. */
  readonly more: number;
  /** Reactions left out because they make a broader family than the class asked for (step 9.2). */
  readonly broader: number;
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const byName = (a: Reaction, b: Reaction): number => compare(fold(a.name), fold(b.name)) || compare(a.id, b.id);

/** The classes a species is in, with every class above them. */
function familiesOf(ctx: Data, speciesId: string): readonly ClassId[] {
  const record = ctx.indexes.get(speciesId as never);
  if (record?.kind !== 'species') return [];
  return [...new Set(record.classIds.flatMap((id) => [id, ...ctx.indexes.classAncestors(id)]))];
}

const names = (reaction: Reaction, id: string): boolean => reaction.participants.some((p) => p.ref.id === id) || reaction.outcomes.some((o) => o.products.some((p) => p.ref.id === id));

/** The general reactions among `ids`, without those that name `self` (they are listed already), sorted and without repeats. */
function generalOf(ctx: Data, ids: readonly string[], self: string): Reaction[] {
  return [...new Set(ids)]
    .flatMap((id) => ctx.state.records.reaction[id as never] ?? [])
    .filter((reaction: Reaction) => reaction.scope === 'generic' && !names(reaction, self))
    .sort(byName);
}

type Judged = { readonly row: FamilyRow } | { readonly refused: RefusedFamilyRow };

function judging(ctx: Data) {
  const describer = createDescriber(ctx.state);
  const nameOf = (ref: RecordRef): string => describer.describe(ref)?.name ?? ref.id;
  const plain = (text: Parameters<typeof richTextPlain>[0]): string => richTextPlain(text, (ref) => describer.describe(ref)?.name);
  const verdicts = verdictContextOf(ctx);

  const refused = (reaction: Reaction, participant: Participant, compound: RecordRef, why: Refusal, said?: string): Judged => {
    const verdict = why === 'excluded' ? reactantVerdict(verdicts, reaction, participant.id, compound.id) : undefined;
    const limit = verdict?.verdict === 'excluded' ? verdict.limit : undefined;
    const instead = limit?.insteadReactionId === undefined ? undefined : ctx.state.records.reaction[limit.insteadReactionId];
    return {
      refused: {
        reactionId: reaction.id,
        name: reaction.name,
        compound: nameOf(compound),
        reason: why === 'element' || why === 'attacked' ? (said as string) : refusalWords(why, nameOf(compound), limit === undefined ? undefined : plain(limit.note)),
        ...(instead === undefined ? {} : { instead: { reactionId: instead.id, name: instead.name } }),
      },
    };
  };

  /** One reaction used for `compound` to give one of `targets`: the first target the data states, else the first it does not refuse. */
  const judge = (reaction: Reaction, participant: Participant, compound: RecordRef, targets: readonly RecordRef[]): Judged => {
    const outcome = reaction.outcomes.find((o) => o.products.some((p) => p.role === 'main')) ?? reaction.outcomes[0];
    const answers = targets.map((target) => {
      const step: RouteStepDraft = { reactionId: reaction.id, outcomeId: outcome?.id as never, conditionVariantIds: [], carriedIn: { kind: participant.ref.kind, id: participant.ref.id }, carriedOut: target, sideInputs: [], warnings: [CLASS_LEVEL_MATCH_WARNING], selectivity: outcome?.selectivity ?? 'major', lifecycle: reaction.review.lifecycle };
      return { target, judged: judgeRoute(ctx, [step], compound) };
    });
    const fine = answers.flatMap((a) => (a.judged.ok ? [{ target: a.target, step: a.judged.steps[0] as RouteStepDraft }] : []));
    const best = fine.find((a) => a.step.productNotChecked !== true) ?? fine[0];
    if (best === undefined) {
      const first = answers[0]?.judged;
      if (first !== undefined && !first.ok && first.why === 'attacked' && first.attacked !== undefined) return refused(reaction, participant, compound, 'attacked', alsoReactsWords({ agent: nameOf(first.attacked.agent), group: nameOf({ kind: 'class', id: first.attacked.group }) }));
      if (first !== undefined && !first.ok && first.why === 'element') return refused(reaction, participant, compound, 'element', elementWords(first.elements ?? [], nameOf((answers[0] as (typeof answers)[number]).target)));
      return refused(reaction, participant, compound, first === undefined || first.ok ? 'excluded' : first.why);
    }
    const about: StepWordsAbout = {
      ...(participant.ref.kind === 'class' ? { reactantFamily: nameOf(participant.ref) } : {}),
      compound: nameOf(compound),
      product: nameOf(best.target),
      ...(best.step.alongside === undefined ? {} : { alongside: best.step.alongside.map(nameOf).join(' and ') }),
      ...(best.step.alsoReacts === undefined ? {} : { alsoReacts: { agent: nameOf(best.step.alsoReacts.agent), group: nameOf({ kind: 'class', id: best.step.alsoReacts.group }) } }),
    };
    const limit = best.step.conditionalLimit;
    const conditional = limit?.condition === undefined ? [] : [conditionalLimitWords(limit.effect, { compound: about.compound, condition: plain(limit.condition), note: plain(limit.note) })];
    return { row: { reactionId: reaction.id, name: reaction.name, lines: [...best.step.warnings.map((w) => stepWarningWords(w, about)), ...conditional], unchecked: best.step.productNotChecked === true } };
  };

  return { nameOf, verdicts, judge, refused };
}

function listed(reactions: readonly Reaction[], judge: (reaction: Reaction) => Judged, broader = 0): FamilyUses {
  const judged = reactions.slice(0, MAX_FAMILY_ROWS).map(judge);
  return {
    rows: judged.flatMap((j) => ('row' in j ? [j.row] : [])),
    refused: judged.flatMap((j) => ('refused' in j ? [j.refused] : [])),
    more: Math.max(0, reactions.length - MAX_FAMILY_ROWS),
    broader,
  };
}

const NONE: FamilyUses = { rows: [], refused: [], more: 0, broader: 0 };

/** "General reactions of its families": those whose reactant is a family the species belongs to. */
export function familyTakes(ctx: Data, speciesId: string): FamilyUses {
  const families = new Set<string>(familiesOf(ctx, speciesId));
  if (families.size === 0) return NONE;
  const reactantOf = (reaction: Reaction): Participant | undefined => reaction.participants.find((p) => p.role === 'reactant' && p.ref.kind === 'class' && families.has(p.ref.id));
  const ids = [...families].flatMap((id) => ctx.indexes.participationsOf({ kind: 'class', id } as RecordRef).map((p) => p.reactionId));
  const reactions = generalOf(ctx, ids, speciesId).filter((reaction) => reactantOf(reaction) !== undefined);
  const { judge, refused, verdicts } = judging(ctx);
  const compound = { kind: 'species', id: speciesId } as RecordRef;
  const inFamily = (done: Judged, familyId: string): Judged => ('row' in done ? { row: { ...done.row, familyId } } : { refused: { ...done.refused, familyId } });
  return listed(reactions, (reaction) => {
    const participant = reactantOf(reaction) as Participant;
    return inFamily(takenBy(reaction, participant), participant.ref.id);
  });

  function takenBy(reaction: Reaction, participant: Participant): Judged {
    if (reactantVerdict(verdicts, reaction, participant.id, speciesId).verdict === 'excluded') return refused(reaction, participant, compound, 'excluded');
    const mainOf = (from: readonly Reaction[]): RecordRef[] => from.flatMap((r) => r.outcomes.flatMap((o) => o.products.filter((p) => p.role === 'main').map((p) => ({ kind: p.ref.kind, id: p.ref.id }) as RecordRef)));
    const stated = mainOf(takersOf(verdicts, reaction, participant.id, speciesId)).filter((ref) => ref.kind === 'species');
    const written = mainOf([reaction]);
    const species = written.filter((ref) => ref.kind === 'species');
    return judge(reaction, participant, compound, stated.length > 0 ? stated : species.length > 0 ? species : written.slice(0, 1));
  }
}

/**
 * "General reactions that may make X": those whose main product is a family X belongs to. The product answer needs a compound going in: the
 * first chosen start in the reactant family. A class target lists none: a reaction making a family above it is counted as broader (9.2).
 */
export function familyMakes(ctx: Data, target: RecordRef, startFrom: readonly RecordRef[]): FamilyUses {
  const made = (families: readonly string[]): Reaction[] => {
    const ids = families.flatMap((id) => ctx.indexes.productionsOf({ kind: 'class', id } as RecordRef).filter((p) => p.productRole === 'main').map((p) => p.reactionId));
    return generalOf(ctx, ids, target.id);
  };
  if (target.kind === 'class') {
    const broader = made(ctx.indexes.classAncestors(target.id as ClassId)).length;
    return { ...NONE, broader };
  }
  const families = familiesOf(ctx, target.id);
  const { nameOf, verdicts, judge } = judging(ctx);
  const holds = (p: Participant, id: string): boolean => p.ref.id === id || (p.ref.kind === 'class' && verdicts.isMember(p.ref.id, id));
  return listed(made(families), (reaction) => {
    for (const participant of reaction.participants) {
      if (participant.role !== 'reactant') continue;
      const start = startFrom.find((one) => one.kind === 'species' && holds(participant, one.id));
      if (start !== undefined) return judge(reaction, participant, start, [target]);
    }
    const family = reaction.outcomes.flatMap((o) => o.products).find((p) => p.role === 'main' && p.ref.kind === 'class' && families.includes(p.ref.id as ClassId));
    const about = family === undefined ? {} : { madeFamily: nameOf(family.ref) };
    return { row: { reactionId: reaction.id, name: reaction.name, lines: [stepWarningWords(CLASS_LEVEL_MATCH_WARNING, about)], unchecked: true } };
  });
}
