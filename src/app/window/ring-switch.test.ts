/** Step 9.13: the ring display is OFF until its case file passes in full: no port, so neither edition shows it. */
import { describe, expect, it } from 'vitest';
import type { ChemService } from '@/workers/chem/client';
import { ringPortFor, SHOW_RING_DIRECTING } from './ring-switch';

describe('the ring-directing switch', () => {
  it('is off, and gives no port even with a structure engine', () => {
    expect(SHOW_RING_DIRECTING).toBe(false);
    expect(ringPortFor({} as ChemService)).toBeUndefined();
  });
});
