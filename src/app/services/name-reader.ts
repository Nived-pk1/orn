/**
 * Feature T1: the name reader, as a lazy port. `readCompound` is its own chunk, loaded on first use, so the first screen does not carry the
 * name grammar. The structure engine is the chem worker's `parse`: it gives the canonical code the reader compares readings by. A chunk that
 * does not load, or a worker that does not answer, is a refusal in words, never a blank. Nothing it returns is stored.
 */
import type { Compound } from '@/chem/names';
import type { CanonicalState } from '@/core/schema';
import type { ChemService, L4Service } from '@/workers/chem';
import { createChunkCache } from './lazy-chunk';

export interface NameReaderPort {
  read(input: string, state: CanonicalState): Promise<Compound>;
}

export function createNameReader(chem: Pick<ChemService, 'parse'>, l4?: Pick<L4Service, 'speciesWithCanonical' | 'flush'>): NameReaderPort {
  const chunk = createChunkCache(() => import('@/chem/names'), 'The name reader');
  return {
    async read(input, state) {
      const loaded = await chunk.get();
      if (!loaded.ok) return { ok: false, problems: [loaded.message] };
      return loaded.value.readCompound(input, state, {
        // the checks already read every stored structure: a structure that equals one is that compound
        ...(l4 === undefined ? {} : { stored: async (code: string) => (await l4.flush(), l4.speciesWithCanonical(code)) }),
        canonical: async (smiles) => {
          const answer = await chem.parse({ format: 'smiles', value: smiles });
          if (answer.ok && answer.facts.canonicalSmiles !== undefined) return { ok: true, smiles: answer.facts.canonicalSmiles };
          return { ok: false, error: answer.ok ? 'no canonical form' : answer.error };
        },
      });
    },
  };
}
