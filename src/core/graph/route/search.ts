/**
 * Route search (docs/GRAPH_SEMANTICS.md §9, INV-22, P-09): bounded best-first search over
 * `(substance, steps used)` states. Implemented as a backward, per-path-cycle-safe walk from the target —
 * every substance reached is a legitimate route ending there ("any source is acceptable" when `startFrom`
 * is not given); when `startFrom` is given, only a path that reaches one of those substances (exactly, or
 * by class membership either way) completes a route. Bounded by `maxSteps` (clamped to `limits.maxDepth`),
 * `limits.maxNodes` / `maxEdges` as an explored-state budget, `limits.timeBudgetMs` and `limits.signal`.
 * Nothing is cut silently: a clamp or a budget that actually stopped exploration is reported as truncation.
 */
import { chemFactsOf } from '../../applicability';
import type { ClassId, RecordRef, SubstanceRef } from '../../schema';
import type { ProjectionContext, RouteQuery, RouteSearchResult, Truncation } from '../contracts';
import { judgeRoute } from './applicability';
import { leftByExamples } from './example-alternatives';
import { backwardMovesInto as allMovesInto, CLASS_LEVEL_MATCH_WARNING, type CarriedMove } from './moves';
import { draftStep, rankRoutes, selectivityRank, type RouteStepDraft } from './rank';

/** Injected clock, kept out of the (serialisable) `RouteQuery` — same pattern as `traverse`'s `now`. */
export interface SearchRoutesOptions {
  readonly now?: () => number;
}

const refKey = (ref: RecordRef): string => `${ref.kind}:${ref.id}`;

/** Whether `ref` completes a route given `startFrom` ("any source" when undefined), and whether that hop was inferred by class membership (either direction). */
function completes(ctx: ProjectionContext, ref: RecordRef, startFrom: readonly SubstanceRef[] | undefined): { readonly ok: boolean; readonly inferred: boolean } {
  // step 9.3e: a listed reagent is a supply, never a compound a route starts from
  if (startFrom === undefined || startFrom.every((start) => start.kind === 'reagent')) return { ok: true, inferred: false };
  for (const start of startFrom) if (start.kind === ref.kind && start.id === ref.id) return { ok: true, inferred: false };
  for (const start of startFrom) {
    if (start.kind === 'class' && ref.kind === 'species' && ctx.indexes.speciesInClass(start.id, { transitive: true }).some((m) => m.id === ref.id)) {
      return { ok: true, inferred: true };
    }
    if (start.kind === 'species' && ref.kind === 'class' && ctx.indexes.speciesInClass(ref.id as ClassId, { transitive: true }).some((m) => m.id === start.id)) {
      return { ok: true, inferred: true };
    }
  }
  return { ok: false, inferred: false };
}

/** The compound a found route starts from, as the student chose it: a listed species that satisfies a class reactant, else the reactant itself. */
export function chosenStartOf(ctx: ProjectionContext, carriedIn: RecordRef, startFrom: readonly RecordRef[] | undefined): RecordRef {
  if (carriedIn.kind !== 'class') return carriedIn;
  const members = ctx.indexes.speciesInClass(carriedIn.id as ClassId, { transitive: true });
  return (startFrom ?? []).find((start) => start.kind === 'species' && members.some((m) => m.id === start.id)) ?? carriedIn;
}

/**
 * What each listed thing makes available: itself, and (step 9.3e) the other record of the same substance, a reagent and the compound it is
 * (`speciesId`, data).
 */
function suppliesOf(ctx: ProjectionContext, startFrom: readonly SubstanceRef[]): string[] {
  const listed = new Set(startFrom.map(refKey));
  const same = Object.values(ctx.state.records.reagent).flatMap((one) => {
    if (one.speciesId === undefined) return [];
    const keys = [`reagent:${one.id}`, `species:${one.speciesId}`];
    return keys.some((key) => listed.has(key)) ? keys : [];
  });
  return [...listed, ...same];
}

/** Under `only_listed_inputs`, every side input must be a listed starting material or already produced earlier in the (chronological) route; the route's own first substance is always available. */
function onlyListedInputsHold(steps: readonly RouteStepDraft[], supplies: readonly string[]): boolean {
  const available = new Set<string>(supplies);
  const first = steps[0];
  if (first !== undefined) available.add(refKey(first.carriedIn));
  for (const step of steps) {
    for (const input of step.sideInputs) if (!available.has(refKey(input))) return false;
    available.add(refKey(step.carriedOut));
  }
  return true;
}

const moveKey = (m: CarriedMove): string => `${m.reaction.id}|${m.outcome.id}|${refKey(m.carriedIn)}|${refKey(m.carriedOut)}`;
const sideKey = (m: CarriedMove): string => m.sideInputs.map(refKey).join(',');

