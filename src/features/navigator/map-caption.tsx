/**
 * What a picture or a printout of the map says its arrows are (step 8.7b C2, C3), and the foot of the printed page: the arrow key and that
 * line. On screen there is no foot (the key floats in the map); it is made only for paper.
 */
import type { ReactNode } from 'react';
import { usePrinting } from '@/render/print';
import type { Scene } from '@/render/scene';
import { ArrowKey } from './arrow-key';
import type { LegendKey } from './legend';
import styles from './map-float.module.css';

/** `drawn`: the Scene as drawn. Undefined when the arrows do not come from a family (a chapter, a path, one chosen arrow). */
export function captionOf(drawn: Scene, focusId: string | null): string | undefined {
  const name = drawn.nodes.find((node) => node.id === focusId)?.label.map((run) => run.text).join('');
  if (name !== undefined) return drawn.edges.length > 0 ? `Arrows: links of ${name}` : `Boxes only: the links of ${name} are not drawn`;
  return drawn.edges.length === 0 ? 'No family selected: boxes only' : undefined;
}

export function MapPrintFoot(props: { readonly keys: LegendKey; readonly caption: string | undefined; readonly notes?: ReactNode }) {
  if (!usePrinting()) return null;
  return (
    <div className={styles.printFoot} data-map-print-foot="">
      <ArrowKey keys={props.keys} />
      {props.caption === undefined ? null : <p>{props.caption}</p>}
      {props.notes}
    </div>
  );
}
