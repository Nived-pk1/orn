// @vitest-environment jsdom
/**
 * The Study-only switch for the Check and compare page (15 Dec ruling): while the page is under review, Study has no rail item, no choice in the phone's Explore
 * select, and a remembered or typed "tools" lands on Reactions; Studio keeps all of it. Both editions are loaded once, as in study-chrome-window.
 */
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
  const { PHONE_QUERIES } = await import('@/ui/hooks');
  kit.stubDialog();
  fakeLayout();
  globalThis.ResizeObserver ??= class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
  return { ...rtl, ...kit, demoState, PHONE_QUERIES };
}
type Loaded = Awaited<ReturnType<typeof load>>;
const loaded = { study: await load('study'), studio: await load('studio') };
afterEach(() => {
  loaded.study.cleanup();
  loaded.studio.cleanup();
  vi.unstubAllGlobals();
});

const asPhone = (k: Loaded) => vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === k.PHONE_QUERIES[0], media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));

describe('Check and compare', () => {
  it('desktop: Study has no rail item, Studio has it', () => {
    for (const [edition, shown] of [['study', false], ['studio', true]] as const) {
      const k = loaded[edition];
      k.renderWithApp(k.fakeApp({ state: k.demoState(), navigator: { depictions: true } }));
      const rail = k.within(k.screen.getByRole('navigation', { name: 'Modes' }));
      expect(rail.queryByText('Check and compare') !== null).toBe(shown);
      k.cleanup();
    }
  });

  it('phone: the Explore select lists it in Studio only, and a remembered "tools" shows Reactions in Study', async () => {
    for (const [edition, shown] of [['study', false], ['studio', true]] as const) {
      const k = loaded[edition];
      asPhone(k);
      const app = k.fakeApp({ state: k.demoState(), navigator: { depictions: true } });
      app.navigator.ui.explorer.getState().setLast('tools');
      k.renderWithApp(app);
      k.fireEvent.click(k.within(k.screen.getByRole('navigation', { name: 'Home' })).getByRole('button', { name: 'Explore' }));
      const select = (await k.screen.findByLabelText('Show:')) as HTMLSelectElement;
      expect([...select.options].some((o) => o.text === 'Check and compare')).toBe(shown);
      expect(select.value).toBe(shown ? 'tools' : 'reactions');
      k.cleanup();
    }
  });
});