/** Outcome rows of one reaction that give the same step (same start, side inputs, conditions and warnings) are one way: the best row stands for them. */
function foldOutcomeRows(moves: readonly CarriedMove[]): CarriedMove[] {
  const byStep = new Map<string, CarriedMove>();
  for (const move of moves) {
    const key = [move.reaction.id, refKey(move.carriedIn), sideKey(move), move.conditionVariantIds.join(','), move.warnings.join(',')].join('|');
    const held = byStep.get(key);
    if (held === undefined || selectivityRank(move.outcome.selectivity) < selectivityRank(held.outcome.selectivity)) byStep.set(key, move);
  }
  return [...byStep.values()];
}

/**
 * Step 9.2 A4 (rule b): an inferred class move gives way to a stated card from the same start that makes the same step. A named example of the
 * general reaction (`instanceOfId`) replaces it only for the alternatives it names (step 9.5 B); a stated card with the same other participants
 * (the same reagent profile) replaces it whole.
 */
function statedBeatsInferred(ctx: ProjectionContext, moves: readonly CarriedMove[], startFrom: readonly SubstanceRef[] | undefined): { readonly kept: CarriedMove[]; readonly beaten: CarriedMove[] } {
  const kept: CarriedMove[] = [];
  const beaten: CarriedMove[] = [];
  const startSpecies = (startFrom ?? []).filter((s) => s.kind === 'species');
  for (const move of moves) {
    const fromStart = move.inferred && move.carriedIn.kind === 'class' ? startSpecies.filter((s) => ctx.indexes.speciesInClass(move.carriedIn.id as ClassId, { transitive: true }).some((m) => m.id === s.id)) : [];
    const stated = moves.filter((other) => !other.inferred && other.carriedIn.kind === 'species' && fromStart.some((s) => s.id === other.carriedIn.id) && refKey(other.carriedOut) === refKey(move.carriedOut));
    const examples = stated.filter((other) => other.reaction.instanceOfId === move.reaction.id).map((other) => other.reaction);
    const sameProfile = stated.some((other) => other.reaction.instanceOfId !== move.reaction.id && sideKey(other) !== '' && sideKey(other) === sideKey(move));
    const left = sameProfile ? null : examples.length > 0 ? leftByExamples(ctx, move, examples) : move;
    if (left === null) beaten.push(move);
    else kept.push(left);
  }
  return { kept, beaten };
}

interface Budget {
  nodesExplored: number;
  edgesExplored: number;
  reason: Truncation['reason'] | null;
  hiddenEstimate: number;
}

/** A reactant with no carbon (hydrogen, water, oxygen) is carried only when it is the chosen start. Unknown counts change nothing. */
function carriesNoCarbon(ctx: ProjectionContext, carriedIn: RecordRef, startFrom: readonly SubstanceRef[] | undefined): boolean {
  if (carriedIn.kind !== 'species' || ctx.chemFacts?.carbonOf?.(carriedIn.id) !== 0) return false;
  return !(startFrom ?? []).some((start) => start.kind === 'species' && start.id === carriedIn.id);
}

