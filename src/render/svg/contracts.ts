/**
 * The SVG renderer's inputs (step 5.4a; UI_ARCHITECTURE §6): a Scene, the LOD, selection and focus as props, and an optional
 * depiction source. No data access, no services, no chemistry: the renderer draws what the Scene says.
 */
import type { FocusEvent, KeyboardEvent, Ref } from 'react';
import type { AnchorTone } from '@/core/schema';
import type { Point } from '@/layout/contracts';
import type { FormattedText, LodLevel, Scene } from '@/render/scene';

export const LAYER_NAMES = ['edges', 'nodes', 'labels', 'badges', 'overlay'] as const;
export type LayerName = (typeof LAYER_NAMES)[number];

/** What a depiction is right now. `idle`: nothing asked for it yet (or it was dropped from the cache); drawn like `loading`. */
export type DepictionStatus =
  | { readonly state: 'idle' }
  | { readonly state: 'loading' }
  /** `width` and `height`: the size of the drawing when the answer said it (a fixed-scale drawing; equation step, part 5). */
  /** `allAtoms`: `Depiction.allAtoms` (step 8.5g B). `note` (8.5h B4): words the view shows under the picture and in its text alternative (whose picture it is). */
  | { readonly state: 'ready'; readonly url: string; readonly width?: number; readonly height?: number; readonly allAtoms?: boolean; readonly note?: string; readonly picture?: { readonly ratio: number; readonly maxHeight?: number } }
  | { readonly state: 'unavailable'; readonly reason: string };

/** What the layers need of a depiction manager (`createDepictionManager`); a test passes a stub. */
export interface DepictionSource {
  /** Asks for a depiction (idempotent: starts the fetch once, and marks the key most recently used). */
  readonly request: (key: string) => void;
  /** The current status; the same object until the status changes (useSyncExternalStore). */
  /** Drops a request that is still loading (it left the viewport; step 5.4b). Optional: a stub need not have it. */
  readonly cancel?: (key: string) => void;
  readonly snapshot: (key: string) => DepictionStatus;
  readonly subscribe: (key: string, listener: () => void) => () => void;
}

/** The node or edge under a pointer event. */
export interface SceneHit {
  readonly kind: 'node' | 'edge';
  readonly id: string;
}

/**
 * How the map shows an arrow in focus (step 8.2a, an additive amendment: the Scene itself is unchanged). The line style (solid or dashed) is the
 * SceneEdge's own `stroke`; the mark adds the colour of the family group (`tone`; a 'made from' line carries none). A two-way pair is TWO lines, one
 * per direction (step 8.4c, C; user decision 2026-11-08, ADR-044 addendum): each is an arrow of its own, `paired` only narrows its hit area so the
 * pointer's nearer line wins.
 */
export interface EdgeMark {
  /** What the arrow is for the focused family (with no family focused, every arrow is 'makes'). */
  readonly role: 'makes' | 'madeFrom';
  readonly tone?: AnchorTone;
  /** Step 8.4c, C: the arrow has a partner running the other way between the same two boxes (the two lines are drawn apart, each its own hit area). */
  readonly paired?: true;
  /** Step 8.2b: the chip of the arrow when it shows words or a step number instead of the count (a lone arrow gets a chip too). `name` is its accessible name and tooltip. */
  readonly chip?: { readonly text: string; readonly name: string; readonly runs?: FormattedText; /** Step 8.7 (a picture of the map): the whole words, wrapped; drawn instead of `runs`. */ readonly lines?: readonly FormattedText[]; /** Where it sits (step 8.4b: placed in screen pixels); absent: the Scene's own place. */ readonly at?: Point };
  /** Step 8.4b: no free place for the chip at this zoom, so it is not drawn (its words stay in the arrow's name). */
  readonly chipHidden?: boolean;
}

/** The derived marks of one map view (step 8.2a): arrows in focus, boxes shown faded, and a small caption under a box. */
export interface MapMarks {
  readonly edges: ReadonlyMap<string, EdgeMark>;
  readonly faded: ReadonlySet<string>;
  readonly captions: ReadonlyMap<string, string>;
  /** The words of a caption ("4 reactions within the family"), for the box's tooltip (step 8.4b, D). */
  readonly captionNames?: ReadonlyMap<string, string>;
  /** Step 8.4b, C: families outlined in their colour (the far ends of a busy selection's arrows, which are not drawn), by node id. */
  readonly outlined?: ReadonlyMap<string, AnchorTone | undefined>;
}

export interface SceneSvgProps {
  readonly scene: Scene;
  readonly lod: LodLevel;
  /** Node IDs and edge IDs drawn as selected. Drawn by the overlay only. */
  readonly selectedIds: ReadonlySet<string>;
  /** The arrow under the pointer (step 5.5d, item b), drawn like a selected arrow by the overlay only. */
  readonly hoveredId?: string;
  /** Step 8.2a: the map's focus marks (arrow colour, pair heads, faded boxes, captions). Absent: the drawing is as before. */
  readonly marks?: MapMarks;
  /** Step 8.2a: the box (node) under the pointer, reported when it changes (desktop hover preview). Keep it stable. */
  readonly onNodeHover?: (id: string | null) => void;
  /** The node or edge that has the keyboard focus (the ring is drawn by the overlay only). */
  readonly focusedId?: string;
  readonly depictions?: DepictionSource;
  /** The accessible name of the whole drawing, e.g. "Navigator: 14 hubs, 31 arrows". */
  readonly ariaLabel: string;
  /** The ONE world group that step 5.4b transforms (d3-zoom writes to it imperatively); nothing here moves it. */
  readonly worldRef?: Ref<SVGGElement>;
  /** The root `<svg>` (step 5.4b binds gestures to it). */
  readonly svgRef?: Ref<SVGSVGElement>;
  /** True when gestures move the drawing (step 5.4b): the browser must not scroll or zoom the page on them. */
  readonly interactive?: boolean;
  /**
   * ONE delegated click listener on the root `<svg>` (no handler per node): the hit under a click, or null for empty canvas. A click that
   * ended a drag never arrives (d3-zoom suppresses it). Keep it stable.
   */
  readonly onSceneClick?: (hit: SceneHit | null) => void;
  /**
   * The arrow (edge hit) under the pointer, or null: called when the arrow changes (not on every move), never while a button is held
   * (a drag is a pan). Keep it stable.
   */
  readonly onSceneHover?: (hit: SceneHit | null) => void;
  /** The same for a double click. */
  readonly onSceneDoubleClick?: (hit: SceneHit | null) => void;
  /**
   * Keyboard focus (step 5.7, item e). The drawing is ONE tab stop and keeps the DOM focus; the family that has "the focus" is named
   * by `aria-activedescendant` on the drawing (its group's id), so moving it renders no node, edge, label or badge layer (the ring is
   * the overlay's, from `focusedId`). `activeId` is a node id of the Scene, or undefined for none.
   */
  readonly keyboard?: {
    readonly activeId: string | undefined;
    readonly onKeyDown: (event: KeyboardEvent<SVGSVGElement>) => void;
    readonly onFocus: (event: FocusEvent<SVGSVGElement>) => void;
    readonly onBlur: (event: FocusEvent<SVGSVGElement>) => void;
  };
  /** Step 8.4b: a chip button chosen with the keyboard (Enter or Space): the arrow of its direction. Keep it stable. */
  readonly onChip?: (hit: SceneHit) => void;
  /** Called after a layer commits (not when a memoised layer is skipped): the render counters of the tests. Keep it stable. */
  readonly onLayerCommit?: (layer: LayerName) => void;
}
