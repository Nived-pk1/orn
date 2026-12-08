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
  readonly change: 'added' | 'changed';
  readonly detail: string;
}

export interface AccuracyPreview {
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
  | { readonly phase: 'done'; readonly count: number }
  | { readonly phase: 'failed'; readonly message: string };
