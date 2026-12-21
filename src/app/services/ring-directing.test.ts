/** Step 9.13: the service: only for a card the table speaks about on its ring side; an engine that does not answer is "not sure". */
import { describe, expect, it } from 'vitest';
import type { ReadonlyIndexes } from '@/core/indexes/contracts';
import type { CanonicalState } from '@/core/schema';
import { createWhereOnRing } from './ring-directing';

const ctx = {
  state: {
    records: {
      reaction: { r: { id: 'r', scope: 'generic', reactionTypes: [{ conceptId: 'cpt_electrophilic-aromatic-substitution' }], participants: [{ role: 'reactant', ref: { kind: 'class', id: 'cls_arenes' } }] } },
      species: { s: { id: 's', classIds: ['cls_arenes'], structure: { format: 'smiles', value: 'Cc1ccccc1' } }, other: { id: 'other', classIds: [] } },
    },
  } as unknown as CanonicalState,
  indexes: { classAncestors: () => [] } as unknown as ReadonlyIndexes,
};
const gone = {
  parse: async () => ({ ok: true as const, facts: { canonicalSmiles: 'Cc1ccccc1' } }),
  matches: async () => ({ ok: false as const, error: { code: 'TIMEOUT', message: 'no answer' } }),
} as unknown as Parameters<typeof createWhereOnRing>[0];

describe('where it goes on the ring', () => {
  it('says nothing for a compound that is not the ring side of the card', async () => {
    expect(await createWhereOnRing(gone)(ctx, 'r', 'other')).toBeUndefined();
  });

  it('an engine that does not answer is a failure (the screen says "not sure"), and is asked again the next time', async () => {
    let asks = 0;
    const where = createWhereOnRing({ ...gone, matches: async (probes) => ((asks += 1), gone.matches(probes)) });
    await expect(where(ctx, 'r', 's')).rejects.toThrow('did not answer');
    await expect(where(ctx, 'r', 's')).rejects.toThrow('did not answer');
    expect(asks).toBe(2);
  });
});
