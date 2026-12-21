/**
 * What the Snapshots and Storage pages are given by the app (step 9.9), over the persistence adapter and the restore flow. Every mode that
 * cannot write refuses in words; the pages never see the adapter.
 */
import { isMandatory, type Said, type SnapshotPorts, type StoragePorts } from '@/features/diagnostics';
import type { WindowServices } from './context';
import { blockedWords } from './diagnostics-ports';

const NOTHING_KEPT = 'Nothing is saved in this session.';
const UNDO_FIRST = 'A change made in this tab can still be undone, and undoing it may need a picture file. Reload the page, then remove unused files.';
const failed = (error: unknown): Said => ({ ok: false, message: `It did not work: ${error instanceof Error ? error.message : String(error)}` });

const BUSY = 'An import, restore or export is running. Try again when it has finished.';
const UNSAVED = 'The last changes are not saved yet, so it is not known which picture files are needed. Wait until the status line says Saved, or export your data and reload.';

const blockedOf = (services: WindowServices) => (): string | undefined =>
  blockedWords(services.status.get(), services.store.isReadOnly()) ?? (services.status.get().operation === null ? undefined : BUSY);

/** Why picture files cannot be counted or removed now: the search reads what is SAVED, so everything must be saved and nothing undoable. */
function sweepBlocked(services: WindowServices, blocked: () => string | undefined): string | undefined {
  const { save } = services.status.get();
  if (save !== null && (save.state !== 'saved' || save.pendingRevisions > 0)) return blocked() ?? UNSAVED;
  return blocked() ?? (services.store.canUndo() || services.store.canRedo() ? UNDO_FIRST : undefined);
}

export function snapshotPortsOf(services: WindowServices): SnapshotPorts {
  const adapter = services.persistence;
  const blocked = blockedOf(services);
  const guarded = async (action: () => Promise<Said>): Promise<Said> => {
    const why = blocked();
    if (why !== undefined) return { ok: false, message: why };
    return action().catch(failed);
  };
  return {
    blocked,
    list: async () => (adapter === undefined ? undefined : adapter.listSnapshots()),
    create: () =>
      guarded(async () => {
        if (adapter === undefined) return { ok: false, message: NOTHING_KEPT };
        await adapter.createSnapshot('manual', services.store.getState(), services.store.getRevision());
        return { ok: true, message: 'A snapshot was taken.' };
      }),
    restore: (id) =>
      guarded(async () => {
        const answer = await services.flows.restore(id);
        if (!answer.ok) return { ok: false, message: `Nothing was changed: ${answer.message}` };
        const notes = answer.notes.length === 0 ? '' : ` Note: ${answer.notes.join('; ')}.`;
        if (!answer.saved && !answer.sessionOnly) return { ok: false, message: `The snapshot was restored in this tab, but it could NOT be saved: a reload brings back the data you had. Export your data now.${notes}` };
        return { ok: true, message: `The snapshot was restored. The data you had is listed as "Before a restore".${notes}` };
      }),
    remove: (id) =>
      guarded(async () => {
        if (adapter === undefined) return { ok: false, message: NOTHING_KEPT };
        const found = (await adapter.listSnapshots()).find((one) => one.id === id);
        if (found === undefined) return { ok: false, message: 'That snapshot is no longer there.' };
        if (isMandatory(found.reason)) return { ok: false, message: 'That snapshot is kept: it was taken before a change and is never deleted.' };
        await adapter.deleteSnapshot(id);
        return { ok: true, message: 'The snapshot was deleted.' };
      }),
  };
}

export function storagePortsOf(services: WindowServices, storage: Pick<StorageManager, 'estimate'> | undefined = globalThis.navigator?.storage): StoragePorts {
  const adapter = services.persistence;
  const blocked = blockedOf(services);
  const persistenceWords = (): string => {
    const { persistence, message } = services.status.get().storage;
    switch (persistence) {
      case 'persisted':
        return 'The browser keeps this data until you remove it.';
      case 'refused':
        return 'The browser may delete this data if the device runs short of space. Export a copy to be safe.';
      case 'asking':
        return 'The browser has been asked to keep this data and has not answered yet.';
      case 'unknown':
        return `It is not known whether the browser keeps this data${message === null ? '' : `: ${message}`}.`;
    }
  };
  return {
    blocked,
    async report() {
      if (adapter === undefined) return undefined;
      // a browser that cannot say is said as such, never as zero
      const estimate = await storage?.estimate?.().catch(() => undefined);
      return {
        ...(estimate?.usage === undefined ? {} : { usage: estimate.usage }),
        ...(estimate?.quota === undefined ? {} : { quota: estimate.quota }),
        persistence: persistenceWords(),
        unverified: await adapter.listUnverifiedAssetBlobs(),
        cache: await adapter.maintenance.cacheUsage(),
      };
    },
    async countUnused() {
      const why = sweepBlocked(services, blocked);
      if (why !== undefined || adapter === undefined) return { ok: false, message: why ?? NOTHING_KEPT };
      const answer = await adapter.maintenance.unusedBlobs();
      return answer.ok ? { ok: true, sha256s: answer.unused.sha256s, bytes: answer.unused.bytes } : answer;
    },
    async removeUnused(counted) {
      const why = sweepBlocked(services, blocked);
      if (why !== undefined || adapter === undefined) return { ok: false, message: why ?? NOTHING_KEPT };
      const answer = await adapter.maintenance.removeUnusedBlobs(counted).catch(failed);
      if (!answer.ok) return { ok: false, message: answer.message };
      return 'removed' in answer ? { ok: true, message: `Removed ${answer.removed} picture ${answer.removed === 1 ? 'file' : 'files'}.` } : answer;
    },
    async clearCache() {
      const why = blocked();
      if (why !== undefined || adapter === undefined) return { ok: false, message: why ?? NOTHING_KEPT };
      const cleared = await adapter.maintenance.clearCache();
      return { ok: true, message: `Cleared ${cleared.rows} cache ${cleared.rows === 1 ? 'entry' : 'entries'}.` };
    },
  };
}
