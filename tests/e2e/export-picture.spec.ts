/**
 * Step 8.6 A2, STUDIO production build, all three engines, the app in DARK mode: "Export picture" of a card (SVG and PNG), of a family
 * page and of the map (this view and the whole map). The file is light, holds its drawings, has no script and no outside reference; the
 * PNG is 2 x the SVG; a family with too many cards says so. The exported files are kept as screenshots/8.6/export-*.
 */
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { expectClean, watch, type UploadFile } from './kit';
import { openDemo } from './editor-kit';
import { importAwkward } from './size-rule-kit';

const SHOTS = resolve(process.cwd(), 'screenshots/8.6');
const CARD = 'Acid-catalysed hydration of ethene';

test.use({ colorScheme: 'dark', actionTimeout: 60_000 });

const dialogOf = (page: Page): Locator => page.getByRole('dialog', { name: 'Export picture' });

interface File {
  readonly name: string;
  readonly bytes: Buffer;
}

/** Presses Download and takes the file; it is also kept for the review. */
async function download(page: Page, keep?: string): Promise<File> {
  const button = dialogOf(page).getByRole('button', { name: 'Download', exact: true });
  await expect(button).not.toHaveAttribute('aria-disabled', 'true', { timeout: 60_000 });
  const [got] = await Promise.all([page.waitForEvent('download', { timeout: 90_000 }), button.click()]);
  const path = await got.path();
  if (keep !== undefined) {
    mkdirSync(SHOTS, { recursive: true });
    copyFileSync(path, resolve(SHOTS, `export-${keep}`));
  }
  await expect(dialogOf(page)).toBeHidden();
  return { name: got.suggestedFilename(), bytes: readFileSync(path) };
}

const sizeOfSvg = (svg: string): { width: number; height: number } => {
  const found = /^<svg [^>]*?width="(\d+)" height="(\d+)"/.exec(svg);
  expect(found, svg.slice(0, 200)).not.toBeNull();
  return { width: Number(found?.[1]), height: Number(found?.[2]) };
};
const sizeOfPng = (png: Buffer): { width: number; height: number } => {
  expect(png.subarray(1, 4).toString()).toBe('PNG');
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
};

