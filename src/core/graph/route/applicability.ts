/**
 * Step 9.3 in route search: each step of a found route is judged for the compound going into it. A step the data excludes, or whose carbon
 * count cannot give its product, removes the route (counted, never silent). A step is plain fact only when the reaction fits the compound
 * AND the data states the product; "fits, product not stated" keeps a warning of its own.
 */
import { productVerdict, reactantVerdict, type VerdictContext } from '../../applicability';
import type { ClassId, RecordRef, SpeciesId } from '../../schema';
import type { ProjectionContext } from '../contracts';
import { CLASS_LEVEL_MATCH_WARNING } from './moves';
import type { RouteStepDraft } from './rank';

export const PRODUCT_NOT_CHECKED_WARNING = 'reactant fits, product not stated';

export type Judged = { readonly ok: true; readonly steps: RouteStepDraft[] } | { readonly ok: false; readonly why: 'excluded' | 'carbon'; readonly stepKey: string };

export const verdictContextOf = (ctx: ProjectionContext): VerdictContext => ({
  state: ctx.state,
  isMember: (classId, speciesId) => ctx.indexes.speciesInClass(classId as ClassId, { transitive: true }).some((m) => m.id === (speciesId as SpeciesId)),
  ...(ctx.chemFacts === undefined ? {} : { facts: ctx.chemFacts }),
});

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
      out.push(step);
      continue;
    }
    const stepKey = `${reaction.id}|${compound.id}|${step.carriedOut.id}`;
    const reactant = reactantVerdict(verdicts, reaction, participant.id, compound.id);
    if (reactant.verdict === 'excluded') return { ok: false, why: 'excluded', stepKey };
    const product = step.carriedOut.kind === 'species' ? productVerdict(verdicts, reaction, participant.id, compound.id, step.carriedOut.id) : 'not_checked';
    if (product === 'refused') return { ok: false, why: 'carbon', stepKey };
    if (reactant.verdict !== 'applies' || !step.warnings.includes(CLASS_LEVEL_MATCH_WARNING)) {
      out.push(step);
      continue;
    }
    const others = step.warnings.filter((w) => w !== CLASS_LEVEL_MATCH_WARNING);
    out.push({ ...step, warnings: product === 'stated' ? others : [...others, PRODUCT_NOT_CHECKED_WARNING] });
  }
  return { ok: true, steps: out };
}
