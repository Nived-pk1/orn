// Step 9.10 item 2: the comparing of `bench:ab` (scripts/bench-ab.mjs), apart so it can be tested without running a benchmark.
export const REGRESSION_LIMIT = 0.2;

const keyOf = (entry) => `${entry.operation}::${entry.tier}::${entry.shape}`;

/** One list of entries out of several passes: for each entry the median p99. */
export function medianRuns(runs) {
  const byKey = new Map();
  for (const entry of runs.flat()) byKey.set(keyOf(entry), [...(byKey.get(keyOf(entry)) ?? []), entry]);
  return [...byKey.values()].map((same) => {
    const times = same.map((entry) => entry.p99Ms).sort((a, b) => a - b);
    const middle = times.length >> 1;
    return { ...same[0], p99Ms: times.length % 2 === 1 ? times[middle] : (times[middle - 1] + times[middle]) / 2 };
  });
}

/** `worse` is what fails: B more than 20% over A. An entry only one side has is listed, never failed. */
export function compareRuns(a, b) {
  const before = new Map(a.map((entry) => [keyOf(entry), entry.p99Ms]));
  const after = new Map(b.map((entry) => [keyOf(entry), entry.p99Ms]));
  const shared = [...before.keys()].filter((key) => after.has(key));
  const worse = shared.flatMap((key) => {
    const change = (after.get(key) - before.get(key)) / before.get(key);
    return change > REGRESSION_LIMIT ? [{ key, a: before.get(key), b: after.get(key), change }] : [];
  });
  return { worse, compared: shared.length, onlyA: [...before.keys()].filter((key) => !after.has(key)), onlyB: [...after.keys()].filter((key) => !before.has(key)) };
}

/** The worktrees of `git worktree list --porcelain` that a run of bench:ab made: a killed run skips its own clean-up. */
export function leftoverTrees(porcelain) {
  return porcelain
    .split('\n')
    .filter((line) => line.startsWith('worktree ') && /\/orn-ab-[^/]+\/tree\s*$/.test(line))
    .map((line) => line.slice('worktree '.length).trim());
}
