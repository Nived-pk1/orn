/**
 * Diagnostics part 2 (step 9.9), against the PRODUCTION Studio build: a snapshot is taken, restored and deleted (a mandatory one has no
 * Delete); an unused picture file is counted, named and removed while a used one stays; the derived cache is cleared; Performance and Status
 * show what was measured and logged. Axe on every tab; zero console errors and foreign requests.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { devices, type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { axeProblems, chooseFileViaMenu, expectClean, expectPreview, loadDemo, openApp, watch } from './kit';
import { shotsDir } from './editor-kit';

const status = (page: Page) => page.getByRole('region', { name: 'Status' });

async function openDiagnostics(page: Page, tab: string): Promise<void> {
  await page.getByRole('navigation', { name: 'Modes' }).getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Open Diagnostics' }).click();
  await page.getByRole('tab', { name: tab, exact: true }).click();
}

/** A picture file nothing names, straight into the store, and how many files are stored. */
const plantFile = (page: Page): Promise<number> =>
  page.evaluate(async () => {
    const blob = new Blob(['orphan picture bytes'], { type: 'image/png' });
    const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
    const sha256 = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
    return new Promise<number>((done, reject) => {
      const open = indexedDB.open('orn');
      open.onerror = () => reject(new Error('cannot open the database'));
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction('assetBlobs', 'readwrite');
        tx.objectStore('assetBlobs').put({ sha256, blob });
        const count = tx.objectStore('assetBlobs').count();
        tx.oncomplete = () => {
          db.close();
          done(count.result);
        };
        tx.onerror = () => reject(new Error('cannot write the file'));
      };
    });
  });

async function start(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openApp(page);
  await loadDemo(page);
  await expect(status(page).getByText(/^Saved \(revision \d+\)$/)).toBeVisible();
}

test.describe('Diagnostics part 2 (Studio)', () => {
  test('snapshots: take, delete (named), restore; a mandatory copy has no Delete', async ({ page }) => {
    test.setTimeout(180_000);
    const seen = await watch(page);
    await start(page);
    await openDiagnostics(page, 'Snapshots');
    const region = page.getByRole('region', { name: 'Snapshots' });
    const before = region.getByRole('listitem', { name: /^Before an import/ }).first();
    await expect(before).toBeVisible();
    await expect(before.getByRole('button', { name: 'Delete' })).toHaveCount(0);

    await region.getByRole('button', { name: 'Take a snapshot now' }).click();
    const mine = region.getByRole('listitem', { name: /^Made by you/ });
    await expect(mine).toHaveCount(1);
    expect(await axeProblems(page)).toEqual([]);
    await page.screenshot({ path: resolve(shotsDir(), 'diagnostics-snapshots-1280x800.png') });

    await mine.getByRole('button', { name: 'Restore' }).click();
    await expect(page.getByRole('dialog')).toContainText('A snapshot of the data now is taken first');
    await page.getByRole('dialog').getByRole('button', { name: 'Restore snapshot' }).click();
    await expect(region.getByRole('status')).toContainText('The snapshot was restored.', { timeout: 60_000 });
    await expect(region.getByRole('listitem', { name: /^Before a restore/ })).toHaveCount(1);

    await mine.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('dialog')).toContainText('This cannot be undone.');
    await page.getByRole('dialog').getByRole('button', { name: 'Delete snapshot' }).click();
    await expect(mine).toHaveCount(0);
    await expect(region.getByRole('status')).toContainText('The snapshot was deleted.');
    await expectClean(seen);
  });

  test('storage: the unused file is removed after the question; the cache is cleared', async ({ page }) => {
    test.setTimeout(180_000);
    const seen = await watch(page);
    await start(page);
    const stored = await plantFile(page);
    await page.reload(); // nothing can be undone after a reload
    await openDiagnostics(page, 'Storage');
    const region = page.getByRole('region', { name: 'Storage' });
    await region.getByRole('button', { name: 'Remove unused picture files' }).click();
    await expect(page.getByRole('dialog')).toContainText('Remove 1 unused picture file (20 bytes)?');
    expect(await axeProblems(page, 10)).toEqual([]); // the dialog: the page behind it is inert
    await page.getByRole('dialog').getByRole('button', { name: 'Remove files' }).click();
    await expect(region.getByRole('status')).toContainText('Removed 1 picture file.');
    expect(await plantFile(page)).toBe(stored); // the planted one was gone and is back: every other file stayed
    await page.screenshot({ path: resolve(shotsDir(), 'diagnostics-storage-1280x800.png') });

    const clear = region.getByRole('button', { name: 'Clear derived cache' });
    await expect(clear).not.toHaveAttribute('aria-disabled', 'true');
    await clear.click();
    await page.getByRole('dialog').getByRole('button', { name: 'Clear cache' }).click();
    await expect(region.getByRole('status')).toContainText(/Cleared \d+ cache entr/);
    await expectClean(seen);
  });

  test('performance shows the map stages; status shows the log', async ({ page }) => {
    test.setTimeout(180_000);
    const seen = await watch(page);
    await start(page);
    await page.getByRole('navigation', { name: 'Modes' }).getByRole('button', { name: 'Map' }).click();
    await expect(page.getByRole('group', { name: /^Navigator: \d+ hubs?, \d+ arrows?$/ })).toBeVisible({ timeout: 90_000 });
    await openDiagnostics(page, 'Performance');
    const region = page.getByRole('region', { name: 'Performance' });
    await expect(region.getByRole('listitem', { name: 'scene' })).toContainText(/median [\d.]+ ms/);
    await expect(region.getByRole('listitem', { name: 'layout' })).toContainText(/median [\d.]+ ms/);
    expect(await axeProblems(page)).toEqual([]);
    await page.screenshot({ path: resolve(shotsDir(), 'diagnostics-performance-1280x800.png') });
    await page.getByRole('tab', { name: 'Status', exact: true }).click();
    const statusPage = page.getByRole('region', { name: 'Status' }).filter({ has: page.getByRole('list', { name: 'Event log' }) });
    await expect(statusPage).toContainText('The last session closed cleanly.');
    expect(await axeProblems(page)).toEqual([]);
    await page.screenshot({ path: resolve(shotsDir(), 'diagnostics-status-1280x800.png') });
    await expectClean(seen);
  });
});

