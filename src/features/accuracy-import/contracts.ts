/** Step 4a: what the preview of a content import shows. The window fills it from the planner; the view knows no chemistry and no store. */
export interface AccuracyLine {
  readonly file: string;
  readonly id: string;
  readonly message: string;
}

export interface AccuracyRow {
  readonly file: string;
  readonly id: string;
  readonly name: string;
  readonly change: 'added' | 'changed' | 'deleted';
  readonly detail: string;
}

/** One card change: what it writes, moves, copies and deletes, and what is left to do by hand. */
export interface AccuracyCardChange {
  readonly file: string;
  readonly id: string;
  readonly op: string;
  readonly written: readonly string[];
  readonly moved: readonly string[];
  readonly copied: readonly string[];
  readonly deleted: readonly string[];
  readonly handWork: readonly string[];
  readonly links: readonly string[];
}

export interface AccuracyIdMap {
  readonly old: string;
  readonly news: readonly string[];
}

export interface AccuracyPreview {
  readonly cardChanges?: readonly AccuracyCardChange[];
  readonly idMap?: readonly AccuracyIdMap[];
  readonly files: number;
  readonly rows: readonly AccuracyRow[];
  readonly problems: readonly AccuracyLine[];
  readonly warnings: readonly AccuracyLine[];
  readonly leftOut: readonly { readonly file: string; readonly why: string }[];
  /** Limits that have a condition: they warn and never hide a route. */
  readonly conditional: number;
  readonly examples: readonly { readonly id: string; readonly name: string; readonly qualifies: boolean; readonly why: string }[];
}

export type AccuracyState =
  | { readonly phase: 'reading' }
  | { readonly phase: 'preview'; readonly preview: AccuracyPreview; /** Why the last Import was refused. */ readonly message?: string }
  | { readonly phase: 'done'; readonly count: number; readonly idMap?: readonly AccuracyIdMap[] }
  | { readonly phase: 'failed'; readonly message: string };
