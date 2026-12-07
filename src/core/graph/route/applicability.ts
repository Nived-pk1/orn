/**
 * Step 9.3 in route search: each step of a found route is judged for the compound going into it. A step the data excludes, says gives
 * something else, or whose carbon count cannot give its product, removes the route (counted, never silent). A step is plain fact only when
 * the reaction fits the compound AND the data states the product; every other answer keeps words of its own.
 */
import { givenAs, productVerdict, reactantVerdict, type ProductVerdict, type ReactantVerdict, type VerdictContext } from '../../applicability';
import type { ClassId, Reaction, ReactionLimit, RecordRef, SpeciesId } from '../../schema';
import type { ProjectionContext } from '../contracts';
import { CLASS_LEVEL_MATCH_WARNING } from './moves';
import type { RouteStepDraft } from './rank';

export const PRODUCT_NOT_CHECKED_WARNING = 'reactant fits, product not stated';
export const MINOR_PRODUCT_WARNING = 'target given only as a minor product';

export type Judged = { readonly ok: true; readonly steps: RouteStepDraft[] } | { readonly ok: false; readonly why: 'excluded' | 'statedOther' | 'carbon'; readonly stepKey: string; readonly note?: ReactionLimit['note'] };

export const verdictContextOf = (ctx: Pick<ProjectionContext, 'state' | 'indexes' | 'chemFacts'>): VerdictContext => ({
  state: ctx.state,
  exampleIdsOf: (reactionId) => ctx.indexes.referrersOf(reactionId).filter((r) => r.owner.kind === 'reaction' && r.path === 'instanceOfId').map((r) => r.owner.id),
  isMember: (classId, speciesId) => ctx.indexes.speciesInClass(classId as ClassId, { transitive: true }).some((m) => m.id === (speciesId as SpeciesId)),
  ...(ctx.chemFacts === undefined ? {} : { facts: ctx.chemFacts }),
});

/** The step as shown: its warnings after the two answers, the conditional limit it carries, and whether its product is still unchecked. */
function marked(step: RouteStepDraft, reactant: ReactantVerdict | undefined, product: ProductVerdict): RouteStepDraft {
  const known = product === 'stated' || product === 'minor';
  let warnings = step.warnings;
  if (reactant?.verdict === 'applies' && warnings.includes(CLASS_LEVEL_MATCH_WARNING)) {
    const others = warnings.filter((w) => w !== CLASS_LEVEL_MATCH_WARNING);
    warnings = known ? others : [...others, PRODUCT_NOT_CHECKED_WARNING];
  }
  if (product === 'minor') warnings = [...warnings, MINOR_PRODUCT_WARNING];
  const unchecked = !known && (warnings.includes(CLASS_LEVEL_MATCH_WARNING) || warnings.includes(PRODUCT_NOT_CHECKED_WARNING));
  const limit = reactant?.verdict === 'not_checked' ? reactant.limit : undefined;
  return {
    ...step,
    warnings,
    ...(unchecked ? { productNotChecked: true as const } : {}),
    ...(limit?.condition === undefined ? {} : { conditionalLimit: { effect: limit.effect, condition: limit.condition, note: limit.note } }),
  };
}

/** A specific reaction states its own product; the one thing to say is that it is only a minor one. */
function statedByItself(reaction: Reaction | undefined, step: RouteStepDraft): ProductVerdict {
  if (reaction === undefined || reaction.scope === 'generic' || step.carriedOut.kind !== 'species') return 'not_checked';
  const given = givenAs(reaction, step.carriedOut.id);
  return given === 'main' ? 'stated' : given === 'minor' ? 'minor' : 'not_checked';
}

export function judgeRoute(ctx: ProjectionContext, steps: readonly RouteStepDraft[], start: RecordRef | undefined): Judged {
  const verdicts = verdictContextOf(ctx);
  const out: RouteStepDraft[] = [];
  let given = start;
  for (const step of steps) {
    const compound = step.carriedIn.kind === 'species' ? step.carriedIn : given?.kind === 'species' ? given : undefined;
    given = step.carriedOut;
    const reaction = ctx.state.records.reaction[step.reactionId];
    const participant = reaction?.participants.find((p) => p.role === 'reactant' && p.ref.id === step.carriedIn.id);
    if (compound === undefined || reaction === undefined || reaction.scope !== 'generic' || participant === undefined) {
      out.push(marked(step, undefined, statedByItself(reaction, step)));
      continue;
    }
    const stepKey = `${reaction.id}|${compound.id}|${step.carriedOut.id}`;
    const reactant = reactantVerdict(verdicts, reaction, participant.id, compound.id);
    if (reactant.verdict === 'excluded') return { ok: false, why: 'excluded', stepKey, note: reactant.limit.note };
    const product = step.carriedOut.kind === 'species' ? productVerdict(verdicts, reaction, participant.id, compound.id, step.carriedOut.id) : 'not_checked';
    if (product === 'other') return { ok: false, why: 'statedOther', stepKey };
    if (product === 'refused') return { ok: false, why: 'carbon', stepKey };
    out.push(marked(step, reactant, product));
  }
  return { ok: true, steps: out };
}