export function searchRoutes(given: ProjectionContext, query: RouteQuery, options: SearchRoutesOptions = {}): RouteSearchResult {
  const ctx: ProjectionContext = given.chemFacts !== undefined || query.chemFacts === undefined ? given : { ...given, chemFacts: chemFactsOf(query.chemFacts) };
  const targetRef: RecordRef = { kind: query.target.kind, id: query.target.id };
  const excludeReactionIds = new Set(query.excludeReactionIds ?? []);
  const effectiveMaxSteps = Math.max(0, Math.min(query.maxSteps, query.limits.maxDepth));
  const depthClamped = query.maxSteps > effectiveMaxSteps;

  const budget: Budget = { nodesExplored: 0, edgesExplored: 0, reason: null, hiddenEstimate: 0 };
  const startedAt = options.now?.();
  const stop = (reason: Truncation['reason']): void => {
    budget.reason ??= reason;
  };
  const outOfBudget = (): boolean => {
    if (budget.reason !== null) return true;
    if (query.limits.signal?.aborted) return (stop('aborted'), true);
    if (budget.nodesExplored >= query.limits.maxNodes) return (stop('max_nodes'), true);
    if (budget.edgesExplored >= query.limits.maxEdges) return (stop('max_edges'), true);
    if (options.now !== undefined && startedAt !== undefined && options.now() - startedAt > query.limits.timeBudgetMs) return (stop('time_budget'), true);
    return false;
  };

  const droppedBroader = new Set<string>();
  const droppedStated = new Set<string>();
  const droppedByData = { excluded: new Set<string>(), statedOther: new Set<string>(), carbon: new Set<string>(), element: new Set<string>(), attacked: new Set<string>() };
  /** What can make a substance is the same at every depth, so one search works it out once (the excluded reactions and the start do not change). */
  const workedOut = new Map<string, { readonly usable: CarriedMove[]; readonly broader: readonly CarriedMove[]; readonly beaten: readonly CarriedMove[] }>();
  /** The moves route search may use: broader-family moves and moves beaten by a stated card are left out and counted by key (a move is met in several passes). */
  const backwardMovesInto = (c: ProjectionContext, ref: RecordRef, exclude: ReadonlySet<string>, count = true): CarriedMove[] => {
    let known = workedOut.get(refKey(ref));
    if (known === undefined) {
      const all = allMovesInto(c, ref, exclude);
      const { kept, beaten } = statedBeatsInferred(c, foldOutcomeRows(all.filter((m) => !m.broader)), query.startFrom);
      known = { usable: kept.filter((m) => !carriesNoCarbon(c, m.carriedIn, query.startFrom)), broader: all.filter((m) => m.broader), beaten };
      workedOut.set(refKey(ref), known);
    }
    // only moves the search could have offered are counted: asking "is there a longer route?" at the last step is not an offer
    if (count) {
      for (const m of known.broader) droppedBroader.add(moveKey(m));
      for (const m of known.beaten) droppedStated.add(moveKey(m));
    }
    return known.usable;
  };

  const found: RouteStepDraft[][] = [];
  let frontierOpen = false;
  let passNodes = 0;
  let lastPassNodes = 0;

  /** One depth-limited walk: records the routes of EXACTLY `limit` steps (shorter ones were recorded by earlier passes). */
  const explore = (limit: number, currentRef: RecordRef, backward: readonly RouteStepDraft[], visited: ReadonlySet<string>): void => {
    if (outOfBudget()) return;
    budget.nodesExplored += 1;
    passNodes += 1;

    if (backward.length === limit) {
      const done = completes(ctx, currentRef, query.startFrom);
      if (done.ok) {
        const chronological = [...backward].reverse();
        const marked = done.inferred ? withExtraWarning(chronological, CLASS_LEVEL_MATCH_WARNING, currentRef) : chronological;
        // step 9.3: the data's limits and carbon changes, judged for the compound going into each step
        const judged = judgeRoute(ctx, marked, chosenStartOf(ctx, currentRef, query.startFrom));
        if (judged.ok) found.push(judged.steps);
        else droppedByData[judged.why].add(judged.stepKey);
      }
      if (backwardMovesInto(ctx, currentRef, excludeReactionIds, false).length > 0) frontierOpen = true;
      return;
    }

    for (const move of backwardMovesInto(ctx, currentRef, excludeReactionIds)) {
      if (outOfBudget()) return;
      budget.edgesExplored += 1;
      const key = refKey(move.carriedIn);
      // A side input assumed "available" must not be a substance the route already carries elsewhere
      // (including the target itself): that would make the route depend on having already made its own
      // output, which is circular, not a free input (e.g. Fischer esterification back to its own acid).
      if (visited.has(key) || move.sideInputs.some((input) => visited.has(refKey(input)))) {
        budget.hiddenEstimate += 1;
        continue;
      }
      explore(limit, move.carriedIn, [...backward, draftStep(move)], new Set([...visited, key]));
    }
  };

  // Iterative deepening sharing ONE budget: routes come in order of step count, so a one-step route is never
  // missed because a deeper branch spent the budget. Stops after the first pass that fills `maxRoutes`.
  for (let limit = 1; limit <= effectiveMaxSteps; limit += 1) {
    if (outOfBudget()) break;
    frontierOpen = false;
    passNodes = 0;
    explore(limit, targetRef, [], new Set([refKey(targetRef)]));
    lastPassNodes = passNodes;
    if (!frontierOpen) break; // nothing can go one step deeper: the search is complete
    if (found.length >= query.maxRoutes && query.maxRoutes > 0) break;
  }
  if (budget.reason === null && depthClamped && frontierOpen) stop('max_depth');

  const supplies = query.assumption === 'only_listed_inputs' ? suppliesOf(ctx, query.startFrom ?? []) : undefined;
  const valid = supplies === undefined ? found : found.filter((steps) => onlyListedInputsHold(steps, supplies));

  return {
    routes: rankRoutes(valid, query.maxRoutes),
    explored: lastPassNodes,
    truncation: budget.reason === null ? null : { reason: budget.reason, hiddenNodeEstimate: budget.hiddenEstimate },
    dropped: {
      broader: droppedBroader.size,
      stated: droppedStated.size,
      ...(droppedByData.excluded.size === 0 ? {} : { excluded: droppedByData.excluded.size }),
      ...(droppedByData.statedOther.size === 0 ? {} : { statedOther: droppedByData.statedOther.size }),
      ...(droppedByData.carbon.size === 0 ? {} : { carbon: droppedByData.carbon.size }),
      ...(droppedByData.element.size === 0 ? {} : { element: droppedByData.element.size }),
      ...(droppedByData.attacked.size === 0 ? {} : { attacked: droppedByData.attacked.size }),
    },
  };
}

function withExtraWarning(steps: readonly RouteStepDraft[], warning: string, through: RecordRef): RouteStepDraft[] {
  const [first, ...rest] = steps;
  if (first === undefined || first.warnings.includes(warning)) return [...steps];
  return [{ ...first, warnings: [...first.warnings, warning], matchedThrough: first.matchedThrough ?? through }, ...rest];
}
