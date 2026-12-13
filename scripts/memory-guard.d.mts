export declare const LOW_MEMORY_BYTES: number;
export declare function freeBytes(env?: Readonly<Record<string, string | undefined>>, read?: () => number): number;
export declare function chooseWorkers(input: { readonly freeBytes: number; readonly asked: number }): { workers: number; words: string };
