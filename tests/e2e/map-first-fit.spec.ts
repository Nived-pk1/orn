/**
 * Step 9.10: the map is fitted once. The fit is given the room the floating toolbar will take before the toolbar's chunk has arrived, so the
 * drawing does not jump when it does (it moved 38 px at 1280 x 800). One width has the top bars on one row, the other on two. Studio, demo data.
 */
import { expect, test } from './fixtures';
import { viewSettled } from './settled-kit';
import { loadDemo, openApp } from './kit';

const NAV = /^Navigator: \d+ hubs?, \d+ arrows?$/;

for (const [width, height] of [[1280, 800], [1024, 768]] as const) {
  test(`the map takes one view from its first draw at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openApp(page);
    await loadDemo(page);
    await expect(page.getByRole('group', { name: NAV })).toBeVisible({ timeout: 90_000 });
    await viewSettled(page);
    // every transform the drawing's world takes from the reload on
    await page.addInitScript(() => {
      const seen: string[] = [];
      (window as unknown as { views: string[] }).views = seen;
      new MutationObserver((changes) => {
        for (const change of changes) {
          const world = change.target as Element;
          const value = world.getAttribute('transform') ?? '';
          if (world.parentElement?.getAttribute('aria-label')?.startsWith('Navigator:') === true && value.includes('scale') && seen.at(-1) !== value) seen.push(value);
        }
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['transform'] });
    });
    await page.reload();
    await expect(page.getByRole('group', { name: NAV })).toBeVisible({ timeout: 90_000 });
    await expect(page.getByRole('toolbar', { name: 'Canvas tools' })).toBeVisible();
    await viewSettled(page);
    expect(await page.evaluate(() => (window as unknown as { views: string[] }).views)).toHaveLength(1);
  });
}
