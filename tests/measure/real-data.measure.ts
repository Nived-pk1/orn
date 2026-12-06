/**
 * Step 9.1 (informal; REPORTED; the owner's export is read here by path and nowhere else, never by a test, never committed):
 * route search time for 3 named start/target pairs, the inferred moves rule (b) would remove, and rule (j)'s two counts.
 *   npx tsx tests/measure/real-data.measure.ts <export.orn.json> [routes|b|j|all]
 */
import { readFileSync } from 'node:fs';
import { DEFAULT_ROUTE_MAX_ROUTES, DEFAULT_ROUTE_MAX_STEPS, DEFAULT_TRAVERSAL_LIMITS, searchRoutes } from '@/core/graph';
import { backwardMovesInto } from '@/core/graph/route/moves';
import { migrationRunner } from '@/core/migrations';
import { parseImportSource } from '@/io';
import type { AnyRecord, CanonicalState, Reaction, RecordRef, SubstanceRef } from '@/core/schema';
import { contextOf } from '@/test-support/graph-state';
import { stateOfRecords } from '@/test-support/legacy-map-kit';
import { realRig } from '@/test-support/l4-real-kit';

const [path, what = 'all'] = [process.argv[2] as string, process.argv[3]];
const parsed = await parseImportSource({ fileName: 'x.orn.json', bytes: new Blob([readFileSync(path)]) }, { runner: migrationRunner });
if (!parsed.ok) throw new Error(parsed.message);
const result = parsed.result as unknown as Record<string, unknown>;
const records = Object.values(result.records as Record<string, readonly AnyRecord[]>).flat();
console.log(`quarantined on parse: ${(result.quarantined as unknown[]).length}`);
const state: CanonicalState = stateOfRecords(records as AnyRecord[]);
const species = Object.values(state.records.species);
const classes = Object.values(state.records.class);
const nameOf = (r: { names?: { canonical?: string }; name?: string }): string => r.names?.canonical ?? r.name ?? '';
const find = <T extends { names?: { canonical?: string }; name?: string; id: string }>(list: readonly T[], name: string): T => {
  const hit = list.find((r) => nameOf(r).toLowerCase() === name.toLowerCase());
  if (hit === undefined) throw new Error(`no record named ${name}`);
  return hit;
};
console.log(`species ${species.length}, classes ${classes.length}, reactions ${Object.keys(state.records.reaction).length}`);

if (what === 'routes' || what === 'all') {
  const ctx = contextOf(state);
  const pairs: [string, 'species' | 'class', string, 'species' | 'class'][] = [
    ['2-Bromo-2-methylpropane', 'species', 'Nitriles', 'class'],
    ['Propene', 'species', 'Propan-1-ol', 'species'],
    ['Benzene', 'species', 'Aniline', 'species'],
  ];
  for (const [s, sk, t, tk] of pairs) {
    try {
      const start = (sk === 'species' ? find(species, s) : find(classes, s)) as { id: string };
      const target = (tk === 'species' ? find(species, t) : find(classes, t)) as { id: string };
      const query = { target: { kind: tk, id: target.id } as never, maxSteps: DEFAULT_ROUTE_MAX_STEPS, maxRoutes: DEFAULT_ROUTE_MAX_ROUTES, startFrom: [{ kind: sk, id: start.id }] as SubstanceRef[], assumption: 'side_inputs_available' as const, limits: DEFAULT_TRAVERSAL_LIMITS };
      const times: number[] = [];
      let res: ReturnType<typeof searchRoutes> | undefined;
      for (let i = 0; i < 5; i += 1) { const t0 = performance.now(); res = searchRoutes(ctx, query); times.push(performance.now() - t0); }
      console.log(`route ${s} -> ${t}: ${times.map((x) => x.toFixed(0)).join(', ')} ms; routes ${res?.routes.length}, explored ${JSON.stringify(res?.explored)}, truncation ${JSON.stringify(res?.truncation)?.slice(0, 160)}; limits timeBudgetMs ${DEFAULT_TRAVERSAL_LIMITS.timeBudgetMs}`);
    } catch (e) { console.log(`route ${s} -> ${t}: ${(e as Error).message}`); }
  }
}

