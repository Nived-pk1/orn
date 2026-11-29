/**
 * An owner picture in place of a computer drawing (step 8.5h B4; ADR-047). Loaded only when a species that uses one is drawn. The size is
 * display arithmetic in drawing units (a bond is `FIXED_SCALE_BOND_UNITS`): the computer drawing's HEIGHT in that context and the picture's
 * own proportions, within bounds; the one size rule then treats it as any drawing (nothing clipped). The picture is never checked against
 * the structure and is only ever shown as an image.
 */
import { FIXED_SCALE_BOND_UNITS } from '@/chem/contracts';
import type { Asset } from '@/core/schema';

export const OWNER_WORDS = 'Owner’s picture';
export const PICTURE_BYTES_MISSING = 'The owner’s picture is not stored in this browser; computer drawing shown';

const BOND = FIXED_SCALE_BOND_UNITS;
/** A flat computer drawing (a zigzag chain) must not squash the picture; a huge one must not make it a poster. */
const LOWEST = 1.5 * BOND;
const HIGHEST = 8 * BOND;
const WIDEST = 10 * BOND;
/** The height when there is no computer drawing to follow. */
const NO_DRAWING = 3 * BOND;

type Size = { readonly width: number; readonly height: number };

export function ownerDrawingSize(picture: { readonly width?: number | undefined; readonly height?: number | undefined }, computer: Size | undefined): Size {
  const ratio = picture.width !== undefined && picture.height !== undefined ? picture.width / picture.height : 1;
  const height = Math.min(HIGHEST, Math.max(LOWEST, computer?.height ?? NO_DRAWING));
  const fit = Math.min(1, WIDEST / (height * ratio));
  return { width: Math.max(1, Math.round(height * ratio * fit)), height: Math.max(1, Math.round(height * fit)) };
}

type Computer = { readonly ok: boolean; readonly svg?: string; readonly width?: number; readonly height?: number; readonly allAtoms?: boolean | undefined };

/**
 * The drawing port's answer for a structure with an owner picture: `svg` is a token that the port's `createUrl` turns into a URL of the
 * held bytes. Bytes not in this browser: the computer drawing, with a note saying so.
 */
export async function ownerAnswer<C extends Computer>(asset: Asset, computer: Promise<C>, bytes: () => Promise<Blob | undefined>, held: Map<string, Blob>): Promise<C | (Computer & { readonly ok: true; readonly svg: string; readonly width: number; readonly height: number; readonly note: string })> {
  const [drawn, blob] = await Promise.all([computer, bytes().catch(() => undefined)]);
  if (blob === undefined) return { ...drawn, note: PICTURE_BYTES_MISSING };
  const token = `orn-picture:${asset.sha256 ?? asset.id}`;
  held.set(token, new Blob([blob], { type: asset.mediaType }));
  const made = drawn.ok && drawn.width !== undefined && drawn.height !== undefined ? { width: drawn.width, height: drawn.height } : undefined;
  // `allAtoms` true only follows the computer drawing's standard (Full is shown larger); a fallback's line is not the picture's
  return { ok: true, svg: token, ...ownerDrawingSize(asset, made), note: OWNER_WORDS, ...(drawn.allAtoms === true ? { allAtoms: true } : {}) };
}
