/**
 * The full equation of a card holds the WHOLE condition group (step 7.2b A5), the STUDIO production build, every engine. The demo's
 * "Propene + HBr" is changed in a copy imported as the visitor's own data: its minor outcome now makes Ethanol, so the reaction has a card in
 * two family sections. Each card's scheme shows only its section's product, but "Show full equation" on EACH card holds propene and both
 * products. Axe; zero CSP violations. Screenshot: full-equation-all-products-1280x800.png.
 */
import { expect, test } from './fixtures';
import { axeProblems, expectClean, watch } from './kit';
import { cardOf } from './outcome-kit';
import { shotsDir } from './editor-kit';
import { changedDemo, importOwn, recordsOf } from './own-data-kit';

test('"Show full equation" shows every product of the group on each of the two cards', async ({ page }) => {
  test.setTimeout(300_000);
  const seen = await watch(page);
  const file = changedDemo((records) => {
    const reaction = recordsOf<{ name: string; outcomes: { id: string; products: { ref: { kind: string; id: string } }[] }[] }>(records, 'reaction').find((one) => one.name === 'Propene + HBr');
    const minor = reaction?.outcomes.find((one) => one.id === 'out_propene-hbr-2');
    if (minor?.products[0] === undefined) throw new Error('the demo has no Propene + HBr minor outcome');
    minor.products[0].ref = { kind: 'species', id: 'spc_ethanol' };
  });
  await importOwn(page, file);
  await page.locator('svg [data-node-id="cls_alkenes"]').dblclick();
  await expect(page.getByRole('region', { name: /^Family page: Alkenes/ })).toBeVisible();
  const toasts = page.getByRole('status', { name: 'Notifications' }).getByRole('button', { name: 'Dismiss' });
  for (let left = await toasts.count(); left > 0; left = await toasts.count()) await toasts.first().click();
  const cards = cardOf(page, /^Propene \+ HBr$/);
  // The two cards stand in two sections of a virtual list, so they are not certainly mounted together: walk down the list, wait for the redraw
  // after each step, and check each card (known by its outcome) where it is first seen.
  const list = page.locator('[data-virtual-list]').first();
  const seenCards = new Set<string>();
  for (let step = 0; step < 40 && seenCards.size < 2; step += 1) {
    for (const card of await cards.all()) {
      const outcome = await card.locator('[data-outcome-id]').first().getAttribute('data-outcome-id');
      if (outcome === null || seenCards.has(outcome)) continue;
      seenCards.add(outcome);
      await card.scrollIntoViewIfNeeded();
      // the scheme: one product only (the section's)
      expect(await card.locator('[data-outcome-id] [data-substance-id]').count()).toBe(1);
      await card.getByText('Show full equation').click();
      const scheme = card.locator('details[data-equation-panel]').getByRole('group', { name: 'Full equation' });
      await expect(scheme).toBeVisible();
      await expect(scheme.getByRole('group', { name: '2-Bromopropane', exact: true })).toHaveCount(1);
      await expect(scheme.getByRole('group', { name: 'Ethanol', exact: true })).toHaveCount(1);
      await expect(scheme.getByRole('group', { name: 'Propene', exact: true })).toHaveCount(1);
      break; // opening a card moves what follows: read the list again
    }
    await list.evaluate(
      (element) =>
        new Promise<void>((done) => {
          element.scrollBy(0, 200);
          requestAnimationFrame(() => requestAnimationFrame(() => done()));
        }),
    );
  }
  expect(seenCards.size).toBe(2);
  expect(await axeProblems(page)).toEqual([]);
  await page.screenshot({ path: `${shotsDir()}/full-equation-all-products-1280x800.png` });
  await expectClean(seen);
});
