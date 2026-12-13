// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePrinting, watchPrint } from './printing';

/** A window whose print media can be switched, as the print dialog (and a print emulation) switch it. */
function fakePrintMedia() {
  const listeners = new Set<(event: { matches: boolean }) => void>();
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: (_: string, listener: (event: { matches: boolean }) => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: (event: { matches: boolean }) => void) => listeners.delete(listener),
  }));
  return { set: (matches: boolean) => listeners.forEach((listener) => listener({ matches })), count: () => listeners.size };
}

const press = (init: KeyboardEventInit): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { ...init, cancelable: true, bubbles: true });
  window.dispatchEvent(event);
  return event;
};

describe('printing (step 8.6 B)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    window.dispatchEvent(new Event('afterprint'));
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });

  it('is told once when printing starts and once when it ends, by the print events or the print media', () => {
    const media = fakePrintMedia();
    const seen: string[] = [];
    const stop = watchPrint(() => seen.push('on'), () => seen.push('off'));
    window.dispatchEvent(new Event('beforeprint'));
    media.set(true);
    media.set(false);
    window.dispatchEvent(new Event('afterprint'));
    expect(seen).toEqual(['on', 'off']);
    stop();
    window.dispatchEvent(new Event('beforeprint'));
    expect(seen).toEqual(['on', 'off']);
    expect(media.count()).toBe(0);
  });

  // step 9.10: Chromium can hand over the "not print any more" of one printout after the next one has said `beforeprint`
  it('a late "not print" from the print media does not end a printing that the print events started', () => {
    const media = fakePrintMedia();
    const seen: string[] = [];
    const stop = watchPrint(() => seen.push('on'), () => seen.push('off'));
    window.dispatchEvent(new Event('beforeprint'));
    media.set(false);
    expect(seen).toEqual(['on']);
    media.set(true);
    window.dispatchEvent(new Event('afterprint'));
    expect(seen).toEqual(['on', 'off']);
    // with no print events (a print emulation), the media alone still starts and ends it
    media.set(true);
    media.set(false);
    expect(seen).toEqual(['on', 'off', 'on', 'off']);
    stop();
  });

  it('the hook is true only while printing, at once (the page is taken right after the event)', () => {
    fakePrintMedia();
    const view = renderHook(() => usePrinting());
    expect(view.result.current).toBe(false);
    act(() => void window.dispatchEvent(new Event('beforeprint')));
    expect(view.result.current).toBe(true);
    act(() => void window.dispatchEvent(new Event('afterprint')));
    expect(view.result.current).toBe(false);
    view.unmount();
  });

  it('Ctrl+P first lets the page draw: it prints only when nothing is pending', () => {
    fakePrintMedia();
    const print = vi.fn();
    vi.stubGlobal('print', print);
    const main = document.body.appendChild(document.createElement('main'));
    const pending = main.appendChild(document.createElement('p'));
    pending.setAttribute('data-pending', '');
    const seen: string[] = [];
    const stop = watchPrint(() => seen.push('on'), () => seen.push('off'));
    expect(press({ key: 'p', ctrlKey: true }).defaultPrevented).toBe(true);
    expect(seen).toEqual(['on']);
    vi.advanceTimersByTime(1_000);
    expect(print).not.toHaveBeenCalled();
    pending.remove();
    vi.advanceTimersByTime(500);
    expect(print).toHaveBeenCalledTimes(1);
    stop();
  });

  it('prints after 15 s even if a drawing never comes (the page then says it is still drawing)', () => {
    fakePrintMedia();
    const print = vi.fn();
    vi.stubGlobal('print', print);
    document.body.appendChild(document.createElement('main')).appendChild(document.createElement('p')).setAttribute('data-pending', '');
    const stop = watchPrint(() => undefined, () => undefined);
    press({ key: 'p', metaKey: true });
    vi.advanceTimersByTime(14_000);
    expect(print).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2_000);
    expect(print).toHaveBeenCalledTimes(1);
    stop();
  });

  // step 8.7b E: a printout taken before the drawings are in says so on the paper
  const NOTE = 'Some drawings are still loading';
  const waitingMain = (): HTMLElement => {
    const main = document.body.appendChild(document.createElement('main'));
    main.appendChild(document.createElement('p')).setAttribute('data-pending', '');
    return main;
  };

  it('the browser\x27s own Print cannot wait: with drawings pending the page says so, and the line goes afterwards', () => {
    fakePrintMedia();
    const main = waitingMain();
    const stop = watchPrint(() => undefined, () => undefined);
    window.dispatchEvent(new Event('beforeprint'));
    expect(main.textContent).toContain(NOTE);
    window.dispatchEvent(new Event('afterprint'));
    expect(main.textContent).not.toContain(NOTE);
    stop();
  });

  it('Ctrl+P that gives up after the wait prints the line; one that waited long enough does not', () => {
    fakePrintMedia();
    const printed: string[] = [];
    vi.stubGlobal('print', () => {
      window.dispatchEvent(new Event('beforeprint'));
      printed.push(document.querySelector('main')?.textContent ?? '');
      window.dispatchEvent(new Event('afterprint'));
    });
    const main = waitingMain();
    const stop = watchPrint(() => undefined, () => undefined);
    press({ key: 'p', ctrlKey: true });
    vi.advanceTimersByTime(5_000);
    expect(main.textContent, 'nothing is said while it still waits').not.toContain(NOTE);
    vi.advanceTimersByTime(12_000);
    expect(printed.at(-1)).toContain(NOTE);
    main.querySelector('[data-pending]')?.remove();
    press({ key: 'p', ctrlKey: true });
    vi.advanceTimersByTime(1_000);
    expect(printed).toHaveLength(2);
    expect(printed.at(-1)).not.toContain(NOTE);
    stop();
  });

  it('the line goes as soon as the drawings arrive while the page is still laid out for paper', () => {
    const media = fakePrintMedia();
    const main = waitingMain();
    const stop = watchPrint(() => undefined, () => undefined);
    media.set(true);
    expect(main.textContent).toContain(NOTE);
    main.querySelector('[data-pending]')?.remove();
    vi.advanceTimersByTime(500);
    expect(main.textContent).not.toContain(NOTE);
    stop();
  });

  it('leaves other keys alone, and Ctrl+P too when no page asked to be told', () => {
    fakePrintMedia();
    expect(press({ key: 'p', ctrlKey: true }).defaultPrevented).toBe(false);
    const stop = watchPrint(() => undefined, () => undefined);
    expect(press({ key: 'p' }).defaultPrevented).toBe(false);
    expect(press({ key: 'p', ctrlKey: true, shiftKey: true }).defaultPrevented).toBe(false);
    stop();
    expect(press({ key: 'p', ctrlKey: true }).defaultPrevented).toBe(false);
  });
});
