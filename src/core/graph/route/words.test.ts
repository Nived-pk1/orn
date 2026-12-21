/** Step 7.2a C2: the words for route search's warnings and truncations; no code and no raw engine text reaches the user. */
import { describe, expect, it } from 'vitest';
import type { Truncation } from '../contracts';
import { MINOR_PRODUCT_WARNING, PRODUCT_NOT_CHECKED_WARNING } from './applicability';
import { CLASS_LEVEL_MATCH_WARNING } from './moves';
import { conditionalLimitWords, droppedWords, foldedRoutesWords, KNOWN_ROUTE_WARNINGS, noRouteWords, routeCountWords, routeSizeWords, stepWarningWords, truncationWords } from './words';

const TRUNCATION_REASONS: readonly Truncation['reason'][] = ['max_nodes', 'max_edges', 'max_depth', 'time_budget', 'aborted'];
const looksLikeCode = (text: string): boolean => /[a-z]+_[a-z]+|_|[A-Z]{4,}|\bid\b/.test(text);

describe('stepWarningWords', () => {
  it('the class-level match has its plain words', () => {
    expect(stepWarningWords(CLASS_LEVEL_MATCH_WARNING)).toMatch(/^General reaction .* is not checked\.$/); // step 9.2 polish a: new wording
  });
  it('every warning the engine can give has words of its own (not the fallback)', () => {
    const fallback = stepWarningWords('something nobody wrote words for');
    expect(KNOWN_ROUTE_WARNINGS).toContain(CLASS_LEVEL_MATCH_WARNING);
    for (const warning of KNOWN_ROUTE_WARNINGS) {
      const words = stepWarningWords(warning);
      expect(words).not.toBe(fallback);
      expect(words).not.toContain(warning);
      expect(looksLikeCode(words)).toBe(false);
    }
  });
  it('an unknown warning is said in general words and never shown raw', () => {
    const words = stepWarningWords('weird_new_code: details');
    expect(words).toBe('Check this step before relying on it.');
    expect(words).not.toContain('weird');
  });
});

describe('truncationWords', () => {
  it('every reason has words, none is the raw reason', () => {
    for (const reason of TRUNCATION_REASONS) {
      const words = truncationWords({ reason, hiddenNodeEstimate: 0 }, 5);
      expect(words.length).toBeGreaterThan(10);
      expect(words).not.toContain(reason);
      expect(looksLikeCode(words)).toBe(false);
    }
  });
  it('says what to do, and names the step limit when that is the cause', () => {
    expect(truncationWords({ reason: 'max_depth', hiddenNodeEstimate: 0 }, 3)).toBe('Longer routes than 3 steps exist but were not searched. Allow more steps to see them.');
    expect(truncationWords({ reason: 'aborted', hiddenNodeEstimate: 0 }, 3)).toBe('The search was stopped, so the routes may be incomplete.');
    expect(truncationWords({ reason: 'time_budget', hiddenNodeEstimate: 0 }, 3)).toMatch(/ran out of time/);
    expect(truncationWords({ reason: 'max_nodes', hiddenNodeEstimate: 0 }, 3)).toMatch(/Choose a starting material|fewer steps/);
  });
});

describe('the counts in words', () => {
  it('routeCountWords', () => {
    expect(routeCountWords(4)).toBe('4 routes found');
    expect(routeCountWords(1)).toBe('1 route found');
  });
  it('noRouteWords', () => {
    expect(noRouteWords('Phenol', 5)).toBe('No route to Phenol within 5 steps.');
    expect(noRouteWords('Phenol', 1)).toBe('No route to Phenol within 1 step.');
    expect(noRouteWords('Phenol', 5, 'limit')).toBe('No route to Phenol among those searched. Longer routes were not searched, so one may exist.');
    expect(noRouteWords('Phenol', 5, 'cut')).toBe('No route to Phenol among those searched.');
  });
  it('routeSizeWords', () => {
    expect(routeSizeWords(3, 'Ethanol')).toBe('3 steps from Ethanol');
    expect(routeSizeWords(1, 'Ethanol')).toBe('1 step from Ethanol');
    expect(routeSizeWords(2, undefined)).toBe('2 steps');
  });
});

