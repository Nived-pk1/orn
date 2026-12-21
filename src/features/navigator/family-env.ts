/**
 * What the cards of the family page need from outside, made once per state snapshot (step 5.5b): names and formulas as plain text,
 * the depiction key of a species with a structure, the shared depiction manager and the timers. No chemistry here.
 */
import { createContext, useContext } from 'react';
import type { TermSubstance } from '@/core/graph';
import type { RecordRef } from '@/core/schema';
import type { StructureFactsPort } from '@/render/equation';
import type { DepictionBinding, DepictionManager } from '@/render/svg';
import type { LayoutMode } from '@/ui/hooks';
import type { NavigatorPorts, NavigatorStructures } from './contracts';

export interface FamilyEnv {
  readonly describe: (ref: RecordRef) => { readonly name: string; readonly formula?: string } | undefined;
  /** The depiction key of a species with a structure, else undefined (a class, a reagent, a species without a structure). */
  readonly keyOf: (ref: RecordRef, bondPx?: number) => string | undefined;
  /** What the written-formula rule needs of a record (step 9.6): its structure, formula, charge and kind. Absent: the card draws as before. */
  readonly substanceOf?: (ref: RecordRef) => TermSubstance;
  readonly manager: DepictionManager | undefined;
  readonly timers: NavigatorPorts['timers'];
  /** The layout (the one `useLayoutMode` value, read by the page). Absent: desktop. A phone draws a reaction top to bottom. */
  readonly layout?: LayoutMode;
  /** Opens a structure full size in the inspector (a drawing that scrolls sideways in its box is a button, step 8.5e). Absent: the box only scrolls. */
  readonly openStructure?: (ref: RecordRef) => void;
  /** "Don't confuse with" (G4) for a general reaction's card. Absent (Study, pictures, other views): nothing is drawn. */
  readonly confusablesOf?: (reactionId: string) => readonly { readonly reactionId: string; readonly name: string; readonly difference: string }[];
  /** Opens a named reaction's page (7.4 D): the badge on the card becomes a button. Absent: the badge is plain text. */
  readonly openNamed?: (namedReactionId: string) => void;
  /** Laid out for a picture (step 8.6): every drawing at its standard size, nothing shrinks or scrolls. */
  readonly exporting?: boolean;
  /** What the textbook equation needs (equation step, part 5): its drawings' binding, the chem facts and the Names setting. Absent: formulas and names only. */
  readonly equation?: {
    readonly binding: DepictionBinding | undefined;
    readonly facts: StructureFactsPort | undefined;
    readonly structures: NavigatorStructures | undefined;
  };
}

export const FamilyEnvContext = createContext<FamilyEnv | null>(null);

export function useFamilyEnv(): FamilyEnv {
  const env = useContext(FamilyEnvContext);
  if (env === null) throw new Error('useFamilyEnv was called outside the family page');
  return env;
}
