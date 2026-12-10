// @vitest-environment jsdom
/** Step 4b: the preview lists, per card change, what is written, moved, copied and deleted, and the hand work; then the old to new map. */
import { render, screen, within } from '@testing-library/react';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { AccuracyDialog } from './accuracy-dialog';
import type { AccuracyPreview } from './contracts';

const preview: AccuracyPreview = {
  files: 1,
  rows: [
    { file: 'c.json', id: 'rxn_new', name: 'New', change: 'added', detail: 'new reaction' },
    { file: 'c.json', id: 'rxn_old', name: 'Old', change: 'deleted', detail: 'replaced by rxn_new' },
  ],
  problems: [],
  warnings: [],
  leftOut: [],
  conditional: 0,
  examples: [],
  cardChanges: [{ file: 'c.json', id: 'chg-001', op: 'split', written: ['rxn_new'], moved: ['rxn_ex to rxn_new'], copied: ['erl_x to rxn_new'], deleted: ['rxn_old'], handWork: ['rxn_ex: fix roles'], links: ['cpt_x: rxn_old to rxn_new (1 link)'] }],
  idMap: [{ old: 'rxn_old', news: ['rxn_new'] }],
};

const noop = () => undefined;

// jsdom has no showModal() on <dialog>
beforeAll(() => {
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
});
afterEach(cleanup);

describe('the card changes in the preview', () => {
  it('lists each change and the old to new map', () => {
    render(<AccuracyDialog state={{ phase: 'preview', preview }} reason={undefined} onImport={noop} onClose={noop} />);
    const change = screen.getByRole('list', { name: 'chg-001 (split)' });
    for (const text of ['Written: rxn_new', 'Moved: rxn_ex to rxn_new', 'Copied: erl_x to rxn_new', 'Deleted: rxn_old', 'By hand: rxn_ex: fix roles', 'Text links: cpt_x: rxn_old to rxn_new (1 link)']) {
      expect(within(change).getByText(text)).toBeDefined();
    }
    expect(within(screen.getByRole('list', { name: 'Old card to new cards' })).getByText('rxn_old → rxn_new')).toBeDefined();
    expect(screen.getByText(/1 record would be added, 0 changed and 1 deleted/)).toBeDefined();
    expect(screen.getByText('Deleted: Old (rxn_old): replaced by rxn_new')).toBeDefined();
  });
  it('keeps the map on the done page', () => {
    render(<AccuracyDialog state={{ phase: 'done', count: 2, idMap: preview.idMap }} reason={undefined} onImport={noop} onClose={noop} />);
    expect(screen.getByText('rxn_old → rxn_new')).toBeDefined();
  });
});
