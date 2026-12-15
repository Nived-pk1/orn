#!/usr/bin/env node
// npm run missing-families -- <export.orn.json> [out.md]   (review of 15 Dec, part 9, §5 item 9 of the check-and-compare review)
// For every stored compound with a structure: the families its structure matches (each family's own pattern, and every family above it holds)
// that the data does not state. Written as a list for the content chat. Read-only on the export; writes only the report file named (default: stdout).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { register } from 'tsx/esm/api';

const file = process.argv[2];
if (file === undefined || process.argv.length > 4) {
  console.error('usage: npm run missing-families -- <export.orn.json> [out.md]');
  process.exit(2);
}
const root = fileURLToPath(new URL('..', import.meta.url));
register({ tsconfig: join(root, 'tsconfig.json') });
const { migrationRunner } = await import('../src/core/migrations/index.ts');
const { parseImportSource } = await import('../src/io/index.ts');
const { stateOfRecords } = await import('../src/test-support/legacy-map-kit.ts');
const { createRdkitToolkit, loadRdkit } = await import('../src/chem/index.ts');
const { createChemChecks } = await import('../src/chem/checks/index.ts');
const { createFactsTable } = await import('../src/workers/chem/applicability-table.ts');
const { contextOf } = await import('../src/test-support/graph-state.ts');
const { familiesByPattern, familiesHeld, patternsOfFamilies, suggestedFamilies } = await import('../src/core/graph/index.ts');

const parsed = await parseImportSource({ fileName: 'x.orn.json', bytes: new Blob([readFileSync(file)]) }, { runner: migrationRunner });
if (!parsed.ok) {
  console.error(`missing-families: ${parsed.message}`);
  process.exit(1);
}
const state = stateOfRecords(Object.values(parsed.result.records).flat());
const ctx = contextOf(state);
const toolkit = createRdkitToolkit({ load: loadRdkit });
const checks = createChemChecks(toolkit);
const table = createFactsTable({ parse: (structure) => toolkit.parse(structure), matches: async (probes) => ({ ok: true, value: await checks.matches(probes) }) });
const patterns = patternsOfFamilies(state);
const stored = Object.values(state.records.species).filter((s) => s.structure !== undefined).sort((a, b) => (a.id < b.id ? -1 : 1));
const CHUNK = 40;
const matches = {};
let unavailable = false;
for (let at = 0; at < stored.length; at += CHUNK) {
  const part = stored.slice(at, at + CHUNK);
  const answer = await table({ species: part.map((s) => ({ id: s.id, structure: s.structure })), patterns: patterns.map((smarts) => ({ smarts, speciesIds: part.map((s) => s.id).sort() })) });
  unavailable ||= answer.unavailable;
  for (const [smarts, byId] of Object.entries(answer.data.matches)) matches[smarts] = { ...matches[smarts], ...byId };
}
const nameOf = (id) => state.records.class[id]?.names.canonical ?? id;
const lines = [];
let differing = 0;
for (const s of stored) {
  const stated = new Set(familiesHeld(ctx, s.id));
  const extra = suggestedFamilies(state, stated, (smarts) => matches[smarts]?.[s.id]);
  if (extra.length === 0) continue;
  differing += 1;
  lines.push(`| ${s.names.canonical} | ${s.id} | ${[...s.classIds].map(nameOf).join(', ') || '-'} | ${extra.map(nameOf).join(', ')} |`);
}
const out = [
  '# Families the structure suggests that the data does not state',
  '',
  `Export: ${file.split(/[\\/]/).pop()}. Stored compounds with a structure: ${stored.length}. Compounds whose structure also matches families the data does not state: ${differing}.`,
  `Patterns asked: ${patterns.length} (each family's own pattern; a family counts only when every family above it holds too). ${unavailable ? 'THE STRUCTURE ENGINE DID NOT ANSWER EVERYTHING: this list is incomplete.' : 'The structure engine answered every question.'}`,
  '',
  'Route search and the Check and compare page use the STATED families only (reviewer ruling 3 of 15 Dec). A family below is a suggestion: the content chat adds it to the compound only where it is true. Nothing was changed.',
  '',
  '| Compound | Id | Stated families | Also matched by structure |',
  '|---|---|---|---|',
  ...lines,
  '',
].join('\n');
if (process.argv[3] === undefined) console.log(out);
else writeFileSync(process.argv[3], out);
