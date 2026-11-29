/**
 * Step 8.5h B4, STUDIO production build: the owner uploads a test SVG and then a PNG to a species and chooses "Use as the drawing". The
 * picture stands in on a reaction card and in the full equation (light and dark), the inspector shows it first with the computer drawing
 * folded, the Review page says which drawing was replaced, an export carries the choice, and "Use the computer drawing" brings the computer
 * drawing back. On a Pixel 7 the same picture shows on the card. The test pictures are made here (never copied from a book or the web).
 * Screenshots: screenshots/8.5h/after-c-owner-*.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { devices, type Locator, type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { axeProblems, expectClean, leaveChapters, openPhoneApp, watch, type UploadFile } from './kit';
import { answerExamCard } from './exam-kit';
import { editorDialog, openDemo, pane, showRecord } from './editor-kit';
import { makePng } from './png-kit';
import { importAwkward } from './size-rule-kit';

test.use({ actionTimeout: 60_000 });
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="160" viewBox="0 0 120 160"><path d="M60 24V144M20 50H100M20 85H100M20 120H100" stroke="#000" stroke-width="3" fill="none"/><text x="45" y="18" font-size="16" font-family="sans-serif">CHO</text><text x="38" y="158" font-size="14" font-family="sans-serif">TEST</text></svg>`;
const svgFile: UploadFile = { name: 'ethanol-own.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(SVG) };
const pngFile: UploadFile = { name: 'ethanol-own.png', mimeType: 'image/png', buffer: makePng(96, 64) };
const ALT = 'Ethanol as the owner draws it';
const shot = (name: string): string => resolve(process.cwd(), 'screenshots/8.5h', `after-c-owner-${name}.png`);

async function addPicture(page: Page, editor: Locator, file: UploadFile, alt: string): Promise<void> {
  await editor.getByRole('button', { name: 'Add picture', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Add picture' });
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), dialog.getByLabel('Picture file').click()]);
  await chooser.setFiles(file);
  await expect(dialog.getByRole('img', { name: 'Preview of the chosen picture' })).toBeVisible();
  await dialog.getByLabel('Alt text (required)').fill(alt);
  await dialog.getByRole('button', { name: 'Add picture', exact: true }).click();
  await expect(dialog).toBeHidden({ timeout: 60_000 });
}

async function openEthanol(page: Page): Promise<Locator> {
  await showRecord(page, 's', 'ethanol', 'spc_ethanol');
  await pane(page).getByRole('button', { name: 'Edit', exact: true }).click();
  const editor = editorDialog(page, 'Ethanol');
  await expect(editor).toBeVisible();
  return editor;
}
const close = async (editor: Locator): Promise<void> => {
  await editor.getByRole('button', { name: 'Close (keeps the draft)', exact: true }).click();
  await expect(editor).toBeHidden();
};

const owners = (root: Locator | Page): Locator => root.locator('img[alt="Structure of Ethanol. Owner’s picture"]').filter({ visible: true });

/** The picture really decoded and is shown with its own proportions (nothing of it cut away or squashed). */
async function shown(image: Locator, ratio: number): Promise<void> {
  await image.scrollIntoViewIfNeeded();
  await expect(image).toBeVisible({ timeout: 60_000 });
  await expect(image).toHaveAttribute('src', /^blob:/);
  await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
  const box = await image.evaluate((el: HTMLImageElement) => ({ w: el.offsetWidth, h: el.offsetHeight }));
  expect(Math.abs(box.w / box.h - ratio), `shown ${box.w} x ${box.h}`).toBeLessThan(0.06);
}

/** The card of the Reactions list that SHOWS ethanol with the given alt text (a folded example's card is not the one). */
async function cardWith(page: Page, alt: string): Promise<Locator> {
  await page.getByRole('navigation', { name: 'Modes' }).getByRole('button', { name: /^Reactions/ }).click();
  const view = page.getByRole('region', { name: 'Reactions', exact: true });
  await expect(view).toBeVisible();
  const image = view.locator(`figure[data-substance-id="spc_ethanol"] img[alt="${alt}"]`).filter({ visible: true }).first();
  await expect(image).toBeVisible({ timeout: 60_000 });
  const card = image.locator('xpath=ancestor::article[1]');
  await card.scrollIntoViewIfNeeded();
  return card;
}

