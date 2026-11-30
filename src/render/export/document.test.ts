// @vitest-environment jsdom
/**
 * Step 8.6 A2: the export document is built with DOM APIs and XMLSerializer, is one self-contained file and has no script and no external
 * reference, whatever the drawing it copies holds.
 */
import { describe, expect, it } from 'vitest';
import { buildSvg } from './document';
import { cloneSvg } from './svg-clone';

const SVG = 'http://www.w3.org/2000/svg';

function hostile(): SVGSVGElement {
  const doc = new DOMParser().parseFromString(
    `<svg xmlns="${SVG}" onload="x()" class="a" data-k="1"><script>x()</script><foreignObject><div>no</div></foreignObject><a href="https://example.org/"><path d="M0 0H9" onclick="x()"/></a><image href="https://example.org/p.png" width="4" height="4"/><image href="data:image/png;base64,AAAA" width="4" height="4"/><use href="#ok"/><text x="1" y="2">α → H₂O ⁻ &lt;b&gt;</text></svg>`,
    'image/svg+xml',
  );
  return document.importNode(doc.documentElement, true) as unknown as SVGSVGElement;
}

describe('the export document', () => {
  it('copies a drawing without scripts, handlers, classes, foreign content or outside references', async () => {
    const out: string[] = [];
    const copy = await cloneSvg(hostile(), { blobOf: () => undefined, missing: (what) => out.push(what) });
    const text = buildSvg({ width: 100, height: 50, background: 'rgb(255, 255, 255)', fonts: [], body: copy === undefined ? [] : [copy] });
    expect(text).not.toMatch(/<script|foreignObject|onload|onclick|class=|data-k|https:\/\/example|<a[\s>]|\sstyle=/);
    expect(text).toContain('data:image/png;base64,AAAA');
    expect(text).toContain('α → H₂O ⁻ &lt;b&gt;'); // every glyph as written, markup in text escaped
    expect(out).toHaveLength(1); // the outside picture is reported, never silently dropped
  });
  it('states its size and its paper, and embeds fonts as data only', () => {
    const text = buildSvg({ width: 320, height: 200, background: 'rgb(255, 255, 255)', fonts: [{ weight: 400, data: 'data:font/woff2;base64,AAAA' }], body: [] });
    expect(text.startsWith(`<svg xmlns="${SVG}"`)).toBe(true);
    expect(text).toMatch(/width="320" height="200" viewBox="0 0 320 200"/);
    expect(text).toContain('<rect width="320" height="200" fill="rgb(255, 255, 255)"');
    expect(text).toContain("@font-face{font-family:'IBM Plex Sans';font-weight:400;src:url(data:font/woff2;base64,AAAA) format('woff2')}");
    expect([...text.matchAll(/url\(([^)]*)\)/g)].every((m) => m[1]?.startsWith('data:') || m[1]?.startsWith('#'))).toBe(true);
  });
});
