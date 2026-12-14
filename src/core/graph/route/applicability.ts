/**
 * Step 9.3 in route search: each step of a found route is judged for the compound going into it. A step the data excludes, says gives
 * something else, or whose carbon count cannot give its product, removes the route (counted, never silent). A step is plain fact only when
 * the reaction fits the compound AND the data states the product; every other answer keeps words of its own.
 */
import { givenAs, mainBeside, missingElements, otherGroupAttack, productVerdict, reactantVerdict, takersOf, type ProductVerdict, type ReactantVerdict, type VerdictContext } from '../../applicability';
import type { ClassId, Reaction, ReactionLimit, RecordRef, SpeciesId } from '../../schema';
import type { ProjectionContext } from '../contracts';
import { CLASS_LEVEL_MATCH_WARNING } from './moves';
import { listedSpecies, sideRefusal } from './side-limits';
import type { RouteStepDraft } from './rank';

export const PRODUCT_NOT_CHECKED_WARNING = 'reactant fits, product not stated';
export const MINOR_PRODUCT_WARNING = 'target given only as a minor product';
export const COPRODUCT_WARNING = 'target given alongside the main product';
export const BYPRODUCT_WARNING = 'target given only as a by-product';
export const ALSO_REACTS_WARNING = 'reagent attacks a second group of the compound';
const ROLE_WARNINGS: Partial<Record<ProductVerdict, string>> = { minor: MINOR_PRODUCT_WARNING, coproduct: COPRODUCT_WARNING, byproduct: BYPRODUCT_WARNING };

export type Refusal = 'excluded' | 'statedOther' | 'carbon' | 'element' | 'attacked';
export type Judged =
  | { readonly ok: true; readonly steps: RouteStepDraft[] }
  | { readonly ok: false; readonly why: Refusal; readonly stepKey: string; readonly note?: ReactionLimit['note']; readonly elements?: readonly string[]; readonly compound?: RecordRef; readonly attacked?: { readonly agent: RecordRef; readonly group: ClassId } };

export const verdictContextOf = (ctx: Pick<ProjectionContext, 'state' | 'indexes' | 'chemFacts'>): VerdictContext => ({
  state: ctx.state,
  exampleIdsOf: (reactionId) => ctx.indexes.referrersOf(reactionId).filter((r) => r.owner.kind === 'reaction' && r.path === 'instanceOfId').map((r) => r.owner.id),
  isMember: (classId, speciesId) => ctx.indexes.speciesInClass(classId as ClassId, { transitive: true }).some((m) => m.id === (speciesId as SpeciesId)),
  ...(ctx.chemFacts === undefined ? {} : { facts: ctx.chemFacts }),
});

/** The step as shown: its warnings after the two answers, the conditional limit it carries, and whether its product is still unchecked. */
function marked(step: RouteStepDraft, reactant: ReactantVerdict | undefined, product: ProductVerdict, beside: readonly RecordRef[]): RouteStepDraft {
  const role = ROLE_WARNINGS[product];
  const known = product === 'stated' || role !== undefined;
  let warnings = step.warnings;
  if (reactant?.verdict === 'applies' && warnings.includes(CLASS_LEVEL_MATCH_WARNING)) {
    const others = warnings.filter((w) => w !== CLASS_LEVEL_MATCH_WARNING);
    warnings = known ? others : [...others, PRODUCT_NOT_CHECKED_WARNING];
  }
  if (role !== undefined) warnings = [...warnings, role];
  const unchecked = !known && (warnings.includes(CLASS_LEVEL_MATCH_WARNING) || warnings.includes(PRODUCT_NOT_CHECKED_WARNING));
  const limit = reactant?.verdict === 'not_checked' ? reactant.limit : undefined;
  return {
    ...step,
    warnings,
    ...(product === 'coproduct' && beside.length > 0 ? { alongside: beside } : {}),
    ...(unchecked ? { productNotChecked: true as const } : {}),
    ...(limit?.condition === undefined ? {} : { conditionalLimit: { effect: limit.effect, condition: limit.condition, note: limit.note } }),
  };
}

