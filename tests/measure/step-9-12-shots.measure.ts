/**
 * Step 9.12 (informal; run alone): the time of "Show all" for four families, and the screenshots of Alcohols before and after it, on a LOCAL
 * Study build over the owner's export (never committed with data; the build lives outside the repo). Build and serve it first, then:
 *   npx tsx tests/measure/step-9-12-shots.measure.ts http://127.0.0.1:4180 ../shots-9-12
 * The Pixel 7 runs are timed with the CPU slowed 4 times, as a stand-in for a real phone.
 */
import { mkdirSync } from 'node:fs';
import { chromium, devices, type Page } from '@playwright/test';

const [base = 'http://127.0.0.1:4180', out = '../shots-9-12'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

const FAMILIES = ['Alcohols', 'Haloalkanes', 'Ketones', 'Amines'];
const view = (page: Page) => page.getByRole('region', { name: 'Precursors', exact: true });
const found = (page: Page) => view(page).getByRole('region', { name: 'Routes found' });

async function open(page: Page, phone: boolean): Promise<void> {
  await page.goto(base);
  await page.getByRole('heading', { level: 1, name: 'Organic Reaction Navigator' }).waitFor({ timeout: 120_000 });
  await page.getByText('Starting up', { exact: true }).waitFor({ state: 'detached', timeout: 120_000 });
  await page.getByRole('button', { name: 'Load the study dataset' }).click();
  const card = page.getByRole('dialog', { name: 'Which exam are you preparing for?' });
  if (await card.waitFor({ state: 'visible', timeout: 120_000 }).then(() => true, () => false)) await card.getByRole('button', { name: 'Just exploring' }).click();
  for (const name of ['Skip', 'Skip tour', 'Not now']) {
    const button = page.getByRole('button', { name, exact: true });
    if (await button.waitFor({ state: 'visible', timeout: 1_500 }).then(() => true, () => false)) await button.click();
  }
  if (phone) {
    await page.getByRole('navigation', { name: 'Home' }).getByRole('button', { name: 'Explore' }).click();
    await page.getByRole('combobox', { name: 'Show:' }).selectOption({ label: 'Precursors' });
  } else await page.getByRole('navigation', { name: 'Modes' }).getByRole('button', { name: 'Precursors' }).click();
  await page.getByRole('heading', { name: 'Make a compound' }).waitFor({ timeout: 60_000 });
}

/** The click on "Show all" until two frames later, measured in the page, and the longest task in between. */
const timeShowAll = (page: Page) =>
  found(page)
    .getByRole('button', { name: /^Show (all|\d)/ })
    .evaluate(async (button) => {
      let longest = 0;
      const observer = new PerformanceObserver((list) => list.getEntries().forEach((entry) => (longest = Math.max(longest, entry.duration))));
      observer.observe({ entryTypes: ['longtask'] });
      const height = Math.round(button.getBoundingClientRect().height);
      const label = button.textContent;
      const started = performance.now();
      (button as HTMLButtonElement).click();
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const ms = Math.round(performance.now() - started);
      await new Promise((resolve) => setTimeout(resolve, 100));
      observer.disconnect();
      return { ms, longest: Math.round(longest), height, label, routes: document.querySelectorAll('li[data-route]').length, focused: document.activeElement?.textContent };
    });

const shoot = async (page: Page, path: string, at: 'result' | 'focus'): Promise<void> => {
  if (at === 'result') await found(page).evaluate((section) => section.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(1_500);
  await page.screenshot({ path });
};

const browser = await chromium.launch();
for (const [device, options] of [['1280x800', { viewport: { width: 1280, height: 800 } }], ['pixel7', devices['Pixel 7']]] as const) {
  const phone = device === 'pixel7';
  const page = await (await browser.newContext(options)).newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await open(page, phone);
  if (phone) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 4 });
  for (const family of FAMILIES) {
    for (const steps of ['1', '5']) {
      const change = view(page).getByRole('button', { name: 'Change' });
      if (await change.isVisible()) await change.click();
      await view(page).getByRole('searchbox', { name: 'Compound to make' }).fill(family);
      await view(page).getByRole('button', { name: `Choose ${family}`, exact: true }).click();
      await view(page).getByRole('combobox', { name: 'Up to' }).selectOption(steps);
      await view(page).getByRole('button', { name: 'Search', exact: true }).click();
      await found(page).locator('li[data-route]').first().waitFor({ state: 'attached', timeout: 60_000 });
      const line = await found(page).locator('p').first().textContent();
      const direct = (await view(page).getByRole('heading', { name: /^From .+reaction/ }).allTextContents()).length;
      const shots = family === 'Alcohols';
      if (shots) await shoot(page, `${out}/alcohols-${steps}step-before-${device}.png`, 'result');
      const button = found(page).getByRole('button', { name: /^Show (all|\d)/ });
      if (shots && (await button.count()) > 0) {
        await button.scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${out}/alcohols-${steps}step-before-button-${device}.png` });
      }
      if (family === 'Haloalkanes' && steps === '1') {
        await view(page).getByRole('heading', { name: 'Made directly from' }).evaluate((heading) => heading.scrollIntoView({ block: 'start' }));
        await page.screenshot({ path: `${out}/haloalkanes-made-directly-${device}.png` });
      }
      if ((await found(page).getByRole('button', { name: /^Show (all|\d)/ }).count()) === 0) {
        console.log(device, family, `${steps} step(s):`, line, '(no button)');
        continue;
      }
      const timed = await timeShowAll(page);
      console.log(device, family, `${steps} step(s): "${line}" -> ${JSON.stringify(timed)}; ${direct} "From" blocks`);
      if (shots) {
        await shoot(page, `${out}/alcohols-${steps}step-after-focus-${device}.png`, 'focus');
        await shoot(page, `${out}/alcohols-${steps}step-after-top-${device}.png`, 'result');
      }
    }
  }
  console.log(device, 'page errors:', errors.length, errors.slice(0, 3).join(' | '));
  await page.context().close();
}
await browser.close();
