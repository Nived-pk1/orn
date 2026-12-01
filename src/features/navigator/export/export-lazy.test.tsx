// @vitest-environment jsdom
/** Step 8.7b D: when the export chunk does not load, the dialog says so with Retry; the page stays. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ExportPicture } from './export-lazy';

vi.mock('./export-host', () => {
  throw new Error('Importing a module script failed');
});

// jsdom has no dialog methods
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});
afterEach(cleanup);

describe('ExportPicture when its code cannot be loaded', () => {
  it('shows the words and Retry in a dialog, and Close closes', async () => {
    const closed = vi.fn();
    render(<ExportPicture kind="card" card={{} as never} onClose={closed} />);
    const dialog = await screen.findByRole('dialog', { name: 'Export picture' });
    await waitFor(() => expect(dialog.textContent).toContain('could not be loaded'));
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
    fireEvent.click(screen.getByText('Close', { selector: 'button, button *' }));
    expect(closed).toHaveBeenCalled();
  });
});
