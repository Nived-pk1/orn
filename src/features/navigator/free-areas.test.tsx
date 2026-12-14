// @vitest-environment jsdom
/** Step 9.10: before the wide screen's toolbar has arrived there is nothing to measure, so nothing is reported: the fit keeps the resting room. */
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { manualFrames } from '@/test-support/viewport-kit';
import { FreeAreas } from './free-areas';

const frames = manualFrames();
beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', frames.schedule);
  vi.stubGlobal('cancelAnimationFrame', frames.cancel);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('FreeAreas with no control in the area yet', () => {
  it('reports nothing on a wide screen', () => {
    const onInsets = vi.fn();
    render(<FreeAreas area={document.createElement('div')} onInsets={onInsets} />);
    frames.run();
    expect(onInsets).not.toHaveBeenCalled();
  });

  it('reports the plain margins on the phone, whose first view waits for the answer', () => {
    const onInsets = vi.fn();
    render(<FreeAreas area={document.createElement('div')} onInsets={onInsets} onPhoneBox={() => undefined} />);
    frames.run();
    expect(onInsets).toHaveBeenCalled();
  });
});
