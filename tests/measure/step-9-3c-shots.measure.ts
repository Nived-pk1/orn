/**
 * Step 9.3c section 7 (informal; run alone): the Study fold, the direct list's verdict lines and the species inspector's lines, at 1280 x 800
 * and on a Pixel 7, on a LOCAL Study build over a throwaway copy of the owner's 30 Nov export with two TEST limits added (built outside the
 * repo, never committed). Serve that build first, then:
 *   npx tsx tests/measure/step-9-3c-shots.measure.ts http://127.0.0.1:4180 screenshots/9.3c
 */
import { mkdirSync } from 'node:fs';
import { chromium, devices, type Locator, type Page } from '@playwright/test';

const [base = 'http://127.0.0.1:4180', out = 'screenshots/9.3c'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

async function dismiss(page: Page): Promise<void> {
  const card = page.getByRole('dialog', { name: 'Which exam are you preparing for?' });
  if (await card.waitFor({ state: 'visible', timeout: 8_000 }).then(() => true, () => false)) await card.getByRole('button', { name: 'Just exploring' }).click();
  for (const name of ['Skip', 'Skip tour', 'Not now', 'Dismiss']) {
    const button = page.getByRole('button', { name, exact: true }).first();
    if (await button.waitFor({ state: 'visible', timeout: 1_000 }).then(() => true, () => false)) await button.click();
  }
}

async function open(page: Page): Promise<void> {
  await page.goto(base);
  await page.getByRole('heading', { level: 1, name: 'Organic Reaction Navigator' }).waitFor({ timeout: 120_000 });
  await page.getByText('Starting up', { exact: true }).waitFor({ state: 'detached', timeout: 120_000 });
  const load = page.getByRole('button', { name: 'Load the study dataset' });
  if (await load.waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false)) await load.click();
  await load.waitFor({ state: 'detached', timeout: 180_000 });
  await dismiss(page);
}

const go = async (page: Page, hash: string): Promise<void> => {
  await page.evaluate((to) => void (window.location.hash = to), hash);
  await dismiss(page);
};

async function pick(view: Locator, label: string, text: string, hitName: string): Promise<void> {
  const box = view.getByRole('searchbox', { name: label, exact: true });
  const hit = view.getByRole('button', { name: hitName, exact: true });
  for (let i = 0; i < 20; i += 1) {
    await box.fill('');
    await box.fill(text);
    if (await hit.waitFor({ state: 'visible', timeout: 3_000 }).then(() => true, () => false)) break;
  }
  await hit.click({ timeout: 10_000 });
}

async function search(page: Page, target: string, start: string): Promise<Locator> {
  await go(page, '#/precursors');
  const view = page.getByRole('region', { name: 'Precursors', exact: true });
  await view.waitFor({ timeout: 60_000 });
  await pick(view, 'Compound to make', target, `Choose ${target}`);
  await pick(view, 'Start from (optional)', start, `Start from ${start}`);
  await view.getByRole('button', { name: 'Search', exact: true }).click();
  await view.getByRole('region', { name: 'Routes found' }).waitFor({ timeout: 60_000 });
  return view;
}

const shot = async (page: Page, target: Locator, name: string): Promise<void> => {
  await target.scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log(`${name}: ${(await target.innerText()).slice(0, 300).split(String.fromCharCode(10)).join(' | ')}`);
};

const browser = await chromium.launch();
for (const [kind, options] of [['desktop', { viewport: { width: 1280, height: 800 } }], ['pixel7', devices['Pixel 7']]] as const) {
  const page = await (await browser.newContext(options)).newPage();
  await open(page);

  let view = await search(page, 'Propan-1-ol', 'Propene');
  const folded = view.locator('summary').filter({ hasText: /Not checked for this compound|unchecked route/ });
  await shot(page, folded, `${kind}-fold-closed`);
  await folded.click();
  await shot(page, folded, `${kind}-fold-open`);

  await page.context().close();

  // a fresh visit: the first search stays chosen in the view
  const next = await (await browser.newContext(options)).newPage();
  await open(next);
  view = await search(next, 'Carbon dioxide', 'Methane');
  await shot(next, view.getByText(/in a poor supply of air/).first(), `${kind}-direct-list`);

  await go(next, '#/map/species/spc_water');
  const whole = next.getByRole('button', { name: 'Show the whole record' });
  if (kind === 'pixel7') await whole.tap();
  await shot(next, next.getByText('with ice (screenshot test data)').first(), `${kind}-inspector`);
  await next.context().close();
}
await browser.close();
