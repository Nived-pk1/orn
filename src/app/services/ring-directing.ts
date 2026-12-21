/**
 * "Where it goes on the ring" for one card and one compound (step 9.13): the rule table (its own lazy chunk, read through the strict schema),
 * the compound's canonical code and the chem worker's ordinary pattern matches. Nothing is stored and no verdict changes. An engine that does
 * not answer gives "not sure", never a guess.
 */
import type { ReadonlyIndexes } from '@/core/indexes/contracts';
import { DirectingAppliesSchema, DirectingRulesSchema, directingNeeds, directRing, ringWordsOf, smilesGraph, takesTheRing, type DirectingApplies, type DirectingRules, type RingWords } from '@/core/ring-directing';
import type { CanonicalState, SpeciesId } from '@/core/schema';
import { createFactsTable } from '@/workers/chem/applicability-table';
import type { ChemService } from '@/workers/chem/client';

export type WhereOnRing = (ctx: { readonly state: CanonicalState; readonly indexes: ReadonlyIndexes }, reactionId: string, compoundId: string) => Promise<RingWords | undefined>;

const KEY = 'ring';
const MAX_HELD = 200;

async function loadRules(): Promise<{ readonly rules: DirectingRules; readonly applies: DirectingApplies }> {
  const [rules, applies] = await Promise.all([import('../../../data/rules/eas-directing.json'), import('../../../data/rules/eas-directing.applies.json')]);
  return { rules: DirectingRulesSchema.parse(rules.default), applies: DirectingAppliesSchema.parse(applies.default) };
}

export function createWhereOnRing(chem: Pick<ChemService, 'parse' | 'matches'>): WhereOnRing {
  // both caches are emptied together, so neither grows without end
  let table = createFactsTable(chem);
  let loaded: Promise<{ readonly rules: DirectingRules; readonly applies: DirectingApplies }> | undefined;
  const held = new Map<string, Promise<RingWords | undefined>>();

  const answer = async ({ rules, applies }: { readonly rules: DirectingRules; readonly applies: DirectingApplies }, structure: { readonly format: string; readonly value: string }): Promise<RingWords | undefined> => {
    const parsed = await chem.parse(structure as Parameters<typeof chem.parse>[0]);
    // an engine that did not answer is thrown, not kept: the screen says "not sure" and the next look asks again
    if (!parsed.ok && parsed.reason !== 'invalid') throw new Error('the structure engine did not answer');
    const code = parsed.ok ? parsed.facts.canonicalSmiles : undefined;
    const graph = code === undefined ? undefined : smilesGraph(code);
    const needs = code === undefined || graph === undefined ? { species: [], patterns: [] } : directingNeeds(rules, KEY, code, graph, applies.ringCarbonRows);
    const facts = needs.species.length === 0 ? undefined : await table(needs);
    if (facts?.unavailable === true) throw new Error('the structure engine did not answer');
    return ringWordsOf(directRing(rules, KEY, graph, (smarts, id) => facts?.data.matches[smarts]?.[id], applies.ringCarbonRows));
  };

  return async (ctx, reactionId, compoundId) => {
    loaded ??= loadRules().catch((error: unknown) => {
      loaded = undefined;
      throw error;
    });
    const data = await loaded;
    const { applies } = data;
    if (!takesTheRing(ctx.state, ctx.indexes, applies, reactionId, compoundId)) return undefined;
    const structure = ctx.state.records.species[compoundId as SpeciesId]?.structure;
    if (structure === undefined) return undefined;
    const key = `${structure.format}:${structure.value}`;
    const known = held.get(key);
    if (known !== undefined) return known;
    if (held.size >= MAX_HELD) {
      held.clear();
      table = createFactsTable(chem);
    }
    const made = answer(data, structure);
    held.set(key, made);
    // a failed ask is asked again next time
    made.then(undefined, () => held.delete(key));
    return made;
  };
}
