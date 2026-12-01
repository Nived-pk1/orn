/**
 * A structure in the inspector (step 5.6a): the shared depiction binding at the inspector's size, asked while the picture is mounted.
 * Without a depiction port, or while the engine has not answered, the formula and name are shown instead (a species always has a
 * readable line). The picture is an `<img>` from a blob: URL made by the port; the SVG text is never put in the page.
 */
import { useMemo } from 'react';
import { drawingPictureOf } from '@/core/editing/drawing-picture'; // deep, not the barrel (7.3c A1)
import type { StructureRep } from '@/core/schema';
import { createDepictionBinding, drawingFailed, useRetryingDepiction, useStructureMode } from '@/render/svg';
import { useInspectorEnv } from './env';
import styles from './inspector.module.css';
// static on purpose (8.5h size limit): a second lazy boundary here moved the depiction binding into the entry chunk (+865 bytes)
import { OwnerDrawing } from './view-pictures';

export const INSPECTOR_STRUCTURE = { width: 256, height: 160 } as const;
/** A structure inside a mechanism step: at most 120 x 80 px (review of step 5.6b). */
export const STEP_STRUCTURE = { width: 120, height: 80 } as const;

type DepictionProps = { readonly structure: StructureRep | undefined; readonly name: string; readonly fallback?: string; readonly compact?: boolean };

/** A species with an owner picture as its drawing (8.5h B4): the picture first, the computer drawing folded under it. */
export function Depiction(props: DepictionProps) {
  const { state } = useInspectorEnv();
  const picture = props.structure === undefined ? undefined : drawingPictureOf(state, props.structure);
  if (picture === undefined) return <ComputerDrawing {...props} />;
  return (
    <OwnerDrawing asset={picture}>
      <ComputerDrawing {...props} />
    </OwnerDrawing>
  );
}

function ComputerDrawing(props: DepictionProps) {
  const { ports } = useInspectorEnv();
  const compact = props.compact === true;
  const binding = useMemo(() => (ports.depictions === undefined ? undefined : createDepictionBinding(ports.depictions, ports.timers, compact ? STEP_STRUCTURE : INSPECTOR_STRUCTURE)), [ports, compact]);
  useStructureMode(ports.depictions); // a change of the Structures setting asks for the drawing again, in the new mode
  const key = props.structure === undefined ? undefined : binding?.keyOf(props.structure);
  const status = useRetryingDepiction(binding?.manager, key, ports.timers);
  if (props.structure === undefined) return null;
  if (status.state === 'ready') return <img className={compact ? styles.stepStructure : styles.structure} src={status.url} alt={`Structure of ${props.name}`} />;
  const why = drawingFailed(status) ? 'The structure could not be drawn.' : binding === undefined ? 'No structure is drawn here.' : 'Drawing the structure.';
  return (
    <p className={styles.muted} role="status" {...(binding === undefined || drawingFailed(status) ? {} : { 'data-pending': '' })}>
      {why} {props.fallback ?? ''}
    </p>
  );
}
