/**
 * The app's own font for an export file (step 8.6 A2): IBM Plex Sans, latin, 400 and 600, the two files the page itself loads, fetched
 * from the app's origin and put in the picture as data. Letters the font does not hold (Greek, many arrows, Unicode subscripts) come from
 * the device's fonts, as they do on screen (the font stack ends in system-ui).
 */
import regular from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2?url';
import semibold from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2?url';
import type { EmbeddedFont } from './document';
import { dataUrlOf } from './svg-clone';

let kept: Promise<EmbeddedFont[] | undefined> | undefined;

/** The two fonts, fetched until they have arrived once and kept after that. */
export function appFonts(): Promise<EmbeddedFont[] | undefined> {
  kept ??= load().then((fonts) => {
    if (fonts === undefined) kept = undefined;
    return fonts;
  });
  return kept;
}

async function load(): Promise<EmbeddedFont[] | undefined> {
  try {
    return await Promise.all(
      ([[400, regular], [600, semibold]] as const).map(async ([weight, url]) => {
        const answer = await fetch(url);
        if (!answer.ok) throw new Error('font');
        return { weight, data: await dataUrlOf(new Blob([await answer.arrayBuffer()], { type: 'font/woff2' })) };
      }),
    );
  } catch {
    return undefined;
  }
}
