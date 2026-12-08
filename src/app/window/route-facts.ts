/**
 * The chemistry facts for route search and the direct list (step 9.3, design step 3): the dataset's questions, answered by the chem worker,
 * once per data version. Loaded with the Precursors view only; nothing is stored.
 */
import { factNeedsOf } from '@/core/applicability';
import { factNotes } from '@/core/graph';
import type { ReadonlyIndexes } from '@/core/indexes/contracts';
import type { CanonicalState, ClassId } from '@/core/schema';
import type { RouteFacts } from '@/features/precursor-explorer';
import { createFactsTable } from '@/workers/chem/applicability-table';
import type { ChemService } from '@/workers/chem/client';

type Ask = () => Promise<RouteFacts>;
/** One per chem service, so the answers outlive the view. */
const made = new WeakMap<ChemService, Ask>();

export function routeFactsFor(chem: ChemService, state: () => CanonicalState, indexes: () => ReadonlyIndexes): Ask {
  const existing = made.get(chem);
  if (existing !== undefined) return existing;
  const table = createFactsTable(chem);
  let held: { readonly state: CanonicalState; readonly answer: Promise<RouteFacts> } | undefined;
  const ask: Ask = () => {
    const now = state();
    if (held?.state === now) return held.answer;
    const lookup = indexes();
    const needs = factNeedsOf(now, (id) => lookup.speciesInClass(id as ClassId, { transitive: true }).map((member) => member.id));
    const answer = table(needs).then((result) => {
      // an engine that did not answer is asked again next time
      if (result.unavailable && held?.state === now) held = undefined;
      return { data: result.data, notes: factNotes(result) };
    });
    held = { state: now, answer };
    return answer;
  };
  made.set(chem, ask);
  return ask;
}
