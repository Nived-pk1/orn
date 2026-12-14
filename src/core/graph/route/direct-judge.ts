/**
 * Step 9.3c section 7: the verdicts on one general reaction outside route search. The direct precursor list asks about a chosen starting
 * compound, the species inspector about a species the reaction names. Both answer in the words route search uses; nothing is hidden here.
 */
import { holdsClass, reactantVerdict } from '../../applicability';
import type { ReactionLimit, RecordRef } from '../../schema';
import { richTextPlain } from '../../text';
import type { ProjectionContext } from '../contracts';
import { createDescriber } from '../family/describe';
import { judgeRoute, verdictContextOf } from './applicability';
import { CLASS_LEVEL_MATCH_WARNING } from './moves';
import type { RouteStepDraft } from './rank';
import { alsoReactsWords, conditionalLimitWords, elementWords, refusalWords, stepWarningWords } from './words';

type Data = Pick<ProjectionContext, 'state' | 'indexes' | 'chemFacts'>;

const names = (ctx: Data) => {
  const describer = createDescriber(ctx.state);
  const nameOf = (ref: RecordRef): string => describer.describe(ref)?.name ?? ref.id;
  const plain = (text: Parameters<typeof richTextPlain>[0]): string => richTextPlain(text, (ref) => describer.describe(ref)?.name);
  return { nameOf, plain };
};

type Shown = Pick<ReactionLimit, 'effect' | 'condition' | 'note'>;
const limitLine = (ctx: Data, limit: Shown, compound: string): string[] =>
  limit.condition === undefined ? [] : [conditionalLimitWords(limit.effect, { compound, condition: names(ctx).plain(limit.condition), note: names(ctx).plain(limit.note) })];

/** What to say under a general reaction listed as making `target`, for the first chosen compound its reactant family holds; empty when none. */
export function directStepLines(ctx: ProjectionContext, reactionId: string, target: RecordRef, startFrom: readonly RecordRef[]): readonly string[] {
  const reaction = ctx.state.records.reaction[reactionId as never];
  if (reaction === undefined || reaction.scope !== 'generic') return [];
  const verdicts = verdictContextOf(ctx);
  const outcome = reaction.outcomes.find((o) => o.products.some((p) => p.ref.id === target.id));
  for (const participant of reaction.participants) {
    const { ref } = participant;
    if (participant.role !== 'reactant' || ref.kind !== 'class' || outcome === undefined) continue;
    const compound = startFrom.find((start) => start.kind === 'species' && holdsClass(verdicts, ref.id, start.id) === true);
    if (compound === undefined) continue;
    const { nameOf } = names(ctx);
    const step = { reactionId: reaction.id, outcomeId: outcome.id, conditionVariantIds: [], carriedIn: { kind: ref.kind, id: ref.id }, carriedOut: target, sideInputs: [], warnings: [CLASS_LEVEL_MATCH_WARNING], selectivity: outcome.selectivity, lifecycle: reaction.review.lifecycle };
    const judged = judgeRoute(ctx, [step], compound, startFrom);
    if (!judged.ok) {
      if (judged.why === 'element') return [elementWords(judged.elements ?? [], nameOf(target))];
      if (judged.why === 'attacked') return judged.attacked === undefined ? [] : [alsoReactsWords({ agent: nameOf(judged.attacked.agent), group: nameOf({ kind: 'class', id: judged.attacked.group }) })];
      return [refusalWords(judged.why, nameOf(judged.compound ?? compound), judged.note === undefined ? undefined : names(ctx).plain(judged.note))];
    }
    const shown: RouteStepDraft = judged.steps[0] ?? step;
    const beside = shown.alongside === undefined ? {} : { alongside: shown.alongside.map(nameOf).join(' and ') };
    const also = shown.alsoReacts === undefined ? {} : { alsoReacts: { agent: nameOf(shown.alsoReacts.agent), group: nameOf({ kind: 'class', id: shown.alsoReacts.group }) } };
    const about = { reactantFamily: nameOf(ref), compound: nameOf(compound), product: nameOf(target), ...beside, ...also };
    return [...shown.warnings.map((warning) => stepWarningWords(warning, about)), ...(shown.conditionalLimit !== undefined ? limitLine(ctx, shown.conditionalLimit, nameOf(compound)) : [])];
  }
  return [];
}

/** What a limit says about a species a general reaction names as its reactant; empty when no limit matches it. */
export function speciesUseLines(ctx: Data, reactionId: string, speciesId: string): readonly string[] {
  const reaction = ctx.state.records.reaction[reactionId as never];
  if (reaction === undefined || reaction.scope !== 'generic' || reaction.applicability === undefined) return [];
  const { nameOf, plain } = names(ctx);
  const compound = nameOf({ kind: 'species', id: speciesId } as RecordRef);
  for (const participant of reaction.participants) {
    if (participant.role !== 'reactant' || participant.ref.id !== speciesId) continue;
    const verdict = reactantVerdict(verdictContextOf(ctx), reaction, participant.id, speciesId);
    if (verdict.verdict === 'excluded') return [refusalWords('excluded', compound, plain(verdict.limit.note))];
    if (verdict.verdict === 'not_checked' && verdict.limit !== undefined) return limitLine(ctx, verdict.limit, compound);
  }
  return [];
}
