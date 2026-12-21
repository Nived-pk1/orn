/**
 * Offline and "new version" (step 9.7), against real STUDY builds served by this spec's own server, so "offline" is the server stopped and a
 * "deploy" is another folder behind the same address. The server sends the page policy of public/_headers, the chem worker its own.
 */
import { execSync } from 'node:child_process';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { extname, join, resolve } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { axeProblems, expectClean, watch } from './kit';
import { shotsDir } from './editor-kit';

const PORT = 4181;
const BASE = `http://127.0.0.1:${PORT}`;
const ROOT = resolve(process.cwd(), 'test-results/offline');
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };

/** A Study build over the small published fixture, dated so that two builds differ. */
function build(name: string, now: string, extra: Record<string, string> = {}): string {
  const dir = join(ROOT, name);
  const env = { ...process.env, ORN_CASES_DIR: 'tests/e2e/no-cases', ORN_PUBLISH_DIR: join(ROOT, `${name}-data`), ORN_PUBLISHED_DIR: join(ROOT, `${name}-data`), ORN_OUT_DIR: dir, ORN_NOW: now, ...extra };
  execSync('node scripts/publish-dataset.mjs data/fixtures/schema/v3/minimal-valid.orn.json --allow-unreviewed 22', { env, stdio: 'pipe' });
  execSync('node scripts/edition.mjs study build', { env, stdio: 'pipe' });
  return dir;
}

let server: Server | undefined;
let folder = '';
function serve(dir: string): Promise<void> {
  folder = dir;
  if (server !== undefined) return Promise.resolve();
  const policy = /\/\*\n\s+Content-Security-Policy: (.+)/.exec(readFileSync('public/_headers', 'utf8').replace(/\r/g, ''))?.[1] as string;
  server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', BASE).pathname;
    const file = join(folder, path === '/' ? 'index.html' : path);
    if (!file.startsWith(folder) || !existsSync(file) || !statSync(file).isFile()) return void response.writeHead(404).end();
    const chem = /^\/assets\/worker-chem-.*\.js$/.test(path);
    response.writeHead(200, {
      'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
      'content-security-policy': chem ? policy.replace("'wasm-unsafe-eval'", "'wasm-unsafe-eval' 'unsafe-eval'") : policy,
      'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
    createReadStream(file).pipe(response);
  });
  return new Promise((done) => server?.listen(PORT, '127.0.0.1', done));
}
async function stop(): Promise<void> {
  const running = server;
  server = undefined;
  if (running === undefined) return;
  running.closeAllConnections();
  await new Promise((done) => running.close(done));
}

const appNotice = (page: Page) => page.getByRole('status', { name: 'App version' });
const scriptOf = (page: Page) => page.evaluate(() => document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.getAttribute('src') ?? '');
const title = (page: Page) => page.getByRole('heading', { level: 1, name: 'Organic Reaction Navigator' });

test.use({ serviceWorkers: 'allow', baseURL: BASE });
test.describe.configure({ mode: 'serial' });

