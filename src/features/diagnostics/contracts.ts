/**
 * What the Diagnostics page needs from outside (step 9.8): the canonical store (read, one create command, undo), the durable quarantine rows,
 * a "saved?" question, the reason actions are blocked, and the findings. The app fills these from its services; the feature holds no storage
 * and no chemistry of its own.
 */
import type { CanonicalStore } from '@/core/commands';
import type { CanonicalState } from '@/core/schema';
import type { FindingStore } from '@/core/validation/contracts';

/** One row of the quarantine store, as the page reads it (a structural copy of persistence's row: features never import persistence). */
export interface QuarantineEntry {
  readonly id: string;
  readonly createdAt: string;
  readonly source: 'boot_integrity' | 'import';
  readonly importBatchId?: string;
  readonly claimedKind?: string;
  /** The value as stored. Boot rows are whole; import rows may be cut (`rawTruncated`). */
  readonly raw: unknown;
  readonly rawTruncated?: { readonly originalChars: number };
  readonly issues: readonly string[];
}

/** The durable rows. A tab that keeps nothing (session only) has none. */
export interface QuarantineRows {
  list(): Promise<readonly QuarantineEntry[]>;
  /** Adds rows; a row whose ID exists is kept as it is. */
  add(rows: readonly QuarantineEntry[]): Promise<void>;
  remove(id: string): Promise<void>;
}

export type StoreForQuarantine = Pick<CanonicalStore, 'getState' | 'getRevision' | 'dispatch' | 'undo' | 'canUndo' | 'historyLabels' | 'subscribe'>;

export interface QuarantinePorts {
  readonly store: StoreForQuarantine;
  readonly rows: QuarantineRows | undefined;
  /** True when the write queue has saved everything up to `revision` (flush, then read the save status). */
  saved(revision: number): Promise<boolean>;
  /** Why Restore and Remove cannot run now, in words (a read-only tab, another tab as the writer, nothing saved); undefined when they can. */
  blocked(): string | undefined;
  /** Tells the status line how many rows are set aside now. */
  setCount(count: number): void;
  /** Studio only: Study lists and exports; it never restores or removes. */
  readonly canChange: boolean;
}

export interface FindingsPorts {
  readonly state: () => CanonicalState;
  readonly findings: FindingStore;
  readonly subscribe: (listener: () => void) => () => void;
  /** Opens a record in the inspector. */
  readonly open: (ref: { readonly kind: string; readonly id: string }, title: string) => void;
  /** Reads a SMARTS pattern with the chemistry engine: absent while the engine is not there. */
  /** The fact-against-card check (the app passes the content checker's own). */
  readonly contradictions?: (state: CanonicalState) => readonly { readonly id: string; readonly message: string }[];
  readonly checkSmarts?: (smarts: string) => Promise<{ readonly state: 'ok' | 'invalid' | 'unanswered'; readonly message?: string }>;
  /** The layout notice of the last map layout, if any (a fallback is never silent). */
  readonly layoutNotices: () => readonly string[];
}
