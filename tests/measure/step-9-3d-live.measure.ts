/**
 * Step 9.3d (informal; run alone): the LIVE Study in one kept browser profile. `before` (run before the deploy) loads the study dataset into a
 * fresh profile; `after` opens the same profile on the new app. Both print what the browser holds and take a screenshot.
 *   npx tsx tests/measure/step-9-3d-live.measure.ts before|after <profile folder> screenshots/9.3d
 */
import { mkdirSync, rmSync } from 'node:fs';
import { chromium, type Page } from '@playwright/test';

const [when = 'after', profile = '', out = 'screenshots/9.3d'] = process.argv.slice(2);
const BASE = 'https://reaction-navigator.organic-reaction-navigator.workers.dev';
if (profile === '') throw new Error('give a profile folder');
mkdirSync(out, { recursive: true });
if (when === 'before') rmSync(profile, { recursive: true, force: true });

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

const context = await chromium.launchPersistentContext(profile, { viewport: { width: 1280, height: 800 } });
try {
  const page = await context.newPage();
  await page.goto(BASE);
  await page.getByRole('heading', { level: 1, name: 'Organic Reaction Navigator' }).waitFor({ timeout: 120_000 });
  await page.getByText('Starting up', { exact: true }).waitFor({ state: 'detached', timeout: 120_000 });
  if (when === 'before') {
    const load = page.getByRole('button', { name: /^Load (the study|demo) dataset$/ });
    await load.click({ timeout: 30_000 });
    await load.waitFor({ state: 'detached', timeout: 180_000 });
  }
  await page.waitForTimeout(8_000);
  await page.screenshot({ path: `${out}/live-${when}.png` });
  console.log(`${when}: ${await stored(page)}`);
  console.log(`migration line shown: ${await page.getByText(/data migration step/).count()}`);
} finally {
  await context.close();
}
