export declare const REGRESSION_LIMIT: number;
export declare const FLOOR_MS: number;
export interface BenchEntry {
  readonly operation: string;
  readonly tier: string;
  readonly shape: string;
  readonly p99Ms: number;
}
export declare function medianRuns(runs: readonly (readonly BenchEntry[])[]): BenchEntry[];
export declare function compareRuns(
  a: readonly BenchEntry[],
  b: readonly BenchEntry[],
): { worse: { key: string; a: number; b: number; change: number }[]; underFloor: { key: string; a: number; b: number; change: number }[]; compared: number; onlyA: string[]; onlyB: string[] };

export function leftoverTrees(porcelain: string): string[];
