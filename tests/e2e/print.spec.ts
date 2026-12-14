/**
 * Step 8.6 B, STUDIO production build, all three engines, print media emulated (the app in DARK mode): the app's frame and controls are
 * hidden, the paper is light, nothing is wider than an A4 page, cards and mechanism steps may not split, a virtualised family page and a
 * lazily drawn mechanism print whole, the map prints on one landscape page. Screen layout comes back afterwards.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { expectClean, leaveChapters, watch } from './kit';
import { openDemo } from './editor-kit';

test.use({ colorScheme: 'dark', actionTimeout: 60_000 });

const SHOTS = resolve(process.cwd(), 'screenshots/8.6');
/** A4 portrait, 12 mm margins (wider than a browser's default), in CSS px. US Letter is wider, so what fits A4 fits it. */
const PAGE_WIDTH = 703;

const rail = (page: Page) => page.getByRole('navigation', { name: 'Modes' });

/** Print media, the document as narrow as the paper (the window keeps its size, so the app keeps its desktop layout, as when really printing). */
async function toPaper(page: Page): Promise<void> {
  await page.emulateMedia({ media: 'print' });
  await page.evaluate((width) => {
    document.documentElement.style.width = `${width}px`;
  }, PAGE_WIDTH);
}

async function toScreen(page: Page, media: 'screen' | null = 'screen'): Promise<void> {
  await page.evaluate(() => {
    document.documentElement.style.width = '';
  });
  await page.emulateMedia({ media });
}

const waitForDrawings = async (page: Page): Promise<void> => {
  await expect(page.locator('main [data-pending]')).toHaveCount(0, { timeout: 90_000 });
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll<HTMLImageElement>('main img')].every((img) => img.complete && img.naturalWidth > 0)), { timeout: 90_000 }).toBe(true);
};

/** What every printed page must be: no frame, no controls, light paper, nothing past the paper's right edge, nothing cut in a scroll box. */
async function checkPaper(page: Page, what: string): Promise<void> {
  const frame = ['[data-layout][data-breakpoint] > header', 'nav[aria-label="Modes"]', 'aside[aria-label="Inspector"]', '[data-layout][data-breakpoint] > footer', '[role="toolbar"]', '[aria-label="Notices"]'];
  for (const selector of frame) for (const one of await page.locator(selector).all()) await expect(one, `${what}: ${selector}`).toBeHidden();
  await expect(page.locator('main input:visible, main select:visible'), `${what}: no fields`).toHaveCount(0);
  const look = () => page.evaluate((width) => {
    const paper = getComputedStyle(document.body).backgroundColor;
    const ink = getComputedStyle(document.body).color;
    const wide: string[] = [];
    const clipped: string[] = [];
    for (const element of document.querySelectorAll<HTMLElement>('main *')) {
      const box = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      if (box.width === 0 || box.height === 0 || style.visibility === 'hidden') continue;
      // the children of an svg are in its own coordinates; the svg itself is measured
      if (element.closest('svg') !== null && element.tagName.toLowerCase() !== 'svg') continue;
      const name = `${element.tagName.toLowerCase()}.${element.getAttribute('class') ?? ''} "${(element.textContent ?? '').slice(0, 30)}" ${Math.round(box.right)}`;
      if (box.right > width + 1 && box.width > 2) wide.push(name);
      const scrolls = ['auto', 'scroll'].includes(style.overflowX) || ['auto', 'scroll'].includes(style.overflowY);
      if (scrolls && (element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1)) clipped.push(name);
    }
    return { paper, ink, wide: wide.slice(0, 8), clipped: clipped.slice(0, 8) };
  }, PAGE_WIDTH);
  // the schemes lay themselves out again for the narrower page: wait for that, then judge
  await expect.poll(async () => (await look()).wide, { message: `${what}: wider than the paper`, timeout: 15_000 }).toEqual([]);
  const seen = await look();
  const channels = (colour: string): number[] => (colour.match(/\d+/g) ?? []).slice(0, 3).map(Number);
  for (const channel of channels(seen.paper)) expect(channel, `${what}: paper ${seen.paper}`).toBeGreaterThan(230);
  for (const channel of channels(seen.ink)) expect(channel, `${what}: ink ${seen.ink}`).toBeLessThan(60);
  expect(seen.clipped, `${what}: cut by a scroll box`).toEqual([]);
}

