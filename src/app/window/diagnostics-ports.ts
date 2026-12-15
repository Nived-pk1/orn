/**
 * What the Diagnostics page is given by the app (step 9.8): the durable quarantine rows over the persistence adapter, the words for why Restore
 * and Remove cannot run (every mode that cannot write), the "saved?" question, and the findings with the editor's pattern check. The page
 * itself never sees the adapter.
 */
import type { QuarantineRows, QuarantinePorts } from '@/features/diagnostics';
import type { DexieAdapter, QuarantineRow } from '@/persistence';
import { durabilityOf } from '@/app/services/flow-ports';
import type { AppStatus } from '@/app/services';
import type { WindowServices } from './context';

/** Why this tab cannot change the data, in words; undefined when it can. Every read-only mode has its sentence (reviewer ruling 4). */
export function blockedWords(status: AppStatus, storeReadOnly: boolean): string | undefined {
  if (status.mode === null) return 'The app is still opening. Try again in a moment.';
  if (status.mode === 'session_only') return 'Nothing is saved in this session, so a restored record would not be kept.';
  if (status.mode === 'follower' || status.mode === 'read_only') {
    switch (status.reason) {
      case 'other_tab_is_writer':
        return 'Another tab of this app is the one that saves; this tab is read-only. Use that tab, or close it and reload this one.';
      case 'newer_schema':
        return 'The data was written by a newer version of the app, so this tab is read-only. Reload to get the newest version.';
      case 'integrity_failure':
        return 'Most of the stored records did not fit this version of the app, so this tab is read-only and nothing was changed. Reload the page to get the newest version.';
      case 'migration_failed':
        return 'The stored data could not be brought up to date, so this tab is read-only and nothing was changed.';
      default:
        return `This tab is read-only${status.detail === null || status.detail === '' ? '' : `: ${status.detail}`}.`;
    }
  }
  return storeReadOnly ? 'This tab is read-only right now.' : undefined;
}

export function quarantineRowsOf(adapter: Pick<DexieAdapter, 'listQuarantine' | 'addQuarantine' | 'deleteQuarantine'> | undefined): QuarantineRows | undefined {
  if (adapter === undefined) return undefined;
  return {
    list: () => adapter.listQuarantine(),
    add: async (rows) => void (await adapter.addQuarantine(rows as readonly QuarantineRow[])),
    remove: (id) => adapter.deleteQuarantine([id]),
  };
}

export function quarantinePortsOf(services: WindowServices, canChange: boolean): QuarantinePorts {
  const adapter = services.persistence;
  return {
    store: services.store,
    rows: quarantineRowsOf(adapter),
    saved: async (revision) => (await durabilityOf(adapter, revision)).saved,
    blocked: () => blockedWords(services.status.get(), services.store.isReadOnly()),
    setCount: (count) => services.setQuarantinedCount?.(count),
    canChange,
  };
}
