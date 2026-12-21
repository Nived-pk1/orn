/**
 * The navigator pipeline (step 5.5a, items d and e): projection -> node sizes -> layout request -> layout service -> Scene. A plain
 * model with no React and no DOM; the screen subscribes to its state. Rules:
 *  - The projection is rebuilt only when a ChangeSet touches a kind in `PROJECTION_KINDS` (always on replace and remote), or the
 *    filters or the exam version change; the PREVIOUS Projection object is kept when `sameProjection` holds.
 *  - A ChangeSet touching a kind in `SCENE_KINDS` (what the Scene ports read) recomputes sizes and the layout request; an unchanged
 *    request reuses the last layout result; the Scene is rebuilt. A ChangeSet touching neither rebuilds nothing.
 *  - Memos key on object identity; no content hash. A superseded run is never shown (a token, and the service cancels the call).
 *  - A failure value is an error state with its code. While a new layout is computed the previous Scene stays on screen; the skeleton
 *    shows only when there is no Scene yet and `SKELETON_DELAY_MS` have passed.
 *  - The overview does not expand (ADR-037, step 5.5b): the request always carries no expansion, whatever the expansion store holds
 *    (the store stays for later views). A selection that is not in a new Scene is cleared (and logged).
 *  - The arranged (grid) overview admits every ordered pair of its boxes (step 8.4m, M2); the layered path keeps `NAVIGATOR_MAX_EDGES`.
 * An indexes handle is asked for at every build and never kept.
 */
import { startMark } from '@/ui/perf-marks';
import { DEFAULT_TRAVERSAL_LIMITS, navigatorProjection, sameProjection } from '@/core/graph';
import type { Projection, ProjectionRequest } from '@/core/graph';
import type { ChangeSet } from '@/core/dataset/contracts';
import type { LayoutAlgorithm, LayoutRequest, LayoutResult, Point } from '@/layout/contracts';
import { buildLayoutRequest, buildScene, isArranged, labelSizes, nodeSizes } from '@/render/scene';
import type { LabelSizes, NodeSizes } from '@/render/scene';
import type { NavigatorPorts } from './contracts';
import { chapterFilters } from './chapter-filters';
import { depictionBindingOf } from './depictions';
import { NAVIGATOR_MAX_EDGES, NAVIGATOR_MAX_NODES, SKELETON_DELAY_MS } from './limits';
import { IDLE_NAVIGATOR_STATE, type NavigatorModel, type NavigatorState } from './navigator-state';
import { touchOf } from './reads';
import { sameRequest } from './same-request';
import { createScenePorts } from './scene-ports';
import { outsideNoteOf, scopeLens } from './scope-lens';
import { keepUnmapped, onlyFilters } from './scope-filters';
import { effectiveOnly } from '@/ui/state';

/** The service's view key: one navigator drawing, so a newer request replaces the older one. */
export const LAYOUT_VIEW = 'navigator';
export { NAVIGATOR_MAX_EDGES, NAVIGATOR_MAX_NODES, SKELETON_DELAY_MS } from './limits';

export type { NavigatorModel, NavigatorState, PipelineStats } from './navigator-state';

const hubIdsOf = (projection: Projection): string[] => projection.nodes.filter((node) => node.role === 'anchor' || node.role === 'unclassified').map((node) => node.id);

const NO_EXPANSION: ProjectionRequest['expansion'] = { expanded: [], collapsedEdgeIds: [] };

/** `layoutAlgorithm` forces the layout of the overview (the tests that are about the layered path use it); the app leaves it unset. */
export interface NavigatorModelOptions {
  readonly layoutAlgorithm?: LayoutAlgorithm;
}

