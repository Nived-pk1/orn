/** Step 9.9: the ports refuse in words whatever the page showed: a mode that cannot write, a mandatory snapshot, a change that can be undone. */
import { describe, expect, it, vi } from 'vitest';
import type { WindowServices } from './context';
import { snapshotPortsOf, storagePortsOf } from './maintenance-ports';

function rig(over: { mode?: string; canUndo?: boolean; save?: string; operation?: boolean; restored?: unknown } = {}) {
  const adapter = {
    listSnapshots: async () => [{ id: 'a', reason: 'pre_import' }, { id: 'b', reason: 'manual' }],
    deleteSnapshot: vi.fn(async () => undefined),
    createSnapshot: vi.fn(async () => undefined),
    maintenance: {
      unusedBlobs: vi.fn(async () => ({ ok: true, unused: { sha256s: ['aa'], bytes: 3 } })),
      removeUnusedBlobs: vi.fn(async () => ({ ok: true, removed: 1, bytes: 3 })),
      clearCache: vi.fn(async () => ({ rows: 2, bytes: 9 })),
      cacheUsage: async () => ({ rows: 2, bytes: 9 }),
    },
    listUnverifiedAssetBlobs: async () => [],
  };
  const services = {
    persistence: adapter,
    status: { get: () => ({ mode: over.mode ?? 'writer', reason: 'other_tab_is_writer', detail: null, storage: { persistence: 'persisted', message: null }, save: { state: over.save ?? 'saved', pendingRevisions: over.save === undefined ? 0 : 1 }, operation: over.operation === true ? {} : null }) },
    store: { isReadOnly: () => over.mode === 'follower', getState: () => ({}), getRevision: () => 3, canUndo: () => over.canUndo === true, canRedo: () => false },
    flows: { restore: vi.fn(async () => over.restored ?? { ok: false, message: 'it is damaged' }) },
  } as unknown as WindowServices;
  return { adapter, services };
}

describe('snapshot ports', () => {
  it('never deletes a mandatory copy', async () => {
    const { adapter, services } = rig();
    expect((await snapshotPortsOf(services).remove('a')).ok).toBe(false);
    expect(adapter.deleteSnapshot).not.toHaveBeenCalled();
    expect((await snapshotPortsOf(services).remove('b')).ok).toBe(true);
    expect(adapter.deleteSnapshot).toHaveBeenCalledWith('b');
    expect((await snapshotPortsOf(services).remove('zz')).message).toBe('That snapshot is no longer there.');
  });

  it('a restore that fails says nothing was changed', async () => {
    expect(await snapshotPortsOf(rig().services).restore('b')).toEqual({ ok: false, message: 'Nothing was changed: it is damaged' });
  });

  it('a restore that could not be saved is not called a success', async () => {
    const answer = await snapshotPortsOf(rig({ restored: { ok: true, saved: false, sessionOnly: false, notes: [] } }).services).restore('b');
    expect(answer).toMatchObject({ ok: false, message: expect.stringContaining('could NOT be saved') });
  });

  it('nothing is changed while an import, restore or export runs', async () => {
    const { adapter, services } = rig({ operation: true });
    expect((await snapshotPortsOf(services).remove('b')).message).toContain('is running');
    expect((await storagePortsOf(services).countUnused()).ok).toBe(false);
    expect(adapter.deleteSnapshot).not.toHaveBeenCalled();
  });

  it('a follower tab changes nothing', async () => {
    const { adapter, services } = rig({ mode: 'follower' });
    const ports = snapshotPortsOf(services);
    for (const answer of [await ports.create(), await ports.remove('b'), await ports.restore('b')]) expect(answer.message).toContain('Another tab');
    expect(adapter.createSnapshot).not.toHaveBeenCalled();
    expect(adapter.deleteSnapshot).not.toHaveBeenCalled();
    expect((await storagePortsOf(services).clearCache()).ok).toBe(false);
  });
});

describe('storage ports', () => {
  it('no picture file is removed while a change can still be undone', async () => {
    const { adapter, services } = rig({ canUndo: true });
    const ports = storagePortsOf(services);
    expect(await ports.countUnused()).toMatchObject({ ok: false, message: expect.stringContaining('Reload the page') });
    expect((await ports.removeUnused(['aa'])).ok).toBe(false);
    expect(adapter.maintenance.removeUnusedBlobs).not.toHaveBeenCalled();
  });

  it.each(['failed', 'saving', 'retrying'])('no picture file is counted or removed while the save is %s', async (save) => {
    const { adapter, services } = rig({ save });
    expect(await storagePortsOf(services).countUnused()).toMatchObject({ ok: false, message: expect.stringContaining('not saved') });
    expect((await storagePortsOf(services).removeUnused(['aa'])).ok).toBe(false);
    expect(adapter.maintenance.unusedBlobs).not.toHaveBeenCalled();
  });

  it('counts, removes what was counted, and reports usage only when the browser says', async () => {
    const { adapter, services } = rig();
    const ports = storagePortsOf(services, { estimate: async () => ({ usage: 1, quota: 2 }) });
    expect(await ports.countUnused()).toEqual({ ok: true, sha256s: ['aa'], bytes: 3 });
    expect(await ports.removeUnused(['aa'])).toEqual({ ok: true, message: 'Removed 1 picture file.' });
    expect(adapter.maintenance.removeUnusedBlobs).toHaveBeenCalledWith(['aa']);
    expect(await ports.report()).toMatchObject({ usage: 1, quota: 2, cache: { rows: 2 } });
    expect(await storagePortsOf(services, undefined).report()).not.toHaveProperty('usage');
  });
});