if (what === 'b' || what === 'all') {
  const ctx = contextOf(state);
  const reactions = Object.values(state.records.reaction) as Reaction[];
  const reagentSig = (r: Reaction): string => r.participants.filter((p) => p.role === 'reagent').map((p) => p.ref.id).sort().join('|');
  // stated reactions of a species S: S is a reactant directly. inferred move: carriedIn is S's class? (the move walked from the product side)
  // Count per (start species S, inferred reaction I): removed when a stated reaction R of S exists with R.instanceOfId === I.id, or the same reagent profile and the same product.
  let inferredPairs = 0, removedGeneral = 0, removedProfile = 0, removedEither = 0;
  const seen = new Set<string>();
  for (const target of [...species, ...classes]) {
    const ref: RecordRef = { kind: target.kind, id: target.id } as RecordRef;
    for (const mv of backwardMovesInto(ctx, ref, new Set())) {
      if (mv.carriedIn.kind !== 'class' && !mv.inferred) continue;
    }
  }
  // forward view: for each species start S and each reaction I that takes a class of S as reactant (carriedIn is a class containing S)
  const classOf = (s: { classIds: readonly string[] }): Set<string> => {
    const out = new Set<string>();
    const walk = (id: string, depth: number): void => { if (out.has(id) || depth > 12) return; out.add(id); const c = state.records.class[id] as unknown as { parentIds?: string[]; parentId?: string } | undefined; for (const p of c?.parentIds ?? (c?.parentId ? [c.parentId] : [])) walk(p, depth + 1); };
    for (const id of s.classIds) walk(id, 0);
    return out;
  };
  const statedByStart = new Map<string, Reaction[]>();
  const push = (m: Map<string, Reaction[]>, k: string, r: Reaction): void => void m.set(k, [...(m.get(k) ?? []), r]);
  for (const r of reactions) for (const p of r.participants) if (p.role === 'reactant' && p.ref.kind === 'species') push(statedByStart, p.ref.id, r);
  const classReactions = new Map<string, Reaction[]>();
  for (const r of reactions) for (const p of r.participants) if (p.role === 'reactant' && p.ref.kind === 'class') push(classReactions, p.ref.id, r);
  for (const s of species) {
    const stated = statedByStart.get(s.id) ?? [];
    if (stated.length === 0) continue;
    for (const cid of classOf(s as never)) for (const I of classReactions.get(cid) ?? []) {
      const key = `${s.id}|${I.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      inferredPairs += 1;
      const g = stated.some((R) => R.instanceOfId === I.id);
      const p = stated.some((R) => R.id !== I.id && reagentSig(R) === reagentSig(I) && reagentSig(I) !== '');
      if (g) removedGeneral += 1;
      if (p) removedProfile += 1;
      if (g || p) removedEither += 1;
    }
  }
  console.log(`rule (b): inferred class moves from a species that also has stated cards: ${inferredPairs}; removed by same general reaction ${removedGeneral}, by same reagent profile ${removedProfile}, by either ${removedEither}`);
  console.log(`(species with at least one stated card: ${[...statedByStart.keys()].length}; reactions with an instanceOfId: ${reactions.filter((r) => r.instanceOfId).length}; class-level reactions: ${[...classReactions.values()].reduce((n, l) => n + l.length, 0)})`);
}

if (what === 'j' || what === 'all') {
  const rig = await realRig(state);
  rig.service.checkAll();
  await rig.service.flush();
  const found = rig.findings.all({ level: 4 }).filter((f) => f.ruleId === 'CHEM-007');
  const add = new Set<string>(), review = new Set<string>();
  for (const f of found) {
    const dir = (f as unknown as { data?: { direction?: string } }).data?.direction;
    if (dir === 'suggest_add') add.add(f.subject.id); else if (dir === 'suggest_review') review.add(f.subject.id);
  }
  console.log(`rule (j): CHEM-007 findings ${found.length}; species with a pattern-matched family not stated: ${add.size}; species with a stated family the pattern rejects: ${review.size}; species with a structure: ${species.filter((s) => (s as { structure?: unknown }).structure).length}`);
  const unchecked = species.filter((s) => { const st = rig.service.statusOf({ kind: 'species', id: s.id } as never); return st.state !== 'checked'; }).length;
  console.log(`species not checked: ${unchecked}`);
}
