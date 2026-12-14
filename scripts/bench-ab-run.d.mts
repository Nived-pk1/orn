export interface PassMemory {
  readonly peakUsedBytes: number;
  readonly riseBytes: number;
  readonly lowestFreeBytes: number;
}
export declare function runSides<Commit, Tree, Result>(how: {
  readonly a: Commit;
  readonly b: Commit;
  readonly runs: number;
  readonly make: (commit: Commit, pass: { n: number; runs: number; side: 'a' | 'b' }) => Tree;
  readonly measure: (tree: Tree) => Promise<Result>;
  readonly drop: (tree: Tree) => void;
}): Promise<{ a: Result[]; b: Result[] }>;
export declare function watchMemory<Result>(
  work: () => Promise<Result>,
  how?: { readonly total?: number; readonly free?: () => number; readonly every?: (read: () => void) => () => void },
): Promise<{ result: Result; memory: PassMemory }>;
export declare function memoryWords(memory: PassMemory): string;
export declare function measurePass(tree: { readonly commit: string; readonly dir: string }): Promise<unknown>;