/** A specific reaction states its own product; the one thing to say is that it is not simply the main one. */
function statedByItself(reaction: Reaction | undefined, step: RouteStepDraft): ProductVerdict {
  if (reaction === undefined || reaction.scope === 'generic' || step.carriedOut.kind !== 'species') return 'not_checked';
  const given = givenAs(reaction, step.carriedOut.id);
  return given === 'main' ? 'stated' : given === 'no' ? 'not_checked' : given;
}

export function judgeRoute(ctx: Pick<ProjectionContext, 'state' | 'indexes' | 'chemFacts'>, steps: readonly RouteStepDraft[], start: RecordRef | undefined, listed: readonly RecordRef[] = []): Judged {
  const verdicts = verdictContextOf(ctx);
  const atHand = listedSpecies(verdicts, listed);
  const out: RouteStepDraft[] = [];
  let given = start;
  for (const step of steps) {
    const compound = step.carriedIn.kind === 'species' ? step.carriedIn : given?.kind === 'species' ? given : undefined;
    given = step.carriedOut;
    const reaction = ctx.state.records.reaction[step.reactionId];
    const participant = reaction?.participants.find((p) => p.role === 'reactant' && p.ref.id === step.carriedIn.id);
    if (compound !== undefined && reaction !== undefined && participant !== undefined) {
      const elements = missingElements(verdicts, reaction, participant.id, step.conditionVariantIds, compound, step.carriedOut);
      if (elements.length > 0) return { ok: false, why: 'element', stepKey: `${reaction.id}|${compound.id}|${step.carriedOut.id}`, elements };
    }
    if (reaction !== undefined && reaction.scope === 'generic') {
      const aside = sideRefusal(verdicts, reaction, step.carriedIn.id, atHand.filter((id) => id !== compound?.id));
      if (aside !== undefined) return { ok: false, why: 'excluded', stepKey: `${reaction.id}|${aside.compound.id}|${step.carriedOut.id}`, note: aside.limit.note, compound: aside.compound };
    }
    if (compound === undefined || reaction === undefined || reaction.scope !== 'generic' || participant === undefined) {
      const beside = reaction === undefined ? [] : mainBeside([reaction], step.carriedOut.id);
      out.push(marked(step, undefined, statedByItself(reaction, step), beside));
      continue;
    }
    const stepKey = `${reaction.id}|${compound.id}|${step.carriedOut.id}`;
    const reactant = reactantVerdict(verdicts, reaction, participant.id, compound.id);
    if (reactant.verdict === 'excluded') return { ok: false, why: 'excluded', stepKey, note: reactant.limit.note };
    const product = step.carriedOut.kind === 'species' ? productVerdict(verdicts, reaction, participant.id, compound.id, step.carriedOut.id) : 'not_checked';
    if (product === 'other') return { ok: false, why: 'statedOther', stepKey };
    if (product === 'refused') return { ok: false, why: 'carbon', stepKey };
    // a product the data itself states is not second-guessed
    const attack = product === 'stated' ? undefined : otherGroupAttack(verdicts, reaction, participant.id, step.conditionVariantIds, compound.id, step.carriedOut.kind === 'species' ? step.carriedOut.id : undefined);
    if (attack?.refuse === true) return { ok: false, why: 'attacked', stepKey, attacked: { agent: attack.agent, group: attack.group } };
    const shown = marked(step, reactant, product, mainBeside(takersOf(verdicts, reaction, participant.id, compound.id), step.carriedOut.id));
    out.push(attack === undefined ? shown : { ...shown, warnings: [...shown.warnings, ALSO_REACTS_WARNING], alsoReacts: { agent: attack.agent, group: attack.group } });
  }
  return { ok: true, steps: out };
}
