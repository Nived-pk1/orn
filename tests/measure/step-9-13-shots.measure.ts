/**
 * Step 9.13 (informal; run alone): screenshots and axe of "Where it goes on the ring" on a route step, on a LOCAL Study build made with the
 * switch turned on by hand (it is OFF in the committed code). Build and serve it first, then:
 *   npx tsx tests/measure/step-9-13-shots.measure.ts http://127.0.0.1:4180 ../shots-r2a
 */
import { mkdirSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { chromium, devices, type Page } from '@playwright/test';

const [base = 'http://127.0.0.1:4180', out = '../shots-r2a'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

const view = (page: Page) => page.getByRole('region', { name: 'Precursors', exact: true });

async function run(page: Page, phone: boolean, device: string, target: string, from: string): Promise<void> {
  await page.goto(base);
  await page.getByRole('button', { name: 'Load the study dataset' }).click();
  await page.getByRole('button', { name: 'Just exploring' }).click({ timeout: 90_000 });
  await page.getByRole('region', { name: 'Tour' }).getByRole('button', { name: 'Skip' }).click({ timeout: 30_000 }).catch(() => undefined);
  if (phone) {
    await page.getByRole('navigation', { name: 'Home' }).getByRole('button', { name: 'Explore' }).click();
    await page.getByRole('combobox', { name: 'Show:' }).selectOption({ label: 'Precursors' });
  } else await page.getByRole('navigation', { name: 'Modes' }).getByRole('button', { name: 'Precursors' }).click();
  for (const [label, text, choose] of [['Compound to make', target, `Choose ${target}`], ['Start from (optional)', from, `Start from ${from}`]] as const) {
    await view(page).getByRole('searchbox', { name: label, exact: true }).fill(text);
    await view(page).getByRole('button', { name: choose, exact: true }).click({ timeout: 90_000 });
  }
  await view(page).getByRole('button', { name: 'Search', exact: true }).click();
  // Study folds the unchecked routes: open them
  const folded = view(page).locator('summary', { hasText: /unchecked routes/ });
  await folded.click({ timeout: 30_000 }).catch(() => undefined);
  const ring = view(page).getByRole('group', { name: 'Where it goes on the ring' }).first();
  await ring.waitFor({ timeout: 90_000 });
  console.log(device, JSON.stringify(await ring.innerText()));
  await ring.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(1_500);
  await page.screenshot({ path: `${out}/route-step-${device}.png` });
  const found = await new AxeBuilder({ page }).include('[aria-label="Where it goes on the ring"]').analyze();
  console.log(device, `axe violations: ${found.violations.length}`);
}

const browser = await chromium.launch();
for (const [device, options] of [['1280x800', { viewport: { width: 1280, height: 800 } }], ['pixel7', devices['Pixel 7']]] as const) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  await run(page, device === 'pixel7', device, '1-Chloro-2,4-dinitrobenzene', '1-Chloro-4-nitrobenzene').catch(async (error: unknown) => {
    console.log(device, 'FAILED', error instanceof Error ? error.message.slice(0, 600) : String(error));
    await page.screenshot({ path: `${out}/failed-${device}.png` });
  });
  await context.close();
}
await browser.close();
