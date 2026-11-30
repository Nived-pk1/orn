/** The small "Export picture" dialog (step 8.6 A2): the format, the part when there is a choice, and what went wrong in words. */
import { useState } from 'react';
import type { PictureFormat } from '@/render/export';
import { Button, Dialog, SegmentedControl } from '@/ui/primitives';
import styles from './export.module.css';

export interface PictureScope {
  readonly value: string;
  readonly label: string;
  /** This part cannot be a PNG. */
  readonly svgOnly?: boolean;
}

export interface PictureDialogProps {
  readonly onClose: () => void;
  readonly onDownload: (format: PictureFormat, scope: string | undefined) => void;
  /** The parts to choose from; the first is chosen at the start. */
  readonly scopes?: readonly PictureScope[];
  /** Why not everything fits in one picture. */
  readonly oversize?: string;
  readonly busy?: boolean;
  readonly error?: string;
}

const FORMATS = [
  { value: 'svg', label: 'SVG' },
  { value: 'png', label: 'PNG (2 x)' },
] as const;

export function PictureDialog(props: PictureDialogProps) {
  const [format, setFormat] = useState<PictureFormat>('svg');
  const [chosen, setChosen] = useState<string | undefined>(undefined);
  const scope = props.scopes?.find((one) => one.value === chosen) ?? props.scopes?.[0];
  const svgOnly = scope?.svgOnly === true;
  const busy = props.busy === true;
  return (
    <Dialog
      open
      onClose={props.onClose}
      title="Export picture"
      footer={
        <>
          <Button onClick={props.onClose}>Close</Button>
          <Button variant="primary" onClick={() => props.onDownload(svgOnly ? 'svg' : format, scope?.value)} {...(busy ? { unavailable: 'the picture is being made' } : {})}>
            {busy ? 'Preparing…' : 'Download'}
          </Button>
        </>
      }
    >
      <div className={styles.choices}>
        {props.oversize === undefined ? null : <p className={styles.note}>{props.oversize}</p>}
        {props.scopes === undefined || scope === undefined ? null : <SegmentedControl label="Part" options={props.scopes} value={scope.value} onChange={setChosen} />}
        {svgOnly ? <p className={styles.note}>SVG only.</p> : <SegmentedControl label="Format" options={FORMATS} value={format} onChange={setFormat} />}
        <p className={styles.note}>The picture is light, whatever the theme of the app.</p>
        {props.error === undefined ? null : (
          <p role="alert" className={styles.error}>
            {props.error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