/** The blocks that must not split say so, and each is shorter than a page (A4: 273 mm of print height), so the rule can be honoured. */
async function checkNoSplit(page: Page, selector: string): Promise<number> {
  const blocks = await page.locator(selector).evaluateAll((all) => all.map((element) => ({ rule: getComputedStyle(element).breakInside, height: element.getBoundingClientRect().height })));
  for (const block of blocks) {
    expect(block.rule, selector).toBe('avoid');
    expect(block.height, selector).toBeLessThan(1000);
  }
  return blocks.length;
}

/** Chromium only: the real PDF, taken from the screen as Ctrl+P would, kept for the review; answers each page's size in points. */
async function pdf(page: Page, name: string, format: 'A4' | 'Letter' = 'A4'): Promise<{ width: number; height: number }[]> {
  // no emulated media at all: an emulated "screen" would be printed as the screen
  await toScreen(page, null);
  const bytes = await page.pdf({ format, preferCSSPageSize: true, printBackground: true, margin: { top: '1cm', right: '1cm', bottom: '1cm', left: '1cm' } });
  mkdirSync(SHOTS, { recursive: true });
  writeFileSync(resolve(SHOTS, `print-${name}.pdf`), bytes);
  return [...bytes.toString('latin1').matchAll(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/g)].map((m) => ({ width: Number(m[1]), height: Number(m[2]) }));
}

async function openFamily(page: Page, id: string, name: string): Promise<void> {
  await expect(async () => {
    await page.locator(`svg [data-node-id="${id}"]`).dblclick();
    await expect(page.getByRole('region', { name: `Family page: ${name}` })).toBeVisible({ timeout: 4_000 });
  }).toPass({ timeout: 30_000 });
}

test('a family page prints whole: every card, drawn, light, unsplit, on the paper', async ({ page, browserName }) => {
  test.setTimeout(420_000);
  const seen = await watch(page);
  await openDemo(page);
  await openFamily(page, 'cls_alcohols', 'Alcohols');
  const family = page.getByRole('region', { name: 'Family page: Alcohols' });
  await expect(family.locator('article').first()).toBeVisible({ timeout: 60_000 });
  const mounted = await family.locator('article').count();
  const total = Number(await family.locator('li[aria-setsize]').first().getAttribute('aria-setsize'));

  await toPaper(page);
  await expect(family.locator('[data-print-list]')).toBeAttached();
  await expect.poll(() => family.locator('[data-print-list] > *').count()).toBe(total);
  expect(await family.locator('article').count()).toBeGreaterThan(mounted);
  await waitForDrawings(page);
  await checkPaper(page, 'family');
  expect(await checkNoSplit(page, 'main article')).toBeGreaterThan(mounted);
  const heading = await family.locator('h2').first().evaluate((h2) => getComputedStyle(h2.parentElement as Element).breakAfter);
  expect(heading).toBe('avoid');
  if (browserName === 'chromium') {
    expect((await pdf(page, 'family')).length).toBeGreaterThanOrEqual(2);
    expect((await pdf(page, 'family-letter', 'Letter')).length).toBeGreaterThanOrEqual(2);
  }
  await toScreen(page);
  await expect(family.locator('[data-print-list]')).toHaveCount(0);
  await expect(family.locator('[data-virtual-list]')).toBeVisible();
  await expect(page.getByRole('toolbar', { name: 'Family page tools' })).toBeVisible();

  // Ctrl+P first draws what is not drawn yet, then opens the print dialog (stubbed here: it notes what the page held)
  await page.evaluate(() => {
    const seen = window as unknown as { __printed: string[] };
    seen.__printed = [];
    window.print = () => {
      seen.__printed.push(`${document.querySelectorAll('[data-print-list] > li').length} ${document.querySelectorAll('main [data-pending]').length}`);
      window.dispatchEvent(new Event('afterprint'));
    };
  });
  await page.keyboard.press('Control+p');
  await expect.poll(() => page.evaluate(() => (window as unknown as { __printed: string[] }).__printed), { timeout: 60_000 }).toEqual([`${total} 0`]);
  await expect(family.locator('[data-print-list]')).toHaveCount(0);
  await expectClean(seen);
});

