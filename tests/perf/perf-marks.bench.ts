/** Step 9.9: what one timing sample costs (PERFORMANCE_ARCHITECTURE §9 marks). Informal: no budget, run once, alone. */
import { bench, describe } from 'vitest';
import { startMark } from '@/ui/perf-marks';

describe('perf marks overhead', () => {
  bench('1000 start and end pairs, the ring full', () => {
    for (let i = 0; i < 1000; i += 1) startMark('commit')();
  });
});