export function createNavigatorModel(ports: NavigatorPorts, modelOptions: NavigatorModelOptions = {}): NavigatorModel {
  const binding = depictionBindingOf(ports);
  let state = IDLE_NAVIGATOR_STATE;
  const listeners = new Set<() => void>();
  let running = false;
  let measured = false;
  let token = 0;
  let scheduled = false;
  let dirtyProjection = true;
  let epoch = 0;
  let projection: Projection | null = null;
  let sizes: { readonly of: Projection; readonly epoch: number; readonly note: string | undefined; readonly value: NodeSizes; readonly labels: LabelSizes } | null = null;
  let last: { readonly request: LayoutRequest; readonly result: LayoutResult } | null = null;
  let stopTimer: (() => void) | undefined;
  let offs: (() => void)[] = [];
  const counts = { projections: 0, sizes: 0, requests: 0, layoutCalls: 0, scenes: 0 };

  const set = (patch: Partial<NavigatorState>): void => {
    state = { ...state, ...patch };
    for (const listener of [...listeners]) listener();
  };
  const fail = (code: string, message: string): void => {
    set({ error: { code, message }, working: false });
  };

  // while the "From A to B" panel is open the chapter does not apply (a chain runs across all chapters)
  const chapterOf = (): string | null => (ports.ui.map.getState().chainOpen ? null : ports.ui.map.getState().chapterId);
  // "Only <exam>" (step 8.3b, B2): an exam is chosen and the switch says Only
  const onlyNow = (): boolean => effectiveOnly(ports.ui.exam.getState());
  const requestOf = (maxEdges: number = NAVIGATOR_MAX_EDGES): ProjectionRequest => ({
    view: 'navigator',
    focus: [],
    expansion: NO_EXPANSION,
    filters: onlyFilters(chapterFilters(ports.ui.filters.getState().filters, chapterOf()), onlyNow()),
    limits: { ...DEFAULT_TRAVERSAL_LIMITS, maxNodes: NAVIGATOR_MAX_NODES, maxEdges },
  });

  function buildOnce(): Projection {
    const exam = ports.ui.exam.getState().active;
    const indexes = ports.indexes.current();
    const scopeOf = keepUnmapped(scopeLens(indexes, exam), onlyNow());
    const context = { state: ports.store.getState(), indexes, scopeOf };
    const built = navigatorProjection.build(context, requestOf());
    counts.projections += 1;
    // The whole map is drawn (step 8.4m, M2): the anchored overview is laid out by the grid (fixed cells, a few milliseconds whatever the number
    // of lines), so its limit is every ordered pair of the shown boxes (bounded: boxes squared, boxes at most NAVIGATOR_MAX_NODES). The layered
    // (ELK) path keeps NAVIGATOR_MAX_EDGES. Built again only when the first build cut a pair.
    const grid = modelOptions.layoutAlgorithm === undefined ? isArranged(built) : modelOptions.layoutAlgorithm === 'grid';
    if (!grid || built.truncation?.reason !== 'max_edges') return built;
    counts.projections += 1;
    return navigatorProjection.build(context, requestOf(Math.max(NAVIGATOR_MAX_EDGES, built.nodes.length * built.nodes.length)));
  }

  function buildProjection(): Projection {
    const built = buildOnce();
    return projection !== null && sameProjection(projection, built) ? projection : built;
  }

  function startSkeletonTimer(): void {
    if (state.scene !== null || stopTimer !== undefined) return;
    stopTimer = ports.timers.after(SKELETON_DELAY_MS, () => {
      stopTimer = undefined;
      if (state.scene === null && state.error === null) set({ skeleton: true });
    });
  }

  async function run(): Promise<void> {
    const mine = ++token;
    const rebuild = dirtyProjection;
    dirtyProjection = false;
    set({ working: true });
    startSkeletonTimer();
    try {
      if (rebuild || projection === null) {
        const end = startMark('projection');
        projection = buildProjection();
        end();
      }
      const current = projection;
      const note = outsideNoteOf(ports.store.getState(), ports.ui.exam.getState().active);
      const scenePorts = createScenePorts(ports.store.getState(), binding?.keyOf, note);
      if (sizes === null || sizes.of !== current || sizes.epoch !== epoch || sizes.note !== note) {
        sizes = { of: current, epoch, note, value: nodeSizes(current, scenePorts, ports.measurer.measure), labels: labelSizes(current, scenePorts, ports.measurer.measure) };
        counts.sizes += 1;
      }
      const previous: Record<string, Point> = last === null ? {} : { ...last.result.positions };
      const built = buildLayoutRequest(current, sizes.value, { previous, labelSizes: sizes.labels, growBoxes: true, ...(modelOptions.layoutAlgorithm === undefined ? {} : { algorithm: modelOptions.layoutAlgorithm }) });
      counts.requests += 1;
      if (!built.ok) return fail(built.code, built.message);
      let result: LayoutResult;
      if (last !== null && sameRequest(last.request, built.request)) {
        result = last.result;
      } else {
        counts.layoutCalls += 1;
        const outcome = await ports.layout.layout(LAYOUT_VIEW, built.request);
        if (mine !== token) return;
        if (!outcome.ok) {
          if (outcome.code === 'CANCELLED') return;
          return fail(outcome.code, outcome.message);
        }
        result = outcome.result;
        last = { request: built.request, result };
        // (the grid layout takes no previous positions and is already a fixed point: it is asked once)
        if (built.request.previous === undefined && built.request.algorithm !== 'grid') {
          // A layout computed without previous positions differs from one that is given its own result as previous (ELK's interactive
          // crossing minimisation), so the first interaction would move the view. Ask once more with the result as previous and show
          // only that answer (step 5.5a, item b). Bounded: once per request, and the second request has previous positions.
          const again = buildLayoutRequest(current, sizes.value, { previous: result.positions, labelSizes: sizes.labels, growBoxes: true, ...(modelOptions.layoutAlgorithm === undefined ? {} : { algorithm: modelOptions.layoutAlgorithm }) });
          counts.requests += 1;
          if (!again.ok) return fail(again.code, again.message);
          counts.layoutCalls += 1;
          const second = await ports.layout.layout(LAYOUT_VIEW, again.request);
          if (mine !== token) return;
          if (!second.ok) {
            if (second.code === 'CANCELLED') return;
            return fail(second.code, second.message);
          }
          result = second.result;
          last = { request: again.request, result };
        }
      }
      if (mine !== token) return;
      const endScene = startMark('scene');
      const scene = buildScene(current, result, { sizes: sizes.value, labelSizes: sizes.labels }, scenePorts);
      endScene();
      counts.scenes += 1;
      if (!scene.ok) return fail(scene.code, scene.message);
      stopTimer?.();
      stopTimer = undefined;
      const hubIds = hubIdsOf(current);
      const selected = ports.ui.selection.getState().selected;
      if (selected !== null && !(selected.kind === 'node' ? scene.scene.nodes.some((n) => n.id === selected.id) : scene.scene.edges.some((e) => e.id === selected.id))) {
        ports.ui.selection.getState().drop();
        ports.log('selection_cleared', `the selected ${selected.kind} ${selected.id} is not in the drawing any more`);
      }
      set({ scene: scene.scene, error: null, skeleton: false, working: false, hubIds, layout: result.engine, unanchored: current.unanchoredReactionIds, reactions: Object.keys(ports.store.getState().records.reaction).length, chapterId: chapterOf() });
    } catch (error) {
      if (mine !== token) return;
      const message = error instanceof Error ? error.message : String(error);
      ports.log('navigator_failed', message);
      fail('FAILED', message);
    }
  }

  function schedule(): void {
    if (!running || !measured || scheduled) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      if (running && measured) void run();
    });
  }

  const onChange = (changes: ChangeSet): void => {
    const touch = touchOf(changes);
    if (touch === 'none') return;
    epoch += 1;
    if (touch === 'projection') dirtyProjection = true;
    schedule();
  };
  const onRequest = (): void => {
    dirtyProjection = true;
    schedule();
  };

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    start() {
      if (running) return;
      running = true;
      // a change of the Structures setting rebuilds the scene (the nodes' depiction keys carry the mode); the layout is the same request, so it is reused
      offs = [ports.store.subscribe(onChange), ports.ui.filters.subscribe(onRequest), ports.ui.map.subscribe((now, before) => (now.chapterId !== before.chapterId || now.chainOpen !== before.chainOpen ? onRequest() : undefined)), ports.ui.exam.subscribe(onRequest), ...(ports.depictions?.onMode === undefined ? [] : [ports.depictions.onMode(schedule)])];
      dirtyProjection = true;
      if (state.scene === null) startSkeletonTimer();
      void ports.measurer.ready().then(() => {
        if (!running) return;
        measured = true;
        schedule();
      });
    },
    stop() {
      running = false;
      measured = false;
      token += 1;
      for (const off of offs) off();
      offs = [];
      stopTimer?.();
      stopTimer = undefined;
    },
    stats: () => ({ ...counts }),
  };
}
