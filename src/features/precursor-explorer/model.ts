/**
 * The Precursors view's bookkeeping (step 7.2a D3-D6): the engine query from the choices, the words of a found route and of a stored one,
 * and dropping saved choices that name nothing any more. Pure; the chemistry is the core's (route search, the card). Nothing here is stored.
 */
import {
  arrowWordsOf,
  backwardMovesInto,
  chosenStartOf,
  conditionalLimitWords,
  createDescriber,
  DEFAULT_ROUTE_MAX_ROUTES,
  DEFAULT_ROUTE_LIMITS,
  reactionCard,
  routeSizeWords,
  stepWarningWords,
  type ArrowTextPart,
  type FoundRoute,
  type ProjectionContext,
  type RouteQuery,
  type StepWordsAbout,
} from '@/core/graph';
import { primarySubstrateOf } from '@/core/indexes/navigator-rollup';
import type { CanonicalState, Reaction, RecordRef, Route } from '@/core/schema';
import { richTextPlain } from '@/core/text';
import { DEFAULT_PRECURSOR_STEPS, type PrecursorsState, type StartChoice, type SubstanceChoice } from '@/ui/state';

export type Choices = Pick<PrecursorsState, 'target' | 'startFrom' | 'maxSteps' | 'onlyListed' | 'onlyInScope'>;
// `startFrom` may hold reagents (step 9.3e)

/** The ask for the engine. The engine's own limits stay in force; "only the listed" needs a start-from, "only <exam>" excludes outside reactions. */
export function queryOf(choices: Choices & { readonly target: SubstanceChoice }, outsideIds: readonly string[]): RouteQuery {
  const listed = choices.onlyListed && choices.startFrom.length > 0;
  // step 9.3e: a listed reagent counts only under "only the listed"; without the box nothing changes
  const startFrom = listed ? choices.startFrom : choices.startFrom.filter((one) => one.kind !== 'reagent');
  return {
    target: choices.target as RouteQuery['target'],
    maxSteps: choices.maxSteps,
    maxRoutes: DEFAULT_ROUTE_MAX_ROUTES,
    ...(startFrom.length === 0 ? {} : { startFrom: startFrom as RouteQuery['startFrom'] }),
    assumption: listed ? 'only_listed_inputs' : 'side_inputs_available',
    ...(choices.onlyInScope && outsideIds.length > 0 ? { excludeReactionIds: outsideIds as RouteQuery['excludeReactionIds'] } : {}),
    limits: DEFAULT_ROUTE_LIMITS,
  };
}

/** The reactions the chosen exam scope calls outside, in ID order; none when no exam is chosen. */
export function outsideReactionIds(state: CanonicalState, scopeOf: ProjectionContext['scopeOf'] | undefined): string[] {
  if (scopeOf === undefined) return [];
  return Object.keys(state.records.reaction)
    .filter((id) => scopeOf({ kind: 'reaction', id }) === 'outside')
    .sort();
}

/** The saved choices without the records that are gone; `dropped` says whether any went (the view tells the user once). */
export function pruneChoices<T extends Pick<Choices, 'target' | 'startFrom'>>(choices: T, state: CanonicalState): { readonly dropped: boolean; readonly choices: T } {
  const exists = (one: StartChoice): boolean => (state.records[one.kind] as Readonly<Record<string, unknown>>)[one.id] !== undefined;
  const target = choices.target !== null && exists(choices.target) ? choices.target : null;
  const startFrom = choices.startFrom.filter(exists);
  const dropped = target !== choices.target || startFrom.length !== choices.startFrom.length;
  return dropped ? { dropped, choices: { ...choices, target, startFrom } } : { dropped, choices };
}

export interface StepView {
  readonly n: number;
  readonly reactionId: string;
  readonly reactionName: string;
  /** The outcome the step uses; empty when it names none. */
  readonly outcomeId: string;
  readonly from: string;
  readonly to: string;
  /** The text on the arrow ("PCC, CH2Cl2"); empty when there is none. */
  readonly arrow: string;
  /** The same text as parts, drawn with the card's formula typography (H₃O⁺). */
  readonly arrowAbove: readonly ArrowTextPart[];
  readonly arrowBelow: readonly ArrowTextPart[];
  /** Plain words, never the engine's text. */
  readonly warnings: readonly string[];
  /** Step 9.2 A1: the reaction's limitations in plain words; absent when it has none. */
  readonly limitations?: string;
  /** Step 9.13: the compound going into the step, when one compound is known to. */
  readonly carriedId?: string;
  /** Step C6: on the first step of a 5-step found route, the starting compound when it has makers of its own. */
  readonly continueFrom?: SubstanceChoice;
}

