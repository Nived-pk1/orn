/**
 * The data's words for a "does not react" fact: its reason, and the condition it holds under, which is never left out (review of 15 Dec, F4).
 * `doesNotReactWords` says it as the reason a pair does not react; `notWhenWords` adds it beside a card that does work.
 */
import type { NoReactionFact } from '../../schema';
import { richTextPlain } from '../../text';
import type { ProjectionContext } from '../contracts';
import { createDescriber } from '../family/describe';

export interface FactParts {
  readonly condition?: string;
  readonly reason: string;
}

export function factPartsOf(ctx: Pick<ProjectionContext, 'state'>): (fact: NoReactionFact) => FactParts {
  const describer = createDescriber(ctx.state);
  const name = (ref: Parameters<typeof describer.describe>[0]): string | undefined => describer.describe(ref)?.name;
  return (fact) => {
    const condition = fact.condition === undefined ? '' : richTextPlain(fact.condition, name);
    return { ...(condition === '' ? {} : { condition }), reason: richTextPlain(fact.reason, name) };
  };
}

export const doesNotReactWords = (parts: FactParts): string => (parts.condition === undefined ? parts.reason : `Under this condition (${parts.condition}): ${parts.reason}`);

export const notWhenWords = (parts: FactParts): string => (parts.condition === undefined ? `Not always: ${parts.reason}` : `Not when ${parts.condition}: ${parts.reason}`);

/** The words of a fact as the reason a pair does not react (the data's, with its condition). */
export function factWordsOf(ctx: Pick<ProjectionContext, 'state'>): (fact: NoReactionFact) => string {
  const parts = factPartsOf(ctx);
  return (fact) => doesNotReactWords(parts(fact));
}
