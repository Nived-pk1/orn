import type { CommandEnvelope, DomainCommand } from '../commands/contracts';
import type { Asset, CanonicalState } from '../schema';
import { nameOfRef } from './labels';

export { drawingPictureOf } from './drawing-picture';

/**
 * "Use as the drawing" on or off (step 8.5h B4): ONE envelope of picture-record updates (the species is never touched), so one Undo puts it
 * back exactly. Turning one on turns every other picture of that species off (at most one per species) and puts the picture back in the
 * review queue: it is never checked against the structure. Undefined: nothing would change, or the picture is not attached to the species.
 */
export function ownerDrawingEnvelope(state: CanonicalState, speciesId: string, assetId: string, on: boolean, now: string): CommandEnvelope | undefined {
  const of = (asset: Asset): boolean => asset.attachedTo.some((one) => one.ref.kind === 'species' && one.ref.id === speciesId);
  const assets = Object.values(state.records.asset) as Asset[];
  if (!assets.some((asset) => asset.id === assetId && of(asset))) return undefined;
  const commands: DomainCommand[] = [];
  for (const asset of assets.filter(of)) {
    const wanted = on && asset.id === assetId;
    const has = asset.attachedTo.some((one) => one.ref.kind === 'species' && one.ref.id === speciesId && one.asDrawing === true);
    if (wanted === has || (!on && asset.id !== assetId)) continue;
    const attachedTo = asset.attachedTo.map((one) => {
      if (one.ref.kind !== 'species' || one.ref.id !== speciesId) return one;
      const { asDrawing: _was, ...plain } = one;
      return wanted ? { ...plain, asDrawing: true as const } : plain;
    });
    const review = wanted ? { ...asset.review, status: 'unreviewed' as const } : asset.review;
    commands.push({ type: 'record.update', record: { ...asset, attachedTo, review, provenance: { ...asset.provenance, updatedAt: now } } });
  }
  if (commands.length === 0) return undefined;
  const name = nameOfRef(state, { kind: 'species', id: speciesId } as Parameters<typeof nameOfRef>[1]);
  return { label: on ? `Use a picture as the drawing of ${name}` : `Use the computer drawing of ${name}`, commands, selectionHint: [{ kind: 'species', id: speciesId } as never] };
}
