/**
 * The words of one step of a route found for "Check my answer" (review of 15 Dec, F11): route search's own sentences for each warning and for a
 * conditional limit, never the engine's raw text. A route is "a correct route" only when no step has a word to say. Pure.
 */
import { richTextPlain } from '../../text';
import type { FoundRouteStep, ProjectionContext } from '../contracts';
import { createDescriber } from '../family/describe';
import { conditionalLimitWords, stepWarningWords } from '../route/words';

export function routeStepWords(ctx: Pick<ProjectionContext, 'state'>, step: FoundRouteStep, startName?: string): readonly string[] {
  const describer = createDescriber(ctx.state);
  const nameOf = (ref: FoundRouteStep['carriedIn']): string => describer.describe(ref)?.name ?? ref.id;
  const plain = (text: Parameters<typeof richTextPlain>[0]): string => richTextPlain(text, (ref) => describer.describe(ref)?.name);
  const about = {
    ...(step.carriedIn.kind === 'class' ? { reactantFamily: nameOf(step.carriedIn) } : {}),
    ...(step.carriedIn.kind === 'species' ? { compound: nameOf(step.carriedIn) } : startName === undefined ? {} : { compound: startName }),
    ...(step.matchedThrough === undefined ? {} : { madeFamily: nameOf(step.matchedThrough) }),
    product: nameOf(step.carriedOut),
    ...(step.alongside === undefined ? {} : { alongside: step.alongside.map(nameOf).join(' and ') }),
    ...(step.alsoReacts === undefined ? {} : { alsoReacts: { agent: nameOf(step.alsoReacts.agent), group: nameOf({ kind: 'class', id: step.alsoReacts.group }) } }),
  };
  const limit = step.conditionalLimit;
  return [...step.warnings.map((warning) => stepWarningWords(warning, about)), ...(limit?.condition === undefined ? [] : [conditionalLimitWords(limit.effect, { ...(about.compound === undefined ? {} : { compound: about.compound }), condition: plain(limit.condition), note: plain(limit.note) })])];
}
