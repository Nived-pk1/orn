/**
 * Test-only setup file of the main Vitest project (reviewer decision W1, step 6.6b): every window test file (src/app/window) pays the cold
 * editor render ONCE in its own `beforeAll`, before the file's hooks and tests, so no `findBy*` wait ever sees the first render of an
 * editor in a busy worker (the cause found in studio step G4). It needs the dialog and layout stubs the window tests use, so it sets them
 * up for the warm-up and puts the originals back afterwards: a test file's own setup is unchanged. It also loads the lazy Reactions and Precursors
 * hosts once (7.2b: `reactions-window` failed twice under a busy machine; alone it opens in 0.47 s before and after the step). No wait is raised anywhere (the one central wait limit is `hang-guard.ts`).
 */
import { beforeAll, beforeEach, expect } from 'vitest';
import { HANG_GUARD_MS } from './hang-guard';

// Every `findBy*` and `waitFor` of the DOM tests waits up to the one central hang guard (default 1 s), so a busy laptop cannot fail a correct test (docs/TEST_STRATEGY.md §1).
beforeAll(async () => {
  if (typeof document === 'undefined') return;
  const { configure } = await import('@testing-library/react');
  configure({ asyncUtilTimeout: HANG_GUARD_MS });
});

// The window writes the address after `#` (step 8.4g, G1); a test is a fresh visit, so each one starts without it (a reload keeps it: render twice).
beforeEach(() => {
  if (typeof history !== 'undefined' && location.hash !== '') history.replaceState(null, '', location.pathname + location.search);
});

const IN_WINDOW_TESTS = /[\\/]src[\\/]app[\\/]window[\\/]/;

beforeAll(async () => {
  if (typeof document === 'undefined' || !IN_WINDOW_TESTS.test(expect.getState().testPath ?? '')) return;
  const element = HTMLElement.prototype;
  const dialog = HTMLDialogElement.prototype as { showModal?: () => void; close?: () => void };
  const saved = {
    offsetHeight: Object.getOwnPropertyDescriptor(element, 'offsetHeight'),
    rect: element.getBoundingClientRect,
    showModal: dialog.showModal,
    close: dialog.close,
    observer: (globalThis as { ResizeObserver?: unknown }).ResizeObserver,
    scroll: (Element.prototype as { scrollIntoView?: () => void }).scrollIntoView,
  };
  const [{ stubDialog }, { fakeLayout }, { warmEditors }, { prefetchPalette }] = await Promise.all([
    import('./window-kit'),
    import('./inspector-kit'),
    import('./editor-warmup'),
    import('@/app/window/lazy-palette'),
  ]);
  try {
    await prefetchPalette();
    await import('@/features/workbench/layer');
    await import('@/app/window/editor-session');
    // the Reactions and Precursors hosts are lazy chunks (7.1b, 7.2a): their first load is paid here, not inside a `findBy*` wait (7.2b)
    await Promise.all([import('@/app/window/reactions-host'), import('@/app/window/precursors-host')]);
    stubDialog();
    fakeLayout();
    (globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    };
    (Element.prototype as { scrollIntoView?: () => void }).scrollIntoView ??= () => undefined;
    await warmEditors();
  } finally {
    if (saved.offsetHeight === undefined) Reflect.deleteProperty(element, 'offsetHeight');
    else Object.defineProperty(element, 'offsetHeight', saved.offsetHeight);
    element.getBoundingClientRect = saved.rect;
    dialog.showModal = saved.showModal;
    dialog.close = saved.close;
    (globalThis as { ResizeObserver?: unknown }).ResizeObserver = saved.observer;
    (Element.prototype as { scrollIntoView?: () => void }).scrollIntoView = saved.scroll;
  }
});
