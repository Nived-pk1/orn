// @vitest-environment jsdom
/** Step 9.7: the page side: what is said for each state, that nothing takes over or reloads unasked, and a load that failed. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installOffline } from './install';
import type { LoadFailures } from './types';
import { OfflinePanel } from './panel';
import { createOffline } from './service-worker';

afterEach(cleanup);

class FakeWorker extends EventTarget {
  posted: unknown[] = [];
  state = 'installing';
  postMessage(data: unknown): void {
    this.posted.push(data);
  }
  become(state: string): void {
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }
}
class FakeRegistration extends EventTarget {
  installing: FakeWorker | null = null;
  waiting: FakeWorker | null = null;
  active: FakeWorker | null = null;
  update = vi.fn(async () => undefined);
}
function rig(options: { controlled?: boolean; installing?: FakeWorker; waiting?: FakeWorker; fails?: boolean } = {}) {
  const registration = new FakeRegistration();
  registration.installing = options.installing ?? null;
  registration.waiting = options.waiting ?? null;
  const container = Object.assign(new EventTarget(), {
    controller: options.controlled === true ? {} : null,
    register: vi.fn(async () => {
      if (options.fails === true) throw new Error('no');
      return registration;
    }),
  });
  const reloadPage = vi.fn();
  let visible = (): void => undefined;
  const offline = createOffline({ container: container as unknown as ServiceWorkerContainer, reloadPage, onVisible: (check) => (visible = check) });
  return { offline, container, registration, reloadPage, look: () => visible() };
}
const tick = () => act(async () => new Promise<void>((done) => setTimeout(done, 0)));
const none: LoadFailures = { seen: () => false, subscribe: () => () => undefined };
const words = () => screen.queryByRole('status')?.textContent ?? '';

describe('offline panel', () => {
  it('says "ready" only when the first install has finished, and never reloads for the first claim', async () => {
    const worker = new FakeWorker();
    const r = rig({ installing: worker });
    render(<OfflinePanel offline={r.offline} failures={none} />);
    await tick();
    expect(words()).toBe('');
    act(() => worker.become('installed'));
    expect(words()).toBe('');
    act(() => {
      r.container.dispatchEvent(new Event('controllerchange'));
      worker.become('activated');
    });
    expect(words()).toContain('Ready to use without a connection.');
    expect(r.reloadPage).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('a first install that fails says nothing is offline', async () => {
    const worker = new FakeWorker();
    const r = rig({ installing: worker });
    render(<OfflinePanel offline={r.offline} failures={none} />);
    await tick();
    act(() => worker.become('redundant'));
    expect(words()).toContain('nothing works offline yet');
  });

  it('a browser that refuses the worker is promised nothing and shown nothing over the page', async () => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const refused = rig({ fails: true });
    render(<OfflinePanel offline={refused.offline} failures={none} />);
    await tick();
    expect(words()).toBe('');
    expect(warned).toHaveBeenCalledTimes(1);
    warned.mockRestore();
  });

  it('a new version waits; Reload tells it to take over and reloads once it has', async () => {
    const worker = new FakeWorker();
    worker.state = 'installed';
    const r = rig({ controlled: true, waiting: worker });
    render(<OfflinePanel offline={r.offline} failures={none} />);
    await tick();
    expect(words()).toContain('A new version is ready.');
    expect(worker.posted).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(worker.posted).toEqual(['skip-waiting']);
    expect(r.reloadPage).not.toHaveBeenCalled();
    act(() => void r.container.dispatchEvent(new Event('controllerchange')));
    expect(r.reloadPage).toHaveBeenCalledTimes(1);
  });

  it('a page taken over without asking is told, not reloaded; a look at the tab checks for an update', async () => {
    const r = rig({ controlled: true });
    render(<OfflinePanel offline={r.offline} failures={none} />);
    await tick();
    r.look();
    expect(r.registration.update).toHaveBeenCalledTimes(1);
    act(() => void r.container.dispatchEvent(new Event('controllerchange')));
    expect(words()).toContain('A new version is ready.');
    expect(r.reloadPage).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(r.reloadPage).toHaveBeenCalledTimes(1);
  });

  it('a first visit that is later taken over says "new version", never "ready" again', async () => {
    const first = new FakeWorker();
    const r = rig({ installing: first });
    render(<OfflinePanel offline={r.offline} failures={none} />);
    await tick();
    act(() => {
      r.container.dispatchEvent(new Event('controllerchange'));
      r.container.controller = {};
      r.registration.active = first;
      first.become('activated');
    });
    const next = new FakeWorker();
    act(() => {
      r.registration.installing = next;
      r.registration.dispatchEvent(new Event('updatefound'));
      next.become('installed');
    });
    expect(words()).toContain('A new version is ready.');
    act(() => {
      r.container.dispatchEvent(new Event('controllerchange'));
      next.become('activated');
    });
    expect(words()).toContain('A new version is ready.');
    expect(r.reloadPage).not.toHaveBeenCalled();
  });

  it('a part that failed to load, even before the panel was there, is said; without a worker too (Studio)', async () => {
    const target = new EventTarget() as unknown as Window;
    let failures: LoadFailures = none;
    installOffline({ worker: false }, target, async () => ({ showPanel: (f: LoadFailures) => void (failures = f) }));
    target.dispatchEvent(new Event('vite:preloadError'));
    await tick();
    const reload = vi.fn();
    render(<OfflinePanel offline={createOffline({ container: undefined, reloadPage: reload, onVisible: () => undefined })} failures={failures} />);
    expect(words()).toContain('A part of the app could not be loaded.');
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(reload).toHaveBeenCalled();
  });
});
