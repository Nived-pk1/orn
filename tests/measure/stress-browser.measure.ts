/**
 * Step 9.1 (informal; run alone; REPORTED): browser numbers in Chromium against the PRODUCTION Studio build on port 4173
 * (`node scripts/edition.mjs studio build` then `... studio preview --port 4173 --strictPort`). Never committed with data.
 *   npx tsx tests/measure/stress-browser.measure.ts stress            the generated stress/dense file with 400 anchors
 *   npx tsx tests/measure/stress-browser.measure.ts file <path>       any .orn.json (the owner's export, by path, read here only)
 * Prints: import preview and apply time, first boot of an empty store (cold HTTP cache), reload with the data (warm), long tasks
 * (>50 ms; the API's floor) during boot and during a map pan and a Shift-drag marquee, and the page heap after a forced GC.
 * PROFILE=1 (step 9.10 B) also takes a CPU profile of the reload and names, for each busy stretch over 100 ms of the main thread, its
 * functions with the most self time. Serve a build made with `--minify false --outDir <temp>` so that the names are readable.
 */
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { chromium, firefox, webkit, type BrowserContext, type Page } from '@playwright/test';
import { chooseFile, generatedFileWithAnchors } from '../e2e/kit';

const LONG = { timeout: 600_000 } as const;
const mode = process.argv[2] ?? 'stress';
const file = mode === 'file'
  ? { name: basename(process.argv[3] as string), mimeType: 'application/json', buffer: readFileSync(process.argv[3] as string) }
  : generatedFileWithAnchors('stress', 'dense');

function install(): void {
  const p = { ready: null as number | null, dataset: null as number | null, tasks: [] as { start: number; duration: number }[] };
  (window as unknown as { __p: typeof p }).__p = p;
  new PerformanceObserver((l) => { for (const e of l.getEntries()) p.tasks.push({ start: e.startTime, duration: e.duration }); }).observe({ type: 'longtask', buffered: true });
  const look = (): void => {
    const s = document.querySelector('[aria-label="Status"]');
    if (s !== null && p.ready === null && !(s.textContent ?? '').includes('Starting up')) p.ready = performance.now();
    if (document.querySelector('[aria-label="Dataset"]') !== null && p.dataset === null) p.dataset = performance.now();
  };
  new MutationObserver(look).observe(document, { childList: true, subtree: true });
}

interface Profile { nodes: { id: number; callFrame: { functionName: string; url: string; lineNumber: number } }[]; samples: number[]; timeDeltas: number[] }
/** Busy stretches (no idle sample inside) over 100 ms: a long task or several back to back. */
function busyStretches({ nodes, samples, timeDeltas }: Profile): void {
  const nameOf = new Map(nodes.map((n) => [n.id, `${n.callFrame.functionName || '(anonymous)'} ${basename(n.callFrame.url)}:${n.callFrame.lineNumber + 1}`]));
  let at = 0, start = 0, self = new Map<string, number>(), total = 0;
  const flush = (): void => {
    if (total > 100_000) {
      const top = [...self].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, us]) => `${name} ${(us / 1000).toFixed(0)}`);
      console.log(`  at ${(start / 1000).toFixed(0)} ms, ${(total / 1000).toFixed(0)} ms: ${top.join(' | ')}`);
    }
    self = new Map(); total = 0;
  };
  samples.forEach((id, i) => {
    const delta = timeDeltas[i] ?? 0;
    at += delta;
    const name = nameOf.get(id) ?? '?';
    if (name.startsWith('(idle)')) { flush(); return; }
    if (total === 0) start = at;
    total += delta;
    self.set(name, (self.get(name) ?? 0) + delta);
  });
  flush();
}