test('the other views print without the frame, from dark mode', async ({ page, browserName }) => {
  test.setTimeout(480_000);
  const seen = await watch(page);
  await openDemo(page);
  const views: [string, RegExp, string][] = [
    ['Reactions', /^Reactions/, 'Reactions'],
    ['Chapters', /^Chapters/, 'Chapters'],
    ['Named reactions', /^Named/, 'Named reactions'],
    ['Reagents', /^Reagents/, 'Reagents'],
    ['Precursors', /^Precursors/, 'Precursors'],
  ];
  for (const [label, button, region] of views) {
    await rail(page).getByRole('button', { name: button }).click();
    await expect(page.getByRole('region', { name: region, exact: true })).toBeVisible({ timeout: 90_000 });
    if (label === 'Reactions') await expect(page.locator('main article img').first()).toBeVisible({ timeout: 90_000 });
    await toPaper(page);
    if (label === 'Reactions') {
      await waitForDrawings(page);
      expect(await checkNoSplit(page, 'main article')).toBeGreaterThan(0);
    }
    await checkPaper(page, label);
    if (browserName === 'chromium') await pdf(page, label.toLowerCase().replace(/ /g, '-'));
    await toScreen(page);
  }

  // one page of each kind: a chapter, a named reaction, a reagent
  const details: [RegExp, string, string][] = [
    [/^Chapters/, '[data-chapter-id]', 'chapter-page'],
    [/^Named/, '[data-named-id]', 'named-page'],
    [/^Reagents/, '[data-reagent-id]', 'reagent-page'],
  ];
  for (const [button, row, name] of details) {
    await rail(page).getByRole('button', { name: button }).click();
    const back = page.locator('main').getByRole('button', { name: /^All (chapters|named reactions|reagents)$/ });
    if (!(await back.isVisible())) await page.locator(`main ${row}`).getByRole('button').first().click();
    await expect(back).toBeVisible({ timeout: 60_000 });
    await toPaper(page);
    await waitForDrawings(page);
    await checkPaper(page, name);
    await expect(back).toBeHidden();
    await expect(page.locator('main').getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0);
    if (browserName === 'chromium') await pdf(page, name);
    await toScreen(page);
  }

  // From A to B: the panel beside the map prints too
  await rail(page).getByRole('button', { name: 'Map' }).click();
  await page.getByRole('toolbar', { name: 'Canvas tools' }).getByRole('button', { name: 'From A to B' }).click();
  const chain = page.getByRole('complementary', { name: 'From A to B' });
  await expect(chain).toBeVisible({ timeout: 60_000 });
  await toPaper(page);
  await expect(chain.getByRole('heading', { name: 'From A to B' })).toBeVisible();
  await expect(chain.locator('select:visible, [data-kind]:visible')).toHaveCount(0);
  if (browserName === 'chromium') await pdf(page, 'from-a-to-b');
  await toScreen(page);
  await expectClean(seen);
});

