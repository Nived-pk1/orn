// @vitest-environment jsdom
/** Step 8.6 A2: the small dialog: SVG or PNG (2 x), "This view" or "Whole map" for the map, and the words when a page is too big. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PictureDialog } from './picture-dialog';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});
afterEach(cleanup);

const SCOPES = [
  { value: 'view', label: 'This view' },
  { value: 'whole', label: 'Whole map' },
] as const;

describe('the export dialog', () => {
  it('offers SVG and PNG (2 x) and downloads the choice', () => {
    const save = vi.fn();
    render(<PictureDialog onClose={() => undefined} onDownload={save} />);
    expect(screen.getByRole('dialog', { name: 'Export picture' })).toBeTruthy();
    expect(screen.queryByRole('radiogroup', { name: 'Part' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    expect(save).toHaveBeenLastCalledWith('svg', undefined);
    fireEvent.click(screen.getByRole('radio', { name: 'PNG (2 x)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    expect(save).toHaveBeenLastCalledWith('png', undefined);
  });
  it('the map asks which part', () => {
    const save = vi.fn();
    render(<PictureDialog onClose={() => undefined} onDownload={save} scopes={SCOPES} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Whole map' }));
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    expect(save).toHaveBeenLastCalledWith('svg', 'whole');
  });
  it('too big: says so; "Whole page" is SVG only, "First part" may be PNG', () => {
    const save = vi.fn();
    render(<PictureDialog onClose={() => undefined} onDownload={save} oversize="Too big." scopes={[{ value: 'part', label: 'First part (60 cards)' }, { value: 'whole', label: 'Whole page (SVG only)', svgOnly: true }]} />);
    expect(screen.getByText('Too big.')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'PNG (2 x)' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Whole page (SVG only)' }));
    expect(screen.queryByRole('radio', { name: 'PNG (2 x)' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    expect(save).toHaveBeenLastCalledWith('svg', 'whole');
  });
  it('while it works the button is off and says so; a failure is shown', () => {
    render(<PictureDialog onClose={() => undefined} onDownload={() => undefined} busy error="The picture could not be made." />);
    expect(screen.getByRole('button', { name: 'Preparing…' }).getAttribute('aria-disabled') ?? screen.getByRole('button', { name: 'Preparing…' }).getAttribute('disabled')).not.toBeNull();
    expect(screen.getByRole('alert').textContent).toBe('The picture could not be made.');
  });
});
