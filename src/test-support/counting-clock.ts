/**
 * A clock that counts calls instead of reading time (load-proof step, 2026-12-09): every call advances it by `step` milliseconds. Code with a time
 * budget (route search, traversal, layout) takes its clock as an argument; a test that needs a budget to run out passes this, so the same input gives
 * the same result on a quiet or a busy machine. Production passes the real clock (`performance.now`), unchanged.
 */
export function countingClock(step = 1): () => number {
  let now = 0;
  return () => {
    now += step;
    return now;
  };
}
