/**
 * What every export shares (step 8.6 A2): the off-screen light stage the picture is laid out on, waiting until its drawings are there,
 * and writing the file. Everything that cannot be put in the file is said; nothing is saved with a hole in it.
 */
import { useCallback, useState, type CSSProperties, type ReactNode, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { appFonts, buildSvg, domShapes, extentOf, pictureFileName, svgToPng, type CopyEnv, type PictureFormat } from '@/render/export';
import { downloadBlob } from '@/ui/download';
import type { NavigatorPorts } from '../contracts';
import styles from './export.module.css';

const POLL_MS = 100;
const POLLS = 150;
const MARGIN = 16;

export const NOT_READY = 'The drawings are not ready yet. Try again in a moment.';
export const NO_PNG = 'The PNG could not be made (the picture may be too large for this browser). Save it as SVG.';
export const NO_FILE = 'The picture could not be made: something in it could not be put in the file.';

/** The stage: out of sight, light whatever the theme, laid out in the page so that it can be measured. */
export function Stage(props: { readonly stage: Ref<HTMLDivElement>; readonly phone?: boolean; readonly style?: CSSProperties; readonly children: ReactNode }) {
  return createPortal(
    <div className={styles.offscreen} aria-hidden="true" inert>
      <div ref={props.stage} className={styles.stage} data-theme="light" data-export-stage="" {...(props.phone === true ? { 'data-layout': 'phone' } : {})} style={props.style}>
        {props.children}
      </div>
    </div>,
    document.body,
  );
}

/** Resolves true once nothing on the stage waits for a drawing (two looks in a row), false after 15 s. */
export function settled(stage: Element, timers: NavigatorPorts['timers'], waiting: () => boolean = () => false): Promise<boolean> {
  return new Promise((resolve) => {
    let looks = 0;
    let calm = 0;
    const look = (): void => {
      const pending = waiting() || stage.querySelector('[data-pending]') !== null || [...stage.querySelectorAll('img')].some((img) => !img.complete);
      calm = pending ? 0 : calm + 1;
      looks += 1;
      if (calm >= 2) resolve(true);
      else if (looks >= POLLS) resolve(false);
      else timers.after(POLL_MS, look);
    };
    timers.after(POLL_MS, look);
  });
}

export interface Picture {
  readonly width: number;
  readonly height: number;
  readonly body: Element[];
}

/** The whole sheet as shapes, with a margin of paper around it. */
export async function sheetPicture(sheet: Element, env: CopyEnv): Promise<Picture> {
  const own = sheet.getBoundingClientRect();
  const size = extentOf(sheet);
  const body = await domShapes(sheet, { left: own.left - MARGIN, top: own.top - MARGIN }, env);
  return { width: size.width + 2 * MARGIN, height: size.height + 2 * MARGIN, body };
}

export interface SaveRequest {
  readonly stage: Element;
  readonly name: string;
  readonly format: PictureFormat;
  readonly ports: NavigatorPorts;
  readonly picture: (env: CopyEnv) => Promise<Picture>;
}

/** Answers undefined when the file was handed to the browser, else why not, in words. */
export async function savePicture(request: SaveRequest): Promise<string | undefined> {
  const missing: string[] = [];
  const env: CopyEnv = { blobOf: (url) => request.ports.depictions?.blobOf?.(url), missing: (what) => missing.push(what) };
  try {
    const fonts = await appFonts();
    const picture = await request.picture(env);
    if (missing.length > 0 || fonts === undefined) return NO_FILE;
    const svg = buildSvg({ ...picture, background: getComputedStyle(request.stage).backgroundColor, fonts });
    const blob = request.format === 'svg' ? new Blob([svg], { type: 'image/svg+xml' }) : await svgToPng(svg, Math.ceil(picture.width), Math.ceil(picture.height));
    if (blob === undefined) return NO_PNG;
    downloadBlob(blob, pictureFileName(request.name, request.format));
    return undefined;
  } catch (error) {
    request.ports.log('export', `a picture could not be made: ${error instanceof Error ? error.message : String(error)}`);
    return NO_FILE;
  }
}

/** The dialog's busy and error state around one save; a save that worked closes the dialog. */
export function useSaving(onClose: () => void): { readonly busy: boolean; readonly error: string | undefined; readonly run: (save: () => Promise<string | undefined>) => void } {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);
  const run = useCallback(
    (save: () => Promise<string | undefined>): void => {
      setBusy(true);
      setError(undefined);
      void save().then((problem) => {
        setBusy(false);
        if (problem === undefined) onClose();
        else setError(problem);
      });
    },
    [onClose],
  );
  return { busy, error, run };
}
