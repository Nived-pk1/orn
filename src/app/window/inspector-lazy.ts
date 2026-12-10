/**
 * What only the lazy inspector views ask of the window, loaded when first asked so that none of it is in the first download (step 9.3e):
 * the bytes of an image, and the chem worker's answers to the dataset's rules (shared with the Precursors view).
 */
import type { AppServices } from '@/app/services';
import type { InspectorPorts } from '@/features/inspector';
import { routeFactsFor } from './route-facts';

/** What the inspector's port is made from (declared here: the port imports this module, never the other way). */
export type InspectorPortServices = Pick<AppServices, 'store' | 'indexes' | 'l4' | 'logApp' | 'persistence'> & Partial<Pick<AppServices, 'assets' | 'chem'>>;

export const openAsset = async (services: InspectorPortServices, assetId: string, mediaType: string): ReturnType<NonNullable<InspectorPorts['assets']>['open']> => {
  // a picture added a moment ago may not be durable yet: what the services still hold answers first
  const sha = (services.store.getState().records.asset[assetId as never] as { sha256: string } | undefined)?.sha256;
  const held = sha === undefined ? undefined : services.assets?.held(sha);
  if (held === undefined && services.persistence === undefined) return { ok: false, reason: 'unavailable', message: 'This tab keeps nothing on disk, so no image bytes are available.' };
  try {
    const blob = held ?? (await services.persistence?.getAssetBlob(assetId));
    if (blob === undefined) return { ok: false, reason: 'missing', message: 'The bytes of this image are not stored (finding AST-002).' };
    // the declared media type decides how the browser reads the bytes; an SVG is only ever an image, never markup
    return { ok: true, url: URL.createObjectURL(new Blob([blob], { type: mediaType })) };
  } catch (error) {
    return { ok: false, reason: 'unavailable', message: `The bytes could not be read: ${error instanceof Error ? error.message : String(error)}` };
  }
};

/** Without a chem service (a test) nothing that needs a structure is asked. */
export const ruleFacts = async (services: InspectorPortServices) =>
  services.chem === undefined ? { data: { carbon: {}, matches: {} }, notes: [] } : routeFactsFor(services.chem, services.store.getState, services.indexes.current)();
