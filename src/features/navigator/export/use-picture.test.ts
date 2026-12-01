// @vitest-environment jsdom
/** Step 8.7b D: a picture that fails is logged with its cause; a missing arrow key is reported as missing. */
import { describe, expect, it, vi } from 'vitest';
import type { NavigatorPorts } from '../contracts';
import { keyCheck } from './map-picture';
import { NO_FILE, savePicture } from './use-picture';

describe('savePicture', () => {
  it('logs the message of what went wrong', async () => {
    const log = vi.fn();
    const answer = await savePicture({ stage: document.body, name: 'x', format: 'svg', ports: { log } as unknown as NavigatorPorts, picture: () => Promise.reject(new Error('boom in the sheet')) });
    expect(answer).toBe(NO_FILE);
    expect(log).toHaveBeenCalledWith('export', 'a picture could not be made: boom in the sheet');
  });
});

describe('keyCheck', () => {
  /** A sheet with a map that has arrows or not, and the key under it or not. */
  const sheet = (arrows: boolean, key: boolean): Element => {
    const div = document.createElement('div');
    const map = div.appendChild(document.createElement('svg'));
    if (arrows) map.appendChild(document.createElement('g')).setAttribute('data-edge-id', 'e1');
    if (key) {
      const under = div.appendChild(document.createElement('div'));
      under.setAttribute('data-export-key', '');
      under.appendChild(document.createElement('ul')).setAttribute('data-arrow-key', '');
    }
    return div;
  };
  const missingOf = (arrows: boolean, key: boolean): string[] => {
    const missing: string[] = [];
    keyCheck(sheet(arrows, key), (what) => missing.push(what));
    return missing;
  };

  it('arrows without the key are reported', () => {
    expect(missingOf(true, false)).toEqual(['the arrow key']);
  });
  it('arrows with the key, or no arrows at all, are fine', () => {
    expect(missingOf(true, true)).toEqual([]);
    expect(missingOf(false, false)).toEqual([]);
  });
});
