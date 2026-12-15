/**
 * STUDY edition, step 9.8 and the 15 Dec switch (split out of study-edition.spec.ts, which is at the 400-line limit): Check and compare is hidden while it
 * is under review, and Diagnostics (reached from Settings) has the Quarantine tab only, with no Restore or Remove.
 */
import { expect, test } from './fixtures';
import { axeProblems, expectClean, watch } from './kit';
import { importOwnData, openStudy, STUDY } from './study-kit';

test.use({ baseURL: STUDY });

test.describe('Study: hidden page and the Diagnostics door', () => {
  test('Check and compare is hidden; Diagnostics has the Quarantine tab only', async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    const seen = await watch(page, STUDY);
    await openStudy(page);
    await importOwnData(page);
    const modes = page.getByRole('navigation', { name: 'Modes' });
    await expect(modes.getByRole('button', { name: 'Check and compare' })).toHaveCount(0);
    await expect(modes.getByRole('button', { name: 'Diagnostics' })).toHaveCount(0); // reached from Settings, not the rail
    await modes.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: 'Open Diagnostics' }).click();
    await expect(page.getByRole('heading', { name: 'Diagnostics', level: 1 })).toBeVisible();
    await expect(page.getByRole('tab')).toHaveText(['Quarantine']);
    await expect(page.getByRole('button', { name: /^Restore/ })).toHaveCount(0);
    expect(await axeProblems(page)).toEqual([]);
    await expectClean(seen);
  });
});
