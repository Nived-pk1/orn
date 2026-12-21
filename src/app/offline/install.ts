/**
 * Offline and "new version" (step 9.7), the part in the initial file: it only listens. A part of the app that fails to load is remembered
 * even before the panel is there; the panel (words, buttons, the service worker) is loaded right at start, so it is already in memory when
 * a later load fails after a deploy or without a connection.
 */
import type { LoadFailures, Panel } from './types';

export function installOffline(options: { readonly worker: boolean }, target: Window = window, load: () => Promise<Panel> = () => import('./panel')): void {
  let failed = false;
  const listeners = new Set<() => void>();
  // every failed dynamic import of the build raises this, awaited or not
  target.addEventListener('vite:preloadError', () => {
    failed = true;
    listeners.forEach((listener) => listener());
  });
  const failures: LoadFailures = {
    seen: () => failed,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  // if even the panel cannot load, the failure event above has nothing to show it with: say so in the console rather than nowhere
  void load().then(
    (panel) => panel.showPanel(failures, options),
    (error: unknown) => console.warn('The offline notice could not be loaded', error),
  );
}
