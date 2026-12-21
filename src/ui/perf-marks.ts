/**
 * Timing samples for Diagnostics > Performance (step 9.9; PERFORMANCE_ARCHITECTURE §9): how long the last 100 commits, projections, layouts
 * and scene builds took. Kept in memory only, bounded, and never read by anything that decides what the app does.
 */
export type MarkName = 'commit' | 'projection' | 'layout' | 'scene';
export const MARK_NAMES: readonly MarkName[] = ['commit', 'projection', 'layout', 'scene'];
export const SAMPLES_KEPT = 100;

const held = new Map<MarkName, number[]>();
const now = (): number => performance.now();

/** Starts a sample; the returned function ends it. */
export function startMark(name: MarkName, clock: () => number = now): () => void {
  const from = clock();
  return () => {
    const list = held.get(name) ?? [];
    list.push(clock() - from);
    if (list.length > SAMPLES_KEPT) list.shift();
    held.set(name, list);
  };
}

/** Oldest first. */
export const samplesOf = (name: MarkName): readonly number[] => [...(held.get(name) ?? [])];
export const clearSamples = (): void => held.clear();
