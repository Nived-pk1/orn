/**
 * A rendered piece of the page as SVG shapes (step 8.6 A2): the backgrounds and borders of the boxes, every word where the browser put
 * it, inline drawings and pictures. Reads layout and computed styles only; it knows nothing of what the page says. An element marked
 * `data-export="skip"` and text kept only for screen readers are not drawn.
 */
import { svgElement } from './document';
import { cloneSvg, embedded, MAX_DEPTH, TOO_DEEP, type CopyEnv } from './svg-clone';

export interface Origin {
  readonly left: number;
  readonly top: number;
}

const clear = (colour: string): boolean => colour === '' || colour === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(colour) || /\/\s*0\)$/.test(colour);
const px = (value: string): number => Number.parseFloat(value) || 0;

function boxShapes(element: Element, style: CSSStyleDeclaration, at: Origin): SVGElement[] {
  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return [];
  const x = rect.left - at.left;
  const y = rect.top - at.top;
  const radius = Math.min(px(style.borderTopLeftRadius), rect.width / 2, rect.height / 2);
  const out: SVGElement[] = [];
  if (!clear(style.backgroundColor)) out.push(svgElement('rect', { x, y, width: rect.width, height: rect.height, rx: radius, fill: style.backgroundColor }));
  const sides = (['Top', 'Right', 'Bottom', 'Left'] as const).map((side) => {
    const kind = style[`border${side}Style`];
    return { width: kind === 'none' || kind === 'hidden' || clear(style[`border${side}Color`]) ? 0 : px(style[`border${side}Width`]), colour: style[`border${side}Color`], kind };
  });
  const [top, right, bottom, left] = sides as [(typeof sides)[0], (typeof sides)[0], (typeof sides)[0], (typeof sides)[0]];
  const dash = (kind: string): Record<string, string> => (kind === 'dashed' ? { 'stroke-dasharray': '4 3' } : {});
  if (top.width > 0 && sides.every((side) => side.width === top.width && side.colour === top.colour)) {
    const inset = top.width / 2;
    out.push(svgElement('rect', { x: x + inset, y: y + inset, width: Math.max(0, rect.width - top.width), height: Math.max(0, rect.height - top.width), rx: Math.max(0, radius - inset), fill: 'none', stroke: top.colour, 'stroke-width': top.width, ...dash(top.kind) }));
    return out;
  }
  const line = (side: (typeof sides)[0], x1: number, y1: number, x2: number, y2: number): void => {
    if (side.width > 0) out.push(svgElement('line', { x1, y1, x2, y2, stroke: side.colour, 'stroke-width': side.width, ...dash(side.kind) }));
  };
  line(top, x, y + top.width / 2, x + rect.width, y + top.width / 2);
  line(bottom, x, y + rect.height - bottom.width / 2, x + rect.width, y + rect.height - bottom.width / 2);
  line(left, x + left.width / 2, y, x + left.width / 2, y + rect.height);
  line(right, x + rect.width - right.width / 2, y, x + rect.width - right.width / 2, y + rect.height);
  return out;
}

function wordShape(word: string, rect: DOMRect, style: CSSStyleDeclaration, at: Origin): SVGElement {
  const text = svgElement('text', {
    x: rect.left - at.left,
    y: rect.top + rect.height / 2 - at.top,
    'dominant-baseline': 'central',
    textLength: rect.width,
    lengthAdjust: 'spacingAndGlyphs',
    'font-family': style.fontFamily,
    'font-size': style.fontSize,
    'font-weight': style.fontWeight,
    'font-style': style.fontStyle,
    fill: style.color,
    ...(style.textDecorationLine.includes('underline') ? { 'text-decoration': 'underline' } : {}),
  });
  text.textContent = style.textTransform === 'uppercase' ? word.toUpperCase() : word;
  return text;
}

/**
 * One shape per line of the node's words (the font draws the spaces: a word's own box can be a little wider than its letters in one
 * browser, which ate the gaps). A word the browser broke over two lines is taken letter by letter (with its hyphen when it was given one).
 */
