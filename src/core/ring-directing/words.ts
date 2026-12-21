/**
 * The words of a ring-directing answer (step 9.13): the positions, how they are counted, the rule rows used and their pages. The table's
 * labels and pages are quoted as written; nothing is added to them.
 */
import type { DirectingAnswer, NotSureReason } from './engine';
import type { DirectingRule } from './rules';

export const RING_HEADING = 'Where it goes on the ring';

export interface RingWords {
  readonly lines: readonly string[];
  /** One line per rule row used: the group, what it does, the page. */
  readonly sources: readonly string[];
}

const WHY: Readonly<Record<NotSureReason, string>> = {
  unreadable: 'the structure could not be read',
  aromatic_not_benzene: 'the rules are only for a simple benzene ring',
  not_checked: 'the structure could not be checked',
  group_not_in_table: 'a group on the ring is not in the rule table',
  rows_disagree: 'the rule table says two different things about one group',
  no_tie_breaker: 'the groups point to different positions and the table does not say which wins',
  no_free_position: 'no free position is favoured',
  rings_differ: 'there are two different benzene rings',
};

const listed = (items: readonly (number | string)[]): string => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);
const positionWords = (positions: readonly number[]): string => `${positions.length === 1 ? 'position' : 'positions'} ${listed(positions)}`;
const source = (rule: DirectingRule): string => `${rule.label}: ${rule.director === 'meta' ? 'meta' : 'ortho and para'} directing, ${rule.strength.replace('_', ' ')} (${rule.page})`;

/** `undefined`: there is nothing to say. */
export function ringWordsOf(answer: DirectingAnswer): RingWords | undefined {
  if (answer.kind === 'none') return undefined;
  if (answer.kind === 'not_sure') return { lines: [`Not sure: ${WHY[answer.reason]}.`], sources: [] };
  // a row's label can name several groups (the halogens), so the sentence names the row, never "carries" them all
  const groups = answer.groups.map((group) => `position ${group.locant} has the group of the row "${group.rules[0]?.label ?? ''}"`);
  const lines = [
    answer.positions.length > 0 ? `On the ring ${positionWords(answer.positions)}.` : 'Every position the groups favour is crowded.',
    `Counting: ${listed(groups)}${answer.rings > 1 ? ' (the rings are alike)' : ''}.`,
    ...(answer.crowded.length === 0 ? [] : [`Crowded, between two groups: ${positionWords(answer.crowded)}.`]),
  ];
  const rows = new Map(answer.groups.flatMap((group) => group.rules).map((rule) => [rule.id, rule]));
  return { lines, sources: [...rows.values()].map(source) };
}
