/**
 * "Export picture" of the map (step 8.6 A2): the Scene as it is drawn (marks, arrows, labels) with the arrow key under it, for the view on
 * screen or the whole map. The map is drawn again off screen, in light; selection and focus rings are not part of it. Lazy.
 */
import { useCallback, useRef, useState, type ComponentType } from 'react';
import { flushSync } from 'react-dom';
import { cloneSvg, type CopyEnv } from '@/render/export';
import type { Scene } from '@/render/scene';
import type { DepictionSource, MapMarks, SceneSvgProps } from '@/render/svg';
import type { ViewportController } from '@/render/viewport';
import { useNavigator } from '../navigator-context';
import { footnotesOf } from '../map-chips';
import { PictureDialog } from './picture-dialog';
import { NOT_READY, savePicture, settled, sheetPicture, Stage, useSaving, type Picture } from './use-picture';
import styles from './export.module.css';

/** Room around the whole map: strokes and arrow heads reach past the boxes. */
const PAD = 24;
const NONE: ReadonlySet<string> = new Set();
/** The whole map is every family at full strength: no focus fade, no outlined neighbours (step 8.7). */
const unfocused = (marks: MapMarks | undefined): MapMarks | undefined => {
  if (marks === undefined) return undefined;
  const { outlined: _outlined, ...rest } = marks;
  return { ...rest, faded: NONE };
};
const SCOPES = [
  { value: 'view', label: 'This view' },
  { value: 'whole', label: 'Whole map' },
] as const;

export interface MapPictureProps {
  readonly name: string;
  readonly scene: Scene;
  /** The marks of the map with the chips placed for a zoom and their words whole (step 8.7). */
  readonly marksAt: (zoom: number) => MapMarks | undefined;
  /** The controller and the drawing on screen: what "This view" shows. */
  readonly controller: ViewportController | null;
  readonly svg: SVGSVGElement | null;
  /** The map's renderer and its level-of-detail rule, handed in by the map (this chunk does not carry them). */
  readonly Drawing: ComponentType<SceneSvgProps>;
  readonly lodOf: (scale: number) => SceneSvgProps['lod'];
  readonly depictions: DepictionSource | undefined;
  /** What the arrows of the screen are (map-caption.ts): written under the picture, whichever part is asked for. */
  readonly caption?: string | undefined;
  readonly onClose: () => void;
}

/** The arrow key is copied from the screen: a picture with arrows and no key says that something is missing (8.7b D). */
export function keyCheck(sheet: Element, missing: (what: string) => void): void {
  if (sheet.querySelector('[data-edge-id]') !== null && sheet.querySelector('[data-export-key] [data-arrow-key]') === null) missing('the arrow key');
}

async function mapSheet(sheet: Element, env: CopyEnv): Promise<Picture> {
  const drawing = sheet.querySelector('svg[data-lod]') as SVGSVGElement;
  keyCheck(sheet, env.missing);
  const map = await cloneSvg(drawing, env);
  const box = drawing.getBoundingClientRect();
  const under = await sheetPicture(sheet.querySelector('[data-export-key]') as Element, env);
  const key = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  key.setAttribute('transform', `translate(0 ${box.height})`);
  key.append(...under.body);
  if (map !== undefined) {
    map.setAttribute('width', String(box.width));
    map.setAttribute('height', String(box.height));
    map.setAttribute('overflow', 'hidden');
  }
  return { width: Math.max(box.width, under.width), height: box.height + under.height, body: map === undefined ? [key] : [map, key] };
}

