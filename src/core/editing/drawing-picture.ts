import type { Asset, CanonicalState, StructureRep } from '../schema';

/**
 * The picture that stands in for the computer drawing of a structure (step 8.5h B4), or undefined. The structure is matched as the very
 * object of a species record (what the reading screens hand to the drawing port), never by its text: a mechanism step's or a draft's own
 * copy keeps the computer drawing. Two pictures marked for one species (only an import can do that): the one with the smaller ID. Pure and
 * derived on every call.
 */
export function drawingPictureOf(state: CanonicalState, structure: StructureRep): Asset | undefined {
  let found: Asset | undefined;
  for (const asset of Object.values(state.records.asset) as Asset[]) {
    if (asset.attachedTo.some((one) => one.asDrawing === true && one.ref.kind === 'species' && state.records.species[one.ref.id as never]?.['structure'] === structure) && (found === undefined || asset.id < found.id)) found = asset;
  }
  return found;
}
