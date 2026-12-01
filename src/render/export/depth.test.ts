// @vitest-environment jsdom
/** Step 8.7b D: the two walks over the page stop at a depth, and say so (CLAUDE.md section 3; nothing silent). */
import { describe, expect, it } from 'vitest';
import { domShapes } from './dom-to-svg';
import { cloneSvg, type CopyEnv } from './svg-clone';

const env = (): { readonly missing: string[]; readonly env: CopyEnv } => {
  const missing: string[] = [];
  return { missing, env: { blobOf: () => undefined, missing: (what) => missing.push(what) } };
};
function nest(deep: number, make: () => Element): Element {
  const top = make();
  let at = top;
  for (let i = 0; i < deep; i += 1) at = at.appendChild(make());
  return top;
}
const SVG = 'http://www.w3.org/2000/svg';

describe('depth bound', () => {
  it('a page part nested past the bound is reported as missing, once or more, never walked on', async () => {
    const got = env();
    await domShapes(nest(200, () => document.createElement('div')), { left: 0, top: 0 }, got.env);
    expect(got.missing).toContain('a part nested too deep');
  });

  it('an inline drawing nested past the bound is reported too', async () => {
    const got = env();
    await cloneSvg(nest(200, () => document.createElementNS(SVG, 'g')), got.env);
    expect(got.missing).toContain('a part nested too deep');
  });

  it('what the app draws (a few dozen levels at most) is whole', async () => {
    const got = env();
    await domShapes(nest(40, () => document.createElement('div')), { left: 0, top: 0 }, got.env);
    await cloneSvg(nest(40, () => document.createElementNS(SVG, 'g')), got.env);
    expect(got.missing).toEqual([]);
  });
});