export default function MapPicture(props: MapPictureProps) {
  const { ports } = useNavigator();
  const { caption } = props;
  const nameOf = (id: string): string => props.scene.nodes.find((node) => node.id === id)?.label.map((run) => run.text).join('') ?? '';
  const stage = useRef<HTMLDivElement>(null);
  const drawing = useRef<SVGSVGElement>(null);
  const world = useRef<SVGGElement>(null);
  const { Drawing, lodOf } = props;
  // the arrow key as it is on screen (only the marks of what is drawn)
  const keyHolder = useCallback(
    (holder: HTMLDivElement | null): void => {
      const key = props.svg?.closest('[data-map-room]')?.querySelector('[data-arrow-key]');
      if (holder !== null && key !== null && key !== undefined) holder.replaceChildren(key.cloneNode(true));
    },
    [props.svg],
  );
  const { busy, error, run } = useSaving(props.onClose);
  const [shot, setShot] = useState<{ readonly scale: number; readonly marks: MapMarks | undefined } | undefined>(undefined);

  /** Lays the map out for the part asked for: its size, its transform and its zoom variable. */
  const layOut = (scope: string | undefined): boolean => {
    if (props.controller === null || props.svg === null) return false;
    const area = props.svg.getBoundingClientRect();
    const now = { viewport: props.controller.current(), width: area.width, height: area.height };
    const whole = scope === 'whole';
    const scale = whole ? 1 : now.viewport.scale;
    // this view keeps the focus of the screen; the caption says what its arrows are
    const marks = whole ? unfocused(props.marksAt(1)) : props.marksAt(now.viewport.scale);
    flushSync(() => setShot({ scale, marks }));
    const svg = drawing.current;
    const group = world.current;
    const holder = svg?.parentElement;
    if (svg === null || group === null || holder === null || holder === undefined) return false;
    svg.style.setProperty('--map-k', String(scale));
    const box = whole ? group.getBBox() : undefined;
    holder.style.width = `${box === undefined ? now.width : Math.ceil(box.width) + 2 * PAD}px`;
    holder.style.height = `${box === undefined ? now.height : Math.ceil(box.height) + 2 * PAD}px`;
    group.setAttribute('transform', box === undefined ? `translate(${now.viewport.x} ${now.viewport.y}) scale(${scale})` : `translate(${PAD - box.x} ${PAD - box.y})`);
    return true;
  };

  return (
    <>
      <Stage stage={stage}>
        {shot === undefined ? null : (
          <div data-sheet="" className={styles.sheetMap}>
            <div className={styles.mapHolder}>
              <Drawing scene={props.scene} lod={lodOf(shot.scale)} selectedIds={NONE} ariaLabel="Map" svgRef={drawing} worldRef={world} {...(shot.marks === undefined ? {} : { marks: shot.marks })} {...(props.depictions === undefined ? {} : { depictions: props.depictions })} />
            </div>
            <div data-export-key="" className={styles.mapKey}>
              <div ref={keyHolder} />
              {caption === undefined ? null : <p className={styles.small}>{caption}</p>}
              {footnotesOf(props.scene.edges.flatMap((edge) => { const mark = shot.marks?.edges.get(edge.id); return mark === undefined ? [] : [{ edge, mark }]; }), nameOf).map((line, at) => (
                <p key={at} className={styles.small}>
                  {`${line.lead} `}
                  {line.runs.map((run, k) => (run.script === 'sub' ? <sub key={k}>{run.text}</sub> : run.script === 'sup' ? <sup key={k}>{run.text}</sup> : run.text))}
                </p>
              ))}
            </div>
          </div>
        )}
      </Stage>
      <PictureDialog
        onClose={props.onClose}
        busy={busy}
        scopes={SCOPES}
        {...(error === undefined ? {} : { error })}
        onDownload={(format, scope) =>
          run(async () => {
            const root = stage.current;
            if (root === null || !layOut(scope)) return NOT_READY;
            const sheet = root.querySelector('[data-sheet]');
            // a box that shows a structure waits for its drawing
            const waiting = (): boolean => lodOf(drawing.current === null ? 0 : Number(drawing.current.style.getPropertyValue('--map-k'))) >= 3 && props.scene.nodes.some((node) => node.depictionKey !== undefined && ['idle', 'loading'].includes(props.depictions?.snapshot(node.depictionKey).state ?? ''));
            if (sheet === null || !(await settled(root, ports.timers, waiting))) return NOT_READY;
            return savePicture({ stage: root, name: props.name, format, ports, picture: (copy) => mapSheet(sheet, copy) });
          })
        }
      />
    </>
  );
}