export interface RouteView {
  readonly key: string;
  /** A stored route's name; absent for a found one. */
  readonly name?: string;
  readonly heading: string;
  readonly steps: readonly StepView[];
  /** A found route with a step whose product nothing states (step 9.3c: Study folds these). */
  readonly notChecked?: true;
  /** A found route: what "Save as route" hands over (the engine's own steps). */
  readonly found?: readonly { readonly reactionId: string; readonly outcomeId: string; readonly conditionVariantIds: readonly string[] }[];
}

/** The saved route whose steps are the same reactions in the same order (and the same outcome where the saved step names one); undefined when none. */
export function savedMatchOf(route: RouteView, saved: readonly RouteView[]): RouteView | undefined {
  return saved.find((one) => one.steps.length === route.steps.length && one.steps.every((step, i) => step.reactionId === route.steps[i]?.reactionId && (step.outcomeId === '' || step.outcomeId === route.steps[i]?.outcomeId)));
}

function arrowPartsOf(ctx: ProjectionContext, reactionId: string, outcomeId: string | undefined): { readonly above: readonly ArrowTextPart[]; readonly below: readonly ArrowTextPart[] } {
  const card = reactionCard(ctx, reactionId);
  if ('missing' in card) return { above: [], below: [] };
  const group = card.groups.find((one) => one.outcomes.some((outcome) => outcome.outcomeId === outcomeId)) ?? card.groups[0];
  return group === undefined ? { above: [], below: [] } : group.arrowText;
}


function stepOf(ctx: ProjectionContext, n: number, step: { readonly reactionId: string; readonly outcomeId?: string | undefined; readonly from: string; readonly to: string; readonly warnings?: readonly string[]; readonly about?: StepWordsAbout; readonly limit?: FoundRoute['steps'][number]['conditionalLimit'] }): StepView {
  const reaction = ctx.state.records.reaction[step.reactionId as never] as Reaction | undefined;
  const parts = arrowPartsOf(ctx, step.reactionId, step.outcomeId);
  const describer = createDescriber(ctx.state);
  const plain = (text: Parameters<typeof richTextPlain>[0]): string => richTextPlain(text, (ref) => describer.describe(ref)?.name);
  const limitations = reaction?.limitations === undefined ? '' : plain(reaction.limitations);
  const { limit } = step;
  const conditional = limit?.condition === undefined ? [] : [conditionalLimitWords(limit.effect, { compound: step.about?.compound, condition: plain(limit.condition), note: plain(limit.note) })];
  return {
    n,
    reactionId: step.reactionId,
    reactionName: reaction?.name ?? step.reactionId,
    outcomeId: step.outcomeId ?? '',
    from: step.from,
    to: step.to,
    arrow: arrowWordsOf(parts),
    arrowAbove: parts.above,
    arrowBelow: parts.below,
    warnings: [...(step.warnings ?? []).map((warning) => stepWarningWords(warning, step.about)), ...conditional],
    ...(limitations === '' ? {} : { limitations }),
  };
}

/** What a step's warning is about: the families it was matched through and the compound going into it (`given`: the start, or the step before). */
function aboutStep(step: FoundRoute['steps'][number], given: RecordRef, nameOf: (ref: RecordRef) => string): StepWordsAbout {
  const compound = step.carriedIn.kind === 'species' ? step.carriedIn : given.kind === 'species' ? given : undefined;
  return {
    ...(step.carriedIn.kind === 'class' ? { reactantFamily: nameOf(step.carriedIn) } : {}),
    ...(step.matchedThrough === undefined ? {} : { madeFamily: nameOf(step.matchedThrough) }),
    ...(compound === undefined ? {} : { compound: nameOf(compound) }),
    product: nameOf(step.carriedOut),
    ...(step.alongside === undefined ? {} : { alongside: step.alongside.map(nameOf).join(' and ') }),
    ...(step.alsoReacts === undefined ? {} : { alsoReacts: { agent: nameOf(step.alsoReacts.agent), group: nameOf({ kind: 'class', id: step.alsoReacts.group } as RecordRef) } }),
  };
}

