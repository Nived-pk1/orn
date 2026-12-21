/**
 * The page's side of the service worker (step 9.7): register, and say what state it is in. The new worker waits; only `reload` lets it take
 * over, and the page reloads when it has. A page that did not ask and is taken over is told, never reloaded.
 */
export type OfflineState =
  /** Nothing to say: no service worker here, or one is at work and there is nothing new. */
  | 'quiet'
  /** The first install finished: everything is cached. */
  | 'ready'
  /** The first install failed: nothing is offline. */
  | 'not_saved'
  /** A new version is waiting, or has taken this page over. */
  | 'update';

export interface OfflineController {
  get(): OfflineState;
  subscribe(listener: () => void): () => void;
  reload(): void;
}

export interface OfflineDeps {
  readonly container: ServiceWorkerContainer | undefined;
  readonly reloadPage: () => void;
  readonly onVisible: (check: () => void) => void;
}

export function createOffline(deps: OfflineDeps): OfflineController {
  let state: OfflineState = 'quiet';
  let waiting: ServiceWorker | undefined;
  let asked = false;
  const listeners = new Set<() => void>();
  const set = (next: OfflineState): void => {
    state = next;
    listeners.forEach((listener) => listener());
  };

  async function start(container: ServiceWorkerContainer): Promise<void> {
    let controlled = container.controller !== null;
    container.addEventListener('controllerchange', () => {
      if (asked) deps.reloadPage();
      // the first claim of a first install is not news; every takeover after it is
      else if (controlled) set('update');
      controlled = true;
    });
    const registration = await container.register('/sw.js');
    const offer = (worker: ServiceWorker): void => {
      waiting = worker;
      set('update');
    };
    const watch = (worker: ServiceWorker): void => {
      // the very first install of this site: asked now, because the page is claimed before the worker says "activated"
      const first = !controlled && registration.active === null;
      const look = (): void => {
        if (worker.state === 'installed' && container.controller !== null) offer(worker);
        else if (worker.state === 'activated' && first) set('ready');
        else if (worker.state === 'redundant' && first && registration.active === null) set('not_saved');
      };
      worker.addEventListener('statechange', look);
      look();
    };
    if (registration.waiting !== null && controlled) offer(registration.waiting);
    else if (registration.installing !== null) watch(registration.installing);
    registration.addEventListener('updatefound', () => {
      if (registration.installing !== null) watch(registration.installing);
    });
    // without a connection the check fails; the next look asks again
    deps.onVisible(() => void registration.update().catch(() => undefined));
  }

  if (deps.container !== undefined) {
    const container = deps.container;
    // no worker at all (a browser that refuses them, or no connection for sw.js): nothing was promised offline, so the page is not covered
    // with a message about it; the console has the reason, and the next load tries again
    start(container).catch((error: unknown) => console.warn('No service worker: this app does not work without a connection', error));
  }

  return {
    get: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    reload() {
      if (waiting === undefined || waiting.state !== 'installed') return deps.reloadPage();
      asked = true;
      waiting.postMessage('skip-waiting');
    },
  };
}
