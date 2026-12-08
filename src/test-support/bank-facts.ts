/** The chemistry facts of a dataset in Node, as the app builds them (design step 3), for the accuracy bank and the content check. */
import { createRdkitToolkit, loadRdkit } from '@/chem';
import { createChemChecks } from '@/chem/checks';
import { factNeedsOf } from '@/core/applicability';
import type { CanonicalState, ClassId } from '@/core/schema';
import { createFactsTable, type FactsAnswer } from '@/workers/chem/applicability-table';
import { contextOf } from './graph-state';

/** One engine for many datasets: an answer is asked once per structure and pattern. */
export function createBankFacts(): (state: CanonicalState) => Promise<FactsAnswer> {
  const toolkit = createRdkitToolkit({ load: loadRdkit });
  const checks = createChemChecks(toolkit);
  const table = createFactsTable({ parse: (structure) => toolkit.parse(structure), matches: async (probes) => ({ ok: true, value: await checks.matches(probes) }) });
  return (state) => {
    const { indexes } = contextOf(state);
    return table(factNeedsOf(state, (id) => indexes.speciesInClass(id as ClassId, { transitive: true }).map((member) => member.id)));
  };
}