test('upload, use as the drawing, see it on a card and in the equation, light and dark, and turn it off', async ({ page }) => {
  test.setTimeout(480_000);
  const seen = await watch(page);
  await openDemo(page);

  const editor = await openEthanol(page);
  await addPicture(page, editor, svgFile, ALT);
  await expect(editor.getByText(/Mechanism steps keep the computer drawing/)).toBeVisible();
  await editor.getByRole('button', { name: 'Use picture 1 as the drawing' }).click();
  await expect(editor.getByText('Used as the drawing', { exact: true })).toBeVisible();
  await editor.getByText('Used as the drawing', { exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: shot('studio-button') });
  expect(await axeProblems(page, 10), 'axe: the editor').toEqual([]);
  await close(editor);

  // the inspector: the picture first, the computer drawing folded under it
  const own = pane(page).locator('[data-owner-drawing]').first();
  await expect(own.getByRole('img', { name: ALT })).toBeVisible({ timeout: 60_000 });
  await expect(own.getByText('Owner’s picture')).toBeVisible();
  await expect(own.getByRole('img', { name: 'Structure of Ethanol' })).toBeHidden();
  await own.getByText('Computer drawing').click();
  await expect(own.getByRole('img', { name: 'Structure of Ethanol' })).toBeVisible({ timeout: 60_000 });
  await own.scrollIntoViewIfNeeded();
  await page.screenshot({ path: shot('inspector-light') });
  expect(await axeProblems(page), 'axe: the inspector').toEqual([]);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForTimeout(600); // the colour transition, before the picture is taken
  await page.screenshot({ path: shot('inspector-dark') });
  await page.emulateMedia({ colorScheme: 'light' });

  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const card = await cardWith(page, 'Structure of Ethanol. Owner’s picture');
    await shown(owners(card).first(), 120 / 160);
    await expect(card.getByText('Owner’s picture').first()).toBeVisible();
    await card.screenshot({ path: shot(`card-${scheme}`) });
    const equation = card.getByRole('group', { name: 'Full equation' });
    if (!(await equation.isVisible())) await card.getByText('Show full equation').click();
    await shown(owners(equation).first(), 120 / 160);
    await equation.screenshot({ path: shot(`equation-${scheme}`) });
  }
  await page.emulateMedia({ colorScheme: 'light' });

  // never silent: the Review page says which drawing was replaced
  await page.getByRole('navigation', { name: 'Modes' }).getByRole('button', { name: /^Review/ }).click();
  await page.getByRole('region', { name: 'Review', exact: true }).getByRole('combobox', { name: 'Origin' }).selectOption('user'); // the list is long and virtual
  await expect(page.getByText(/drawing replaced by the owner’s picture: Ethanol/).first()).toBeVisible({ timeout: 60_000 });

  // a PNG takes over
  const again = await openEthanol(page);
  await addPicture(page, again, pngFile, `${ALT} (photo)`);
  await again.getByRole('button', { name: 'Use picture 2 as the drawing' }).click();
  await expect(again.getByText('Used as the drawing', { exact: true })).toHaveCount(1);
  await close(again);
  await shown(owners(await cardWith(page, 'Structure of Ethanol. Owner’s picture')).first(), 96 / 64);

  // turned off: the computer drawing is back
  const off = await openEthanol(page);
  await off.getByRole('button', { name: 'Use the computer drawing instead of picture 2' }).click();
  await expect(off.getByText('Used as the drawing', { exact: true })).toHaveCount(0);
  await close(off);
  await cardWith(page, 'Structure of Ethanol');
  await expect(owners(page)).toHaveCount(0);
  await expect(pane(page).locator('[data-owner-drawing]')).toHaveCount(0);
  await expectClean(seen);
});

/** The demo with one picture already chosen as ethanol's drawing, its bytes in the file (what an export of such data holds). */
function demoWithDrawing(): UploadFile {
  const doc = JSON.parse(readFileSync(resolve(process.cwd(), 'data/seed/demo.orn.json'), 'utf8')) as { records: { asset: unknown[] }; embeddedAssets?: unknown[] };
  const bytes = Buffer.from(SVG);
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  doc.records.asset.push({ id: 'ast_own-test', kind: 'asset', mediaType: 'image/svg+xml', byteSize: bytes.length, sha256, width: 120, height: 160, altText: ALT, assetRole: 'structure_image', attachedTo: [{ ref: { kind: 'species', id: 'spc_ethanol' }, asDrawing: true }], tags: [], citations: [], provenance: { origin: 'user', createdAt: '2026-11-29T10:00:00.000Z', updatedAt: '2026-11-29T10:00:00.000Z' }, review: { lifecycle: 'draft', status: 'unreviewed', reasons: [] } });
  doc.embeddedAssets = [...(doc.embeddedAssets ?? []), { assetId: 'ast_own-test', base64: bytes.toString('base64') }];
  return { name: 'with-owner-drawing.orn.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)) };
}

const { defaultBrowserType: _pixel, ...PIXEL } = devices['Pixel 7'];

test.describe('phone: Pixel 7', () => {
  test.use(PIXEL);
  test('a file with an owner drawing shows it on the card, marked, on a phone', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'the Pixel 7 profile is Chromium');
    test.setTimeout(300_000);
    await openPhoneApp(page);
    await importAwkward(page, demoWithDrawing());
    await leaveChapters(page);
    await page.getByRole('navigation', { name: 'Home' }).getByRole('button', { name: 'Explore' }).click();
    const image = owners(page).first();
    await shown(image, 120 / 160);
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.screenshot({ path: shot(`pixel7-card-${scheme}`) });
    }
  });
});

const STUDY = process.env.ORN_BASE_URL?.replace(/\/+$/, '') ?? 'http://127.0.0.1:4174';

test.describe('Study edition', () => {
  test.use({ baseURL: STUDY });
  test('own data with an owner drawing shows it, with no control to change it', async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.getByText('Starting up', { exact: true })).toHaveCount(0);
    await importAwkward(page, demoWithDrawing());
    await answerExamCard(page);
    await shown(owners(await cardWith(page, 'Structure of Ethanol. Owner’s picture')).first(), 120 / 160);
    await expect(page.getByRole('button', { name: /as the drawing|computer drawing/ })).toHaveCount(0);
  });
});
