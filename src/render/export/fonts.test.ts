// @vitest-environment jsdom
/** Step 8.7b D: the font files are fetched until they have arrived once, then kept. */
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllGlobals());

describe('appFonts', () => {
  it('a failure is tried again; a success is kept', async () => {
    let ok = false;
    const fetched = vi.fn(async () => ({ ok, arrayBuffer: async () => new ArrayBuffer(4) }));
    vi.stubGlobal('fetch', fetched);
    const { appFonts } = await import('./fonts');
    expect(await appFonts()).toBeUndefined();
    ok = true;
    expect(await appFonts()).toHaveLength(2);
    const after = fetched.mock.calls.length;
    expect(await appFonts()).toHaveLength(2);
    expect(fetched.mock.calls.length).toBe(after);
  });
});
