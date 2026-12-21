/**
 * The two clean-ups of Diagnostics > Storage (step 9.9): picture files nothing names any more, and the derived cache. Picture files are
 * removed only here, and only when the person asked (PERSISTENCE §3.7). A file is in use when its SHA-256 is written ANYWHERE in the
 * records, a snapshot, a quarantined row or an unfinished draft: a text search, so it can only keep too much, never too little. A snapshot
 * that cannot be read refuses the whole sweep. Both the count and the removal run in the write queue's order, so no write lands between
 * the search and the delete.
 */
import type { OrnDb } from './db';
import type { SnapshotBytesReadResult } from './contracts';
import type { DerivedCache } from './derived-cache';
import { snapshotText } from './snapshot-codec';

export interface UnusedBlobs {
  /** Sorted. */
  readonly sha256s: readonly string[];
  readonly bytes: number;
}

export type UnusedBlobsAnswer = { readonly ok: true; readonly unused: UnusedBlobs } | { readonly ok: false; readonly message: string };
export type RemoveBlobsAnswer =
  | { readonly ok: true; readonly removed: number; readonly bytes: number }
  | { readonly ok: false; readonly message: string };

export interface CacheUsage {
  readonly rows: number;
  readonly bytes: number;
}

export interface Maintenance {
  unusedBlobs(): Promise<UnusedBlobsAnswer>;
  /** Removes exactly the files that were counted; if the list is no longer the same, removes nothing. */
  removeUnusedBlobs(counted: readonly string[]): Promise<RemoveBlobsAnswer>;
  cacheUsage(): Promise<CacheUsage>;
  /** Answers what was cleared. The cache is made again as the app is used. */
  clearCache(): Promise<CacheUsage>;
}

export interface MaintenanceDeps {
  readonly db: OrnDb;
  readonly runOrdered: <T>(task: () => Promise<T>) => Promise<T>;
  readonly readSnapshotBytes: (id: string) => Promise<SnapshotBytesReadResult>;
  /** The cache's own clear, so its size count stays true. */
  readonly cache: Pick<DerivedCache, 'clear'>;
}

const HASH = /[0-9a-f]{64}/g;

export function createMaintenance({ db, runOrdered, readSnapshotBytes, cache }: MaintenanceDeps): Maintenance {
  /** A snapshot never changes, so the hashes it names are worked out once. */
  const inSnapshot = new Map<string, readonly string[]>();

  async function search(): Promise<UnusedBlobsAnswer> {
    const named = new Set<string>();
    const note = (value: unknown): void => {
      for (const hit of (JSON.stringify(value) ?? '').matchAll(HASH)) named.add(hit[0]);
    };
    await db.records.each(note);
    await db.quarantine.each(note);
    await db.editorSessions.each(note);
    for (const id of await db.snapshots.toCollection().primaryKeys()) {
      // the size is checked again every time; only the search of the text is remembered
      const read = await readSnapshotBytes(id);
      let hashes = read.ok ? inSnapshot.get(id) : undefined;
      if (read.ok && hashes === undefined) {
        const text = snapshotText(read.bytes);
        if (text !== undefined) {
          hashes = [...new Set(text.match(HASH) ?? [])];
          inSnapshot.set(id, hashes);
        }
      }
      if (hashes === undefined) return { ok: false, message: `The snapshot ${id} cannot be read, so it is not known which picture files it needs. Nothing was removed.` };
      for (const hash of hashes) named.add(hash);
    }
    const sha256s: string[] = [];
    let bytes = 0;
    await db.assetBlobs.each((row) => {
      if (named.has(row.sha256)) return;
      sha256s.push(row.sha256);
      bytes += row.blob.size;
    });
    return { ok: true, unused: { sha256s: sha256s.sort(), bytes } };
  }

  const usage = async (): Promise<CacheUsage> => {
    let rows = 0;
    let bytes = 0;
    await db.derivedCache.each((row) => {
      rows += 1;
      bytes += row.byteSize;
    });
    return { rows, bytes };
  };

  return {
    unusedBlobs: () => runOrdered(search),
    removeUnusedBlobs: (counted) =>
      runOrdered(async (): Promise<RemoveBlobsAnswer> => {
        const now = await search();
        if (!now.ok) return now;
        const { sha256s, bytes } = now.unused;
        if (sha256s.join() !== [...counted].sort().join()) return { ok: false, message: 'The data changed since the files were counted, so nothing was removed. Count them again.' };
        await db.assetBlobs.bulkDelete([...sha256s]);
        return { ok: true, removed: sha256s.length, bytes };
      }),
    cacheUsage: usage,
    async clearCache() {
      const before = await usage();
      await cache.clear();
      return before;
    },
  };
}
