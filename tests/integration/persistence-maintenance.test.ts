/**
 * Step 9.9: the clean-ups of Diagnostics > Storage. A picture file is removed only when no record, no snapshot, no quarantined row and no
 * draft names it; an unreadable snapshot refuses; the list must still be the counted one.
 */
import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import type { AnyRecord, CanonicalState } from '@/core/schema';
import { freshAdapter, hashedBlob, seedChangeSet } from '@/test-support/persistence-kit';
import { loadFixtureState, must } from '@/test-support/state-fixture';

const base = loadFixtureState('maximal-valid');
const template = must(Object.values(base.records.asset)[0]) as unknown as Record<string, unknown>;
const withAssets = (...assets: { id: string; sha256: string }[]): CanonicalState =>
  produce(base, (draft) => {
    (draft.records as { asset: Record<string, AnyRecord> }).asset = Object.fromEntries(assets.map(({ id, sha256 }) => [id, { ...template, id, sha256 } as unknown as AnyRecord]));
  });

/** A database whose files are: one a record names, one only an old snapshot names, one only a quarantined row names, one only a draft names, one nothing names. */
async function rig() {
  const files = await Promise.all(['record', 'snapshot', 'quarantine', 'draft', 'nothing'].map((t) => hashedBlob(t)));
  const [record, snapshot, quarantine, draft, nothing] = files as [(typeof files)[0], (typeof files)[0], (typeof files)[0], (typeof files)[0], (typeof files)[0]];
  const t = freshAdapter();
  const state = withAssets({ id: 'ast_record', sha256: record.sha256 });
  await t.adapter.writeChanges(seedChangeSet(state, 1), state);
  await t.db.assetBlobs.bulkAdd([record, snapshot, quarantine, draft, nothing].map((f) => ({ sha256: f.sha256, blob: f.blob })));
  const kept = await t.adapter.createSnapshot('manual', withAssets({ id: 'ast_old', sha256: snapshot.sha256 }), 1);
  await t.adapter.addQuarantine([{ id: 'qtn_1', createdAt: '2026-12-21T00:00:00.000Z', source: 'boot_integrity', raw: { sha256: quarantine.sha256 }, issues: ['x'] }]);
  await t.db.editorSessions.put({ id: 'eds_1', updatedAt: '2026-12-21T00:00:00.000Z', draft: { picture: draft.sha256 } } as never);
  const stored = async () => ((await t.db.assetBlobs.toCollection().primaryKeys()) as string[]).sort();
  return { ...t, state, kept, nothing, stored, all: files.map((f) => f.sha256).sort() };
}

describe('unused picture files', () => {
  it('counts only the file nothing names, and removes only it', async () => {
    const { adapter, nothing, stored, all } = await rig();
    expect(await adapter.maintenance.unusedBlobs()).toEqual({ ok: true, unused: { sha256s: [nothing.sha256], bytes: nothing.blob.size } });
    expect(await stored()).toEqual(all);
    expect(await adapter.maintenance.removeUnusedBlobs([nothing.sha256])).toEqual({ ok: true, removed: 1, bytes: nothing.blob.size });
    expect(await stored()).toEqual(all.filter((h) => h !== nothing.sha256));
  });

  it('the file only a snapshot names goes once the snapshot is deleted', async () => {
    const { adapter, kept } = await rig();
    await adapter.deleteSnapshot(kept.id);
    const answer = await adapter.maintenance.unusedBlobs();
    expect(answer.ok && answer.unused.sha256s.length).toBe(2);
  });

  it('a snapshot that cannot be read refuses the whole sweep', async () => {
    const { adapter, db, nothing, stored, all, kept } = await rig();
    await db.snapshots.update(kept.id, { byteSize: 1 });
    expect((await adapter.maintenance.unusedBlobs()).ok).toBe(false);
    expect((await adapter.maintenance.removeUnusedBlobs([nothing.sha256])).ok).toBe(false);
    expect(await stored()).toEqual(all);
  });

  it('a list that is no longer the counted one removes nothing', async () => {
    const { adapter, stored, all } = await rig();
    expect(await adapter.maintenance.removeUnusedBlobs([])).toMatchObject({ ok: false });
    expect(await stored()).toEqual(all);
  });

  it('a read-only tab refuses', async () => {
    const { adapter } = await rig();
    adapter.setReadOnly(true);
    await expect(adapter.maintenance.unusedBlobs()).rejects.toThrow('read-only');
  });
});

describe('derived cache', () => {
  it('counts, then clears', async () => {
    const { adapter } = await rig();
    await adapter.putDerived({ key: 'a', cacheKind: 'layout', value: 'x', byteSize: 10 });
    await adapter.putDerived({ key: 'b', cacheKind: 'layout', value: 'y', byteSize: 5 });
    expect(await adapter.maintenance.cacheUsage()).toEqual({ rows: 2, bytes: 15 });
    expect(await adapter.maintenance.clearCache()).toEqual({ rows: 2, bytes: 15 });
    expect(await adapter.maintenance.cacheUsage()).toEqual({ rows: 0, bytes: 0 });
  });
});
