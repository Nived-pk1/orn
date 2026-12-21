/**
 * The page's own path for the case runners (review of 15 Dec, part 9): a name or structure code a case gives is read as the page reads it (the
 * data's names, then the structure engine, then the name reader); a compound the data does not have becomes a typed compound whose families come
 * from the engine's pattern answers, in a context of its own. A stored compound read from a structure code is that compound. Needs the real
 * structure engine; the caller (the accuracy script) owns it. Test support only.
 */
import { readCompound, type Compound } from '@/chem/names';
import { createChemChecks } from '@/chem/checks';
import { createRdkitToolkit, loadRdkit } from '@/chem';
import { chemFactsOf, type ChemFactsData } from '@/core/applicability';
import { familiesByPattern, mergeFacts, transientNeeds, typedId, withCompound, type ProjectionContext } from '@/core/graph';
import type { CanonicalState, ClassId, RecordRef, StructureRep } from '@/core/schema';
import type { FactNeeds } from '@/core/applicability';
import { createFactsTable } from '@/workers/chem/applicability-table';
import { resolve } from './accuracy-bank';
import { contextOf } from './graph-state';

export interface CaseCompounds {
  /** The compounds the names mean, in order, and the context they are judged in (typed ones added); a name that cannot be read has a problem. */
  readonly ctx: ProjectionContext;
  readonly refs: readonly (RecordRef | undefined)[];
  readonly problems: readonly (string | undefined)[];
}

export interface CaseWorld {
  /** `facts`: the dataset's own chemistry answers (absent: none). */
  compounds(state: CanonicalState, facts: ChemFactsData | undefined, names: readonly string[]): Promise<CaseCompounds>;
  /** The engine's canonical code of a structure, and its pattern answers: for the rule-table cases. */
  canonical(structure: StructureRep): Promise<string | undefined>;
  ask(needs: FactNeeds): Promise<ChemFactsData>;
}

export function createCaseWorld(): CaseWorld {
  const toolkit = createRdkitToolkit({ load: loadRdkit });
  const checks = createChemChecks(toolkit);
  const table = createFactsTable({ parse: (structure) => toolkit.parse(structure), matches: async (probes) => ({ ok: true, value: await checks.matches(probes) }) });
  const canonical = async (smiles: string) => {
    const answer = await toolkit.parse({ format: 'smiles', value: smiles });
    return answer.ok && answer.facts.canonicalSmiles !== undefined ? ({ ok: true, smiles: answer.facts.canonicalSmiles } as const) : ({ ok: false, error: answer.ok ? 'no canonical form' : answer.error } as const);
  };
  // the codes of the stored structures, once per data version (the species table), as the page gets them from its checks
  const codes = new WeakMap<object, Promise<Map<string, string[]>>>();
  const storedCodes = (state: CanonicalState): Promise<Map<string, string[]>> => {
    let held = codes.get(state.records.species);
    if (held === undefined) {
      held = (async () => {
        const out = new Map<string, string[]>();
        for (const species of Object.values(state.records.species)) {
          if (species.structure?.format !== 'smiles') continue;
          const answer = await canonical(species.structure.value);
          if (answer.ok) out.set(answer.smiles, [...(out.get(answer.smiles) ?? []), species.id]);
        }
        return out;
      })();
      codes.set(state.records.species, held);
    }
    return held;
  };
  return {
    async canonical(structure) {
      const answer = await toolkit.parse(structure);
      return answer.ok ? answer.facts.canonicalSmiles : undefined;
    },
    ask: async (needs) => (await table(needs)).data,
    async compounds(state, facts, names) {
      let data: ChemFactsData | undefined = facts;
      let ctx: ProjectionContext = { ...contextOf(state), ...(data === undefined ? {} : { chemFacts: chemFactsOf(data) }) };
      let typed = 0;
      const refs: (RecordRef | undefined)[] = [];
      const problems: (string | undefined)[] = [];
      for (const name of names) {
        const stored = resolve(state, name, ['species'])[0];
        if (stored !== undefined) {
          refs.push({ kind: 'species', id: stored.id } as RecordRef);
          problems.push(undefined);
          continue;
        }
        const read: Compound = await readCompound(name, state, { canonical, stored: async (code) => (await storedCodes(state)).get(code) ?? [] });
        if (!read.ok) {
          refs.push(undefined);
          problems.push(read.problems.join(' '));
          continue;
        }
        if (read.recordId !== undefined) {
          refs.push({ kind: 'species', id: read.recordId } as RecordRef);
          problems.push(undefined);
          continue;
        }
        typed += 1;
        const id = typedId(typed);
        const asked = await table(transientNeeds(state, [{ id, structure: read.structure }]));
        const merged: ChemFactsData = data === undefined ? asked.data : mergeFacts(data, asked.data);
        data = merged;
        const families = familiesByPattern(state, (smarts) => merged.matches[smarts]?.[id]);
        ctx = withCompound({ ...ctx, chemFacts: chemFactsOf(merged) }, read.structure, families as ClassId[], name, id);
        refs.push({ kind: 'species', id } as RecordRef);
        problems.push(undefined);
      }
      return { ctx, refs, problems };
    },
  };
}
