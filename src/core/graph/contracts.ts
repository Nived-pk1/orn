/**
 * Graph engine contracts — docs/GRAPH_SEMANTICS.md.
 * The canonical graph is a bipartite hypergraph: substance nodes ↔ reaction nodes. Every view is a
 * PROJECTION computed from canonical data + indexes; projections are never stored (INV-11).
 * Edges are never deduplicated by endpoints (INV-26); parallel edges are bundled visually only.
 */
import type {
  ReactionLimit,
  AnchorTone,
  CanonicalState,
  ConditionVariantId,
  GridCell,
  OutcomeId,
  ParticipantId,
  ProductId,
  ReactionId,
  RecordKind,
  RecordRef,
  RelationshipId,
  RelationshipType,
  SpeciesOrClassRef,
  SubstanceRef,
  ViewFilters,
  ViewKey,
} from '../schema';
import type { ChemFacts, ChemFactsData } from '../applicability/contracts';
import type { ClassId } from '../schema';
import type { ReadonlyIndexes } from '../indexes/contracts';

export type GraphNodeKind =
  | 'species'
  | 'class'
  | 'reagent'
  | 'reaction'
  | 'concept'
  | 'named_reaction'
  | 'mechanism'
  | 'topic'
  | 'virtual';

export type NodeFlag =
  | 'has_caveat'
  | 'has_mechanism'
  | 'review_required'
  | 'has_warning'
  | 'has_error'
  | 'outside_scope'
  | 'unanchored'
  | 'no_structure';

/**
 * The curated arrangement of a navigator hub (step 5.5c; additive): what its anchor says about where it sits on the overview grid,
 * which family group it belongs to and that group's tone. Copied from the anchor (the lowest `order`, then ID, when a target has
 * several), never stored: a projection is derived data.
 */
export interface NodeArrangement {
  readonly cell?: GridCell;
  readonly group?: string;
  readonly tone?: AnchorTone;
}

/** Navigator nodes (step 7.2a): the DISTINCT reactions of the arrows drawn at a node; a reaction that leaves by two arrows is one. */
export interface NodeReactionCounts {
  /** Reactions on arrows that leave the node for another node. */
  readonly out: number;
  readonly in: number;
  /** Reactions on arrows from the node back to itself. */
  readonly loops: number;
  /** Leaving, loops included (the List view's "Reactions out"). */
  readonly outAll: number;
  readonly inAll: number;
  /** 7.3a C3: how many examples are folded under a general reaction in the same list (out, in, loops); absent: none. Every count above is CARDS. */
  readonly outExamples?: number;
  readonly inExamples?: number;
  readonly loopExamples?: number;
}

export interface GraphNode {
  /** Record ID, or "virtual:<purpose>:<key>" (e.g. the Unclassified hub, "+12 more" overflow). */
  readonly id: string;
  readonly kind: GraphNodeKind;
  readonly record?: RecordRef;
  readonly role: 'anchor' | 'focus' | 'member' | 'overflow' | 'unclassified';
  /** Hops from the nearest focus/anchor inside this projection. */
  readonly depth: number;
  /** Neighbours not shown because of expansion state or limits. */
  readonly hidden: { readonly outgoing: number; readonly incoming: number };
  /** Navigator overflow nodes only (step 5.4c): how many hub members the node stands for; `hidden` counts their arrows. */
  readonly hiddenMembers?: number;
  readonly flags: readonly NodeFlag[];
  /** Navigator hubs only: the arrangement of the hub's anchor, when it has one (step 5.5c). */
  readonly arrangement?: NodeArrangement;
  /** Navigator only (step 7.2a): the distinct reactions of the drawn arrows at this node. */
  readonly reactionCounts?: NodeReactionCounts;
}

export type EdgeSemantic =
  | 'consumes'
  | 'produces'
  | 'transforms_to'
  | 'uses_reagent'
  /** A reaction (or one of its outcomes, via `outcomeId`) links to a mechanism/variant (ADR-029, `mechanisms` view). */
  | 'uses_mechanism'
  | 'instance_of'
  | 'membership'
  | 'relationship'
  | 'prerequisite'
  /** A degree-cap overflow edge (GRAPH_SEMANTICS.md §11): stands for several collapsed neighbours, never one real
   *  participation/production, so it carries no `reactionId` (ADR-028). */
  | 'overflow';

