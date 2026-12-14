// @vitest-environment jsdom
/** The address follows the app (step 8.4g, G1): one history entry per view or record, reload and hashchange restore, a bad address is lost. */
import { act, cleanup, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createInspectorStore, createNavigatorUiStores } from '@/ui/state';
import type { AddressHost } from './address-state';
import { useAddress, type LostAddress } from './use-address';

const KNOWN: Record<string, readonly string[]> = { reagent: ['rg_1'], reaction: ['rxn_1'] };

function setup(ready = true, fromBoot = false, initialMode = 'navigator', noted?: string) {
  const ui = createNavigatorUiStores();
  const inspector = createInspectorStore();
  const modeRef = { set: (_: string) => {} };
  const host: AddressHost = {
    ui,
    inspector,
    has: (kind, id) => KNOWN[kind]?.includes(id) === true,
    views: ['navigator', 'chapters', 'reactions', 'reagents', 'settings'],
    setMode: (mode) => modeRef.set(mode),
    open: { reagents: (id) => { ui.reagents.getState().open(id); modeRef.set('reagents'); } },
    show: () => {},
  };
  const view = renderHook(() => {
    const [mode, setMode] = useState(initialMode);
    modeRef.set = setMode;
    const [lostAt, setLost] = useState<LostAddress>(null);
    useAddress(host, mode, ready, lostAt, setLost, fromBoot, noted);
    const change = (next: string): void => {
      setLost(null);
      setMode(next);
    };
    return { mode, setMode, change, lost: lostAt !== null && lostAt.mode === mode ? lostAt.what : null };
  });
  return { view, ui, inspector };
}

const hashes = (): number => history.length;

beforeEach(() => history.replaceState(null, '', '#'));
afterEach(cleanup);

describe('useAddress: an address written at boot (step 8.4g Part B, P4)', () => {
  it('does not carry the boot address over a view the reader has already chosen: it pushes the new view, so Back has an entry', () => {
    history.replaceState(null, '', '#/map');
    const start = hashes();
    // the reader chose Settings before the code arrived: the hook starts on 'settings' while the address still says the boot view
    const { view } = setup(true, true, 'settings');
    expect(view.result.current.mode).toBe('settings');
    expect(location.hash).toBe('#/settings');
    expect(hashes()).toBe(start + 1);
  });

  it('carries out an address changed after the boot one was written, before the code arrived (step 9.10)', () => {
    history.replaceState(null, '', '#/settings'); // the boot wrote #/map; the reader then typed this
    const start = hashes();
    const { view } = setup(true, true, 'navigator', '#/map');
    expect(view.result.current.mode).toBe('settings');
    expect(location.hash).toBe('#/settings');
    expect(hashes()).toBe(start);
  });

  it('shows the not-found screen for a bad address typed before the code arrived (step 9.10)', () => {
    history.replaceState(null, '', '#/nowhere');
    const { view } = setup(true, true, 'navigator', '#/map');
    expect(view.result.current.lost).toBe('bad');
    expect(location.hash).toBe('#/nowhere');
  });
});

describe('useAddress', () => {
  it('writes the first address by replacing, then one entry per change of view', () => {
    const start = hashes();
    const { view } = setup();
    expect(location.hash).toBe('#/map');
    expect(hashes()).toBe(start);
    act(() => view.result.current.setMode('settings'));
    expect(location.hash).toBe('#/settings');
    expect(hashes()).toBe(start + 1);
    act(() => view.result.current.setMode('settings'));
    expect(hashes()).toBe(start + 1);
  });

  it('makes ONE entry when a view and a record change together', () => {
    const start = hashes();
    const { view, inspector } = setup();
    act(() => {
      inspector.getState().open({ kind: 'reaction', id: 'rxn_1' });
      view.result.current.setMode('reactions');
    });
    expect(location.hash).toBe('#/reactions/rxn_1');
    expect(hashes()).toBe(start + 1);
  });

  it('restores the view and page from the address when the app is ready', () => {
    history.replaceState(null, '', '#/reagents/rg_1');
    const { view, ui } = setup();
    expect(view.result.current.mode).toBe('reagents');
    expect(ui.reagents.getState().reagentId).toBe('rg_1');
    expect(location.hash).toBe('#/reagents/rg_1');
  });

  it('waits for the app: nothing is written before it is ready', () => {
    history.replaceState(null, '', '#/settings');
    const { view } = setup(false);
    expect(view.result.current.mode).toBe('navigator');
    expect(location.hash).toBe('#/settings');
  });

  it('follows a hash change (Back and Forward) without making an entry', () => {
    const { view } = setup();
    const before = hashes();
    act(() => {
      history.replaceState(null, '', '#/chapters');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(view.result.current.mode).toBe('chapters');
    expect(hashes()).toBe(before);
  });

  it('does not write the old view back when another render comes between the URL moving (Back) and the hashchange event (step T, found by the e2e P4 spec: 2 of 40)', () => {
    const { view, ui } = setup();
    act(() => view.result.current.setMode('settings'));
    const entries = hashes();
    // Back has moved the URL; the hashchange event has not run yet, and something else renders the hook in between
    act(() => {
      history.replaceState(null, '', '#/map');
      ui.family.setState({});
    });
    expect(location.hash).toBe('#/map');
    expect(hashes()).toBe(entries);
    act(() => {
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(view.result.current.mode).toBe('navigator');
    expect(location.hash).toBe('#/map');
    expect(hashes()).toBe(entries);
  });

  it('says lost for a bad address and a missing record and leaves the address alone', () => {
    history.replaceState(null, '', '#/nowhere');
    const { view } = setup();
    expect(view.result.current.lost).toBe('bad');
    expect(location.hash).toBe('#/nowhere');
    act(() => view.result.current.change('chapters'));
    expect(view.result.current.lost).toBeNull();
    expect(location.hash).toBe('#/chapters');
    act(() => {
      history.replaceState(null, '', '#/reactions/rxn_9');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(view.result.current.lost).toBe('missing');
  });

  it('writes nothing while the full map owns the history entry, and writes once that entry is gone (Back of the full map)', () => {
    const { view } = setup();
    const start = hashes();
    act(() => history.pushState({ orn: 'full-map' }, ''));
    act(() => view.result.current.setMode('settings'));
    expect(location.hash).toBe('#/map');
    act(() => {
      history.replaceState(null, '', location.href);
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(location.hash).toBe('#/settings');
    expect(hashes()).toBe(start + 2);
  });
});
