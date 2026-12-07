/**
 * Step 9.6 (informal; run alone): the screenshots of the written-formula rule on a LOCAL Study build over the owner's 30 Nov export (never committed with
 * data; the build lives outside the repo). Build and serve it first, then:
 *   npx tsx tests/measure/step-9-6-shots.measure.ts http://127.0.0.1:4180 screenshots/9.6 [probe]
 */
import { mkdirSync } from 'node:fs';
import { chromium, type Page } from '@playwright/test';

const [base = 'http://127.0.0.1:4180', out = 'screenshots/9.6'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

async function open(page: Page): Promise<void> {
  await page.goto(base);
  await page.getByRole('heading', { level: 1, name: 'Organic Reaction Navigator' }).waitFor({ timeout: 120_000 });
  await page.getByText('Starting up', { exact: true }).waitFor({ state: 'detached', timeout: 120_000 });
  const load = page.getByRole('button', { name: 'Load the study dataset' });
  if (await load.isVisible({ timeout: 5_000 }).catch(() => false)) await load.click();
  await page.getByRole('button', { name: 'Precursors' }).first().waitFor({ timeout: 180_000 });
  const card = page.getByRole('dialog', { name: 'Which exam are you preparing for?' });
  if (await card.isVisible({ timeout: 8_000 }).catch(() => false)) await card.getByRole('button', { name: 'Just exploring' }).click();
  for (const name of ['Skip', 'Skip tour', 'Close']) {
    const b = page.getByRole('button', { name, exact: true });
    if (await b.isVisible({ timeout: 1_000 }).catch(() => false)) await b.click();
  }
}


const REAGENTS: [string, string][] = [
  ['kmno4', 'Potassium permanganate'],
  ['nabh4', 'Sodium borohydride'],
  ['kcn', 'Potassium cyanide'],
  ['h2so4', 'Sulfuric acid'],
];
const browser = await chromium.launch();
for (const scheme of ['light', 'dark'] as const) {
  const page = await (await browser.newContext({ viewport: { width: 1360, height: 1000 }, colorScheme: scheme })).newPage();
  await open(page);
  await page.getByRole('navigation', { name: 'Modes' }).getByRole('button', { name: 'Reagents' }).click();
  const examCard = page.getByRole('dialog', { name: 'Which exam are you preparing for?' });
  if (await examCard.waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false)) await examCard.getByRole('button', { name: 'Just exploring' }).click();
  for (const name of ['Skip', 'Skip tour', 'Not now']) {
    const b = page.getByRole('button', { name, exact: true });
    if (await b.waitFor({ state: 'visible', timeout: 1_500 }).then(() => true, () => false)) await b.click();
  }
  const view = page.getByRole('region', { name: 'Reagents', exact: true });
  for (const [slug, name] of REAGENTS) {
    await page.getByRole('navigation', { name: 'Modes' }).getByRole('button', { name: 'Reagents' }).click();
    const allReagents = view.getByRole('button', { name: 'All reagents' });
    if (await allReagents.isVisible({ timeout: 1_500 }).catch(() => false)) await allReagents.click();
    await view.getByLabel('Find by name').fill(name);
    const row = view.getByRole('list', { name: 'Reagents' }).locator('[data-reagent-id]').first();
    if (!(await row.isVisible({ timeout: 5_000 }).catch(() => false))) { console.log(`no row for ${name}`); continue; }
    await row.getByRole('button').first().click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `${out}/${slug}-cards-${scheme}.png` });
    console.log(`shot ${slug} ${scheme}: formulas ${await view.locator('[data-box-formula]').count()} drawings ${await view.locator('article img').count()}`);
    const made = view.getByRole('link', { name }).first();
    const madeButton = view.getByRole('button', { name }).first();
    const target = (await made.isVisible({ timeout: 1_500 }).catch(() => false)) ? made : madeButton;
    if (await target.isVisible({ timeout: 1_500 }).catch(() => false)) {
      await target.click();
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `${out}/${slug}-inspector-${scheme}.png` });
      console.log(`  hero ${slug}: ${(await page.locator('[data-hero="species"]').count())} species hero, formula ${await page.locator('[data-hero-formula]').count()}`);
    }
  }
  await page.context().close();
}
await browser.close();
