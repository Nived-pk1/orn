/** The data's words for a "does not react" fact: its reason, and the condition it holds under, which is never left out (review of 15 Dec, F4). */
import type { NoReactionFact } from '../../schema';
import { richTextPlain } from '../../text';
import type { ProjectionContext } from '../contracts';
import { createDescriber } from '../family/describe';

export function factWordsOf(ctx: Pick<ProjectionContext, 'state'>): (fact: NoReactionFact) => string {
  const describer = createDescriber(ctx.state);
  const name = (ref: Parameters<typeof describer.describe>[0]): string | undefined => describer.describe(ref)?.name;
  return (fact) => {
    const reason = richTextPlain(fact.reason, name);
    if (fact.condition === undefined) return reason;
    const condition = richTextPlain(fact.condition, name);
    return condition === '' ? reason : `Under this condition (${condition}): ${reason}`;
  };
}
