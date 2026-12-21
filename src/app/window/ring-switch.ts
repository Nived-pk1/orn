/**
 * The switch of "Where it goes on the ring" (step 9.13). A rule set is shown only with its case file at 100% (design R2). On 21 Dec 2026
 * `cases-rules-eas.json` stands at 52 of 55: three compound names cannot be read, so it is OFF in both editions. Turn it on only when
 * `npm run accuracy` reports 55 of 55.
 */
import { createWhereOnRing, type WhereOnRing } from '@/app/services/ring-directing';
import type { ChemService } from '@/workers/chem/client';

export const SHOW_RING_DIRECTING: boolean = false;

/** One per chem service, so the answers outlive a view. */
const made = new WeakMap<ChemService, WhereOnRing>();

/** Undefined while the switch is off, or without a structure engine: the views then show nothing. */
export function ringPortFor(chem: ChemService | undefined): WhereOnRing | undefined {
  if (!SHOW_RING_DIRECTING || chem === undefined) return undefined;
  const held = made.get(chem) ?? createWhereOnRing(chem);
  made.set(chem, held);
  return held;
}
