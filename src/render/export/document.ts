/**
 * The export document (step 8.6 A2; docs/SECURITY.md section 4): ONE self-contained SVG, built with DOM APIs in a detached XML document
 * and written by XMLSerializer, so text is escaped by the browser and no markup is ever concatenated. Presentation attributes only; the
 * one style element holds the app's own font as data. No script, no outside reference.
 */
export const SVG_NS = 'http://www.w3.org/2000/svg';

export interface EmbeddedFont {
  readonly weight: 400 | 600;
  /** A `data:` URL of the woff2 file. */
  readonly data: string;
}

export interface SheetInput {
  readonly width: number;
  readonly height: number;
  /** The paper colour, as the page computes it. */
  readonly background: string;
  readonly fonts: readonly EmbeddedFont[];
  readonly body: readonly Element[];
}

export function svgElement(name: string, attributes: Readonly<Record<string, string | number>> = {}, doc: Document = document): SVGElement {
  const element = doc.createElementNS(SVG_NS, name) as SVGElement;
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
}

export function buildSvg(sheet: SheetInput): string {
  // The tree is never attached to a document: a connected <style> would count as an inline style of the page (CSP `style-src 'self'`).
  const doc = document.implementation.createDocument(null, null, null);
  const root = svgElement('svg', {}, doc);
  const width = Math.max(1, Math.ceil(sheet.width));
  const height = Math.max(1, Math.ceil(sheet.height));
  root.setAttribute('width', String(width));
  root.setAttribute('height', String(height));
  root.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const faces = sheet.fonts
    .filter((font) => font.data.startsWith('data:'))
    .map((font) => `@font-face{font-family:'IBM Plex Sans';font-weight:${font.weight};src:url(${font.data}) format('woff2')}`);
  if (faces.length > 0) {
    const style = svgElement('style', {}, doc);
    style.textContent = faces.join('');
    root.appendChild(style);
  }
  root.appendChild(svgElement('rect', { width, height, fill: sheet.background }, doc));
  for (const part of sheet.body) root.appendChild(doc.importNode(part, true));
  return new XMLSerializer().serializeToString(root);
}
