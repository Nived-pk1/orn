/**
 * The words of route search (step 7.2a C2): what each engine warning and each truncation means, in plain text for a student. Pure.
 * Nothing the engine wrote reaches the user: an unknown warning is said in general words, never shown raw.
 */
import type { LimitEffect } from '../../schema';
import { MAX_LISTED_ROUTES, type Truncation } from '../contracts';
import { ALSO_REACTS_WARNING, BYPRODUCT_WARNING, COPRODUCT_WARNING, MINOR_PRODUCT_WARNING, PRODUCT_NOT_CHECKED_WARNING } from './applicability';
import { CHILD_FAMILY_WARNING, CLASS_LEVEL_MATCH_WARNING } from './moves';

/** Every warning text the engine can put on a step (a new one must be added here with its words). */
export const KNOWN_ROUTE_WARNINGS: readonly string[] = [CLASS_LEVEL_MATCH_WARNING, PRODUCT_NOT_CHECKED_WARNING, MINOR_PRODUCT_WARNING, COPRODUCT_WARNING, BYPRODUCT_WARNING, ALSO_REACTS_WARNING, CHILD_FAMILY_WARNING];

/** What a class-level step is written for, and the compound it is being asked about; every part is a record's name, and may be absent. */
export interface StepWordsAbout {
  /** The family of the step's reactant, when the reaction is written for a family there. */
  readonly reactantFamily?: string;
  /** The family the reaction makes, when the step was matched through its product (step 9.11: a child of `product`). */
  readonly madeFamily?: string;
  /** The compound going into the step: the chosen start, or what the step before made. */
  readonly compound?: string;
  /** What the step makes. */
  readonly product?: string;
  /** The main product made beside it, when it is only a coproduct. */
  readonly alongside?: string;
  /** Step 9.5 D: what also reacts, and the family of the compound it reacts with. */
  readonly alsoReacts?: { readonly agent: string; readonly group: string };
}

function classLevelWords(about: StepWordsAbout): string {
  const written = about.reactantFamily !== undefined ? `for ${about.reactantFamily}` : about.madeFamily !== undefined ? `making ${about.madeFamily}` : 'for a whole family';
  const unchecked = about.compound === undefined ? 'Not checked for a particular compound: which product forms is not checked.' : `Not checked for ${about.compound}: which product forms from it is not checked.`;
  return `General reaction ${written}. ${unchecked}`;
}

/** Step 9.2 A2 (reworded in the polish): a class-level step is never shown as plain fact. */
const WARNING_WORDS: Readonly<Record<string, (about: StepWordsAbout) => string>> = {
  [CLASS_LEVEL_MATCH_WARNING]: classLevelWords,
  [CHILD_FAMILY_WARNING]: (about) => `Makes ${about.madeFamily ?? 'a narrower family'}, a kind of ${about.product ?? 'the family asked for'}.`,
  // step 9.3: the reaction fits the compound, but nothing states which product it gives
  [PRODUCT_NOT_CHECKED_WARNING]: (about) => `Fits ${about.compound ?? 'this compound'}; which product forms is not checked.`,
  [MINOR_PRODUCT_WARNING]: (about) => `Gives ${about.product ?? 'this compound'} only as a minor product.`,
  [COPRODUCT_WARNING]: (about) => `Gives ${about.product ?? 'this compound'} alongside ${about.alongside ?? 'another product'}.`,
  [BYPRODUCT_WARNING]: (about) => `Gives ${about.product ?? 'this compound'} only as a by-product.`,
  [ALSO_REACTS_WARNING]: (about) => (about.alsoReacts === undefined ? 'The reagent also reacts with another group here.' : alsoReactsWords(about.alsoReacts)),
};

const LIMIT_EFFECT_WORDS: Readonly<Record<LimitEffect, string>> = { no_reaction: 'does not react', other_reaction: 'reacts in another way', other_product: 'gives a different product' };

/** Step 9.3 ruling 2: a limit that holds only under a condition is shown with the step, never used to hide it. */
export function conditionalLimitWords(effect: LimitEffect, about: { readonly compound?: string | undefined; readonly condition: string; readonly note: string }): string {
  return `Limit ${about.condition}: ${about.compound ?? 'this compound'} ${LIMIT_EFFECT_WORDS[effect]}. ${about.note}`;
}