test('a mechanism page prints every step with its drawing, and no step splits', async ({ page, browserName }) => {
  test.setTimeout(420_000);
  const seen = await watch(page);
  await openDemo(page);
  await leaveChapters(page);
  await rail(page).getByRole('button', { name: /^Mechanisms/ }).click();
  const view = page.getByRole('region', { name: 'Mechanisms', exact: true });
  await view.locator('[data-mechanism-id]').filter({ hasText: 'Aldol addition of ethanal' }).getByRole('button', { name: 'Aldol addition of ethanal' }).click();
  const steps = view.locator('[data-step]');
  await expect(steps.first()).toBeVisible({ timeout: 60_000 });
  const count = await steps.count();

  // on screen the steps far below are not drawn yet
  expect(await view.locator('[data-step] [data-pending]').count()).toBeGreaterThan(0);
  await toPaper(page);
  await waitForDrawings(page);
  const said = await view.locator('[data-step]').evaluateAll((all) => all.map((step) => step.querySelector('[data-step-drawing]') !== null || (step.textContent ?? '').includes('No drawing')));
  expect(said, 'each step is drawn or says why not').toEqual(Array.from({ length: count }, () => true));
  await checkPaper(page, 'mechanism');
  expect(await checkNoSplit(page, 'main [data-step]')).toBe(count);
  // a pathway's heading, and the note under it, stay with its first step
  const kept = await view.locator('[data-variant-id] h3 + div').evaluateAll((all) => all.map((note) => getComputedStyle(note).breakAfter));
  expect(kept.length).toBeGreaterThan(0);
  expect(new Set(kept)).toEqual(new Set(['avoid']));
  if (browserName === 'chromium') expect((await pdf(page, 'mechanism')).length).toBeGreaterThanOrEqual(2);
  await toScreen(page);
  await expectClean(seen);
});

/** The ids of the boxes that lie wholly inside the map's drawing area, in the drawing's own units (the view box, when there is one). */
const boxesInside = (map: Locator): Promise<string[]> =>
  map.evaluate((element) => {
    const svg = element as SVGSVGElement;
    const toUnits = (svg.getScreenCTM() as DOMMatrix).inverse();
    const area = svg.viewBox.baseVal !== null && svg.hasAttribute('viewBox') ? svg.viewBox.baseVal : { x: 0, y: 0, width: svg.getBoundingClientRect().width, height: svg.getBoundingClientRect().height };
    return [...svg.querySelectorAll('[data-node-id]')]
      .filter((node) => {
        const box = node.getBoundingClientRect();
        const from = new DOMPoint(box.left, box.top).matrixTransform(toUnits);
        const to = new DOMPoint(box.right, box.bottom).matrixTransform(toUnits);
        return from.x >= area.x - 1 && from.y >= area.y - 1 && to.x <= area.x + area.width + 1 && to.y <= area.y + area.height + 1;
      })
      .map((node) => node.getAttribute('data-node-id') ?? '')
      .sort();
  });