describe('step 9.2 polish: general reaction for the REACTANT family, not checked for the chosen compound', () => {
  const second = 'Not checked for Propene: which product forms from it is not checked.';
  it('names the family the reaction is written for and the compound', () => {
    expect(stepWarningWords(CLASS_LEVEL_MATCH_WARNING, { reactantFamily: 'Alkenes', madeFamily: 'Alcohols', compound: 'Propene' })).toBe(`General reaction for Alkenes. ${second}`);
  });
  it('a specific reactant with a family product names what it makes', () => {
    expect(stepWarningWords(CLASS_LEVEL_MATCH_WARNING, { madeFamily: 'Alcohols', compound: 'Propene' })).toBe(`General reaction making Alcohols. ${second}`);
  });
  it('without a compound the second sentence stays', () => {
    expect(stepWarningWords(CLASS_LEVEL_MATCH_WARNING)).toBe('General reaction for a whole family. Not checked for a particular compound: which product forms is not checked.');
  });
});

describe('step 9.2: a search that stopped early says so in words (A6)', () => {
  it('every budget reason starts with "The search stopped early, so more routes may exist."', () => {
    for (const reason of ['max_nodes', 'max_edges', 'time_budget'] as const) {
      expect(truncationWords({ reason, hiddenNodeEstimate: 0 }, 3)).toMatch(/^The search stopped early, so more routes may exist\./);
    }
  });
});

describe('step 9.2: what was left out is counted in words (A3, A4)', () => {
  it('says nothing when nothing was left out', () => {
    expect(droppedWords(undefined)).toEqual([]);
    expect(droppedWords({ broader: 0, stated: 0 })).toEqual([]);
  });
  it('one line per reason, with the count', () => {
    expect(droppedWords({ broader: 1, stated: 0 })).toEqual(['1 way was left out: it makes a broader family than the one asked for.']);
    expect(droppedWords({ broader: 2, stated: 3 })).toEqual([
      '2 ways were left out: they make a broader family than the one asked for.',
      '3 ways were left out: a reaction written for the starting compound itself is already listed.',
    ]);
  });
});

describe('step 9.3: the words of the two verdicts and of what the data left out', () => {
  it('fits, but the product is not stated', () => {
    expect(stepWarningWords(PRODUCT_NOT_CHECKED_WARNING, { compound: 'Propene' })).toBe('Fits Propene; which product forms is not checked.');
  });
  it('counts the excluded and the carbon refusals', () => {
    expect(droppedWords({ broader: 0, stated: 0, excluded: 1, carbon: 2 })).toEqual([
      '1 way was left out: the data says the reaction does not fit the compound going into it.',
      '2 ways were left out: the carbon count cannot give the compound asked for.',
    ]);
  });
});

describe('step 9.3c: the third product answer and a limit that holds only under a condition', () => {
  it('a minor product, in exact words', () => {
    expect(stepWarningWords(MINOR_PRODUCT_WARNING, { compound: 'Propene', product: 'Propan-1-ol' })).toBe('Gives Propan-1-ol only as a minor product.');
  });
  it('counts the ways the data says give something else', () => {
    expect(droppedWords({ broader: 0, stated: 0, statedOther: 1 })).toEqual(['1 way was left out: the data says it gives a different product from the compound going into it.']);
    expect(droppedWords({ broader: 0, stated: 0, statedOther: 2 })).toEqual(['2 ways were left out: the data says they give a different product from the compound going into them.']);
  });
  it('a conditional limit says its condition, what happens and why', () => {
    expect(conditionalLimitWords('no_reaction', { compound: 'Propene', condition: 'at room temperature', note: 'Too slow.' })).toBe('Limit at room temperature: Propene does not react. Too slow.');
    expect(conditionalLimitWords('other_reaction', { condition: 'on heating', note: 'It eliminates.' })).toBe('Limit on heating: this compound reacts in another way. It eliminates.');
    expect(conditionalLimitWords('other_product', { compound: 'Propene', condition: 'in light', note: 'The chain differs.' })).toBe('Limit in light: Propene gives a different product. The chain differs.');
  });
});

describe('step 9.3e: the same fold, said about reactions', () => {
  it('takes the noun', () => {
    expect(foldedRoutesWords(2, 0, 'Methane', 'reaction')).toBe('None of these reactions is checked for Methane yet. Show 2 unchecked reactions');
    expect(foldedRoutesWords(1, 0, undefined, 'reaction')).toBe('This reaction is not checked yet. Show 1 unchecked reaction');
    expect(foldedRoutesWords(3, 2, 'Methane', 'reaction')).toBe('Not checked for this compound (3)');
  });
});
