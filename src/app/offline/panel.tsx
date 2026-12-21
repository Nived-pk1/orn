/** The one notice of step 9.7: ready without a connection, not saved, a new version, or a part that did not load. */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { Button } from '@/ui/primitives';
import type { LoadFailures } from './types';
import { createOffline, type OfflineController, type OfflineState } from './service-worker';
import styles from './panel.module.css';

/** The good news leaves by itself; everything else waits to be answered. */
export const READY_SHOWN_MS = 8_000;

const WORDS: Readonly<Record<Exclude<OfflineState, 'quiet'> | 'load_failed', string>> = {
  ready: 'Ready to use without a connection.',
  not_saved: 'This app could not be saved for use without a connection, so nothing works offline yet.',
  update: 'A new version is ready.',
  load_failed: 'A part of the app could not be loaded. Reload to get it.',
};

export function OfflinePanel(props: { readonly offline: OfflineController; readonly failures: LoadFailures }) {
  const state = useSyncExternalStore(props.offline.subscribe, props.offline.get);
  const failed = useSyncExternalStore(props.failures.subscribe, props.failures.seen);
  const [dismissed, setDismissed] = useState<string | undefined>(undefined);
  const which = state === 'update' ? 'update' : failed ? 'load_failed' : state === 'quiet' ? undefined : state;
  useEffect(() => {
    if (which !== 'ready') return undefined;
    const timer = setTimeout(() => setDismissed('ready'), READY_SHOWN_MS);
    return () => clearTimeout(timer);
  }, [which]);
  if (which === undefined || which === dismissed) return null;
  return (
    <div className={styles.panel} role="status" aria-label="App version">
      <span>{WORDS[which]}</span>
      {which === 'update' || which === 'load_failed' ? (
        <Button variant="primary" onClick={() => props.offline.reload()}>
          Reload
        </Button>
      ) : null}
      <Button variant="quiet" onClick={() => setDismissed(which)}>
        {which === 'update' || which === 'load_failed' ? 'Later' : 'OK'}
      </Button>
    </div>
  );
}

export function showPanel(failures: LoadFailures, options: { readonly worker: boolean }): void {
  const offline = createOffline({
    container: options.worker ? window.navigator.serviceWorker : undefined,
    reloadPage: () => window.location.reload(),
    onVisible: (check) => document.addEventListener('visibilitychange', () => (document.visibilityState === 'visible' ? check() : undefined)),
  });
  const host = document.createElement('div');
  document.body.appendChild(host);
  createRoot(host).render(<OfflinePanel offline={offline} failures={failures} />);
}
