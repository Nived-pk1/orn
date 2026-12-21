import { afterEach, describe, expect, it } from 'vitest';
import { clearSamples, SAMPLES_KEPT, samplesOf, startMark } from './perf-marks';

afterEach(clearSamples);

describe('perf marks', () => {
  it('keeps the time between start and end, oldest first, by name', () => {
    let t = 0;
    const clock = () => t;
    const end = startMark('layout', clock);
    t = 12;
    end();
    const again = startMark('layout', clock);
    t = 15;
    again();
    expect(samplesOf('layout')).toEqual([12, 3]);
    expect(samplesOf('scene')).toEqual([]);
  });

  it('never holds more than the last 100', () => {
    let t = 0;
    for (let i = 0; i < SAMPLES_KEPT + 20; i += 1) {
      const end = startMark('commit', () => t);
      t += i;
      end();
    }
    expect(samplesOf('commit')).toHaveLength(SAMPLES_KEPT);
    expect(samplesOf('commit')[0]).toBe(20);
  });
});
