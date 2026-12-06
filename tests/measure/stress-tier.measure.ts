/**
 * Step 9.1 (informal; run alone; REPORTED, nothing decided): the stress tier (5,000 entities, 10,000 reactions, 30,000 links) against
 * the plan's A1 table, in Node (worker code runs here as it does in the bench files). One process = one run; the report takes the
 * median over 3 fresh processes of each row's p99.
 *   npx tsx tests/measure/stress-tier.measure.ts <shape> [out.json]
 * Prints one JSON line per row: { shape, row, n, median, p99, max } (ms).
 */
import { writeFileSync } from 'node:fs';
import { createCanonicalStore } from '@/core/commands';
import { createIdFactory } from '@/core/dataset';
import { indexEngine } from '@/core/indexes/full';
import { DEFAULT_ROUTE_MAX_ROUTES, DEFAULT_ROUTE_MAX_STEPS, DEFAULT_TRAVERSAL_LIMITS, navigatorProjection, searchRoutes } from '@/core/graph';
import { migrationRunner } from '@/core/migrations';
import { validator } from '@/core/validation';
import type { SpeciesId } from '@/core/schema';
import { analyzeConflicts, buildMergedReplica, buildOrnJsonExport, IMPORT_LIMITS, parseImportSource, resolveRequest, validateMerged } from '@/io';
import { createElkEngine, layoutFallback, loadElk } from '@/layout';
import { buildLayoutRequest, buildScene, nodeSizes } from '@/render/scene';
import { buildDocument, documentPortsOf } from '@/search/document';
import { createSearchEngine } from '@/search/engine';
import { createLayoutHandlers } from '@/workers/layout/handlers';
import { emptyRecordTables } from '@/core/schema';
import { withFields, mulberry32 } from '@/test-support/command-kit';
import { contextOf, requestOf } from '@/test-support/graph-state';
import { buildIndexes, mostReferencedSpecies, tierState, withNavigatorAnchors } from '@/test-support/perf-kit';
import { fullDocuments, withSearchExtras } from '@/test-support/search-state';
import { fakeMeasurer, portsOf } from '@/test-support/scene-kit';
import { must } from '@/test-support/state-fixture';
import type { GeneratorShape } from '@/test-support/generator';

const shape = (process.argv[2] ?? 'dense') as GeneratorShape;
const rows: unknown[] = [];
const q = (a: number[], p: number): number => a[Math.min(a.length - 1, Math.floor(p * a.length))] as number;

async function time(row: string, fn: () => unknown | Promise<unknown>, opts: { min?: number; max?: number; ms?: number } = {}): Promise<void> {
  const { min = 20, max = 400, ms = 4000 } = opts;
  for (let i = 0; i < 3; i += 1) await fn();
  const t: number[] = [];
  const end = performance.now() + ms;
  while (t.length < min || (t.length < max && performance.now() < end)) {
    const s = performance.now();
    await fn();
    t.push(performance.now() - s);
  }
  t.sort((a, b) => a - b);
  const r = { shape, row, n: t.length, median: +q(t, 0.5).toFixed(2), p99: +q(t, 0.99).toFixed(2), max: +(t[t.length - 1] as number).toFixed(2) };
  rows.push(r);
  console.log(JSON.stringify(r));
}
const note = (row: string, value: unknown): void => {
  rows.push({ shape, row, value });
  console.log(JSON.stringify({ shape, row, value }));
};

const base = tierState('stress', shape);
const indexes = buildIndexes(base);
const hub = mostReferencedSpecies(base, indexes);
note('referrers of the hub', indexes.participationsOf(hub).length);
note('records', Object.values(base.records).reduce((n, t) => n + Object.keys(t).length, 0));

// commits
const store = createCanonicalStore({ initial: base, validateInitial: false });
let n = 0;
const ids = Object.keys(base.records.species);
await time('commit ordinary edit (species notes)', () => {
  n += 1;
  const s = store.getState();
  const rec = must(s.records.species[ids[n % ids.length] as string]);
  store.dispatch({ label: `m${n}`, commands: [{ type: 'record.update', record: withFields(rec, { notes: `n${n}` }) }] });
}, { max: 200 });
await time('undo + redo', () => { store.undo(); store.redo(); }, { max: 200 });
await time('commit on the hub (referrers above)', () => {
  n += 1;
  const s = store.getState();
  const rec = must(s.records.species[hub.id]);
  store.dispatch({ label: `h${n}`, commands: [{ type: 'record.update', record: withFields(rec, { notes: `h${n}` }) }] });
}, { max: 60, ms: 6000 });