/** A found route in words: "3 steps from Ethanol" (the compound the student chose, when one was) and its numbered steps, in the engine's order. */
export function routeViewOf(route: FoundRoute, ctx: ProjectionContext, startFrom: readonly RecordRef[] = []): RouteView {
  const describer = createDescriber(ctx.state);
  const nameOf = (ref: RecordRef): string => describer.describe(ref)?.name ?? ref.id;
  const first = route.steps[0];
  const chosen = first === undefined ? undefined : chosenStartOf(ctx, first.carriedIn, startFrom);
  return {
    key: route.key,
    found: route.steps.map((step) => ({ reactionId: step.reactionId, outcomeId: step.outcomeId, conditionVariantIds: [...step.conditionVariantIds] })),
    heading: routeSizeWords(route.steps.length, chosen === undefined ? undefined : nameOf(chosen)),
    ...(route.steps.some((step) => step.productNotChecked === true) ? { notChecked: true as const } : {}),
    steps: route.steps.map((step, index) => {
      const given = (index === 0 ? chosen : route.steps[index - 1]?.carriedOut) ?? step.carriedIn;
      const view = stepOf(ctx, index + 1, { reactionId: step.reactionId, outcomeId: step.outcomeId, from: nameOf(step.carriedIn), to: nameOf(step.carriedOut), warnings: step.warnings, about: aboutStep(step, given, nameOf), limit: step.conditionalLimit });
      const start = step.carriedIn;
      const carried = given.kind === 'species' ? { ...view, carriedId: given.id as string } : view;
      const offer = index === 0 && route.steps.length >= DEFAULT_PRECURSOR_STEPS && (start.kind === 'species' || start.kind === 'class') && backwardMovesInto(ctx, start, new Set(), true).length > 0;
      return offer ? { ...carried, continueFrom: { kind: start.kind, id: start.id } as SubstanceChoice } : carried;
    }),
  };
}

/** Stored steps in the order their inputs allow (a step after the steps it takes input from); the record's order breaks ties and cycles. */
function orderedSteps(route: Route): Route['steps'] {
  const placed = new Set<string>();
  const out: Route['steps'][number][] = [];
  let rest = [...route.steps];
  while (rest.length > 0) {
    const ready = rest.filter((step) => step.inputFromStepIds.every((id) => placed.has(id) || !rest.some((other) => other.id === id)));
    const take = ready.length > 0 ? ready : rest;
    const next = take[0] as Route['steps'][number];
    out.push(next);
    placed.add(next.id);
    rest = rest.filter((step) => step !== next);
  }
  return out;
}

/** One stored route as a view: its steps in the order their inputs allow (read-only). */
export function savedRouteView(route: Route, ctx: ProjectionContext): RouteView {
  const describer = createDescriber(ctx.state);
  return {
    key: route.id,
    name: route.name,
    heading: routeSizeWords(route.steps.length, undefined),
    steps: orderedSteps(route).map((step, index) => {
      const reaction = ctx.state.records.reaction[step.reactionId] as Reaction | undefined;
      const outcome = reaction?.outcomes.find((one) => one.id === step.outcomeId) ?? reaction?.outcomes[0];
      const substrate = reaction === undefined ? undefined : primarySubstrateOf(ctx.indexes, reaction);
      const product = outcome?.products.find((one) => one.role === 'main') ?? outcome?.products[0];
      const nameOf = (ref: RecordRef | undefined): string => (ref === undefined ? '' : (describer.describe(ref)?.name ?? ref.id));
      const view = stepOf(ctx, index + 1, { reactionId: step.reactionId, outcomeId: step.outcomeId, from: nameOf(substrate?.ref), to: nameOf(product?.ref) });
      return substrate?.ref.kind === 'species' ? { ...view, carriedId: substrate.ref.id as string } : view;
    }),
  };
}

/** The stored routes that end at the target, name first and read-only, in folded-name then ID order. */
export function savedRoutesFor(target: SubstanceChoice, ctx: ProjectionContext): RouteView[] {
  const routes = (Object.values(ctx.state.records.route) as Route[]).filter((route) => route.target?.kind === target.kind && route.target.id === target.id);
  return routes
    .sort((a, b) => (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : a.name.toLowerCase() > b.name.toLowerCase() ? 1 : a.id < b.id ? -1 : 1))
    .map((route) => savedRouteView(route, ctx));
}
