/**
 * Step 9.3: the two verdicts on a general reaction used for one compound (docs/reviews/step-9-3-design.md, addendum). Derived, never stored.
 * The REACTANT verdict says whether the reaction fits the compound; the PRODUCT verdict says whether the data states which product it gives.
 */
import type { CanonicalState, ReactionLimit, StructureRep } from '../schema';

/** Answers only the chem worker can give; a missing function or answer means "not checked", never "applies" or "fits". */
export interface ChemFacts {
  readonly carbonOf?: (speciesId: string) => number | undefined;
  /** Step 9.5 C: for a salt of two or more identical organic ions, the carbon atoms of one of them. */
  readonly ionCarbonOf?: (speciesId: string) => number | undefined;
  /** Step 9.5: the elements of the compound's formula other than C, H and O, as "Cl" or "Br Ca"; empty string: none. */
  readonly elementsOf?: (speciesId: string) => string | undefined;
  readonly smartsMatch?: (smarts: string, speciesId: string) => boolean | undefined;
}

/** The same answers as plain data, so that they can travel to the worker that searches. */
export interface ChemFactsData {
  /** speciesId to number of carbon atoms. */
  readonly carbon: Readonly<Record<string, number>>;
  /** Step 9.5 C: speciesId to the carbon of one organic ion (see `ChemFacts.ionCarbonOf`). */
  readonly ionCarbon?: Readonly<Record<string, number>>;
  /** Step 9.5: speciesId to its elements (see `ChemFacts.elementsOf`). */
  readonly elements?: Readonly<Record<string, string>>;
  /** SMARTS to (speciesId to whether it matches). */
  readonly matches: Readonly<Record<string, Readonly<Record<string, boolean>>>>;
}

/** The questions a dataset has for the chem worker. */
export interface FactNeeds {
  readonly species: readonly { readonly id: string; readonly structure: StructureRep }[];
  readonly patterns: readonly { readonly smarts: string; readonly speciesIds: readonly string[] }[];
}

export interface VerdictContext {
  readonly state: CanonicalState;
  /** The IDs of the reactions written as named examples of a reaction (an index lookup: this is asked once per step judged). */
  readonly exampleIdsOf: (reactionId: string) => readonly string[];
  /** Membership through the class tree. */
  readonly isMember: (classId: string, speciesId: string) => boolean;
  readonly facts?: ChemFacts;
}

export type ReactantVerdict =
  | { readonly verdict: 'excluded'; readonly limit: ReactionLimit }
  | { readonly verdict: 'applies' }
  /** `limit`: a limit that matches but holds only under its stated condition. */
  | { readonly verdict: 'not_checked'; readonly limit?: ReactionLimit };

/**
 * `minor`, `coproduct`, `byproduct`: given, but only so (`minor`: the main product of a minor or trace outcome). `other`: the data says this
 * compound gives something else.
 */
export type ProductVerdict = 'stated' | 'minor' | 'coproduct' | 'byproduct' | 'other' | 'refused' | 'not_checked';