function textShapes(node: Text, style: CSSStyleDeclaration, at: Origin): SVGElement[] {
  const content = node.data;
  const range = document.createRange();
  const out: SVGElement[] = [];
  let line: { words: string; rect: DOMRect } | undefined;
  const flush = (): void => {
    if (line !== undefined) out.push(wordShape(line.words, line.rect, style, at));
    line = undefined;
  };
  for (const match of content.matchAll(/\S+/g)) {
    const start = match.index;
    const word = match[0];
    range.setStart(node, start);
    range.setEnd(node, start + word.length);
    const rects = [...range.getClientRects()].filter((rect) => rect.width > 0);
    if (rects.length === 0) continue;
    if (rects.length === 1) {
      const rect = rects[0] as DOMRect;
      if (line !== undefined && Math.abs(line.rect.top - rect.top) < rect.height / 2 && rect.left >= line.rect.left) {
        line = { words: `${line.words} ${word}`, rect: new DOMRect(line.rect.left, line.rect.top, rect.right - line.rect.left, line.rect.height) };
      } else {
        flush();
        line = { words: word, rect };
      }
      continue;
    }
    flush();
    const lines: { text: string; rect: DOMRect }[] = [];
    for (let i = 0; i < word.length; i += 1) {
      range.setStart(node, start + i);
      range.setEnd(node, start + i + 1);
      const rect = [...range.getClientRects()].find((one) => one.width > 0);
      const last = lines.at(-1);
      if (rect === undefined) {
        if (last !== undefined) last.text += word[i];
      } else if (last !== undefined && Math.abs(last.rect.top - rect.top) < rect.height / 2) {
        last.text += word[i];
        last.rect = new DOMRect(last.rect.left, last.rect.top, rect.right - last.rect.left, last.rect.height);
      } else lines.push({ text: word[i] as string, rect });
    }
    lines.forEach((part, index) => out.push(wordShape(index < lines.length - 1 && style.hyphens === 'auto' && !part.text.endsWith('-') ? `${part.text}-` : part.text, part.rect, style, at)));
  }
  flush();
  return out;
}

async function imageShape(image: HTMLImageElement, style: CSSStyleDeclaration, at: Origin, env: CopyEnv): Promise<SVGElement | undefined> {
  const rect = image.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return undefined;
  const href = await embedded(image.getAttribute('src') ?? '', env);
  if (href === undefined) return undefined;
  return svgElement('image', { x: rect.left - at.left, y: rect.top - at.top, width: rect.width, height: rect.height, preserveAspectRatio: style.objectFit === 'contain' ? 'xMidYMid meet' : 'none', href });
}

/** The shapes of `element` and everything in it, in paint order, in the coordinates of `at`. */
export async function domShapes(element: Element, at: Origin, env: CopyEnv, depth = 0): Promise<SVGElement[]> {
  if (depth > MAX_DEPTH) {
    env.missing(TOO_DEEP);
    return [];
  }
  if (element.matches('[data-export="skip"]')) return [];
  const style = getComputedStyle(element);
  if (style.display === 'none') return [];
  const rect = element.getBoundingClientRect();
  if (rect.width <= 1 && rect.height <= 1 && style.overflow === 'hidden') return []; // text for screen readers only
  const shown = style.visibility !== 'hidden';
  if (element instanceof SVGSVGElement) {
    const copy = shown ? await cloneSvg(element, env) : undefined;
    if (copy === undefined) return [];
    copy.setAttribute('x', String(rect.left - at.left));
    copy.setAttribute('y', String(rect.top - at.top));
    copy.setAttribute('width', String(rect.width));
    copy.setAttribute('height', String(rect.height));
    copy.setAttribute('overflow', 'visible');
    return [copy];
  }
  if (element instanceof HTMLImageElement) {
    const image = shown ? await imageShape(element, style, at, env) : undefined;
    return image === undefined ? [] : [image];
  }
  const out: SVGElement[] = shown ? boxShapes(element, style, at) : [];
  for (const child of element.childNodes) {
    if (child instanceof Text) {
      if (shown) out.push(...textShapes(child, style, at));
    } else if (child instanceof Element) out.push(...(await domShapes(child, at, env, depth + 1)));
  }
  if (style.opacity === '' || Number(style.opacity) >= 1) return out;
  const group = svgElement('g', { opacity: style.opacity });
  group.append(...out);
  return [group];
}

/** How far right and down the painted content of `element` reaches, from its own corner (a drawing may be wider than its card). */
export function extentOf(element: Element): { readonly width: number; readonly height: number } {
  const own = element.getBoundingClientRect();
  let right = own.right;
  let bottom = own.bottom;
  for (const child of element.querySelectorAll('*')) {
    if (child.closest('[data-export="skip"]') !== null || child.closest('svg') !== null) continue;
    const rect = child.getBoundingClientRect();
    if (rect.width <= 1) continue;
    right = Math.max(right, rect.right);
    bottom = Math.max(bottom, rect.bottom);
  }
  return { width: right - own.left, height: bottom - own.top };
}
