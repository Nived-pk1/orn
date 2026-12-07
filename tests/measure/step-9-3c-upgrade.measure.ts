/**
 * Step 9.3c (informal; run alone): one browser profile holding version 3 saved data meets the version 4 app, then the version 3 app again
 * (a rollback). The two Study builds are made outside the repo over the same published file; this serves them itself on one port, so the
 * origin, and with it the saved data, is the same:
 *   npx tsx tests/measure/step-9-3c-upgrade.measure.ts <v3 dist> <v4 dist> <profile folder> screenshots/9.3c
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { chromium, type BrowserContext, type Page } from '@playwright/test';

const [v3 = '', v4 = '', profile = '', out = 'screenshots/9.3c'] = process.argv.slice(2);
const PORT = 4181;
const BASE = `http://127.0.0.1:${PORT}`;
mkdirSync(out, { recursive: true });
rmSync(profile, { recursive: true, force: true });

async function serve(dist: string): Promise<ChildProcess> {
  const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { env: { ...process.env, ORN_EDITION: 'study', ORN_OUT_DIR: dist }, stdio: 'ignore' });
  for (let i = 0; i < 100; i += 1) {
    if (await fetch(BASE).then((r) => r.ok, () => false)) return server;
    await new Promise((done) => setTimeout(done, 200));
  }
  throw new Error('the preview did not start');
}

/** What the browser holds: the stored schema version, the record rows per store and the snapshots. */
const stored = (page: Page): Promise<string> =>
  page.evaluate(`(async () => {
    const ask = (request) => new Promise((done, fail) => { request.onsuccess = () => done(request.result); request.onerror = () => fail(request.error); });
    const lines = [];
    for (const { name } of await indexedDB.databases()) {
      const db = await ask(indexedDB.open(name));
      for (const store of db.objectStoreNames) {
        const rows = await ask(db.transaction(store).objectStore(store).getAll());
        if (store === 'meta') lines.push('meta ' + rows.filter((r) => r.key === 'schemaVersion' || r.key === 'revision').map((r) => r.key + '=' + r.value).join(' '));
        else if (/snapshot/i.test(store)) lines.push(store + ': ' + rows.length + ' [' + rows.map((r) => r.reason).filter(Boolean).join(',') + ']');
        else if (rows.length > 0) lines.push(store + ' ' + rows.length);
      }
      db.close();
    }
    return lines.join('; ');
  })()`) as Promise<string>;

async function visit(dist: string, name: string, act?: (page: Page) => Promise<void>): Promise<void> {
  const server = await serve(dist);
  let context: BrowserContext | undefined;
  try {
    context = await chromium.launchPersistentContext(profile, { viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await page.goto(BASE);
    await page.getByRole('heading', { level: 1, name: 'Organic Reaction Navigator' }).waitFor({ timeout: 120_000 });
    await page.getByText('Starting up', { exact: true }).waitFor({ state: 'detached', timeout: 120_000 });
    await act?.(page);
    await page.waitForTimeout(8_000);
    await page.screenshot({ path: `${out}/upgrade-${name}.png` });
    console.log(`${name}: ${await stored(page)}`);
  } finally {
    await context?.close();
    server.kill();
    await new Promise((done) => setTimeout(done, 1_500));
  }
}

await visit(v3, '1-live-v3', async (page) => {
  const load = page.getByRole('button', { name: 'Load the study dataset' });
  await load.click({ timeout: 30_000 });
  await load.waitFor({ state: 'detached', timeout: 180_000 });
});
await visit(v4, '2-update-to-v4');
await visit(v3, '3-rollback-to-v3');
