// @vitest-environment jsdom
/** Step 9.8: Diagnostics is reached from Settings, not the rail. Since 9.9 Study has Quarantine, Snapshots and Storage; Studio has all six. */
import { afterEach, describe, expect, it, vi } from 'vitest';

type Edition = 'study' | 'studio';

async function load(edition: Edition) {
  vi.resetModules();
  vi.stubGlobal('__ORN_EDITION__', edition);
  const rtl = await import('@testing-library/react');
  const kit = await import('@/test-support/window-kit');
  const { demoState } = await import('@/test-support/app-boot-kit');
  const { fakeLayout } = await import('@/test-support/inspector-kit');
  await (await import('@/app/window/my-records-host')).prefetchLateKeys();
  kit.stubDialog();
  fakeLayout();
  globalThis.ResizeObserver ??= class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
  return { ...rtl, ...kit, demoState };
}
let current: Awaited<ReturnType<typeof load>> | undefined;
afterEach(() => {
  current?.cleanup();
  vi.unstubAllGlobals();
});

/** One edition per test: the lazy chunks resolve in the module registry that is current when they load (see edition-window). */
async function open(edition: Edition) {
  const k = await load(edition);
  current = k;
  k.renderWithApp(k.fakeApp({ state: k.demoState(), navigator: { depictions: true } }));
  const rail = k.within(k.screen.getByRole('navigation', { name: 'Modes' }));
  expect(rail.queryByText('Diagnostics')).toBeNull(); // not in the rail
  k.fireEvent.click(rail.getByText('Settings'));
  k.fireEvent.click(await k.screen.findByRole('button', { name: 'Open Diagnostics' }));
  return k;
}

describe('Diagnostics', () => {
  it('Study: Quarantine, Snapshots and Storage only', async () => {
    const k = await open('study');
    expect(await k.screen.findByRole('heading', { name: 'Diagnostics', level: 1 })).toBeTruthy();
    const tabs = k.within(k.screen.getByRole('tablist', { name: 'Diagnostics' })).getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(['Quarantine', 'Snapshots', 'Storage']);
    expect(await k.screen.findByRole('region', { name: 'Quarantine' })).toBeTruthy();
    expect(k.screen.queryByRole('button', { name: /^Restore/ })).toBeNull();
  });

  it('Studio: all six tabs', async () => {
    const k = await open('studio');
    const tabs = (await k.screen.findAllByRole('tab')).map((t) => t.textContent);
    expect(tabs).toEqual(['Findings', 'Quarantine', 'Snapshots', 'Storage', 'Performance', 'Status']);
    expect(await k.screen.findByRole('region', { name: 'Findings' })).toBeTruthy();
    k.fireEvent.click(k.screen.getByRole('tab', { name: 'Quarantine' }));
    expect(await k.screen.findByRole('region', { name: 'Quarantine' })).toBeTruthy();
  });
});
