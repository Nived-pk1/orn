/**
 * Step 8.5h B4: an owner picture stands in for the computer drawing of a species. The choice is `attachedTo[].asDrawing` on the picture's
 * asset (at most one per species), turned on and off by ONE command envelope with exact undo, and found by the very structure object the
 * reading screens hand to the drawing port (so a mechanism step's own structure is never replaced).
 */
import { describe, expect, it } from 'vitest';
import { AssetSchema, type Asset, type CanonicalState, type Species } from '@/core/schema';
import { createCanonicalStore } from '@/core/commands';
import { loadFixtureState } from '@/test-support/state-fixture';
import { drawingPictureOf, ownerDrawingEnvelope } from './owner-drawing';

const NOW = '2026-11-29T12:00:00.000Z';
const SPECIES = 'spc_max-butan-2-ol';

function twoPictures(): CanonicalState {
  const state = loadFixtureState('maximal-valid');
  const first = Object.values(state.records.asset)[0] as Asset;
  const plain = (id: string): Asset => ({ ...first, id: id as Asset['id'], attachedTo: [{ ref: { kind: 'species', id: SPECIES } as Asset['attachedTo'][number]['ref'] }] });
  const assets = { ast_one: plain('ast_one'), ast_two: plain('ast_two') };
  return { ...state, records: { ...state.records, asset: assets as unknown as CanonicalState['records']['asset'] } };
}
const speciesOf = (state: CanonicalState): Species => (state.records.species as Record<string, Species>)[SPECIES] as Species;
const chosen = (state: CanonicalState): string | undefined => drawingPictureOf(state, speciesOf(state).structure as NonNullable<Species['structure']>)?.id;

/** The envelope of one choice, dispatched; a missing envelope is the test's failure. */
function use(store: ReturnType<typeof createCanonicalStore>, assetId: string, on: boolean) {
  const envelope = ownerDrawingEnvelope(store.getState(), SPECIES, assetId, on, NOW);
  if (envelope === undefined) throw new Error(`no envelope for ${assetId}`);
  return store.dispatch(envelope);
}

describe('the schema field', () => {
  const first = Object.values(loadFixtureState('maximal-valid').records.asset)[0] as Asset;
  it('accepts asDrawing: true and refuses false', () => {
    expect(first.attachedTo.some((one) => one.asDrawing === true)).toBe(true);
    expect(AssetSchema.safeParse(first).success).toBe(true);
    expect(AssetSchema.safeParse({ ...first, attachedTo: [{ ref: { kind: 'species', id: SPECIES }, asDrawing: false }] }).success).toBe(false);
  });
});

describe('use as the drawing', () => {
  it('on: this picture stands in; another picture of the species stops; off: the computer drawing is back', () => {
    const store = createCanonicalStore({ initial: twoPictures(), revision: 0, validateInitial: false });
    expect(chosen(store.getState())).toBeUndefined();
    expect(use(store, 'ast_one', true).ok).toBe(true);
    expect(chosen(store.getState())).toBe('ast_one');
    expect(use(store, 'ast_two', true).ok).toBe(true);
    expect(chosen(store.getState())).toBe('ast_two');
    expect(Object.values(store.getState().records.asset).flatMap((a) => (a as Asset).attachedTo).filter((one) => one.asDrawing === true)).toHaveLength(1);
    expect(use(store, 'ast_two', false).ok).toBe(true);
    expect(chosen(store.getState())).toBeUndefined();
  });
  it('undo is exact', () => {
    const store = createCanonicalStore({ initial: twoPictures(), revision: 0, validateInitial: false });
    use(store, 'ast_one', true);
    const before = JSON.stringify(store.getState().records.asset);
    use(store, 'ast_two', true);
    store.undo();
    expect(JSON.stringify(store.getState().records.asset)).toBe(before);
  });
  it('nothing to change, or a picture that is not of this species: no envelope', () => {
    const state = twoPictures();
    expect(ownerDrawingEnvelope(state, SPECIES, 'ast_one', false, NOW)).toBeUndefined();
    expect(ownerDrawingEnvelope(state, 'spc_max-propanone', 'ast_one', true, NOW)).toBeUndefined();
  });
  it('the same structure written elsewhere (a mechanism step, a draft) is not replaced', () => {
    const store = createCanonicalStore({ initial: twoPictures(), revision: 0, validateInitial: false });
    use(store, 'ast_one', true);
    const structure = speciesOf(store.getState()).structure as NonNullable<Species['structure']>;
    expect(drawingPictureOf(store.getState(), { ...structure })).toBeUndefined();
  });
});
