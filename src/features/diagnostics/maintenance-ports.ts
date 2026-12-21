/**
 * What the Snapshots and Storage pages need from outside (step 9.9). The app fills these from its services; the feature holds no storage.
 * Every action answers in words, done or not: nothing is silent.
 */
export interface Said {
  readonly ok: boolean;
  readonly message: string;
}

export interface SnapshotEntry {
  readonly id: string;
  readonly createdAt: string;
  readonly reason: 'manual' | 'periodic' | 'pre_import' | 'pre_migration' | 'pre_restore';
  readonly revision: number;
  readonly byteSize: number;
}

export interface SnapshotPorts {
  /** Newest first; undefined when this session keeps nothing. */
  list(): Promise<readonly SnapshotEntry[] | undefined>;
  create(): Promise<Said>;
  restore(id: string): Promise<Said>;
  /** Refuses the mandatory ones, whatever the page showed. */
  remove(id: string): Promise<Said>;
  /** Why the data cannot be changed now, in words; undefined when it can. */
  blocked(): string | undefined;
}

export interface StorageReport {
  /** Absent: the browser does not say. */
  readonly usage?: number;
  readonly quota?: number;
  readonly persistence: string;
  /** Picture files kept aside at an upgrade because they did not check out; read only, never removed here. */
  readonly unverified: readonly { readonly assetId: string; readonly byteSize: number }[];
  readonly cache: { readonly rows: number; readonly bytes: number };
}

export interface StoragePorts {
  /** Undefined when this session keeps nothing. */
  report(): Promise<StorageReport | undefined>;
  countUnused(): Promise<{ readonly ok: true; readonly sha256s: readonly string[]; readonly bytes: number } | { readonly ok: false; readonly message: string }>;
  removeUnused(counted: readonly string[]): Promise<Said>;
  clearCache(): Promise<Said>;
  blocked(): string | undefined;
}

/** A pruning rule of PERSISTENCE §9, §11: the copies taken before an import, an update or a restore are never deleted. */
export const isMandatory = (reason: SnapshotEntry['reason']): boolean => reason === 'pre_import' || reason === 'pre_migration' || reason === 'pre_restore';

export function sizeWords(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}
