/**
 * The facts table (step 9.3, design step 3): asks the chem worker the questions a dataset has (`factNeedsOf`) and gives the answers as data.
 * Answers are kept by structure and pattern, so a changed dataset asks only for what is new. Bounded, in the order asked, cancellable. A
 * pattern the toolkit rejects is a listed problem; an engine that does not answer leaves questions open. Neither ever reads as "no match".
 */
import type { MatchProbe } from '@/chem/checks/contracts';
import { elementsIn, type ChemFactsData, type FactNeeds } from '@/core/applicability';
import type { StructureRep } from '@/core/schema';
import type { ChemService } from './client';

export type FactsEngine = Pick<ChemService, 'parse' | 'matches'>;

export interface SmartsProblem {
  readonly smarts: string;
  readonly message: string;
}

export interface FactsAnswer {
  readonly data: ChemFactsData;
  readonly problems: readonly SmartsProblem[];
  /** The engine did not answer: what is missing is not checked. */
  readonly unavailable: boolean;
  /** Pattern questions over the bound, left open. */
  readonly unasked: number;
}

/** The worker's `MAX_CHECK_BATCH`, written here so that Study's initial script has nothing new to export; a test holds the two equal. */
export const FACTS_BATCH = 64;

/** The most pattern questions one dataset may put. */
export const MAX_PATTERN_QUESTIONS = 20_000;

/** Whether a component of a SMILES has a carbon atom (bracket atoms of other elements and chlorine are set aside first). */
const hasCarbon = (part: string): boolean => /[Cc]/.test(part.replace(/\[\d*(?![Cc](?![a-z]))[^\]]*\]/g, '').replace(/Cl/g, ''));

/** The carbon of one organic ion, when the structure holds two or more identical carbon-bearing parts and nothing else with carbon. */
function carbonPerIon(smiles: string | undefined, total: number | undefined): number | undefined {
  const parts = smiles?.split('.').filter(hasCarbon) ?? [];
  if (total === undefined || parts.length < 2 || new Set(parts).size !== 1 || total % parts.length !== 0) return undefined;
  return total / parts.length;
}

export function createFactsTable(engine: FactsEngine): (needs: FactNeeds, signal?: AbortSignal) => Promise<FactsAnswer> {
  /** null: the structure cannot be read, so there is no answer and no reason to ask again. */
  const carbons = new Map<string, number | null>();
  const elements = new Map<string, string>();
  const perIon = new Map<string, number>();
  const matched = new Map<string, boolean | null>();
  const rejected = new Map<string, string>();
  const keyOf = (structure: StructureRep): string => `${structure.format}\n${structure.value}`;

  return async (needs, signal) => {
    let unavailable = false;
    let unasked = 0;
    const stopped = (): boolean => unavailable || signal?.aborted === true;
    const structures = new Map(needs.species.map((one) => [one.id, one.structure]));

    for (const { structure } of needs.species) {
      if (stopped()) break;
      const key = keyOf(structure);
      if (carbons.has(key)) continue;
      const answer = await engine.parse(structure);
      if (answer.ok) {
        carbons.set(key, answer.facts.carbonCount ?? null);
        if (answer.facts.formula !== undefined) elements.set(key, elementsIn(answer.facts.formula));
        const ion = carbonPerIon(answer.facts.canonicalSmiles, answer.facts.carbonCount);
        if (ion !== undefined) perIon.set(key, ion);
      }
      else if (answer.reason === 'invalid') carbons.set(key, null);
      else unavailable = true;
    }

    const questions: { readonly key: string; readonly probe: MatchProbe }[] = [];
    let counted = 0;
    for (const { smarts, speciesIds } of needs.patterns) {
      for (const id of speciesIds) {
        const structure = structures.get(id);
        if (structure === undefined) continue;
        counted += 1;
        if (counted > MAX_PATTERN_QUESTIONS) unasked += 1;
        else if (!matched.has(`${smarts}\n${keyOf(structure)}`) && !rejected.has(smarts)) questions.push({ key: `${smarts}\n${keyOf(structure)}`, probe: { structure, smarts } });
      }
    }
    for (let at = 0; at < questions.length && !stopped(); at += FACTS_BATCH) {
      const batch = questions.slice(at, at + FACTS_BATCH);
      const answer = await engine.matches(batch.map((one) => one.probe));
      if (!answer.ok) {
        unavailable = true;
        break;
      }
      answer.value.outcomes.forEach((outcome, i) => {
        const question = batch[i];
        if (question === undefined) return;
        if (outcome.ok) matched.set(question.key, outcome.matches);
        else if (outcome.reason === 'invalid_smarts') rejected.set(question.probe.smarts, outcome.error);
        else if (outcome.reason === 'invalid') matched.set(question.key, null);
      });
    }

    const carbon: Record<string, number> = {};
    const element: Record<string, string> = {};
    const ionCarbon: Record<string, number> = {};
    for (const { id, structure } of needs.species) {
      const count = carbons.get(keyOf(structure));
      if (typeof count === 'number') carbon[id] = count;
      const symbols = elements.get(keyOf(structure));
      if (symbols !== undefined) element[id] = symbols;
      const ion = perIon.get(keyOf(structure));
      if (ion !== undefined) ionCarbon[id] = ion;
    }
    const matches: Record<string, Record<string, boolean>> = {};
    const problems: SmartsProblem[] = [];
    for (const { smarts, speciesIds } of needs.patterns) {
      const message = rejected.get(smarts);
      if (message !== undefined) {
        problems.push({ smarts, message });
        continue;
      }
      for (const id of speciesIds) {
        const structure = structures.get(id);
        const answer = structure === undefined ? undefined : matched.get(`${smarts}\n${keyOf(structure)}`);
        if (typeof answer === 'boolean') (matches[smarts] ??= {})[id] = answer;
      }
    }
    return { data: { carbon, ionCarbon, elements: element, matches }, problems, unavailable, unasked };
  };
}