test('the map prints the current view on one landscape page', async ({ page, browserName }) => {
  test.setTimeout(300_000);
  const seen = await watch(page);
  await openDemo(page);
  const map = page.getByRole('group', { name: /^Navigator: \d+ hubs?, \d+ arrows?$/ });
  await expect(map.locator('[data-node-id="cls_alcohols"]')).toBeVisible();
  const before = await map.evaluate((svg) => ({ viewBox: svg.getAttribute('viewBox'), width: svg.getBoundingClientRect().width }));
  expect(before.viewBox).toBeNull();
  await page.waitForTimeout(2_000); // the first fit settles
  const onScreen = await boxesInside(map);
  expect(onScreen.length).toBeGreaterThan(10);

  await page.emulateMedia({ media: 'print' });
  await expect(map).toHaveAttribute('viewBox', /^\d+ \d+ \d+ \d+$/);
  // step 9.10 B, item 2: the page holds what is drawn, not the empty band of the map area around it (a 16 px margin, rounded out)
  const spare = await map.evaluate((svg) => {
    const [, , width, height] = (svg.getAttribute('viewBox') as string).split(' ').map(Number) as [number, number, number, number];
    const area = svg.getBoundingClientRect();
    // the view box is scaled to the page whole and centred in the box it is given
    const scale = Math.min(area.width / width, area.height / height);
    const originX = area.left + (area.width - width * scale) / 2;
    const originY = area.top + (area.height - height * scale) / 2;
    const drawn = (svg.querySelector('[data-world]') as SVGGElement).getBoundingClientRect();
    return { left: (drawn.left - originX) / scale, top: (drawn.top - originY) / scale, right: width - (drawn.right - originX) / scale, bottom: height - (drawn.bottom - originY) / scale };
  });
  for (const [side, value] of Object.entries(spare)) expect(value, `empty band on the ${side}`).toBeLessThanOrEqual(20);
  await expect(page.getByRole('toolbar', { name: 'Canvas tools' })).toBeHidden();
  for (const one of await page.locator('[data-layout][data-breakpoint] > header, nav[aria-label="Modes"], [data-layout][data-breakpoint] > aside, [data-layout][data-breakpoint] > footer, [role="toolbar"]').all()) await expect(one).toBeHidden();
  const paper = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  for (const channel of (paper.match(/\d+/g) ?? []).slice(0, 3).map(Number)) expect(channel).toBeGreaterThan(230);
  // step 8.7b C3: every box the screen shows is on the paper, and the page says what its arrows are
  await page.waitForTimeout(1_000); // anything that would fit the map again has done so
  expect(await boxesInside(map), 'boxes on the printed map').toEqual(onScreen);
  await expect(page.getByText('No family selected: boxes only')).toBeVisible();
  if (browserName === 'chromium') {
    for (const format of ['A4', 'Letter'] as const) {
      const pages = await pdf(page, format === 'A4' ? 'map' : 'map-letter', format);
      expect(pages.length, `${format}: one page`).toBe(1);
      expect(pages[0]?.width ?? 0, `${format}: landscape`).toBeGreaterThan(pages[0]?.height ?? 0);
    }
  }
  await page.emulateMedia({ media: 'screen' });
  await expect(map).not.toHaveAttribute('viewBox', /./);
  await expect(page.getByRole('toolbar', { name: 'Canvas tools' })).toBeVisible();
  // with a family chosen, the paper has the key once and says whose arrows these are
  await map.locator('[data-node-id="cls_alcohols"]').click();
  await expect(page.getByRole('list', { name: 'What the arrows mean' })).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByText('Arrows: links of Alcohols')).toBeVisible();
  await expect(page.getByRole('list', { name: 'What the arrows mean' })).toHaveCount(1);
  if (browserName === 'chromium') expect((await pdf(page, 'map-selected')).length).toBe(1);
  await page.emulateMedia({ media: 'screen' });
  await expectClean(seen);
});

/** What lies on top of what on the printed map: chips against boxes, arrowheads (the drawn triangles) and each other. */
const chipFaults = (map: Locator): Promise<string[]> =>
  map.evaluate((element) => {
    type P = readonly [number, number];
    const corners = (r: DOMRect): P[] => [[r.left + 0.5, r.top + 0.5], [r.right - 0.5, r.top + 0.5], [r.right - 0.5, r.bottom - 0.5], [r.left + 0.5, r.bottom - 0.5]];
    /** Two convex shapes overlap when no side of either separates them. */
    const overlap = (a: P[], b: P[]): boolean =>
      [a, b].every((shape) =>
        shape.every((from, i) => {
          const to = shape[(i + 1) % shape.length] as P;
          const along = (p: P): number => p[0] * (from[1] - to[1]) + p[1] * (to[0] - from[0]);
          const [x, y] = [a.map(along), b.map(along)];
          return Math.max(...x) > Math.min(...y) && Math.max(...y) > Math.min(...x);
        }),
      );
    const svg = element as SVGSVGElement;
    const k = Number(svg.style.getPropertyValue('--map-k'));
    const length = (10 * Math.min(1.6, Math.max(1, k))) / k; // the marker's size in map units (scene-svg.module.css)
    const chips = [...svg.querySelectorAll('[data-count-of]')].map((chip) => ({ name: chip.textContent ?? '', shape: corners((chip.querySelector('rect') as Element).getBoundingClientRect()) }));
    const boxes = [...svg.querySelectorAll('[data-node-id]')].map((node) => ({ name: `box ${node.getAttribute('data-node-id')}`, shape: corners((node.querySelector('rect') as Element).getBoundingClientRect()) }));
    const heads = [...svg.querySelectorAll('[data-edge-id] > path')]
      .filter((path) => path.hasAttribute('marker-end'))
      .map((one) => {
        const path = one as SVGPathElement;
        const total = path.getTotalLength();
        const [tip, before] = [path.getPointAtLength(total), path.getPointAtLength(total - 1)];
        const run = Math.hypot(tip.x - before.x, tip.y - before.y) || 1;
        const [dx, dy] = [(tip.x - before.x) / run, (tip.y - before.y) / run];
        const [bx, by] = [tip.x - dx * length, tip.y - dy * length];
        const matrix = path.getScreenCTM() as DOMMatrix;
        const shape = [[tip.x, tip.y], [bx - (dy * length) / 2, by + (dx * length) / 2], [bx + (dy * length) / 2, by - (dx * length) / 2]].map(([x, y]) => {
          const at = new DOMPoint(x, y).matrixTransform(matrix);
          return [at.x, at.y] as P;
        });
        return { name: `head of ${path.parentElement?.getAttribute('data-edge-id')}`, shape };
      });
    return chips.flatMap((chip, at) => [...boxes, ...heads, ...chips.slice(at + 1)].filter((other) => overlap(chip.shape, other.shape)).map((other) => `"${chip.name}" over ${other.name}`));
  });

