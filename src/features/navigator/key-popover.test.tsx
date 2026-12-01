// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KeyPopover } from './key-popover';

afterEach(cleanup);

/** Presses Esc in the very commit that puts the popover on screen: before any passive effect has had a turn. */
function PressedAtOnce() {
  useLayoutEffect(() => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  }, []);
  return null;
}

describe('the Key popover (8.7: WebKit lost an Esc pressed as soon as it showed)', () => {
  it('listens for Esc from the moment it is on screen', () => {
    const onClose = vi.fn();
    render(
      <div>
        <KeyPopover items={[]} keys={{ within: false, unclassified: undefined } as never} onClose={onClose} />
        <PressedAtOnce />
      </div>,
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
