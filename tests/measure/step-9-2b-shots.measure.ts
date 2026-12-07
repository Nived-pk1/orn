/**
 * Step 9.2 polish (informal; run alone): the screenshots of the step wording, the heading, the folded routes and the breadcrumb on a LOCAL Study build over the owner's 30 Nov export (never committed with
 * data; the build lives outside the repo). Build and serve it first, then:
 *   npx tsx tests/measure/step-9-2b-shots.measure.ts http://127.0.0.1:4180 screenshots/9.2b [probe]
 */
import { mkdirSync } from 'node:fs';
import { chromium, type Page } from '@playwright/test';

const [base = 'http://127.0.0.1:4180', out = 'screenshots/9.2b'] = process.argv.slice(2);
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

async function precursors(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Precursors' }).first().click();
  const card = page.getByRole('dialog', { name: 'Which exam are you preparing for?' });
  if (await card.waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false)) await card.getByRole('button', { name: 'Just exploring' }).click();
  for (const name of ['Skip', 'Skip tour', 'Not now']) {
    const b = page.getByRole('button', { name, exact: true });
    if (await b.waitFor({ state: 'visible', timeout: 1_500 }).then(() => true, () => false)) await b.click();
  }
  await page.getByRole('heading', { name: 'Make a compound' }).waitFor({ timeout: 60_000 });
}

async function pick(page: Page, label: string, text: string, hitName: string): Promise<void> {
  const view = page.getByRole('region', { name: 'Precursors', exact: true });
  const box = view.getByRole('searchbox', { name: label, exact: true });
  const hit = view.getByRole('button', { name: hitName, exact: true });
  for (let i = 0; i < 20; i += 1) {
    await box.fill('');
    await box.fill(text);
    if (await hit.isVisible({ timeout: 3_000 }).catch(() => false)) break;
  }
  if (!(await hit.isVisible().catch(() => false))) await page.screenshot({ path: `${out}/debug.png` });
  await hit.click({ timeout: 10_000 });
}

async function search(page: Page, target: [string, string], start: [string, string] | null, steps: string | null, shot: string): Promise<void> {
  const view = page.getByRole('region', { name: 'Precursors', exact: true });
  await pick(page, 'Compound to make', target[0], `Choose ${target[1]}`);
  if (start !== null) await pick(page, 'Start from (optional)', start[0], `Start from ${start[1]}`);
  if (steps !== null) await view.getByRole('combobox', { name: 'Up to' }).selectOption(steps);
  await view.getByRole('button', { name: 'Search', exact: true }).click();
  await view.getByRole('region', { name: 'Routes found' }).waitFor({ timeout: 60_000 });
  await page.waitForTimeout(800);
  if (shot === 'koh-alcoholic') await view.getByText('alc. KOH').first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${out}/${shot}.png` });
  console.log(`shot ${shot}: ${await view.getByRole('region', { name: 'Routes found' }).innerText().then((t) => t.slice(0, 600).replace(/\n+/g, ' | '))}`);
}

const browser = await chromium.launch();
const shots: { name: string; target: [string, string]; start: [string, string] | null }[] = [
  { name: 'wording-and-heading', target: ['propan-1-ol', 'Propan-1-ol'], start: ['propene', 'Propene'] },
  { name: 'folded-from-bromide', target: ['propene', 'Propene'], start: ['1-bromopropane', '1-Bromopropane'] },
  { name: 'folded-no-start', target: ['propene', 'Propene'], start: null },
];
for (const one of shots) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 1400 } })).newPage();
  await open(page);
  await precursors(page);
  await search(page, one.target, one.start, '1', one.name);
  const found = page.getByRole('region', { name: 'Precursors', exact: true }).getByRole('region', { name: 'Routes found' });
  await found.screenshot({ path: `${out}/${one.name}-routes.png` });
  console.log((await found.innerText()).split(String.fromCharCode(10)).join(' | '));
  await page.context().close();
}
const page = await (await browser.newContext({ viewport: { width: 1360, height: 900 } })).newPage();
await open(page);
await precursors(page);
const modes = page.getByRole('navigation', { name: 'Modes' });
await modes.getByRole('button', { name: 'Reagents' }).click();
const view = page.getByRole('region', { name: 'Reagents', exact: true });
const openReagent = async (name: string): Promise<void> => {
  const all = view.getByRole('button', { name: 'All reagents' });
  if (await all.isVisible({ timeout: 1_500 }).catch(() => false)) await all.click();
  await view.getByLabel('Find by name').fill(name);
  await view.getByRole('list', { name: 'Reagents' }).locator('[data-reagent-id]').first().getByRole('button').first().click();
  await page.waitForTimeout(1500);
};
await openReagent('Potassium cyanide');
const made = view.getByRole('button', { name: 'Potassium cyanide' }).or(view.getByRole('link', { name: 'Potassium cyanide' })).first();
if (await made.isVisible({ timeout: 2_000 }).catch(() => false)) await made.click();
await openReagent('Sulfuric acid');
await page.screenshot({ path: `${out}/breadcrumb.png` });
console.log(`crumb: ${await page.getByRole('navigation', { name: 'Breadcrumb' }).innerText()}`);
await browser.close();
