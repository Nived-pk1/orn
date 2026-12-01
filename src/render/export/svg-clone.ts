/**
 * A copy of an inline SVG that is on the page (the map's drawing, an arrow) with what the style sheets gave it written as presentation
 * attributes (step 8.6 A2). Only known elements are copied; classes, data and ARIA attributes, handlers and outside references are not.
 * An image that cannot be put in the file is reported, never silently left out.
 */
import { SVG_NS, svgElement } from './document';

export interface CopyEnv {
  /** The bytes behind an object URL the page made (a structure drawing, an owner picture). */
  readonly blobOf: (url: string) => Blob | undefined;
  /** Something that should be in the file and cannot be. */
  readonly missing: (what: string) => void;
}

const ELEMENTS = new Set(['svg', 'g', 'defs', 'marker', 'clipPath', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan', 'image']);
const GEOMETRY = ['id', 'd', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'dx', 'dy', 'width', 'height', 'points', 'transform', 'viewBox', 'preserveAspectRatio', 'refX', 'refY', 'markerWidth', 'markerHeight', 'markerUnits', 'orient', 'clipPathUnits', 'textLength', 'lengthAdjust', 'baseline-shift'];
const PAINT = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-anchor', 'dominant-baseline', 'paint-order', 'vector-effect', 'marker-start', 'marker-mid', 'marker-end', 'clip-path', 'visibility'];
/** `url("http://this-page/#id")`, as a computed style writes it, back to `url(#id)`. */
const localUrls = (value: string): string => value.replace(/url\(\s*["']?[^#"')]*#([^"')]+)["']?\s*\)/g, 'url(#$1)');

export function dataUrlOf(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('a file could not be read'));
    reader.readAsDataURL(blob);
  });
}

/** The `data:` URL for a picture's source, or undefined (and reported) when there is none to be had. */
export async function embedded(url: string, env: CopyEnv): Promise<string | undefined> {
  if (url.startsWith('data:')) return url;
  const blob = env.blobOf(url);
  if (blob === undefined) {
    env.missing('a picture');
    return undefined;
  }
  return dataUrlOf(blob);
}

/**
 * A stroke that keeps its width on screen is written in the drawing's own units (width and dashes over the scale): browsers draw
 * `non-scaling-stroke` differently inside a picture, so it is not used in the file.
 */
function scaledStroke(source: Element, copy: Element): void {
  const matrix = (source as SVGGraphicsElement).getScreenCTM?.();
  const scale = matrix === null || matrix === undefined ? 1 : Math.hypot(matrix.a, matrix.b);
  if (!(scale > 0)) return;
  copy.removeAttribute('vector-effect');
  for (const property of ['stroke-width', 'stroke-dasharray']) {
    const value = copy.getAttribute(property);
    if (value !== null) copy.setAttribute(property, value.replace(/-?\d*\.?\d+(px)?/g, (number) => String(Math.round((Number.parseFloat(number) / scale) * 1000) / 1000)));
  }
}

/** The most levels either walk over the page goes down (the app's sheets are a few dozen at most): past it the part is reported missing. */
export const MAX_DEPTH = 64;
export const TOO_DEEP = 'a part nested too deep';

export async function cloneSvg(source: Element, env: CopyEnv, depth = 0): Promise<SVGElement | undefined> {
  if (depth > MAX_DEPTH) {
    env.missing(TOO_DEEP);
    return undefined;
  }
  const name = source.localName;
  if (source.namespaceURI !== SVG_NS || !ELEMENTS.has(name)) return undefined;
  const style = getComputedStyle(source);
  if (style.display === 'none') return undefined;
  // an invisible hit area is not part of the picture
  if (style.getPropertyValue('stroke-opacity') === '0' && style.getPropertyValue('fill') === 'none') return undefined;
  const copy = svgElement(name);
  for (const attribute of GEOMETRY) {
    const value = source.getAttribute(attribute);
    if (value !== null) copy.setAttribute(attribute, value);
  }
  for (const property of PAINT) {
    // the element's own attribute stands when the computed style says nothing (jsdom, or a property a browser does not compute)
    const value = style.getPropertyValue(property) || source.getAttribute(property);
    if (value === null || value === '' || ((property === 'marker-start' || property === 'marker-mid' || property === 'marker-end' || property === 'clip-path' || property === 'vector-effect' || property === 'stroke-dasharray') && value === 'none')) continue;
    copy.setAttribute(property, localUrls(value));
  }
  const transform = style.getPropertyValue('transform');
  if (transform !== '' && transform !== 'none') copy.setAttribute('transform', transform);
  if (copy.getAttribute('vector-effect') === 'non-scaling-stroke') scaledStroke(source, copy);
  // an arrow head is larger than its marker box when it keeps its size on screen (the screen's `marker { overflow: visible }`)
  if (name === 'marker') copy.setAttribute('overflow', style.getPropertyValue('overflow') || 'visible');
  if (name === 'image') {
    const url = source.getAttribute('href') ?? source.getAttribute('xlink:href') ?? '';
    const data = await embedded(url, env);
    if (data === undefined) return undefined;
    copy.setAttribute('href', data);
  }
  for (const child of source.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) copy.appendChild(document.createTextNode(child.textContent ?? ''));
    else if (child instanceof Element) {
      const made = await cloneSvg(child, env, depth + 1);
      if (made !== undefined) copy.appendChild(made);
    }
  }
  return copy;
}
