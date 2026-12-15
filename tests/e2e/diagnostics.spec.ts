/**
 * Diagnostics, step 9.8, against the PRODUCTION Studio build: a finding opens its record; a quarantined row is exported; a row is removed (the confirm
 * names it, the status line count follows); a row is restored and then Undone (the same row comes back); a cut-off row cannot be restored; Restore and
 * Remove are off in a read-only tab (another tab is the writer) with the reason in words. Axe on both tabs; zero console errors and foreign requests.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { devices, type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { axeProblems, expectClean, loadDemo, openApp, openPhoneApp, secondTab, watch } from './kit';
import { shotsDir } from './editor-kit';

const SHOTS = resolve(process.cwd(), 'screenshots');
const status = (page: Page) => page.getByRole('region', { name: 'Status' });

const concept = (id: string) => ({
  id,
  kind: 'concept',
  name: 'Planted concept',
  aliases: [],
  conceptKind: 'reaction_type',
  parentIds: [],
  tags: [],
  citations: [],
  provenance: { origin: 'seed', createdAt: '2026-09-26T00:00:00.000Z', updatedAt: '2026-09-26T00:00:00.000Z' },
  review: { lifecycle: 'published', status: 'unreviewed', reasons: [] },
});

/** Rows straight into IndexedDB, as an earlier session or an import would have left them. */
const plant = (page: Page, rows: readonly object[]): Promise<void> =>
  page.evaluate(
    (all) =>
      new Promise<void>((done, reject) => {
        const open = indexedDB.open('orn');
        open.onerror = () => reject(new Error('cannot open the database'));
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('quarantine', 'readwrite');
          for (const row of all) tx.objectStore('quarantine').put(row);
          tx.oncomplete = () => {
            db.close();
            done();
          };
          tx.onerror = () => reject(new Error('cannot write the rows'));
        };
      }),
    rows,
  );

const row = (id: string, raw: unknown, extra: object = {}) => ({ id, createdAt: '2026-12-15T00:00:00.000Z', source: 'boot_integrity', claimedKind: 'concept', raw, issues: ['planted by the e2e test'], ...extra });

async function openDiagnostics(page: Page): Promise<void> {
  await page.getByRole('navigation', { name: 'Modes' }).getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Open Diagnostics' }).click();
  await expect(page.getByRole('heading', { name: 'Diagnostics', level: 1 })).toBeVisible();
}
const quarantineTab = (page: Page) => page.getByRole('tab', { name: 'Quarantine' }).click();

