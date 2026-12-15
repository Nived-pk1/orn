/**
 * The content checker's warnings that make sense in the app (step 9.8, ruling B), from the checks that already exist in src and nothing else:
 * a "does not react" fact against a card that uses the same reagent (`possibleContradictions`, left after the card's own limits), a limit whose
 * condition repeats the card's own condition (`repeatsOwnCondition`), and a limit pattern the chemistry engine cannot read (the editor's SMARTS
 * check, passed in). Listed, never refused; computed on the page and never stored. What was NOT checked is returned too, in words.
 */
import { repeatsOwnCondition, REPEATED_CONDITION_WARNING } from '@/core/editing/limit-warnings';
import type { CanonicalState, Reaction } from '@/core/schema';

export type ContentCheck = 'contradiction' | 'repeated_condition' | 'bad_smarts';

export interface ContentWarning {
  readonly check: ContentCheck;
  readonly subject: { readonly kind: string; readonly id: string };
  readonly message: string;
}

export interface ContentChecks {
  readonly warnings: readonly ContentWarning[];
  /** What this run did not check, and why. */
  readonly notChecked: readonly string[];
}

export const MAX_PATTERNS_CHECKED = 200;
export const CHECK_WORDS: Readonly<Record<ContentCheck, string>> = { contradiction: 'Possible contradiction', repeated_condition: 'Limit repeats the card\'s condition', bad_smarts: 'Pattern cannot be read' };

export interface ContentCheckPorts {
  /** The "does not react" fact against a card that uses the same reagent: the app passes `possibleContradictions` (a feature cannot import io). Absent: not asked. */
  readonly contradictions?: (state: CanonicalState) => readonly { readonly id: string; readonly message: string }[];
  /** How many patterns to ask about (a test lowers it). */
  readonly maxPatterns?: number;
  readonly checkSmarts?: (smarts: string) => Promise<{ readonly state: 'ok' | 'invalid' | 'unanswered'; readonly message?: string }>;
}

export async function contentChecks(state: CanonicalState, ports: ContentCheckPorts): Promise<ContentChecks> {
  const warnings: ContentWarning[] = [];
  const notChecked: string[] = [];

  if (ports.contradictions === undefined) notChecked.push('Contradictions between "does not react" facts and cards were not checked.');
  else {
    for (const found of ports.contradictions(state)) warnings.push({ check: 'contradiction', subject: { kind: 'no_reaction_fact', id: found.id }, message: found.message });
  }
  if (ports.contradictions !== undefined) notChecked.push('Contradictions are listed without asking the chemistry engine about pattern limits, so a pair that only a pattern limit rules out can still appear.');

  const patterns: { readonly reaction: Reaction; readonly limitId: string; readonly smarts: string }[] = [];
  for (const reaction of Object.values(state.records.reaction as Record<string, Reaction>)) {
    for (const limit of reaction.applicability?.limits ?? []) {
      if (repeatsOwnCondition(reaction, limit.condition)) warnings.push({ check: 'repeated_condition', subject: { kind: 'reaction', id: reaction.id }, message: `${limit.id}: ${REPEATED_CONDITION_WARNING}` });
      if ('smarts' in limit.when) patterns.push({ reaction, limitId: limit.id, smarts: limit.when.smarts });
    }
  }

  if (patterns.length > 0) {
    if (ports.checkSmarts === undefined) notChecked.push(`${patterns.length} limit pattern${patterns.length === 1 ? '' : 's'} not checked: the chemistry engine is not available.`);
    else {
      const cap = ports.maxPatterns ?? MAX_PATTERNS_CHECKED;
      const asked = patterns.slice(0, cap);
      let unanswered = 0;
      for (const one of asked) {
        const answer = await ports.checkSmarts(one.smarts);
        if (answer.state === 'invalid') warnings.push({ check: 'bad_smarts', subject: { kind: 'reaction', id: one.reaction.id }, message: `${one.limitId}: SMARTS ${one.smarts} cannot be read${answer.message === undefined ? '' : `: ${answer.message}`}` });
        else if (answer.state === 'unanswered') unanswered += 1;
      }
      if (patterns.length > asked.length) notChecked.push(`${patterns.length - asked.length} limit patterns beyond the first ${cap} were not checked.`);
      if (unanswered > 0) notChecked.push(`${unanswered} limit pattern${unanswered === 1 ? '' : 's'} could not be checked: the chemistry engine did not answer.`);
    }
  }
  return { warnings, notChecked };
}