test.describe('offline (Study)', () => {
  const builds: Record<'a' | 'b' | 'kill', string> = { a: '', b: '', kill: '' };
  test.beforeAll(() => {
    test.setTimeout(600_000);
    builds.a = build('a', '2026-10-21T09:30:00.000Z');
    builds.b = build('b', '2026-10-22T09:30:00.000Z');
    builds.kill = build('kill', '2026-10-23T09:30:00.000Z', { ORN_SW: 'kill' });
  });
  test.afterEach(stop);

  test('ready, then with the server gone: reload, every view, a structure, search, a route, an export; headers kept', async ({ page, browserName }) => {
    test.setTimeout(400_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    const seen = await watch(page, BASE);
    await serve(builds.a);
    await page.goto('/');
    await expect(title(page)).toBeVisible();
    await expect(appNotice(page)).toContainText('Ready to use without a connection.', { timeout: 180_000 });
    expect(await axeProblems(page, 10)).toEqual([]);
    await page.screenshot({ path: `${shotsDir()}/offline-ready-${browserName}.png` });

    // WebKit's style injection for the screenshot is counted per document (kit.ts), so this document is checked before it is left
    await expectClean(seen);
    seen.consoleErrors.length = 0;
    await stop();
    await page.reload();
    await expect(title(page)).toBeVisible();
    await page.getByRole('button', { name: 'Load the study dataset' }).click();
    const card = page.getByRole('dialog', { name: 'Which exam are you preparing for?' });
    await card.getByRole('button', { name: 'Just exploring' }).click({ timeout: 90_000 });
    // the tour's marks appear on a view's first visit: skipped whenever one is in the way
    const skip = page.getByRole('region', { name: 'Tour' }).getByRole('button', { name: 'Skip' });
    await page.addLocatorHandler(skip, async () => skip.click());

    const modes = page.getByRole('navigation', { name: 'Modes' });
    for (const name of ['Map', 'Reactions', 'Reagents', 'Named reactions', 'Mechanisms', 'Syllabus', 'Starred', 'Settings', 'Chapters', 'Precursors']) {
      await modes.getByRole('button', { name, exact: true }).click();
      await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText(name === 'Map' ? /./ : name);
    }
    // a route search (the compute worker) and a structure drawn (the chem worker and RDKit, from the cache)
    const view = page.getByRole('region', { name: 'Precursors', exact: true });
    await view.getByRole('searchbox', { name: 'Compound to make', exact: true }).fill('a');
    await view.getByRole('button', { name: /^Choose / }).first().click({ timeout: 90_000 });
    await view.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(view.getByText(/routes? found|No route/i).first()).toBeVisible({ timeout: 90_000 });
    await modes.getByRole('button', { name: 'Reactions', exact: true }).click();
    await expect(page.locator('main svg path').first()).toBeAttached({ timeout: 90_000 });
    await page.keyboard.press('Control+k');
    await page.getByRole('combobox').first().fill('a');
    await expect(page.getByRole('option').first()).toBeVisible({ timeout: 60_000 });
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'File', exact: true }).click();
    await page.getByRole('menuitem', { name: /Export/ }).first().click();
    const dialog = page.getByRole('dialog').first();
    await expect(dialog).toBeVisible({ timeout: 60_000 });
    const [download] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: /^(Export|Download|Save)/ }).last().click()]);
    expect(await download.failure()).toBeNull();

    const headers = await page.evaluate(async () => {
      const list = (await (await caches.open((await caches.keys())[0] as string)).keys()).map((r) => new URL(r.url).pathname);
      const read = async (path: string) => (await fetch(path)).headers.get('content-security-policy') ?? '';
      return { chem: await read(list.find((p) => p.startsWith('/assets/worker-chem-')) as string), page: await read('/') };
    });
    expect(headers.chem).toContain("'unsafe-eval'");
    expect(headers.page).not.toContain("'unsafe-eval'");
    await expectClean(seen);
    // the policy still holds for a page the worker served (csp.spec runs on Studio, which has no worker)
    const ran = await page.evaluate(() => {
      const script = document.createElement('script');
      script.textContent = 'window.__ran = 1';
      document.body.appendChild(script);
      return (window as unknown as { __ran?: number }).__ran === 1;
    });
    expect(ran).toBe(false);
  });

  test('a new build: the notice, nothing by itself, Reload gives the new one; the other tab is told, not reloaded; the way back', async ({ page, context }) => {
    test.setTimeout(400_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await serve(builds.a);
    await page.goto('/');
    await expect(appNotice(page)).toContainText('Ready to use without a connection.', { timeout: 180_000 });
    const old = await scriptOf(page);
    const other = await context.newPage();
    await other.goto('/');
    await expect(title(other)).toBeVisible();
    await other.evaluate(() => ((window as unknown as { __same?: boolean }).__same = true));

    await serve(builds.b);
    const look = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await look();
    await expect(appNotice(page)).toContainText('A new version is ready.', { timeout: 180_000 });
    expect(await scriptOf(page)).toBe(old);
    await page.reload(); // a plain reload does not take over either
    await expect(appNotice(page)).toContainText('A new version is ready.', { timeout: 60_000 });
    expect(await scriptOf(page)).toBe(old);
    await appNotice(page).getByRole('button', { name: 'Reload' }).click();
    await expect.poll(() => scriptOf(page).catch(() => old), { timeout: 60_000 }).not.toBe(old);
    await expect(title(page)).toBeVisible();
    expect(await page.evaluate(async () => (await caches.keys()).length)).toBe(2);
    await expect(appNotice(other)).toContainText('A new version is ready.', { timeout: 60_000 });
    expect(await other.evaluate(() => (window as unknown as { __same?: boolean }).__same)).toBe(true);
    // the server no longer has the old tab's files: they still come, from the version kept
    expect(await other.evaluate(async (path) => (await fetch(path)).status, old)).toBe(200);
    await other.close();

    await serve(builds.kill);
    let loads = 0;
    page.on('framenavigated', (frame) => (loads += frame === page.mainFrame() ? 1 : 0));
    await look();
    await expect.poll(() => page.evaluate(async () => [(await caches.keys()).length, (await navigator.serviceWorker.getRegistrations()).length].join()).catch(() => 'busy'), { timeout: 120_000 }).toBe('0,0');
    // and it ends there: one reload at most, and the kill build's own page does not register again
    await page.waitForTimeout(5_000);
    expect(loads).toBeLessThanOrEqual(1);
    await page.reload();
    await expect(title(page)).toBeVisible();
    await page.waitForTimeout(3_000);
    expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
  });
});
