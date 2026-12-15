/**
 * The Check and compare page (step 9.10: T2 Any compound, F1 Check my answer, F2 Tell them apart, G1 Conversion grid), PRODUCTION Studio build.
 * Desktop: each tab over the demo, with axe on each; phone (Pixel 7): the Explore switch's "Check and compare", 44 px controls, axe. The
 * demo's classes have no structure patterns, so a typed structure is "not in ORN's data: judged by its groups" with no family; the words of
 * a family-by-family result are checked in the unit tests and the bank. Screenshots: check-any-1280x800.png, check-apart-1280x800.png,
 * check-answer-1280x800.png, check-grid-1280x800.png, check-first-1280x800.png, check-any-pixel7.png.
 */
import { devices, expect, type Page } from '@playwright/test';
import { test } from './fixtures';
import { axeProblems, expectClean, openPhoneApp, watch } from './kit';
import { openDemo, shotsDir } from './editor-kit';

test.use({ actionTimeout: 60_000 });

const { defaultBrowserType: _pixel, ...PIXEL } = devices['Pixel 7'];
const view = (page: Page) => page.getByRole('region', { name: 'Check and compare', exact: true });

/** Types a line into a compound box and reads it; the name reader loads on first use, so the answer may take a moment. */
async function readLine(page: Page, label: string, text: string): Promise<void> {
  const box = view(page).getByLabel(label, { exact: true });
  await box.fill(text);
  await box.press('Enter');
}

async function pickReagent(page: Page, label: string, text: string): Promise<void> {
  const box = view(page).getByRole('searchbox', { name: label, exact: true });
  const hit = view(page).getByRole('list', { name: `${label}: matches` }).getByRole('button').first();
  await expect(async () => {
    await box.fill('');
    await box.fill(text);
    await expect(hit).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 60_000 });
  await hit.click();
}

test.describe('Studio, desktop', () => {
  test('Any compound: read from the data, its families and cards, a reagent table, a typed structure', async ({ page }) => {
    test.setTimeout(300_000);
    const seen = await watch(page);
    await openDemo(page);
    await page.getByRole('navigation', { name: 'Modes' }).getByRole('button', { name: 'Check and compare' }).click();
    await expect(page.getByRole('heading', { name: 'Check and compare', level: 2 })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Any compound' })).toHaveAttribute('aria-selected', 'true');
    await readLine(page, 'Compound', 'Ethanol');
    await expect(view(page).getByText(/I read this as/)).toBeVisible({ timeout: 60_000 });
    await expect(view(page).getByText("in ORN's data")).toBeVisible();
    await expect(view(page).getByRole('region', { name: /alcohol/i }).first()).toBeVisible({ timeout: 60_000 });
    await pickReagent(page, 'Reagent', 'permanganate');
    await expect(view(page).getByRole('table').first()).toBeVisible();
    expect(await axeProblems(page)).toEqual([]);
    await page.screenshot({ path: `${shotsDir()}/check-any-1280x800.png` });
    await readLine(page, 'Compound', 'CCCCO');
    await expect(view(page).getByText("Not in ORN's data: judged by its groups.")).toBeVisible({ timeout: 60_000 });
    await expect(view(page).getByText(/read from the structure code/)).toBeVisible();
    expect(await axeProblems(page)).toEqual([]);
    await readLine(page, 'Compound', 'nonsense name that is not a compound');
    await expect(view(page).getByRole('alert')).toBeVisible({ timeout: 60_000 });
    await expectClean(seen);
  });

  test('Tell them apart and Check my answer and the Conversion grid', async ({ page }) => {
    test.setTimeout(300_000);
    const seen = await watch(page);
    await openDemo(page);
    await page.getByRole('navigation', { name: 'Modes' }).getByRole('button', { name: 'Check and compare' }).click();
    await page.getByRole('tab', { name: 'Tell them apart' }).click();
    await readLine(page, 'Compound 1', 'Ethanol');
    await readLine(page, 'Compound 2', 'Propanone');
    await expect(view(page).getByRole('table', { name: 'Tests' })).toBeVisible({ timeout: 60_000 });
    expect(await axeProblems(page)).toEqual([]);
    await page.screenshot({ path: `${shotsDir()}/check-apart-1280x800.png` });

    await page.getByRole('tab', { name: 'Check my answer' }).click();
    await readLine(page, 'Step 1: starts with', 'Ethanol');
    await pickReagent(page, 'Step 1: add a reagent', 'chlorochromate');
    await readLine(page, 'Step 1: makes', 'Ethanal');
    await expect(view(page).getByRole('status', { name: 'Step 1: result' })).toBeVisible({ timeout: 60_000 });
    expect(await axeProblems(page)).toEqual([]);
    await page.screenshot({ path: `${shotsDir()}/check-answer-1280x800.png` });

    await page.getByRole('tab', { name: 'Conversion grid' }).click();
    await expect(view(page).getByLabel('Turn this family')).toBeVisible({ timeout: 60_000 });
    await expect(view(page).getByRole('table').first()).toBeVisible();
    expect(await axeProblems(page)).toEqual([]);
    await page.screenshot({ path: `${shotsDir()}/check-grid-1280x800.png` });

    await page.getByRole('tab', { name: 'Learn these first' }).click();
    await expect(view(page).getByRole('status')).toContainText('conversions the grid finds', { timeout: 60_000 });
    await expect(view(page).getByRole('list', { name: 'Cards to learn first' })).toBeVisible();
    expect(await axeProblems(page)).toEqual([]);
    await page.screenshot({ path: `${shotsDir()}/check-first-1280x800.png` });
    await expectClean(seen);
  });
});

test.describe('Studio, phone', () => {
  test.use({ ...PIXEL });
  test('the Explore switch has Check and compare; controls are 44 px; axe', async ({ page }) => {
    test.setTimeout(300_000);
    const seen = await watch(page);
    await openPhoneApp(page);
    await page.getByRole('button', { name: 'Load demo dataset' }).tap();
    await expect(page.getByRole('region', { name: 'Families' })).toBeVisible();
    await page.getByRole('navigation', { name: 'Home' }).getByRole('button', { name: 'Explore' }).tap();
    await page.getByRole('combobox', { name: 'Show:' }).selectOption({ label: 'Check and compare' });
    await expect(page.getByRole('heading', { name: 'Check and compare', level: 2 })).toBeVisible();
    for (const name of ['Any compound', 'Check my answer', 'Tell them apart', 'Conversion grid', 'Learn these first']) {
      const box = await page.getByRole('tab', { name }).boundingBox();
      expect(box !== null && box.height >= 44, `${name} is 44 px high`).toBe(true);
    }
    const read = await view(page).getByRole('button', { name: 'Read' }).boundingBox();
    expect(read !== null && read.height >= 44).toBe(true);
    await readLine(page, 'Compound', 'Ethanol');
    await expect(view(page).getByText(/I read this as/)).toBeVisible({ timeout: 60_000 });
    expect(await axeProblems(page, 10)).toEqual([]);
    await page.screenshot({ path: `${shotsDir()}/check-any-pixel7.png` });
    await expectClean(seen);
  });
});
