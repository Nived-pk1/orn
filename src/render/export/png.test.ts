// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { svgToPng } from './png';

/** A browser whose canvas holds `alpha` in the far corner after drawing (an engine over its canvas limit draws nothing and says nothing). */
function browser(over: { alpha?: number; context?: boolean; clamp?: boolean } = {}) {
  vi.stubGlobal(
    'Image',
    class {
      src = '';
      decode = (): Promise<void> => Promise.resolve();
    },
  );
  Object.assign(URL, { createObjectURL: () => 'blob:picture', revokeObjectURL: () => undefined });
  const read: number[][] = [];
  const context = {
    drawImage: () => undefined,
    getImageData: (...at: number[]) => {
      read.push(at);
      return { data: [255, 255, 255, over.alpha ?? 255] };
    },
  };
  const real = document.createElement.bind(document);
  vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
    if (tag !== 'canvas') return real(tag);
    const size = { width: 0, height: 0 };
    return {
      set width(value: number) {
        size.width = over.clamp === true ? 0 : value;
      },
      get width() {
        return size.width;
      },
      set height(value: number) {
        size.height = value;
      },
      get height() {
        return size.height;
      },
      getContext: () => (over.context === false ? null : context),
      toBlob: (done: (blob: Blob) => void) => done(new Blob(['png'], { type: 'image/png' })),
    };
  }) as typeof document.createElement);
  return { read };
}

describe('svgToPng (step 8.7: a failure is a value, never a blank or broken file)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('answers the PNG when the canvas was painted, having looked at its far corner (the paper covers everything)', async () => {
    const seen = browser();
    expect((await svgToPng('<svg/>', 300, 200))?.type).toBe('image/png');
    expect(seen.read).toEqual([[599, 399, 1, 1]]);
  });

  it('answers nothing for a canvas the browser could not paint (too large for it)', async () => {
    browser({ alpha: 0 });
    expect(await svgToPng('<svg/>', 9_000, 20_000)).toBeUndefined();
  });

  it('answers nothing when there is no context or the size was refused', async () => {
    browser({ context: false });
    expect(await svgToPng('<svg/>', 10, 10)).toBeUndefined();
    vi.restoreAllMocks();
    browser({ clamp: true });
    expect(await svgToPng('<svg/>', 10, 10)).toBeUndefined();
  });
});