export interface GraphEdge {
  /** Deterministic: hash(view, from, to, semantic, reactionId, outcomeId, productId, participantId, relationshipId). */
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly semantic: EdgeSemantic;
  readonly reactionId?: ReactionId;
  readonly outcomeId?: OutcomeId;
  readonly productId?: ProductId;
  readonly participantId?: ParticipantId;
  readonly relationshipId?: RelationshipId;
  readonly relationshipType?: RelationshipType;
  readonly selectivity?: 'exclusive' | 'major' | 'minor' | 'trace' | 'mixture_component' | 'unspecified';
  readonly conditionVariantIds: readonly ConditionVariantId[];
  /** True when computed from class membership rather than stated; drawn as inferred (GRAPH_SEMANTICS.md §4). */
  readonly inferred: boolean;
  /** Precursor views lay out right-to-left, but arrows always point in the chemical direction. */
  readonly layoutDirection: 'forward' | 'reversed';
}

export interface EdgeBundle {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  /** The edges drawn for this pair: every arrow of the pair, or the best-ranked ones when `total` is larger. */
  readonly edgeIds: readonly string[];
  /** How many arrows (one per outcome and main product) the pair has after the request's filters (step 5.4c); `edgeIds.length` for the other views. INV-22 adds these up. */
  readonly total: number;
  /** Navigator only (step 7.2a): how many DISTINCT reactions those arrows belong to; every number that says "reactions" is this one. Absent: `total`. */
  readonly reactions?: number;
  /** 7.3a C3: of the pair's reactions, how many are examples folded under their general reaction (not in `reactions`); absent: none. */
  readonly examples?: number;
}

export interface Truncation {
  readonly reason: 'max_nodes' | 'max_edges' | 'max_depth' | 'time_budget' | 'aborted';
  readonly hiddenNodeEstimate: number;
  /** Navigator only (step 5.4c): ordered node pairs that no drawn pair represents. */
  readonly hiddenPairs?: number;
  /** Navigator only (step 5.4c): arrows (candidates) that no drawn pair represents. */
  readonly hiddenEdges?: number;
}

export interface Projection {
  readonly view: ViewKey;
  readonly revision: number;
  /** Stable cache key: hash of request + revision of every dependency record. */
  readonly key: string;
  /** Sorted by id for determinism (INV-19 analogue for projections). */
  readonly nodes: readonly GraphNode[];
  readonly edges: readonly GraphEdge[];
  readonly bundles: readonly EdgeBundle[];
  /** Reactions not reachable from any anchor in this view — always listed, never silently hidden. */
  readonly unanchoredReactionIds: readonly ReactionId[];
  readonly truncation: Truncation | null;
}

export interface TraversalLimits {
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly maxEdges: number;
  readonly timeBudgetMs: number;
  readonly signal?: AbortSignal;
}

/**
 * Route search's own limits (step 9.10, item 1): the NODE budget decides, so the same search gives the same routes on every machine.
 * The time budget is only a safety cap, said in words when hit, and stays under the worker call's 5,000 ms timeout.
 * Measured 2026-12-13: the slowest named search on the real data needs under 10,000 states (267 ms on the laptop).
 */
export const DEFAULT_ROUTE_LIMITS: TraversalLimits = {
  maxDepth: 12,
  maxNodes: 10_000,
  maxEdges: 20_000,
  timeBudgetMs: 3_000,
};

/** Neighbours shown per node per direction before a "+N more" overflow node appears (GRAPH_SEMANTICS.md §11). */
export const DEFAULT_DEGREE_CAP = 12;

export const DEFAULT_TRAVERSAL_LIMITS: TraversalLimits = {
  maxDepth: 12,
  maxNodes: 400,
  maxEdges: 800,
  timeBudgetMs: 12,
};

export interface ExpansionState {
  /** Node IDs whose neighbours are revealed, with the direction revealed. */
  readonly expanded: readonly { readonly nodeId: string; readonly direction: 'out' | 'in' | 'both' }[];
  /** Edge IDs the user collapsed ("broken edges" in v6). */
  readonly collapsedEdgeIds: readonly string[];
}

export interface ProjectionRequest {
  readonly view: ViewKey;
  readonly focus: readonly RecordRef[];
  readonly expansion: ExpansionState;
  readonly filters: ViewFilters;
  readonly limits: TraversalLimits;
  /**
   * Bipartite reaction views only (`reaction_explorer`, `precursor_explorer`; docs/GRAPH_SEMANTICS.md §7):
   * restrict participants and outcomes to those that hold under this condition variant (common ones,
   * listed under no variant, always show). Undefined shows every variant. Not persisted in `ViewFilters`:
   * it names a part *within* one reaction, not a cross-reaction filter (ADR-027, docs/PROGRESS.md "Amendments").
   */
  readonly conditionVariantId?: ConditionVariantId;
}