// projection, scene
const anchored = withNavigatorAnchors(base, 400);
const ctx = contextOf(anchored);
const req = requestOf('navigator');
await time('projection build (navigator overview, 400 anchors)', () => navigatorProjection.build(ctx, req));
const ports = portsOf(anchored);
const projection = navigatorProjection.build(ctx, req);
const sizes = nodeSizes(projection, ports, fakeMeasurer);
const built = buildLayoutRequest(projection, sizes);
if (!built.ok) throw new Error(built.code);
const fallbackLayout = layoutFallback(built.request, 'engine_unavailable', () => 0);
await time('scene build', () => buildScene(projection, fallbackLayout, { sizes }, ports));
note('overview nodes/edges', [built.request.nodes.length, built.request.edges.length]);

// layout (ELK in node), hard timeout 2 s
const make = await loadElk();
const clock = () => performance.now();
const handlers = createLayoutHandlers(createElkEngine({ make, clock }), clock);
const lctx = { signal: new AbortController().signal, progress: () => undefined };
let engine = '';
await time('layout ELK (overview request)', async () => { const r = await handlers.layout(built.request, lctx); engine = r.engine; }, { min: 5, max: 15, ms: 15000 });
note('layout engine answered', engine);

// search
const docs = fullDocuments(withSearchExtras(base), 1);
const search = createSearchEngine();
search.load(docs, 1);
const exam = 'exv_s-2025';
await time('search query "reacti" (worst prefix)', () => search.search({ text: 'reacti', limit: 50, examVersionId: exam }));
await time('search query fuzzy "specias"', () => search.search({ text: 'specias', limit: 50, examVersionId: exam }));
await time('search query name prefix "Reaction 41"', () => search.search({ text: 'Reaction 41', limit: 50, examVersionId: exam }));

// route search
const rctx = contextOf(base);
const query = { target: { kind: 'species' as const, id: hub.id as SpeciesId }, maxSteps: DEFAULT_ROUTE_MAX_STEPS, maxRoutes: DEFAULT_ROUTE_MAX_ROUTES, assumption: 'side_inputs_available' as const, limits: DEFAULT_TRAVERSAL_LIMITS };
let truncated: unknown;
await time('route search to the hub', () => { truncated = searchRoutes(rctx, query); });
note('route search result keys', Object.keys((truncated ?? {}) as object));

// validation
await time('validateAll (whole state)', () => validator.validateAll(base, indexes), { min: 3, max: 8, ms: 20000 });

// export, import preview
const deps = { exportedAt: '2026-12-06T00:00:00.000Z', generator: { app: 'orn-measure', version: '1' }, assetBytes: async () => undefined };
let bytes = 0;
await time('export .orn.json', async () => {
  const r = await buildOrnJsonExport(base, { scope: 'full', includeDependencies: false, assets: 'none' }, deps);
  if (!r.ok) throw new Error(r.message);
  bytes = (r.result.bytes as Uint8Array).length;
}, { min: 3, max: 8, ms: 20000 });
note('export bytes', bytes);
note('import caps', IMPORT_LIMITS);
const exported = await buildOrnJsonExport(base, { scope: 'full', includeDependencies: false, assets: 'none' }, deps);
if (!exported.ok) throw new Error(exported.message);
const blob = new Blob([exported.result.bytes as BlobPart]);
const live = { meta: base.meta, records: emptyRecordTables() };
const idf = createIdFactory({ nowMs: () => 1_790_000_000_000 }, { next: mulberry32(1) });
await time('import preview (parse, analysis, merge, validation), empty store', async () => {
  const p = await parseImportSource({ fileName: 'm.orn.json', bytes: blob }, { runner: migrationRunner });
  if (!p.ok) throw new Error(p.message);
  const a = analyzeConflicts(live, p.result);
  const rq = resolveRequest(undefined, a);
  if (!rq.ok) throw new Error(rq.message);
  const m = buildMergedReplica({ live, parsed: p.result, analysis: a, request: rq.value, copyIds: new Map(), ids: idf });
  if (!m.ok) throw new Error(m.message);
  validateMerged(m.state, 2);
}, { min: 3, max: 6, ms: 30000 });

note('heap MB (node, end)', +(process.memoryUsage().heapUsed / 1048576).toFixed(0));
if (process.argv[3]) writeFileSync(process.argv[3], JSON.stringify(rows));
void documentPortsOf; void buildDocument; void indexEngine;