/** What every exported SVG must be: one file, light paper, no script, nothing from outside. */
function checkSvg(file: File): string {
  const svg = file.bytes.toString('utf8');
  expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
  expect(svg).not.toMatch(/<script|foreignObject|\son[a-z]+=|\sclass=|\sstyle=/);
  for (const match of svg.matchAll(/(?:href|src)="([^"]*)"/g)) expect(match[1]?.startsWith('data:') || match[1]?.startsWith('#'), match[1]?.slice(0, 80)).toBe(true);
  for (const match of svg.matchAll(/url\(([^)]*)\)/g)) expect(/^("|&quot;)?(data:|#)/.test(match[1] ?? ''), match[1]?.slice(0, 80)).toBe(true);
  const paper = /<rect width="\d+" height="\d+" fill="rgb\((\d+), (\d+), (\d+)\)"/.exec(svg);
  expect(paper, 'the paper').not.toBeNull();
  for (const channel of paper?.slice(1) ?? []) expect(Number(channel)).toBeGreaterThan(230);
  return svg;
}

/** In the browser: the corner pixel of a PNG and the number of dark pixels inside a rectangle of it. */
async function pixels(page: Page, png: Buffer, box: { x: number; y: number; width: number; height: number }): Promise<{ corner: number[]; dark: number }> {
  return page.evaluate(
    async ({ data, box: at }) => {
      const image = new Image();
      image.src = data;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d') as CanvasRenderingContext2D;
      context.drawImage(image, 0, 0);
      const corner = [...context.getImageData(2, 2, 1, 1).data];
      const part = context.getImageData(Math.floor(at.x), Math.floor(at.y), Math.ceil(at.width), Math.ceil(at.height)).data;
      let dark = 0;
      for (let i = 0; i < part.length; i += 4) if ((part[i] as number) + (part[i + 1] as number) + (part[i + 2] as number) < 300 && (part[i + 3] as number) > 200) dark += 1;
      return { corner, dark };
    },
    { data: `data:image/png;base64,${png.toString('base64')}`, box },
  );
}

/** The places of the drawings in the SVG, in PNG pixels. */
const drawingBoxes = (svg: string): { x: number; y: number; width: number; height: number }[] =>
  [...svg.matchAll(/<image x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)].map((m) => ({ x: 2 * Number(m[1]), y: 2 * Number(m[2]), width: 2 * Number(m[3]), height: 2 * Number(m[4]) }));

async function openCard(page: Page): Promise<Locator> {
  await page.getByRole('navigation', { name: 'Modes' }).getByRole('button', { name: /^Reactions/ }).click();
  const card = page.getByRole('region', { name: 'Reactions', exact: true }).locator('article').filter({ hasText: CARD }).first();
  await expect(card.locator('img').first()).toBeVisible({ timeout: 60_000 });
  return card;
}

async function exportFromCard(page: Page, card: Locator): Promise<void> {
  await card.getByRole('button', { name: 'Card menu' }).first().click();
  await page.getByRole('menuitem', { name: 'Export picture' }).click();
  await expect(dialogOf(page)).toBeVisible({ timeout: 60_000 });
}

test('a reaction card from dark mode: SVG and PNG, light, drawings inside, PNG at 2 x', async ({ page }) => {
  test.setTimeout(300_000);
  const seen = await watch(page);
  await openDemo(page);
  const card = await openCard(page);

  await exportFromCard(page, card);
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: resolve(SHOTS, 'dialog-card-dark.png') });
  const file = await download(page, 'card.svg');
  expect(file.name).toBe(`${CARD} - ORN.svg`);
  const svg = checkSvg(file);
  expect(svg.match(/href="data:image\/svg\+xml/g)?.length ?? 0, 'both drawings are inside').toBeGreaterThanOrEqual(2);
  for (const word of ['Acid-catalysed', 'Ethene', 'Ethanol', 'major', 'reviewed', '573']) expect(svg, word).toContain(word);
  expect(svg).not.toMatch(/Show full equation|Card menu/);
  expect(svg).toContain('data:font/woff2;base64,');

  await exportFromCard(page, card);
  await dialogOf(page).getByRole('radio', { name: 'PNG (2 x)' }).check();
  const png = await download(page, 'card.png');
  expect(png.name).toBe(`${CARD} - ORN.png`);
  const size = sizeOfSvg(svg);
  expect(sizeOfPng(png.bytes)).toEqual({ width: 2 * size.width, height: 2 * size.height });
  const boxes = drawingBoxes(svg);
  expect(boxes.length).toBeGreaterThanOrEqual(2);
  for (const box of boxes) {
    const seenPixels = await pixels(page, png.bytes, box);
    expect(seenPixels.corner.slice(0, 3).every((c) => c > 230), `paper ${seenPixels.corner}`).toBe(true);
    expect(seenPixels.dark, 'the drawing is painted in the PNG').toBeGreaterThan(20);
  }

  // the SVG opened by itself
  const tab = await page.context().newPage();
  await tab.setViewportSize(size);
  await tab.setContent(`<body style="margin:0"><img src="data:image/svg+xml;base64,${file.bytes.toString('base64')}">`);
  await tab.locator('img').screenshot({ path: resolve(SHOTS, 'card-svg-opened.png') });
  await tab.close();
  await expectClean(seen);
});

// step 8.7b F: the card snapshot, as the map's: what the screen's card says, the picture says, with as many drawings
test('the exported card holds every text run of the card on screen, and as many drawings', async ({ page }) => {
  test.setTimeout(300_000);
  const seen = await watch(page);
  await openDemo(page);
  const card = await openCard(page);
  await expect.poll(() => card.locator('img').evaluateAll((all) => all.every((img) => (img as HTMLImageElement).naturalWidth > 0))).toBe(true);
  // title, names, conditions, selectivity words and status words: every run of words but the card's controls (menus, chips, the folded
  // equation) and what is for screen readers only
  const screen = await card.evaluate((root) => {
    const runs: string[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      const element = node.parentElement as HTMLElement;
      const words = (node.textContent ?? '').trim();
      const control = element.closest('button, summary, details, [role="menu"], [data-export="skip"], [data-print-hide]');
      const box = element.getBoundingClientRect();
      if (words === '' || (control !== null && element.closest('h2, h3, h4, h5') === null) || box.width <= 1 || box.height <= 1 || getComputedStyle(element).visibility === 'hidden') continue;
      runs.push(words);
    }
    return { runs, drawings: root.querySelectorAll('img').length };
  });
  expect(screen.runs.length).toBeGreaterThan(4);
  await exportFromCard(page, card);
  const svg = checkSvg(await download(page));
  const said = [...svg.matchAll(/<(?:text|tspan)[^>]*>([^<]*)/g)].map((m) => m[1]).join('').replace(/s+/g, '').replace(/&amp;/g, '&');
  const lost = screen.runs.filter((run) => !said.toLowerCase().includes(run.replace(/s+/g, '').toLowerCase()));
  expect(lost, `on screen but not in the picture (it says: ${said})`).toEqual([]);
  expect(svg.match(/<image /g)?.length, 'as many drawings').toBe(screen.drawings);
  await expectClean(seen);
});

test('a family page and the map (this view, whole map) from dark mode', async ({ page }) => {
  test.setTimeout(300_000);
  const seen = await watch(page);
  await openDemo(page);

  const more = page.getByRole('toolbar', { name: 'Canvas tools' }).getByRole('button', { name: 'More' });
  const exportMap = async (): Promise<void> => {
    await more.click();
    await page.getByRole('menuitem', { name: 'Export picture' }).click();
    await expect(dialogOf(page)).toBeVisible({ timeout: 60_000 });
  };
  await page.locator('svg [data-node-id="cls_alcohols"]').click();
  await page.waitForTimeout(600);
  // what is on screen now, to hold the picture against (Phase 8 Definition of Done: the export equals the scene)
  const screen = await page.getByRole('group', { name: /^Navigator:/ }).evaluate((svg) => ({
    boxes: [...svg.querySelectorAll('[data-label-of]')].map((label) => (label.querySelector('text')?.textContent ?? '').trim()),
    arrows: svg.querySelectorAll('path[marker-end]').length,
  }));
  expect(screen.boxes.length).toBeGreaterThan(5);
  expect(screen.arrows).toBeGreaterThan(3);
  await exportMap();
  await page.screenshot({ path: resolve(SHOTS, 'dialog-map-dark.png') });
  const view = checkSvg(await download(page, 'map-view.svg'));
  for (const box of screen.boxes) expect(view.replace(/<[^>]*>/g, ''), `the box "${box}"`).toContain(box);
  expect(view.match(/ marker-end="url\(#/g)?.length, 'as many arrows as on screen').toBe(screen.arrows);
  expect(view).toContain('Alcohols');
  expect(view).toContain('makes');
  expect(view).toContain('marker-end="url(#');
  expect(view).not.toContain('non-scaling-stroke'); // engines draw it differently inside a picture
  expect(view).toMatch(/<marker [^>]*overflow="visible"/); // arrow heads are not cut
  // step 8.7: no label is cut (long words wrap onto lines), this view keeps the focus and names it
  const words = (svg: string): string => [...svg.matchAll(/<(?:text|tspan)[^>]*>([^<]*)/g)].map((m) => m[1]).join(' ').replace(/\s+/g, ' ');
  expect(words(view), 'no cut label').not.toContain('…');
  expect(words(view).replace(/ /g, '')).toContain('Acidifiedpotassiumdichromate');
  expect(words(view)).toContain('Arrows: links of Alcohols');
  const FADED = /fill-opacity="0.42"/;
  expect(view, 'the focus fade of the screen').toMatch(FADED);

  await exportMap();
  await dialogOf(page).getByRole('radio', { name: 'Whole map' }).check();
  const whole = await download(page, 'map-whole.svg');
  const wholeSvg = checkSvg(whole);
  expect(whole.name).toBe('Map - ORN.svg');
  for (const name of ['Alcohols', 'Aldehydes', 'Alkenes']) expect(wholeSvg).toContain(name);
  expect(words(wholeSvg), 'no cut label').not.toContain('…');
  expect(wholeSvg, 'every family at full strength').not.toMatch(FADED);
  expect(words(wholeSvg), 'the arrows are the selected family\x27s, and the picture says so').toContain('Arrows: links of Alcohols'); // 8.7b C2

  for (const scope of ['This view', 'Whole map'] as const) {
    await exportMap();
    await dialogOf(page).getByRole('radio', { name: scope }).check();
    await dialogOf(page).getByRole('radio', { name: 'PNG (2 x)' }).check();
    const png = await download(page, scope === 'This view' ? 'map-view.png' : 'map-whole.png');
    const painted = await pixels(page, png.bytes, { x: 0, y: 0, ...sizeOfPng(png.bytes) });
    expect(painted.dark).toBeGreaterThan(200);
  }

  await expect(async () => {
    await page.locator('svg [data-node-id="cls_alcohols"]').dblclick();
    await expect(page.getByRole('region', { name: 'Family page: Alcohols' })).toBeVisible({ timeout: 4_000 });
  }).toPass({ timeout: 30_000 });
  await page.getByRole('toolbar', { name: 'Family page tools' }).getByRole('button', { name: 'Export picture' }).click();
  const svg = checkSvg(await download(page, 'family.svg'));
  for (const word of ['Reactions of Alcohols', 'Preparation of Alcohols']) expect(svg.replace(/<\/text><text[^>]*>/g, ' ')).toContain(word);
  expect(svg).not.toMatch(/Overview|Made from|Show full equation/);
  await page.getByRole('toolbar', { name: 'Family page tools' }).getByRole('button', { name: 'Export picture' }).click();
  await dialogOf(page).getByRole('radio', { name: 'PNG (2 x)' }).check();
  const png = await download(page, 'family.png');
  expect(png.name).toBe('Alcohols - ORN.png');
  const size = sizeOfSvg(svg);
  expect(sizeOfPng(png.bytes)).toEqual({ width: 2 * size.width, height: 2 * size.height });
  await expectClean(seen);
});

/** The demo with 70 more copies of one reaction of the alcohols: a family page too big for one picture. */
function bigFamily(): UploadFile {
  const doc = JSON.parse(readFileSync(resolve(process.cwd(), 'data/seed/demo.orn.json'), 'utf8')) as { records: { reaction: { id: string; name: string }[] } };
  const slug = 'alcohol1-to-aldehyde-pcc';
  const one = doc.records.reaction.find((r) => r.id === `rxn_${slug}`);
  expect(one).toBeDefined();
  for (let i = 1; i <= 70; i += 1) {
    const copy = JSON.parse(JSON.stringify(one).split(slug).join(`${slug}-c${i}`)) as { id: string; name: string };
    copy.name = `Copy ${i} of the oxidation`;
    doc.records.reaction.push(copy);
  }
  return { name: 'big-family.orn.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)) };
}

test('a family too big for one picture says so: the first part with the count left out, or the whole page as SVG', async ({ page }) => {
  test.setTimeout(420_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await expect(page.getByText('Starting up', { exact: true })).toHaveCount(0);
  await importAwkward(page, bigFamily());
  await expect(async () => {
    await page.locator('svg [data-node-id="cls_alcohols"]').dblclick();
    await expect(page.getByRole('region', { name: 'Family page: Alcohols' })).toBeVisible({ timeout: 4_000 });
  }).toPass({ timeout: 30_000 });
  const open = async (): Promise<void> => {
    await page.getByRole('toolbar', { name: 'Family page tools' }).getByRole('button', { name: 'Export picture' }).click();
    await expect(dialogOf(page).getByText(/This page has \d+ reaction cards\. One picture holds at most 60 cards and 16,000 px\./)).toBeVisible({ timeout: 90_000 });
  };
  await open();
  await page.screenshot({ path: resolve(SHOTS, 'dialog-oversize-dark.png') });
  const total = Number(/has (\d+) reaction/.exec((await dialogOf(page).textContent()) ?? '')?.[1]);
  expect(total).toBeGreaterThan(70);
  const label = (await dialogOf(page).getByRole('radiogroup', { name: 'Part' }).textContent()) ?? '';
  const first = Number(/First part \((\d+) cards\)/.exec(label)?.[1]);
  expect(first).toBeGreaterThan(0);
  expect(first).toBeLessThanOrEqual(60);
  const part = checkSvg(await download(page));
  expect(sizeOfSvg(part).height).toBeLessThanOrEqual(16_100);
  expect(part.replace(/<\/text><text[^>]*>/g, ' ')).toContain(`${total - first} more reaction cards are not in this picture.`);

  await open();
  await dialogOf(page).getByRole('radio', { name: 'Whole page (SVG only)' }).check();
  await expect(dialogOf(page).getByRole('radio', { name: 'PNG (2 x)' })).toHaveCount(0);
  const whole = checkSvg(await download(page));
  expect(sizeOfSvg(whole).height).toBeGreaterThan(sizeOfSvg(part).height);
  expect(whole.replace(/<\/text><text[^>]*>/g, ' ')).not.toContain('more reaction cards are not in this picture.');
});
