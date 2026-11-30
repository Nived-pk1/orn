/**
 * An owner picture in place of a computer drawing (step 8.5h B4; ADR-050). Loaded only when a species that uses one is drawn. The answer
 * keeps the computer drawing's size and adds the picture's shape; the one size rule sizes it (step 8.6 P0: at least the context's
 * minimum height, smaller only to fit the width). The picture is never checked against the structure and is only ever shown as an image.
 */
import type { Asset } from '@/core/schema';

export const OWNER_WORDS = 'Owner’s picture';
export const PICTURE_BYTES_MISSING = 'The owner’s picture is not stored in this browser; computer drawing shown';

/** Its own proportions (square when it states no size); a raster picture is never shown above 2 x its natural height. */
export function pictureShape(picture: { readonly width?: number | undefined; readonly height?: number | undefined; readonly mediaType: string }): { readonly ratio: number; readonly maxHeight?: number } {
  const ratio = picture.width !== undefined && picture.height !== undefined ? picture.width / picture.height : 1;
  return picture.mediaType === 'image/svg+xml' || picture.height === undefined ? { ratio } : { ratio, maxHeight: 2 * picture.height };
}

type Computer = { readonly ok: boolean; readonly svg?: string; readonly width?: number; readonly height?: number; readonly allAtoms?: boolean | undefined };

/**
 * The drawing port's answer for a structure with an owner picture: `svg` is a token that the port's `createUrl` turns into a URL of the
 * held bytes. Bytes not in this browser: the computer drawing, with a note saying so.
 */
export async function ownerAnswer<C extends Computer>(asset: Asset, computer: Promise<C>, bytes: () => Promise<Blob | undefined>, held: Map<string, Blob>): Promise<C | (Computer & { readonly ok: true; readonly svg: string; readonly width: number; readonly height: number; readonly note: string; readonly picture: ReturnType<typeof pictureShape> })> {
  const [drawn, blob] = await Promise.all([computer, bytes().catch(() => undefined)]);
  if (blob === undefined) return { ...drawn, note: PICTURE_BYTES_MISSING };
  const token = `orn-picture:${asset.sha256 ?? asset.id}`;
  held.set(token, new Blob([blob], { type: asset.mediaType }));
  const made = drawn.ok && drawn.width !== undefined && drawn.height !== undefined ? { width: drawn.width, height: drawn.height } : undefined;
  // `allAtoms` true only follows the computer drawing's standard (Full is shown larger); a fallback's line is not the picture's
  return { ok: true, svg: token, width: made?.width ?? 0, height: made?.height ?? 0, picture: pictureShape(asset), note: OWNER_WORDS, ...(drawn.allAtoms === true ? { allAtoms: true } : {}) };
}