test.describe('Diagnostics (Studio, desktop)', () => {
  test('a finding opens its record', async ({ page }) => {
    const seen = await watch(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await openApp(page);
    await loadDemo(page);
    await openDiagnostics(page);
    await expect(page.getByRole('region', { name: 'Findings' })).toBeVisible();
    await page.getByRole('list', { name: 'Findings' }).getByRole('button', { name: /^Open / }).first().click();
    await expect(page.getByRole('complementary', { name: 'Inspector' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Diagnostics', level: 1 })).toHaveCount(0);
    await expectClean(seen);
  });

  test('export, remove (named), restore then Undo; the status line follows', async ({ page }) => {
    const seen = await watch(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await openApp(page);
    await loadDemo(page);
    await expect(status(page).getByText(/^Saved \(revision \d+\)$/)).toBeVisible();
    await plant(page, [row('q-e2e-restore', concept('cpt_e2e-restore')), row('q-e2e-remove', { ...concept('cpt_e2e-remove'), name: 7 })]);
    await page.reload();
    await expect(status(page).getByText('2 records set aside')).toBeVisible();
    await openDiagnostics(page);
    await quarantineTab(page);
    const list = page.getByRole('list', { name: 'Set aside rows' });
    const cards = list.locator(':scope > li');
    await expect(cards).toHaveCount(2);
    expect(await axeProblems(page)).toEqual([]);

    // export: the whole row, as a file
    const removing = cards.filter({ has: page.getByRole('heading', { name: /cpt_e2e-remove/ }) });
    const [download] = await Promise.all([page.waitForEvent('download'), removing.getByRole('button', { name: 'Export row' }).click()]);
    const saved = JSON.parse(readFileSync((await download.path()) as string, 'utf8')) as { row: { id: string } };
    expect(saved.row.id).toBe('q-e2e-remove');

    // remove: the confirm names the row, and the count follows right away
    await removing.getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByRole('dialog').getByText(/Remove the quarantine row for concept cpt_e2e-remove/)).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Remove row' }).click();
    await expect(cards).toHaveCount(1);
    await expect(status(page).getByText('1 record set aside')).toBeVisible();

    // restore, then Undo: the same row comes back
    await cards.filter({ has: page.getByRole('heading', { name: /cpt_e2e-restore/ }) }).getByRole('button', { name: 'Restore' }).click();
    await expect(page.getByText(/Restored cpt_e2e-restore/)).toBeVisible();
    await expect(cards).toHaveCount(0);
    await expect(status(page).getByText(/set aside/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(cards.filter({ has: page.getByRole('heading', { name: /cpt_e2e-restore/ }) })).toBeVisible();
    await expect(status(page).getByText('1 record set aside')).toBeVisible();
    await page.reload();
    await expect(status(page).getByText('1 record set aside')).toBeVisible(); // it is saved, not only shown
    await openDiagnostics(page);
    await quarantineTab(page);
    await expect(cards).toHaveCount(1);
    await page.screenshot({ path: resolve(SHOTS, 'diagnostics-quarantine-1280x800.png') }); // after the last reload (WebKit counts its own style injection per page)
    await expectClean(seen);
  });

  test('a cut-off row cannot be restored; Findings tab passes axe', async ({ page }) => {
    const seen = await watch(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await openApp(page);
    await loadDemo(page);
    await plant(page, [row('q-e2e-cut', '{"id":"cpt_e2e-cut","kind":"concept"', { source: 'import', rawTruncated: { originalChars: 90000 } })]);
    await page.reload();
    await openDiagnostics(page);
    expect(await axeProblems(page)).toEqual([]); // the Findings tab
    await quarantineTab(page);
    const item = page.getByRole('list', { name: 'Set aside rows' }).locator(':scope > li').first();
    await expect(item.getByRole('button', { name: 'Restore' })).toHaveAttribute('aria-disabled', 'true');
    await expect(item.getByText(/original file is needed/i).first()).toBeAttached();
    await expectClean(seen);
  });

  test('another tab is the writer: Restore and Remove are off, with the reason; Export works', async ({ page, context }) => {
    const seen = await watch(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await openApp(page);
    await loadDemo(page);
    await plant(page, [row('q-e2e-ro', concept('cpt_e2e-ro'))]);
    await page.reload();
    await expect(status(page).getByText('1 record set aside')).toBeVisible();
    const other = await secondTab(context); // this one is the follower
    await openApp(other);
    await other.setViewportSize({ width: 1280, height: 800 });
    await openDiagnostics(other);
    await other.getByRole('tab', { name: 'Quarantine' }).click();
    await expect(other.getByRole('note')).toContainText(/Another tab of this app is the one that saves/);
    const item = other.getByRole('list', { name: 'Set aside rows' }).locator(':scope > li').first();
    await expect(item.getByRole('button', { name: 'Restore' })).toHaveAttribute('aria-disabled', 'true');
    await expect(item.getByRole('button', { name: 'Remove' })).toHaveAttribute('aria-disabled', 'true');
    await item.getByRole('button', { name: 'Remove' }).click({ force: true }); // aria-disabled: the click does nothing
    await expect(other.getByRole('dialog')).toHaveCount(0);
    await expect(item.getByRole('button', { name: 'Export row' })).not.toHaveAttribute('aria-disabled', 'true');
    await expect(status(other).getByText('1 record set aside')).toBeVisible();
    await expectClean(seen);
  });
});

const { defaultBrowserType: _pixel, ...PIXEL } = devices['Pixel 7'];

test.describe('Diagnostics (Studio, phone)', () => {
  test.use({ ...PIXEL });
  test('the tabs are a select; the row buttons are 44 px; nothing runs off the screen; axe', async ({ page }) => {
    test.setTimeout(300_000);
    const seen = await watch(page);
    await openPhoneApp(page);
    await page.getByRole('button', { name: 'Load demo dataset' }).tap();
    await expect(page.getByRole('region', { name: 'Families' })).toBeVisible();
    await plant(page, [row('q-e2e-phone', concept('cpt_e2e-phone'))]);
    await page.reload();
    await page.getByRole('button', { name: 'More' }).tap();
    await page.getByRole('button', { name: 'Settings' }).tap();
    await page.getByRole('button', { name: 'Open Diagnostics' }).tap();
    await expect(page.getByRole('heading', { name: 'Diagnostics', level: 1 })).toBeVisible();
    await page.getByRole('combobox', { name: 'Show:' }).selectOption({ label: 'Quarantine' });
    const item = page.getByRole('list', { name: 'Set aside rows' }).locator(':scope > li').first();
    await expect(item).toBeVisible();
    for (const name of ['Export row', 'Restore', 'Remove']) {
      const box = await item.getByRole('button', { name }).boundingBox();
      expect(box !== null && box.height >= 44, `${name} is 44 px high`).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    expect(await axeProblems(page, 10)).toEqual([]);
    await page.screenshot({ path: `${shotsDir()}/diagnostics-quarantine-pixel7.png` });
    await page.getByRole('combobox', { name: 'Show:' }).selectOption({ label: 'Findings' });
    await expect(page.getByRole('region', { name: 'Findings' })).toBeVisible();
    await page.screenshot({ path: `${shotsDir()}/diagnostics-findings-pixel7.png` });
    await expectClean(seen);
  });
});
