// @vitest-environment jsdom
/** Step 9.9: the Snapshots page: the list in words, no Delete on the mandatory copies, the named question before restore and delete. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { fakeLayout } from '@/test-support/inspector-kit';
import { stubDialog } from '@/test-support/window-kit';
import type { SnapshotEntry, SnapshotPorts } from './maintenance-ports';
import { SnapshotsView } from './snapshots-view';

afterEach(cleanup);
beforeAll(fakeLayout);
beforeAll(stubDialog);

const one = (id: string, reason: SnapshotEntry['reason']): SnapshotEntry => ({ id, reason, createdAt: '2026-12-21T10:15:00.000Z', revision: 7, byteSize: 2048 });
const ports = (list: SnapshotEntry[] | undefined, over: Partial<SnapshotPorts> = {}): SnapshotPorts => ({
  list: async () => (list === undefined ? undefined : [...list]),
  create: vi.fn(async () => ({ ok: true, message: 'A snapshot was taken.' })),
  restore: vi.fn(async () => ({ ok: true, message: 'The snapshot was restored.' })),
  remove: vi.fn(async (id: string) => (list?.splice(list.findIndex((s) => s.id === id), 1), { ok: true, message: 'The snapshot was deleted.' })),
  blocked: () => undefined,
  ...over,
});
const row = async (name: RegExp) => within(await screen.findByRole('listitem', { name }));

describe('Snapshots page', () => {
  it('lists reason, time, revision and size, with the total; only your own and automatic ones can be deleted', async () => {
    render(<SnapshotsView ports={ports([one('a', 'manual'), one('b', 'periodic'), one('c', 'pre_import'), one('d', 'pre_migration'), one('e', 'pre_restore')])} />);
    expect((await row(/Made by you, 2026-12-21 10:15 UTC/)).getByText('Revision 7 · 2.0 KB')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('5 snapshots, 10.0 KB together.');
    expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(2);
    expect(screen.getAllByText(/is never deleted/)).toHaveLength(3);
    expect(screen.getAllByRole('button', { name: 'Restore' })).toHaveLength(5);
  });

  it('Delete asks by name and says it cannot be undone; Cancel does nothing', async () => {
    const p = ports([one('a', 'manual')]);
    render(<SnapshotsView ports={p} />);
    fireEvent.click((await row(/Made by you/)).getByRole('button', { name: 'Delete' }));
    expect(screen.getByRole('dialog').textContent).toContain('Delete "Made by you, 2026-12-21 10:15 UTC" (2.0 KB)? This cannot be undone.');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(p.remove).not.toHaveBeenCalled();
    fireEvent.click((await row(/Made by you/)).getByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete snapshot' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('There are no snapshots yet. The snapshot was deleted.'));
    expect(p.remove).toHaveBeenCalledWith('a');
  });

  it('Restore asks, says how to come back, and reports what happened', async () => {
    const p = ports([one('c', 'pre_import')]);
    render(<SnapshotsView ports={p} />);
    fireEvent.click((await row(/Before an import/)).getByRole('button', { name: 'Restore' }));
    expect(screen.getByRole('dialog').textContent).toContain('A snapshot of the data now is taken first');
    expect(screen.getByRole('dialog').textContent).toContain('Undo and redo history is cleared');
    fireEvent.click(screen.getByRole('button', { name: 'Restore snapshot' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('The snapshot was restored.'));
    expect(p.restore).toHaveBeenCalledWith('c');
  });

  it('takes a snapshot; a failure is said, not swallowed', async () => {
    const p = ports([], { create: async () => Promise.reject(new Error('disk full')) });
    render(<SnapshotsView ports={p} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Take a snapshot now' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('It did not work: disk full'));
  });

  it('a tab that cannot write says why and offers nothing; a session that keeps nothing says so', async () => {
    const p = ports([one('a', 'manual')], { blocked: () => 'Another tab saves.' });
    render(<SnapshotsView ports={p} />);
    expect((await screen.findByRole('note')).textContent).toContain('Another tab saves.');
    fireEvent.click(screen.getByRole('button', { name: 'Take a snapshot now' }));
    expect(p.create).not.toHaveBeenCalled();
    cleanup();
    render(<SnapshotsView ports={ports(undefined)} />);
    expect(await screen.findByText(/there are no snapshots/)).toBeTruthy();
  });

  it('past 100 the rest are behind one button that says how many there are', async () => {
    render(<SnapshotsView ports={ports(Array.from({ length: 103 }, (_, i) => one(`s${i}`, 'manual')))} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Show all 103 snapshots' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(103);
  });
});
