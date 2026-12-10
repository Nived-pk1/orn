/**
 * Step 4a: the content importer's plan. Pure: the caller reads the files, gives the dataset and the two structure answers, and gets what
 * would be added or changed, every problem, and the commands (none at all while there is a problem: nothing is imported partly).
 * The file shape: docs/content/ACCURACY_IMPORT_FORMAT.md.
 */
import type { DomainCommand } from '@/core/commands/contracts';
import type { ChemFactsData } from '@/core/applicability';
import type { CanonicalState, RecordKind } from '@/core/schema';

export const MAX_CONTENT_FILES = 32;
export const MAX_CONTENT_FILE_BYTES = 2 * 1024 * 1024;

export interface ContentFile {
  readonly name: string;
  readonly text: string;
}

export type SmilesAnswer = { readonly ok: true; readonly formula?: string; readonly charge?: number } | { readonly ok: false; readonly error: string };
export type SmartsAnswer = { readonly ok: true } | { readonly ok: false; readonly error: string };

export interface ContentPorts {
  /** UTC ISO timestamp. */
  now(): string;
  parseSmiles(smiles: string): Promise<SmilesAnswer>;
  checkSmarts(smarts: string): Promise<SmartsAnswer>;
  /** The records the reader keeps (starred): a card change may not delete one. Absent where there is no reader (the checker). */
  savedIds?(): readonly string[];
  /** The structure answers for a dataset's pattern limits, so a pair they exclude is not warned about. Absent: not asked. */
  chemFacts?(state: CanonicalState): Promise<ChemFactsData>;
}

/** What one card change of a `card-changes-1` file does, in words. */
export interface CardChangeReport {
  readonly file: string;
  readonly id: string;
  readonly op: string;
  readonly written: readonly string[];
  readonly moved: readonly string[];
  readonly copied: readonly string[];
  readonly deleted: readonly string[];
  readonly handWork: readonly string[];
  /** Text links to a retired card replaced by links to its new cards, one line per record. */
  readonly links: readonly string[];
}

export interface IdMapEntry {
  readonly old: string;
  readonly news: readonly string[];
}

export interface ContentProblem {
  readonly file: string;
  /** The record or entry the problem is about; the file name when it is about the whole file. */
  readonly id: string;
  readonly message: string;
}

export interface ContentRow {
  readonly file: string;
  readonly kind: RecordKind;
  readonly id: string;
  readonly name: string;
  readonly change: 'added' | 'changed' | 'deleted';
  /** What changes, in words. */
  readonly detail: string;
}

/** Whether a named example can count against a wrong product (the 9.3 narrowing rule). */
export interface ExampleReport {
  readonly file: string;
  readonly id: string;
  readonly name: string;
  readonly qualifies: boolean;
  /** Why not, in words; empty when it qualifies. */
  readonly why: string;
}

/** A limit with a condition: it warns, it never hides a route. */
export interface ConditionReport {
  readonly file: string;
  readonly reactionId: string;
  readonly limitId: string;
  readonly condition: string;
}

export interface ContentPlan {
  readonly problems: readonly ContentProblem[];
  /** Said, never blocking. */
  readonly warnings: readonly ContentProblem[];
  /** One per record that would be added or changed; records with a problem are not listed. */
  readonly rows: readonly ContentRow[];
  /** Files that are not content (test cases): left out, and said. */
  readonly leftOut: readonly { readonly file: string; readonly why: string }[];
  readonly examples: readonly ExampleReport[];
  readonly conditions: readonly ConditionReport[];
  readonly cardChanges: readonly CardChangeReport[];
  /** Retired card to the cards that replace it. */
  readonly idMap: readonly IdMapEntry[];
  /** One atomic batch; empty while there is any problem. */
  readonly commands: readonly DomainCommand[];
  /** The dataset as it would be; absent while there is any problem. */
  readonly after?: CanonicalState;
}