const UNKNOWN_WARNING_WORDS = 'Check this step before relying on it.';

export function stepWarningWords(warning: string, about: StepWordsAbout = {}): string {
  return WARNING_WORDS[warning]?.(about) ?? UNKNOWN_WARNING_WORDS;
}

/** Step 9.5 D: the family named in the singular, as a group of the compound. */
export function alsoReactsWords(also: { readonly agent: string; readonly group: string }): string {
  const group = also.group.replace(/s$/, '');
  return `${also.agent} also reacts with the ${group.charAt(0).toLowerCase()}${group.slice(1)} group.`;
}

/** Step 9.5 A: the words for a target with an element no reagent supplies, by its symbol. */
export function elementWords(elements: readonly string[], target: string): string {
  return `These reagents can’t supply the ${elements.join(' and ')} in ${target}.`;
}

/** Why a listed general reaction cannot be used for this compound (the card stays; route search leaves such a way out and counts it). */
export function refusalWords(why: 'excluded' | 'statedOther' | 'carbon', compound: string, note?: string): string {
  const said = why === 'excluded' ? `The data says this reaction does not fit ${compound}.` : why === 'statedOther' ? `The data says ${compound} gives a different product here.` : `The carbon count cannot give this from ${compound}.`;
  return note === undefined || note === '' ? said : `${said} ${note}`;
}

const steps = (n: number): string => (n === 1 ? '1 step' : `${n} steps`);

/** Why a search may have missed routes, and what to do about it. */
export function truncationWords(truncation: Truncation, maxSteps: number): string {
  switch (truncation.reason) {
    case 'max_depth':
      return `Longer routes than ${steps(maxSteps)} exist but were not searched. Allow more steps to see them.`;
    case 'time_budget':
      return 'The search stopped early, so more routes may exist. It ran out of time. Choose a starting material or allow fewer steps.';
    case 'aborted':
      return 'The search was stopped, so the routes may be incomplete.';
    case 'max_nodes':
    case 'max_edges':
      return 'The search stopped early, so more routes may exist. It looked at as many possibilities as it is allowed to. Choose a starting material or allow fewer steps.';
  }
}

export const routeCountWords = (n: number): string => (n === 1 ? '1 route found' : `${n} routes found`);

/**
 * Step 9.12: the line over the routes. `listed`: how many are shown now; `held`: how many the search handed over; `total`: how many there
 * are, when the search knows. A total is never guessed, and what is not shown is always said.
 */
export function routeListWords(listed: number, held: number, total: number | undefined, truncated: boolean): string {
  if (total !== undefined) return total > listed ? `Showing ${listed} of ${total} routes` : routeCountWords(total);
  if (held > listed) return `Showing ${listed} routes. More routes exist.`;
  // every route found is shown; a cut-short search says why in its own line. No total and not cut short: the search stopped at its limit of
  // routes, whether or not "only the listed" then left fewer than that
  if (!truncated) return `${routeCountWords(listed)}. Longer routes were not searched, so more may exist.`;
  return routeCountWords(listed);
}

/** Step 9.12: the button that shows the routes held back: its words and its name for a screen reader; undefined when there are none. */
export function showRoutesButtonWords(listed: number, held: number, total: number | undefined): { readonly label: string; readonly name: string } | undefined {
  if (held <= listed) return undefined;
  if (total === held) return { label: `Show all ${total}`, name: `Show all ${total} routes` };
  const words = total === undefined && held < MAX_LISTED_ROUTES ? 'Show all found routes' : `Show ${held} routes`;
  return { label: words, name: words };
}

/**
 * "Within N steps" is claimed only when the search saw them all. `limit`: it stopped at its limit of routes and none of those held;
 * `cut`: it ran out of its budget or depth, and the truncation line says why.
 */
export function noRouteWords(targetName: string, maxSteps: number, unsearched?: 'limit' | 'cut'): string {
  if (unsearched === undefined) return `No route to ${targetName} within ${steps(maxSteps)}.`;
  const said = `No route to ${targetName} among those searched.`;
  return unsearched === 'limit' ? `${said} Longer routes were not searched, so one may exist.` : said;
}

