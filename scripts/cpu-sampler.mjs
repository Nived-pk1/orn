// Machine-wide CPU use from os.cpus() time differences (works on Windows, where loadavg() is empty). Load-proof step, 2026-12-09.
import { cpus } from 'node:os';

const totals = () => {
  let idle = 0;
  let total = 0;
  for (const { times } of cpus()) {
    idle += times.idle;
    total += times.user + times.nice + times.sys + times.idle + times.irq;
  }
  return { idle, total };
};

/** Percent of all cores busy between two readings (0-100). */
export const busyPercent = (a, b) => {
  const total = b.total - a.total;
  return total <= 0 ? 0 : (100 * (total - (b.idle - a.idle))) / total;
};

/** Samples every `intervalMs`; `stop()` returns the average and the peak. */
export function startCpuSampler(intervalMs = 5_000) {
  let last = totals();
  const samples = [];
  const timer = setInterval(() => {
    const now = totals();
    samples.push(busyPercent(last, now));
    last = now;
  }, intervalMs);
  timer.unref();
  return {
    stop() {
      clearInterval(timer);
      const now = totals();
      const tail = busyPercent(last, now);
      if (samples.length === 0) samples.push(tail);
      const avg = samples.reduce((sum, value) => sum + value, 0) / samples.length;
      return { avg, peak: Math.max(...samples), samples: samples.length };
    },
  };
}

/**
 * Waits until the machine stays below `thresholdPct` for `quietMs` in a row. `onWait` is called once, before the first wait, only if the machine is
 * not already quiet. Resolves with how long it waited in ms.
 */
export async function waitForQuiet({ thresholdPct = 25, quietMs = 30_000, intervalMs = 2_000, onWait, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) } = {}) {
  const startedAt = Date.now();
  let quietSince;
  let told = false;
  let last = totals();
  for (;;) {
    await sleep(intervalMs);
    const now = totals();
    const busy = busyPercent(last, now);
    last = now;
    if (busy < thresholdPct) {
      quietSince ??= Date.now();
      if (Date.now() - quietSince >= quietMs) return Date.now() - startedAt;
    } else {
      quietSince = undefined;
      if (!told) {
        told = true;
        onWait?.();
      }
    }
  }
}
