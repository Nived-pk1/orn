/**
 * Step 9.3e (screenshots for the reviewer; the review project, on demand; Chromium, Studio build): the general reactions of a compound's
 * families on the owner's export (ORN_SHOTS_EXPORT, never committed), desktop 1280 x 800 and Pixel 7, with Study's fold shown too.
 */
import { readFileSync } from 'node:fs';
import { devices, type Locator, type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { pane, showSpecies } from './editor-kit';
import { openPhoneApp, chooseFile, expectPreview, type UploadFile } from './kit';
import { importOwn } from './own-data-kit';
import { paintSettled } from './settled-kit';

test.use({ actionTimeout: 90_000 });
const EXPORT = process.env.ORN_SHOTS_EXPORT ?? '';
/** "study" when run against a Study preview (ORN_BASE_URL): the names say so. */
const EDITION = process.env.ORN_SHOTS_EDITION ?? 'desktop';
/** A tall block comes out blank as an element: scroll the pane to a part of it and take the window. */
const show = async (page: Page, part: Locator, name: string): Promise<void> => {
  await part.evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await paintSettled(page);
  await pane(page).screenshot({ path: `screenshots/9.3e/${EDITION}-${name}.png` });
};
const file = (): UploadFile => ({ name: 'owner.orn.json', mimeType: 'application/json', buffer: readFileSync(EXPORT) });
const COMPOUNDS = [
  ['spc_methane', 'Methane', 'methane'],
  ['spc_anisole', 'Methoxybenzene', 'anisole'],
  ['spc_sucrose', 'Sucrose', 'sucrose'],
  ['spc_2-bromo-2-methylpropane', '2-Bromo-2-methylpropane', 'tbu'],
] as const;
const familiesOf = (page: Page) => page.getByRole('region', { name: 'General reactions of its families' });

async function openBlock(page: Page, shot: string, prefix: string): Promise<void> {
  const block = familiesOf(page);
  await expect(block).toBeVisible({ timeout: 120_000 });
  const refused = block.locator('details[data-refused]');
  if ((await refused.count()) > 0) await refused.locator('summary').click();
  await paintSettled(page);
  await block.screenshot({ path: `screenshots/9.3e/${prefix}-${shot}.png` });
}

test('desktop: the inspector of methane, anisole, sucrose and 2-bromo-2-methylpropane; making iodomethane from methane', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium' || EXPORT === '', 'screenshots are taken in Chromium, from a given export');
  test.setTimeout(900_000);
  await importOwn(page, file());
  for (const [id, name, shot] of COMPOUNDS) {
    await showSpecies(page, id, name);
    const block = familiesOf(page);
    await expect(block).toBeVisible({ timeout: 120_000 });
    const fold = block.locator('details:not([data-refused]) > summary');
    await show(page, block, `${shot}-top`);
    if (shot === 'methane') await show(page, block.locator('li').filter({ hasText: 'Chlorination of alkanes with chlorine' }).or(fold).first(), `${shot}-chlorination`);
    if (shot === 'sucrose') await show(page, pane(page).getByRole('region', { name: 'Does not react' }), `${shot}-does-not-react`);
    if ((await fold.count()) > 0) {
      await fold.click();
      await show(page, fold, `${shot}-fold-open`);
    }
    const refused = block.locator('details[data-refused]');
    if ((await refused.count()) > 0) {
      await refused.locator('summary').click();
      await show(page, refused, `${shot}-refused`);
    }
  }
  // the direct list, with a start the data refuses, and the reagent group of "Start from"
  await showSpecies(page, 'spc_2-bromo-2-methylpropane', '2-Bromo-2-methylpropane');
  await page.getByRole('navigation', { name: 'Modes' }).getByRole('button', { name: 'Precursors' }).click();
  const view = page.getByRole('region', { name: 'Precursors', exact: true });
  const pick = async (label: string, text: string, hit: string): Promise<void> => {
    await view.getByRole('searchbox', { name: label, exact: true }).fill(text);
    await view.getByRole('button', { name: hit, exact: true }).first().click();
  };
  await pick('Compound to make', 'iodomethane', 'Choose Iodomethane');
  await pick('Start from (optional)', 'methane', 'Start from Methane');
  await view.getByRole('searchbox', { name: 'Start from (optional)' }).fill('iod');
  await expect(view.getByRole('list', { name: 'Start from (optional): reagents' })).toBeVisible();
  await view.getByRole('list', { name: 'Start from (optional): reagents' }).scrollIntoViewIfNeeded();
  await paintSettled(page);
  await page.screenshot({ path: `screenshots/9.3e/${EDITION}-reagent-picker.png` });
  await view.getByRole('list', { name: 'Start from (optional): reagents' }).getByRole('button', { name: 'Start from Iodine' }).click();
  await pick('Start from (optional)', 'iodic', 'Start from Iodic acid');
  await view.getByRole('checkbox', { name: 'Only the listed starting materials' }).check();
  await view.getByRole('button', { name: 'Search', exact: true }).click();
  const found = view.getByRole('region', { name: 'Routes found' });
  await expect(found).toContainText(/route/, { timeout: 120_000 });
  await found.scrollIntoViewIfNeeded();
  await paintSettled(page);
  await page.screenshot({ path: `screenshots/9.3e/${EDITION}-only-listed.png` });
  await view.getByRole('region', { name: /^General reactions that may make/ }).evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await paintSettled(page);
  await page.screenshot({ path: `screenshots/9.3e/${EDITION}-direct-iodomethane.png` });
});

const { defaultBrowserType: _pixel, ...PIXEL } = devices['Pixel 7'];
test.describe('Pixel 7', () => {
  test.use({ ...PIXEL });
  test('the inspector sheet', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium' || EXPORT === '', 'Pixel 7 is a Chromium device');
    test.setTimeout(900_000);
    await openPhoneApp(page);
    await chooseFile(page, file());
    await expectPreview(page);
    await page.getByRole('dialog', { name: 'Import summary' }).getByRole('button', { name: 'Confirm' }).tap();
    await expect(page.getByText(/^Imported \d+ records from /)).toBeVisible({ timeout: 120_000 });
    for (const [id, name, shot] of COMPOUNDS) {
      await page.getByRole('banner').getByRole('button', { name: 'Search' }).tap();
      const dialog = page.getByRole('dialog', { name: 'Search' });
      await expect(dialog).toBeVisible();
      await dialog.getByRole('combobox').fill(`s: ${name}`);
      await dialog.locator(`[role="option"][data-record-id="${id}"]`).click();
      await page.getByRole('button', { name: 'Show the whole record' }).tap();
      await openBlock(page, shot, 'pixel7');
      await familiesOf(page).scrollIntoViewIfNeeded();
      await page.screenshot({ path: `screenshots/9.3e/pixel7-${shot}-page.png` });
      await page.getByRole('button', { name: 'Close inspector' }).tap();
    }
  });
});