async function boot(context: BrowserContext, before?: (page: Page) => Promise<void>): Promise<Page> {
  const page = await context.newPage();
  await before?.(page);
  await page.addInitScript(() => { (globalThis as unknown as { __name: <T>(f: T) => T }).__name = (f) => f; });
  await page.addInitScript(install);
  await page.goto('/');
  await page.getByRole('region', { name: 'Status' }).waitFor(LONG);
  await page.getByText('Starting up', { exact: true }).waitFor({ state: 'detached', ...LONG });
  return page;
}
const probe = (page: Page) => page.evaluate(() => (window as unknown as { __p: { ready: number | null; dataset: number | null; tasks: { start: number; duration: number }[] } }).__p);
async function heap(page: Page): Promise<string> {
  if (process.env.ENGINE && process.env.ENGINE !== "chromium") return "heap not readable outside Chromium";
  const s = await page.context().newCDPSession(page);
  await s.send('Performance.enable');
  await s.send('HeapProfiler.enable');
  await s.send('HeapProfiler.collectGarbage');
  const m = Object.fromEntries(((await s.send('Performance.getMetrics')) as { metrics: { name: string; value: number }[] }).metrics.map((x) => [x.name, x.value]));
  return `JSHeapUsedSize ${((m.JSHeapUsedSize ?? 0) / 1048576).toFixed(0)} MB after GC, total ${((m.JSHeapTotalSize ?? 0) / 1048576).toFixed(0)} MB`;
}
async function report(label: string, page: Page): Promise<void> {
  await page.waitForTimeout(3000);
  const p = await probe(page);
  const big = p.tasks.filter((t) => t.duration > 100);
  console.log(`${label}: ready ${p.ready?.toFixed(0) ?? 'never'} ms, data shown ${p.dataset?.toFixed(0) ?? 'never'} ms; long tasks >50: ${p.tasks.length}, >100: ${big.length}, worst ${Math.max(0, ...p.tasks.map((t) => t.duration)).toFixed(0)} ms`);
  console.log(`${label}: ${await heap(page)}`);
}
async function interact(page: Page, label: string): Promise<void> {
  await page.evaluate(() => { (window as unknown as { __p: { tasks: unknown[] } }).__p.tasks = []; });
  const svg = page.locator('svg').first();
  const box = await svg.boundingBox();
  if (box === null) { console.log(`${label}: no map drawing to interact with`); return; }
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const frames = await page.evaluate(() => new Promise<number[]>((resolve) => { const d: number[] = []; let last = performance.now(); const t0 = last; const f = (): void => { const n = performance.now(); d.push(n - last); last = n; if (n - t0 < 6000) requestAnimationFrame(f); else resolve(d); }; requestAnimationFrame(f); }).catch(() => [])
    , undefined);
  void frames;
  const run = async (name: string, fn: () => Promise<void>): Promise<void> => {
    await page.evaluate(() => { (window as unknown as { __p: { tasks: unknown[] } }).__p.tasks = []; });
    const t = Date.now();
    await fn();
    await page.waitForTimeout(500);
    const p = await probe(page);
    console.log(`${label}: ${name}: ${Date.now() - t} ms wall; long tasks >50: ${p.tasks.length}, worst ${Math.max(0, ...p.tasks.map((x) => x.duration)).toFixed(0)} ms`);
  };
  await run('wheel zoom x8 + drag pan', async () => {
    await page.mouse.move(cx, cy);
    for (let i = 0; i < 8; i += 1) await page.mouse.wheel(0, -120);
    await page.mouse.down(); await page.mouse.move(cx + 200, cy + 120, { steps: 30 }); await page.mouse.up();
  });
  await run('Shift-drag marquee over the map', async () => {
    await page.keyboard.down('Shift');
    await page.mouse.move(box.x + 40, box.y + 40);
    await page.mouse.down(); await page.mouse.move(box.x + box.width - 40, box.y + box.height - 40, { steps: 40 }); await page.mouse.up();
    await page.keyboard.up('Shift');
  });
  await run('Shift-click x5', async () => {
    await page.keyboard.down('Shift');
    for (let i = 0; i < 5; i += 1) await page.mouse.click(cx + i * 60 - 120, cy + (i % 2) * 50);
    await page.keyboard.up('Shift');
  });
}

async function main(): Promise<void> {
  const browser = await ({ chromium, firefox, webkit }[process.env.ENGINE ?? "chromium"] as typeof chromium).launch();
  console.log(`Chromium ${browser.version()}, production Studio build, headless, ${process.platform}; file ${file.name} ${(file.buffer.length / 1048576).toFixed(1)} MB`);
  const context = await browser.newContext({ baseURL: 'http://127.0.0.1:4173', viewport: { width: 1280, height: 800 } });
  await report('empty store, first load (cold HTTP cache)', await boot(context));
  const page = (await context.pages())[0] as Page;
  const t0 = Date.now();
  await chooseFile(page, file);
  await page.getByRole('heading', { name: 'Import summary' }).waitFor(LONG);
  const t1 = Date.now();
  await page.getByRole('button', { name: 'Confirm' }).click();
  await page.getByText(/^Imported \d+ records from /).waitFor(LONG);
  console.log(`import: preview ${t1 - t0} ms, apply ${Date.now() - t1} ms`);
  await report('during the import', page);
  await page.close();
  let stop: (() => Promise<Profile>) | undefined;
  const again = await boot(context, process.env.PROFILE === undefined ? undefined : async (fresh) => {
    const session = await context.newCDPSession(fresh);
    await session.send('Profiler.enable');
    await session.send('Profiler.start');
    stop = async () => ((await session.send('Profiler.stop')) as { profile: Profile }).profile;
  });
  await report('reload with the data (warm)', again);
  if (stop !== undefined) busyStretches(await stop());
  await interact(again, 'with the data');
  console.log(`after interactions: ${await heap(again)}`);
  await browser.close();
}
void main();
