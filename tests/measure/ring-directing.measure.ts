/**
 * Step 9.13: time and pattern asks per compound for the ring rules on every aromatic compound of the published dataset (Node, real engine).
 * Run: `npx tsx tests/measure/ring-directing.measure.ts`. Prints only.
 */
import { readFileSync } from 'node:fs';
import { createRdkitToolkit, loadRdkit } from '@/chem';
import { createChemChecks } from '@/chem/checks';
import { DirectingAppliesSchema, directingNeeds, DirectingRulesSchema, directRing, smilesGraph } from '@/core/ring-directing';
import { createFactsTable } from '@/workers/chem/applicability-table';

async function main(): Promise<void> {
  const rules = DirectingRulesSchema.parse(JSON.parse(readFileSync('data/rules/eas-directing.json', 'utf8')));
  const loose = DirectingAppliesSchema.parse(JSON.parse(readFileSync('data/rules/eas-directing.applies.json', 'utf8'))).ringCarbonRows;
  const file = JSON.parse(readFileSync('data/published/dataset.orn.json', 'utf8')) as { records: unknown };
  const all = (Array.isArray(file.records) ? file.records : Object.values(file.records as Record<string, unknown>).flatMap((t) => (Array.isArray(t) ? t : Object.values(t as object)))) as { kind: string; structure?: { format: string; value: string } }[];
  const toolkit = createRdkitToolkit({ load: loadRdkit });
  const checks = createChemChecks(toolkit);
  const table = createFactsTable({ parse: (s) => toolkit.parse(s), matches: async (probes) => ({ ok: true, value: await checks.matches(probes) }) });
  await toolkit.ready();
  const times: number[] = [];
  const calls: number[] = [];
  const kinds: Record<string, number> = {};
  for (const species of all) {
    if (species.kind !== 'species' || species.structure?.format !== 'smiles') continue;
    const start = performance.now();
    const parsed = await toolkit.parse(species.structure as never);
    const code = parsed.ok ? parsed.facts.canonicalSmiles : undefined;
    if (code === undefined || !/c/.test(code.replace(/Cl/g, ''))) continue;
    const graph = smilesGraph(code);
    const needs = graph === undefined ? { species: [], patterns: [] } : directingNeeds(rules, 'm', code, graph, loose);
    const facts = needs.species.length === 0 ? undefined : await table(needs);
    const answer = directRing(rules, 'm', graph, (smarts, id) => facts?.data.matches[smarts]?.[id], loose);
    times.push(performance.now() - start);
    calls.push(needs.patterns.length * needs.species.length);
    const kind = answer.kind === 'not_sure' ? `not sure: ${answer.reason}` : answer.kind;
    kinds[kind] = (kinds[kind] ?? 0) + 1;
  }
  const at = (list: number[], part: number): number => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * part))] as number;
  console.log(`aromatic compounds ${times.length}; ms median ${at(times, 0.5).toFixed(1)}, p95 ${at(times, 0.95).toFixed(1)}, worst ${Math.max(...times).toFixed(1)}; pattern asks median ${at(calls, 0.5)}, worst ${Math.max(...calls)}`);
  console.log(kinds);
}

void main();