test.describe('Diagnostics part 2 with faulty and hostile data (Studio)', () => {
  test('the demo-invalid file and a name that is markup: every tab shows text, nothing runs', async ({ page }) => {
    test.setTimeout(240_000);
    const seen = await watch(page);
    await start(page);
    const file = JSON.parse(readFileSync(resolve(process.cwd(), 'data/fixtures/demo-invalid.orn.json'), 'utf8')) as { records: { species?: { names: { canonical: string } }[] } };
    const first = file.records.species?.[0];
    if (first !== undefined) first.names.canonical = '<img src=x onerror="window.__pwned=1">';
    await chooseFileViaMenu(page, { name: '<b>hostile</b>.orn.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
    await expectPreview(page);
    await page.getByRole('dialog', { name: 'Import summary' }).getByRole('button', { name: /^(Confirm|Cancel)$/ }).last().click();
    await openDiagnostics(page, 'Status');
    for (const tab of ['Status', 'Snapshots', 'Storage', 'Performance', 'Quarantine', 'Findings']) {
      await page.getByRole('tab', { name: tab, exact: true }).click();
      await expect(page.getByRole('tabpanel')).not.toBeEmpty();
    }
    expect(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined();
    await expectClean(seen);
  });
});

const { defaultBrowserType: _pixel, ...PIXEL } = devices['Pixel 7'];

test.describe('Diagnostics part 2 (Studio, phone)', () => {
  test.use({ ...PIXEL });
  test('snapshots and storage fit the phone', async ({ page }) => {
    test.setTimeout(300_000);
    const seen = await watch(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Load demo dataset' }).tap({ timeout: 120_000 });
    await expect(page.getByRole('region', { name: 'Families' })).toBeVisible();
    await page.getByRole('button', { name: 'More' }).tap();
    await page.getByRole('button', { name: 'Settings' }).tap();
    await page.getByRole('button', { name: 'Open Diagnostics' }).tap();
    for (const tab of ['Snapshots', 'Storage']) {
      await page.getByRole('combobox', { name: 'Show:' }).selectOption({ label: tab });
      await expect(page.getByRole('region', { name: tab })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      expect(await axeProblems(page, 10)).toEqual([]);
      await page.screenshot({ path: `${shotsDir()}/diagnostics-${tab.toLowerCase()}-pixel7.png` });
    }
    await expectClean(seen);
  });
});