/** "3 steps from Ethanol" (the first substance of the route), or just "3 steps". */
export const routeSizeWords = (stepCount: number, startName: string | undefined): string => (startName === undefined ? steps(stepCount) : `${steps(stepCount)} from ${startName}`);

/**
 * Study's closed line over the routes nothing has checked. Step 9.3d: when it holds EVERY route it says why the list looks empty; a bare
 * count is enough only when checked routes stand above it. `start`: the chosen starting compounds in words, if any. Step 9.3e says the same
 * of the general reactions of a compound's families.
 */
export function foldedRoutesWords(folded: number, listed: number, start: string | undefined, noun: 'route' | 'reaction' = 'route'): string {
  if (listed > 0) return `Not checked for this compound (${folded})`;
  const lead = folded === 1 ? `This ${noun} is not` : `None of these ${noun}s is`;
  return `${lead} checked${start === undefined ? '' : ` for ${start}`} yet. Show ${folded === 1 ? `1 unchecked ${noun}` : `${folded} unchecked ${noun}s`}`;
}

const ways = (n: number): string => (n === 1 ? '1 way was' : `${n} ways were`);

/** Step 9.2 A3, A4: what route search left out and why, in words (nothing silent). Empty when nothing was left out. */
export function droppedWords(dropped: { readonly broader: number; readonly stated: number; readonly excluded?: number; readonly statedOther?: number; readonly carbon?: number; readonly element?: number; readonly attacked?: number } | undefined): readonly string[] {
  if (dropped === undefined) return [];
  return [
    ...(dropped.broader === 0 ? [] : [`${ways(dropped.broader)} left out: ${dropped.broader === 1 ? 'it makes' : 'they make'} a broader family than the one asked for.`]),
    ...(dropped.stated === 0 ? [] : [`${ways(dropped.stated)} left out: a reaction written for the starting compound itself is already listed.`]),
    ...((dropped.excluded ?? 0) === 0 ? [] : [`${ways(dropped.excluded ?? 0)} left out: the data says the reaction does not fit the compound going into it.`]),
    ...((dropped.statedOther ?? 0) === 0 ? [] : [`${ways(dropped.statedOther ?? 0)} left out: the data says ${dropped.statedOther === 1 ? 'it gives' : 'they give'} a different product from the compound going into ${dropped.statedOther === 1 ? 'it' : 'them'}.`]),
    ...((dropped.carbon ?? 0) === 0 ? [] : [`${ways(dropped.carbon ?? 0)} left out: the carbon count cannot give the compound asked for.`]),
    ...((dropped.element ?? 0) === 0 ? [] : [`${ways(dropped.element ?? 0)} left out: an element of the target cannot come from the reagents.`]),
    ...((dropped.attacked ?? 0) === 0 ? [] : [`${ways(dropped.attacked ?? 0)} left out: the reagent would also react with another group the target still has.`]),
  ];
}

const SHOWN_PATTERNS = 3;

/** Step 9.3: what the chemistry checks could not answer, so that nothing unchecked passes in silence. */
export function factNotes(answer: { readonly problems: readonly { readonly smarts: string }[]; readonly unavailable: boolean; readonly unasked: number }): readonly string[] {
  const { problems, unavailable, unasked } = answer;
  const shown = problems.slice(0, SHOWN_PATTERNS).map((one) => one.smarts).join(', ');
  const more = problems.length > SHOWN_PATTERNS ? ` and ${problems.length - SHOWN_PATTERNS} more` : '';
  return [
    ...(unavailable ? ['Structure checks did not run, so what depends on them is not checked.'] : []),
    ...(problems.length === 0 ? [] : [`${problems.length === 1 ? '1 structure condition' : `${problems.length} structure conditions`} could not be read and ${problems.length === 1 ? 'was' : 'were'} not applied: ${shown}${more}`]),
    ...(unasked === 0 ? [] : [`${unasked} structure questions were over the limit and are not checked.`]),
  ];
}