export interface ProjectionContext {
  readonly state: CanonicalState;
  readonly indexes: ReadonlyIndexes;
  /** Step 9.3: carbon counts and structure matches from the chem worker; absent: those are not checked. */
  readonly chemFacts?: ChemFacts;
  /** Derived exam scope lookup for the active exam version (docs/JEE_ONTOLOGY.md §4). */
  scopeOf(ref: RecordRef): 'official' | 'prerequisite' | 'enrichment' | 'outside' | 'unmapped';
}

/** Projections are registered, not hard-coded: adding a view never edits existing projections. */
export interface ProjectionDefinition {
  readonly view: ViewKey;
  readonly description: string;
  /**
   * The record kinds `build` reads (step 5.4c, decision Q3). A commit that touches none of them cannot change
   * the projection, apart from its revision and key. Undefined: rebuild on every commit.
   */
  readonly readsKinds?: readonly RecordKind[];
  build(ctx: ProjectionContext, request: ProjectionRequest): Projection;
}

/** GRAPH_SEMANTICS.md §9 defaults for `RouteQuery.maxSteps` / `maxRoutes`; callers may override either. */
export const DEFAULT_ROUTE_MAX_STEPS = 5;
export const DEFAULT_ROUTE_MAX_ROUTES = 10;
/** Step 9.12: the most routes one search hands over to be listed (`routes` and `rest` together). */
export const MAX_LISTED_ROUTES = 200;

export interface RouteQuery {
  readonly target: SpeciesOrClassRef;
  readonly maxSteps: number;
  readonly maxRoutes: number;
  /** Optional starting materials; otherwise any source is acceptable. */
  readonly startFrom?: readonly SubstanceRef[];
  /** side_inputs_available: reagents/co-reactants not produced within the route are assumed available. */
  readonly assumption: 'side_inputs_available' | 'only_listed_inputs';
  readonly excludeReactionIds?: readonly ReactionId[];
  readonly limits: TraversalLimits;
  /** Step 9.3: the chem worker's answers, sent with the search; absent: structure limits and carbon rules are not checked. */
  readonly chemFacts?: ChemFactsData;
}

export interface FoundRouteStep {
  readonly reactionId: ReactionId;
  readonly outcomeId: OutcomeId;
  readonly conditionVariantIds: readonly ConditionVariantId[];
  readonly carriedIn: RecordRef;
  readonly carriedOut: RecordRef;
  readonly sideInputs: readonly RecordRef[];
  /** e.g. "minor product", "class-level match (inferred)". */
  readonly warnings: readonly string[];
  /** Step 9.2: the family the step was matched through when it is a class-level step; the student is told "not checked for this compound". */
  readonly matchedThrough?: RecordRef;
  /** Step 9.3d: the main products beside a target that is only a coproduct of this step. */
  readonly alongside?: readonly RecordRef[];
  /** Step 9.3: nothing states which product this step gives from the compound going into it. */
  readonly productNotChecked?: true;
  /** Step 9.5 D: another family of the compound that every reagent of the step also reacts with; ranked below clean steps. */
  readonly alsoReacts?: { readonly agent: RecordRef; readonly group: ClassId };
  /** Step 9.3: a limit that matches the compound but holds only under its stated condition; shown with the step. */
  readonly conditionalLimit?: Pick<ReactionLimit, 'effect' | 'condition' | 'note'>;
}

export interface FoundRoute {
  /** Deterministic key from the step sequence. */
  readonly key: string;
  readonly steps: readonly FoundRouteStep[];
  readonly score: number;
}

export interface RouteSearchResult {
  readonly routes: readonly FoundRoute[];
  /** Step 9.12: the routes found past `maxRoutes`, in the same order, at most `MAX_LISTED_ROUTES` with `routes`. Absent when there are none. */
  readonly rest?: readonly FoundRoute[];
  /** Step 9.12: how many routes there are within the steps asked for. Absent when the search stopped before it could know. */
  readonly total?: number;
  readonly explored: number;
  readonly truncation: Truncation | null;
  /** Step 9.2: moves left out of the search and counted (never silent): a reaction that makes a broader family than the one walked, and an inferred class move beaten by a stated card from the same start. */
  readonly dropped?: { readonly broader: number; readonly stated: number; readonly excluded?: number; readonly statedOther?: number; readonly carbon?: number; readonly element?: number; readonly attacked?: number };
}
