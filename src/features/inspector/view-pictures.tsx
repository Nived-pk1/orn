/**
 * The user's own pictures of a record, FIRST in its view (step 6.5b part 3, ADR-038 addendum P6; every PICTURE_KINDS record since step 7.1a, Q5;
 * SECURITY §2). ONE component, drawn from `OtherView` (the lazy chunk) for every kind of PICTURE_KINDS and no other. Each is an `<img>` whose
 * blob URL is made and revoked through the inspector's assets port (never by this view); an SVG is never inlined (an `<img>` runs no
 * script). The alt text and the caption come from the record; the picture fits the panel and is never enlarged past its natural size.
 * "Open full size" shows it in a modal dialog as large as the screen allows. Bytes not in this browser are said in words with the alt
 * text, never a broken image icon. Nothing is drawn as arrows (Phase 8).
 */
import { useEffect, useState, type ReactNode } from 'react';
import { isPictureKind, picturesOf } from '@/core/editing/picture-kinds'; // deep, not the barrel: see chapters-lazy.test.ts (7.3c A1)
import type { Asset, RecordRef } from '@/core/schema';
import { DepictionSurface } from '@/render/svg';
import { revokeWhenUnused } from '@/ui/hooks';
import { Button, Dialog } from '@/ui/primitives';
import { FullPicture } from './full-picture';
import { useInspectorEnv } from './env';
import { kindWord } from './model/describe';
import { RichText } from './rich-text';
import styles from './inspector.module.css';

type Shown = { readonly state: 'loading' } | { readonly state: 'ready'; readonly url: string } | { readonly state: 'none'; readonly why: string };

export const PICTURE_MISSING = 'Picture missing: its file is not stored in this browser';
const NO_ALT = 'Picture (no alt text is written)';

function PictureFigure(props: { readonly asset: Asset }) {
  const { asset } = props;
  const { ports } = useInspectorEnv();
  const [shown, setShown] = useState<Shown>({ state: 'loading' });
  const [big, setBig] = useState(false);
  const alt = asset.altText ?? asset.filename ?? NO_ALT;
  useEffect(() => {
    const assets = ports.assets;
    if (assets === undefined) {
      setShown({ state: 'none', why: 'No picture is shown here: this window has no way to read image bytes.' });
      return undefined;
    }
    let cancelled = false;
    let made: string | undefined;
    setShown({ state: 'loading' });
    void assets.open(asset.id, asset.mediaType).then((result) => {
      if (!result.ok) {
        if (!cancelled) setShown({ state: 'none', why: result.reason === 'missing' ? PICTURE_MISSING : result.message });
        return;
      }
      if (cancelled) {
        assets.revoke(result.url);
        return;
      }
      made = result.url;
      setShown({ state: 'ready', url: result.url });
    });
    return () => {
      cancelled = true;
      if (made !== undefined) revokeWhenUnused(assets.revoke, made);
    };
  }, [ports, asset.id, asset.mediaType, asset.sha256]);

  return (
    <figure className={styles.pictureFigure}>
      {shown.state === 'loading' ? <p className={styles.muted} role="status">Loading the picture.</p> : null}
      {shown.state === 'none' ? (
        <>
          <p className={styles.missing} role="status">
            {shown.why}
          </p>
          <p>{alt}</p>
        </>
      ) : null}
      {shown.state === 'ready' ? (
        <>
          <img className={styles.recordPicture} src={shown.url} alt={alt} />
          <Button onClick={() => setBig(true)}>Open full size</Button>
          {big ? (
            <Dialog open onClose={() => setBig(false)} title={alt} size="screen">
              <FullPicture url={shown.url} alt={alt} />
            </Dialog>
          ) : null}
        </>
      ) : null}
      {asset.caption === undefined || asset.caption === '' ? null : (
        <figcaption>
          <RichText source={asset.caption} />
        </figcaption>
      )}
    </figure>
  );
}

/** The record's pictures, oldest first; nothing at all when it has none or its kind takes none. */
export function RecordPictures(props: { readonly target: RecordRef }) {
  const { state } = useInspectorEnv();
  const { target } = props;
  const pictures = isPictureKind(target.kind) ? picturesOf(state, target) : [];
  if (pictures.length === 0) return null;
  return (
    <section className={styles.pictures} aria-label={`All pictures of this ${kindWord(target.kind)}`}>
      {pictures.map((asset) => (
        <PictureFigure key={asset.id} asset={asset} />
      ))}
    </section>
  );
}

/** The hero of a record (step 8.1): its first picture only, with "Open full size". Its own lazy chunk with the rest of this file. */
export function HeroPicture(props: { readonly target: RecordRef }) {
  const { state } = useInspectorEnv();
  const first = isPictureKind(props.target.kind) ? picturesOf(state, props.target)[0] : undefined;
  if (first === undefined) return null;
  // the record's first picture, shown first in both editions; Studio also lists every picture under "For authors" ("All pictures of this ...")
  return (
    <section data-hero-picture="" aria-label={`Pictures of this ${kindWord(props.target.kind)}`}>
      <PictureFigure asset={first} />
    </section>
  );
}

/** A species' structure when an owner picture stands in for it (8.5h B4): the picture on the paper surface with its mark, the computer drawing folded. */
export function OwnerDrawing(props: { readonly asset: Asset; readonly children: ReactNode }) {
  return (
    <div data-owner-drawing="">
      <DepictionSurface>
        <PictureFigure asset={props.asset} />
      </DepictionSurface>
      <p className={styles.muted}>Owner’s picture</p>
      <details>
        <summary>Computer drawing</summary>
        {props.children}
      </details>
    </div>
  );
}
