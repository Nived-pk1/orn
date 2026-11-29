// @vitest-environment jsdom
/**
 * Step 8.5h B4: a species whose owner picture stands in shows that picture first, with its mark, and the computer drawing folded under
 * "Computer drawing"; turned off, it shows the computer drawing as before.
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import { produce } from 'immer';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Asset, CanonicalState, RecordRef, Species } from '@/core/schema';
import { demoState } from '@/test-support/app-boot-kit';
import { inspectorRig, preloadViews, settle } from '@/test-support/inspector-kit';
import { Inspector } from './inspector';

beforeAll(async () => {
  await preloadViews();
  await import('./view-pictures');
});
beforeEach(() => {
  URL.createObjectURL = vi.fn();
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);

const ref = { kind: 'species', id: 'spc_ethanol' } as RecordRef;
const withDrawing = (asDrawing: boolean): CanonicalState =>
  produce(demoState(), (draft) => {
    (draft.records.asset as Record<string, Asset>).ast_own = {
      id: 'ast_own', kind: 'asset', mediaType: 'image/png', byteSize: 12, sha256: 'a'.repeat(64), assetRole: 'structure_image', altText: 'Ethanol as I draw it',
      attachedTo: [{ ref, ...(asDrawing ? { asDrawing: true } : {}) }], tags: [], citations: [],
      provenance: { origin: 'user', createdAt: '2026-11-29T10:00:00.000Z', updatedAt: '2026-11-29T10:00:00.000Z' },
      review: { lifecycle: 'draft', status: 'unreviewed', reasons: [] },
    } as unknown as Asset;
  });

async function show(state: CanonicalState) {
  expect((state.records.species as Record<string, Species>).spc_ethanol?.structure).toBeDefined();
  const rig = inspectorRig(state, { studyView: true });
  render(<Inspector ports={{ ...rig.ports, assets: { open: async (id) => ({ ok: true, url: `blob:pic/${id}` }), revoke: vi.fn() } }} host={rig.host} />);
  act(() => rig.inspector.getState().open(ref));
  await settle();
}

describe('a species with an owner picture as its drawing', () => {
  it('shows the picture, marked, and the computer drawing folded under "Computer drawing"', async () => {
    await show(withDrawing(true));
    const owner = (await screen.findAllByText('Computer drawing'))[0] as HTMLElement;
    const details = owner.closest('details') as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(screen.getAllByText('Owner’s picture').length).toBeGreaterThan(0);
    const box = details.closest('[data-owner-drawing]') as HTMLElement;
    expect(box.querySelector('img')?.getAttribute('src')).toBe('blob:pic/ast_own');
  });
  it('a picture not used as the drawing changes nothing', async () => {
    await show(withDrawing(false));
    expect(screen.queryByText('Computer drawing')).toBeNull();
    expect(screen.queryByText('Owner’s picture')).toBeNull();
  });
});