test('the printed map with a family chosen: whole words, chips off boxes and arrowheads, no focus ring', async ({ page, browserName }) => {
  test.setTimeout(300_000);
  const seen = await watch(page);
  await openDemo(page);
  const map = page.getByRole('group', { name: /^Navigator: \d+ hubs?, \d+ arrows?$/ });
  await map.locator('[data-node-id="cls_alcohols"]').click();
  await expect(map.locator('[data-count-of]').first()).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(2_000); // the chips are placed once the zoom is still
  await map.focus();
  await expect(map).toBeFocused();
  const onScreen = await map.locator('[data-count-of]').count();

  await page.emulateMedia({ media: 'print' });
  await expect(map).toHaveAttribute('viewBox', /^\d+ \d+ \d+ \d+$/);
  await expect.soft(map, 'no focus ring: shadow').toHaveCSS('box-shadow', 'none');
  await expect.soft(map, 'no focus ring: outline').toHaveCSS('outline-style', 'none');

  // the words are whole: on the arrow, or under the map by the arrow's number; never cut
  const chips = await map.locator('[data-count-of]').evaluateAll((all) => all.map((chip) => [...chip.querySelectorAll('text')].map((line) => line.textContent ?? '').join(' ')));
  for (const text of chips) expect.soft(text, 'a cut chip').not.toMatch(/…|\.\.\./);
  const foot = page.locator('[data-map-print-foot]');
  const said = `${chips.join('|')}|${(await foot.textContent()) ?? ''}`.replace(/\s/g, '');
  for (const words of ['Acidified potassium dichromate', 'CH3MgBr, Diethyl ether', 'H2O, H3O+', 'I2, NaOH', 'H2SO4', 'aq. KOH']) expect.soft(said, words).toContain(words.replace(/\s/g, ''));
  const numbers = chips.filter((text) => /^\[\d+\]$/.test(text));
  for (const number of numbers) await expect(foot, `${number} is listed under the map`).toContainText(number);

  expect.soft(await chipFaults(map), 'chips over boxes, arrowheads or chips').toEqual([]);
  const unmarked = ((await foot.textContent()) ?? '').split('Not marked on the arrow').length - 1;
  expect.soft(chips.length + unmarked, 'every chip of the screen is on an arrow or listed').toBeGreaterThanOrEqual(onScreen);
  if (browserName === 'chromium') expect((await pdf(page, 'map-selected-inspector')).length, 'one page').toBe(1);

  // back on screen the chips are the screen's again
  await page.emulateMedia({ media: 'screen' });
  await expect(foot).toHaveCount(0);
  await expect(map.locator('[data-count-of]').filter({ hasText: '…' }).first()).toBeVisible();
  await expectClean(seen);
});
