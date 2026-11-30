/**
 * Step 8.6 P0: an owner picture is big enough to read. A tall 47 x 95 SVG stands in for ethanol on a desktop card at least 160 px tall;
 * a wide PNG on a Pixel 7 card is made smaller only to fit, nothing clipped. Screenshots: screenshots/8.6/p0-*.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { devices, type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { leaveChapters, openPhoneApp, type UploadFile } from './kit';
import { answerExamCard } from './exam-kit';
import { makePng } from './png-kit';
import { importAwkward } from './size-rule-kit';

const TALL = `<svg xmlns="http://www.w3.org/2000/svg" width="47" height="95" viewBox="0 0 47 95"><path d="M23 14V82M8 30H39M8 48H39M8 66H39" stroke="#000" stroke-width="1.5" fill="none"/><text x="13" y="11" font-size="9" font-family="sans-serif">CHO</text><text x="11" y="93" font-size="8" font-family="sans-serif">TEST</text></svg>`;
const ALT = 'Structure of Ethanol. Owner’s picture';

/** The demo with one picture chosen as ethanol's drawing, its bytes in the file. */
function demoWith(bytes: Buffer, mediaType: string, width: number, height: number): UploadFile {
  const doc = JSON.parse(readFileSync(resolve(process.cwd(), 'data/seed/demo.orn.json'), 'utf8')) as { records: { asset: unknown[] }; embeddedAssets?: unknown[] };
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  doc.records.asset.push({ id: 'ast_own-test', kind: 'asset', mediaType, byteSize: bytes.length, sha256, width, height, altText: 'Own picture', assetRole: 'structure_image', attachedTo: [{ ref: { kind: 'species', id: 'spc_ethanol' }, asDrawing: true }], tags: [], citations: [], provenance: { origin: 'user', createdAt: '2026-11-29T10:00:00.000Z', updatedAt: '2026-11-29T10:00:00.000Z' }, review: { lifecycle: 'draft', status: 'unreviewed', reasons: [] } });
  doc.embeddedAssets = [...(doc.embeddedAssets ?? []), { assetId: 'ast_own-test', base64: bytes.toString('base64') }];
  return { name: 'own-picture.orn.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)) };
}

/** The shown size of the first visible owner picture on a card, and whether any ancestor cuts it. */
async function shownPicture(page: Page): Promise<{ width: number; height: number; clipped: boolean }> {
  const image = page.locator(`article figure img[alt="${ALT}"]`).filter({ visible: true }).first();
  await expect(image).toBeVisible({ timeout: 60_000 });
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
  await page.waitForTimeout(500); // the measured width settles
  return image.evaluate((el: HTMLImageElement) => {
    const r = el.getBoundingClientRect();
    let clipped = r.right > window.innerWidth + 1 || r.left < -1;
    for (let up = el.parentElement; up !== null && up.tagName !== 'ARTICLE'; up = up.parentElement) {
      const style = getComputedStyle(up);
      if (!/auto|scroll|hidden|clip/.test(`${style.overflowX} ${style.overflowY}`)) continue;
      const box = up.getBoundingClientRect();
      if (r.right > box.right + 1 || r.left < box.left - 1 || r.bottom > box.bottom + 1 || r.top < box.top - 1) clipped = true;
    }
    // nor does it stick out of its own box
    const own = (el.parentElement as HTMLElement).getBoundingClientRect();
    if (r.left < own.left - 0.5 || r.right > own.right + 0.5) clipped = true;
    return { width: Math.round(r.width), height: Math.round(r.height), clipped };
  });
}

const shot = (name: string): string => resolve(process.cwd(), 'screenshots/8.6', `p0-${name}.png`);

test('desktop card: a tall 47 x 95 picture is at least 160 px tall, with its proportions', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await expect(page.getByText('Starting up', { exact: true })).toHaveCount(0);
  await importAwkward(page, demoWith(Buffer.from(TALL), 'image/svg+xml', 47, 95));
  await answerExamCard(page);
  await page.getByRole('navigation', { name: 'Modes' }).getByRole('button', { name: /^Reactions/ }).click();
  const size = await shownPicture(page);
  expect(size.height, `shown ${size.width} x ${size.height}`).toBeGreaterThanOrEqual(160);
  expect(Math.abs(size.width / size.height - 47 / 95)).toBeLessThan(0.02);
  expect(size.clipped).toBe(false);
  await page.locator(`article figure img[alt="${ALT}"]`).filter({ visible: true }).first().locator('xpath=ancestor::article[1]').screenshot({ path: shot('card-desktop') });
});

const { defaultBrowserType: _pixel, ...PIXEL } = devices['Pixel 7'];

test.describe('phone: Pixel 7', () => {
  test.use(PIXEL);
  test('a wide PNG picture is scaled to fit, nothing clipped', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'the Pixel 7 profile is Chromium');
    test.setTimeout(300_000);
    await openPhoneApp(page);
    await importAwkward(page, demoWith(makePng(900, 200), 'image/png', 900, 200));
    await leaveChapters(page);
    await page.getByRole('navigation', { name: 'Home' }).getByRole('button', { name: 'Explore' }).click();
    const size = await shownPicture(page);
    expect(size.clipped, `shown ${size.width} x ${size.height}`).toBe(false);
    expect(Math.abs(size.width / size.height - 4.5)).toBeLessThan(0.15);
    expect(size.width).toBeGreaterThan(200); // as wide as the card allows
    await page.screenshot({ path: shot('card-pixel7') });
    await page.getByRole('button', { name: 'Card menu' }).filter({ visible: true }).first().click();
    await expect(page.getByRole('menuitem', { name: 'Export picture' })).toBeVisible();
    await page.screenshot({ path: shot('card-menu-pixel7'), animations: 'disabled' });
  });
});
