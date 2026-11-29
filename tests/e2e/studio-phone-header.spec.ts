/**
 * Step 8.5h C3, STUDIO build: on a phone the header's parts (app mark, title, the STUDIO marker, the exam chip, Search, More) never lie on
 * one another and all stay inside the window, from 360 px wide to 430 px, with "All exams" and with an exam chosen, on a page with a short
 * name and one with a long one. Pixel 7 (412 px) and the same device narrowed. Chromium (the profile is Chromium).
 */
import { devices, type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { loadDemo, openPhoneApp } from './kit';

const { defaultBrowserType: _pixel, ...PIXEL } = devices['Pixel 7'];
test.use(PIXEL);

/** Pairs of header parts whose boxes overlap, and parts outside the window. */
async function problems(page: Page): Promise<string[]> {
  return page.locator('header').first().evaluate((header) => {
    const parts = [...header.querySelectorAll<HTMLElement>('h1, p, [data-edition-marker], button, img, svg')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1 && el.parentElement?.closest('button, [data-edition-marker], h1') === null && el.closest('[aria-hidden="true"] svg') === null;
    });
    const name = (el: HTMLElement): string => el.getAttribute('aria-label') ?? (el.textContent?.trim() || el.tagName);
    const out: string[] = [];
    for (const [i, one] of parts.entries()) {
      const a = one.getBoundingClientRect();
      if (a.left < -0.5 || a.right > window.innerWidth + 0.5) out.push(`${name(one)} outside the window`);
      for (const other of parts.slice(i + 1)) {
        if (one.contains(other) || other.contains(one)) continue;
        const b = other.getBoundingClientRect();
        const wide = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const high = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (wide > 0.5 && high > 0.5) out.push(`${name(one)} overlaps ${name(other)} by ${wide.toFixed(1)} px`);
      }
    }
    // the marker is never cut
    const marker = header.querySelector<HTMLElement>('[data-edition-marker]');
    if (marker === null) out.push('no marker');
    else if (marker.scrollWidth > marker.clientWidth + 1) out.push('the marker is cut');
    return out;
  });
}

test('Studio header: nothing overlaps at 360, 412 and 430 px', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the Pixel 7 profile is Chromium');
  test.setTimeout(300_000);
  await openPhoneApp(page);
  await loadDemo(page);
  const found: string[] = [];
  const look = async (where: string): Promise<void> => {
    for (const width of [360, 412, 430]) {
      await page.setViewportSize({ width, height: 800 });
      found.push(...(await problems(page)).map((p) => `${width}, ${where}: ${p}`));
      await page.screenshot({ path: `screenshots/8.5h/after-c-studio-header-${width}-${where}.png`, clip: { x: 0, y: 0, width, height: 70 } });
    }
  };
  const tabs = page.getByRole('navigation', { name: 'Home' });
  await look('families');
  await tabs.getByRole('button', { name: 'Explore' }).click();
  await page.getByLabel('Show:').selectOption({ label: 'Mechanisms' });
  await look('mechanisms');
  await page.locator('header').getByRole('button', { name: /^Exam:/ }).click();
  await page.getByRole('menuitemradio').nth(1).click();
  await look('exam-chosen');
  expect(found).toEqual([]);
});
