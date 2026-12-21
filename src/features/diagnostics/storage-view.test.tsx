// @vitest-environment jsdom
/** Step 9.9: the Storage page: the figures in words, and both clean-ups count first and ask by name. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { fakeLayout } from '@/test-support/inspector-kit';
import { stubDialog } from '@/test-support/window-kit';
import type { StoragePorts, StorageReport } from './maintenance-ports';
import { StorageView } from './storage-view';

afterEach(cleanup);
beforeAll(fakeLayout);
beforeAll(stubDialog);

const report: StorageReport = { usage: 5 * 1024 * 1024, quota: 2 * 1024 * 1024 * 1024, persistence: 'The browser keeps this data.', unverified: [{ assetId: 'ast_<b>x</b>', byteSize: 10 }], cache: { rows: 3, bytes: 300 } };
const ports = (over: Partial<StoragePorts> = {}): StoragePorts => ({
  report: async () => report,
  countUnused: vi.fn(async () => ({ ok: true as const, sha256s: ['aa', 'bb'], bytes: 2048 })),
  removeUnused: vi.fn(async () => ({ ok: true, message: 'Removed 2 picture files.' })),
  clearCache: vi.fn(async () => ({ ok: true, message: 'Cleared 3 cache entries.' })),
  blocked: () => undefined,
  ...over,
});

describe('Storage page', () => {
  it('says usage, the persisted state and the files kept aside, as text', async () => {
    render(<StorageView ports={ports()} />);
    expect(await screen.findByText('Used: 5.0 MB of about 2.0 GB the browser allows.')).toBeTruthy();
    expect(screen.getByText('The browser keeps this data.')).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Files kept aside' }).textContent).toBe('ast_<b>x</b>, 10 bytes');
  });

  it('unused files: counted first, then asked by count and size, then removed exactly as counted', async () => {
    const p = ports();
    render(<StorageView ports={p} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Remove unused picture files' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('Remove 2 unused picture files (2.0 KB)?');
    expect(dialog.textContent).toContain('This cannot be undone.');
    expect(p.removeUnused).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Remove files' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Removed 2 picture files.'));
    expect(p.removeUnused).toHaveBeenCalledWith(['aa', 'bb']);
  });

  it('nothing unused, or a refusal, is said and nothing is asked', async () => {
    for (const [answer, words] of [
      [{ ok: true as const, sha256s: [], bytes: 0 }, 'There are no unused picture files.'],
      [{ ok: false as const, message: 'A snapshot cannot be read.' }, 'A snapshot cannot be read.'],
    ] as const) {
      render(<StorageView ports={ports({ countUnused: async () => answer })} />);
      fireEvent.click(await screen.findByRole('button', { name: 'Remove unused picture files' }));
      await waitFor(() => expect(screen.getByRole('status').textContent).toBe(words));
      expect(screen.queryByRole('dialog')).toBeNull();
      cleanup();
    }
  });

  it('the derived cache is cleared only after the question', async () => {
    const p = ports();
    render(<StorageView ports={p} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Clear derived cache' }));
    expect(screen.getByRole('dialog').textContent).toContain('Clear 3 cache entries (300 bytes)?');
    fireEvent.click(screen.getByRole('button', { name: 'Clear cache' }));
    await waitFor(() => expect(p.clearCache).toHaveBeenCalled());
  });

  it('a browser that does not say is not shown as zero', async () => {
    render(<StorageView ports={ports({ report: async () => ({ persistence: 'Not known.', unverified: [], cache: { rows: 0, bytes: 0 } }) })} />);
    expect(await screen.findByText('The browser does not say how much is used.')).toBeTruthy();
  });
});
