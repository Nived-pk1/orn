/**
 * Feature F1, "Check my answer": each step of a student's answer (a compound, the reagents they listed, the compound they say it makes) is a
 * one-step query judged with route search's own code: the moves that make the product, the card's reagents against the listed ones, then
 * `judgeRoute` (limits, the stated product, carbon, elements, the rest of the molecule). The words are the data's: a limit's note, a "does not
 * react" fact, route search's sentences. Nothing here knows a compound or reaction by name. Pure and deterministic.
 */
import { holdsClass } from '../../applicability';
import type { ClassId, ConditionVariantId, Reaction, RecordRef } from '../../schema';
import { richTextPlain } from '../../text';
import { reagentOf, reasonItDoesNotReact, type Reagent } from '../compound/reactivity';
import { stepNeeds, type StepNeeds, type VariantFit } from '../compound/step-needs';
import { compoundView, type CardVerdict } from '../compound/view';
import type { ProjectionContext } from '../contracts';
import { createDescriber } from '../family/describe';
import { judgeRoute, PRODUCT_NOT_CHECKED_WARNING, verdictContextOf, type Judged } from '../route/applicability';
import { backwardMovesInto, CLASS_LEVEL_MATCH_WARNING, type CarriedMove } from '../route/moves';
import { draftStep, type RouteStepDraft } from '../route/rank';
import { alsoReactsWords, conditionalLimitWords, elementWords, refusalWords, stepWarningWords } from '../route/words';

export interface AnswerStep {
  readonly from: RecordRef;
  readonly reagents: readonly RecordRef[];
  readonly to: RecordRef;
}

export type StepKind = 'works' | 'family_only' | 'does_not_work' | 'something_else' | 'not_in_data';
export type StepWhy = 'excluded' | 'statedOther' | 'carbon' | 'element' | 'attacked' | 'fact' | 'no_card' | 'needs_more' | 'unused' | 'not_a_compound';

/** What is said when ORN has no card for a step: the gap is the data's, never a statement about chemistry. */
export const NOT_IN_DATA_WORDS = 'ORN has no card for this step. That does not mean it is impossible.';

export interface InsteadCard {
  readonly reactionId: string;
  readonly name: string;
  readonly verdict: CardVerdict;
  /** The main products of the card under the ways these reagents run it, by name. */
  readonly products: readonly string[];
}

export interface StepVerdict {
  readonly index: number;
  readonly kind: StepKind;
  /** The card that makes it (works, works for the family), or the nearest card that needs more (not in the data). */
  readonly reactionId?: string;
  readonly name?: string;
  readonly why?: StepWhy;
  /** What is and is not known, or the reason, in the data's words; empty when the data states the product. */
  readonly words: readonly string[];
  /** For a step that is not right: what these reagents do to the compound instead. */
  readonly instead: readonly InsteadCard[];
}

const PRIORITY: readonly StepWhy[] = ['excluded', 'statedOther', 'attacked', 'element', 'carbon'];

/** The warnings that make a step "for the family": every other warning (minor, by-product, coproduct, also reacts) is a sentence of its own. */
const FAMILY_ONLY_WARNINGS: readonly string[] = [CLASS_LEVEL_MATCH_WARNING, PRODUCT_NOT_CHECKED_WARNING];

/** Carbon counts known on both sides, in words, for the carbon refusal. */
function carbonWords(ctx: ProjectionContext, from: RecordRef, to: RecordRef, fromName: string, toName: string): string {
  const a = ctx.chemFacts?.carbonOf?.(from.id);
  const b = ctx.chemFacts?.carbonOf?.(to.id);
  const counts = a === undefined || b === undefined ? '' : ` ${fromName} has ${a} C, ${toName} has ${b} C.`;
  return `${refusalWords('carbon', fromName)}${counts}`;
}

/** A card the listed things do not run exactly, and why: what it also needs, what it does not use. */
interface Shortfall {
  readonly reaction: Reaction;
  readonly missing: readonly string[];
  readonly unused: readonly string[];
}

export function judgeAnswer(ctx: ProjectionContext, steps: readonly AnswerStep[]): StepVerdict[] {
  const describer = createDescriber(ctx.state);
  const nameOf = (ref: RecordRef): string => describer.describe(ref)?.name ?? ref.id;
  const plain = (text: Parameters<typeof richTextPlain>[0]): string => richTextPlain(text, (ref) => describer.describe(ref)?.name);
  const verdicts = verdictContextOf(ctx);
  const mainProductsOf = (reaction: Reaction, ways: ReadonlySet<string> | undefined): string[] => [
    ...new Set(reaction.outcomes.filter((o) => ways === undefined || o.conditionVariantIds.length === 0 || o.conditionVariantIds.some((id) => ways.has(id))).flatMap((o) => o.products.filter((p) => p.role === 'main').map((p) => nameOf(p.ref)))),
  ];

  /** What these reagents do to the compound: the cards that are not excluded and that the listed things run exactly. */
  const insteadOf = (from: RecordRef, supply: readonly Reagent[]): InsteadCard[] => {
    if (supply.length === 0 || from.kind !== 'species') return [];
    const view = compoundView(ctx, from.id);
    const cards = [...view.families.flatMap((f) => f.cards.map((card) => ({ card, carried: f.familyId }))), ...view.own.map((card) => ({ card, carried: from.id }))];
    return cards.flatMap(({ card, carried }) => {
      const reaction = ctx.state.records.reaction[card.reactionId as never] as Reaction | undefined;
      if (reaction === undefined || card.verdict === 'excluded') return [];
      const exact = stepNeeds(ctx, reaction, carried, supply).exact;
      if (exact.length === 0) return [];
      const ways = new Set(exact.flatMap((fit) => (fit.variantId === undefined ? [] : [fit.variantId])));
      return [{ reactionId: card.reactionId, name: card.name, verdict: card.verdict, products: mainProductsOf(reaction, ways.size === 0 ? undefined : ways) }];
    });
  };

  return steps.map((step, index): StepVerdict => {
    const { from, to } = step;
    const fromName = nameOf(from);
    const toName = nameOf(to);
    const supply = step.reagents.map((ref) => reagentOf(ctx, ref));
    const bad = (why: StepWhy, words: readonly string[], kind: StepKind = 'does_not_work', card?: Reaction): StepVerdict => ({ index, kind, why, words, ...(card === undefined ? {} : { reactionId: card.id, name: card.name }), instead: insteadOf(from, supply) });
    if (from.kind !== 'species') return { index, kind: 'does_not_work', why: 'not_a_compound', words: ['Choose a compound to start from.'], instead: [] };

    const listed: RecordRef[] = [from, ...step.reagents];
    const shortfalls: Shortfall[] = [];
    const candidates: { readonly move: CarriedMove; readonly ways: readonly VariantFit[]; readonly all: StepNeeds }[] = [];
    for (const move of backwardMovesInto(ctx, to, new Set())) {
      if (move.broader) continue;
      const { reaction } = move;
      const takesIt = move.carriedIn.id === from.id || (move.carriedIn.kind === 'class' && holdsClass(verdicts, move.carriedIn.id, from.id) === true);
      if (!takesIt) continue;
      const all = stepNeeds(ctx, reaction, move.carriedIn.id, supply);
      // the product forms under THESE variants; the listed things must run one of them exactly
      const mine = all.fits.filter((fit) => move.conditionVariantIds.length === 0 || (fit.variantId !== undefined && move.conditionVariantIds.includes(fit.variantId as never)));
      const ways = mine.filter((fit) => fit.missing.length === 0 && fit.unused.length === 0);
      if (ways.length > 0) {
        candidates.push({ move, ways, all });
        continue;
      }
      const nearest = [...mine].sort((x, y) => x.missing.length + x.unused.length - (y.missing.length + y.unused.length))[0];
      if (nearest !== undefined) shortfalls.push({ reaction, missing: nearest.missing.map((p) => nameOf(p.ref)), unused: nearest.unused.map((at) => nameOf(step.reagents[at] as RecordRef)) });
    }

    const refusals: { readonly why: StepWhy; readonly words: string }[] = [];
    let best: { readonly step: RouteStepDraft; readonly move: CarriedMove; readonly words: readonly string[] } | undefined;
    for (const { move, ways, all } of candidates) {
      const waysIds = ways.flatMap((fit) => (fit.variantId === undefined ? [] : [fit.variantId as ConditionVariantId]));
      const allVariants = move.reaction.conditionVariants.length;
      const draft = draftStep(move);
      // the step judged is the step under the variants the listed things run: its other conditions are not assumed
      const held: RouteStepDraft = waysIds.length > 0 && waysIds.length < allVariants ? { ...draft, conditionVariantIds: waysIds } : draft;
      const classLevel = move.carriedIn.kind === 'class' && move.carriedIn.id !== from.id;
      const marked: RouteStepDraft = classLevel && !held.warnings.includes(CLASS_LEVEL_MATCH_WARNING) ? { ...held, warnings: [...held.warnings, CLASS_LEVEL_MATCH_WARNING], matchedThrough: move.carriedIn } : held;
      const judged: Judged = judgeRoute(ctx, [marked], from, listed);
      if (judged.ok) {
        const shown = judged.steps[0] ?? marked;
        // the same reagents also run the card under other conditions that give something else: said, never hidden
        const mine = new Set(waysIds);
        const others = all.exact.filter((fit) => fit.variantId !== undefined && !mine.has(fit.variantId as ConditionVariantId));
        const underWords =
          waysIds.length === 0 || others.length === 0
            ? []
            : [
                `Works under: ${ways.map((fit) => fit.label ?? '').join(' and ')}.`,
                ...others.map((fit) => {
                  const gives = mainProductsOf(move.reaction, new Set([fit.variantId as string]));
                  return `Under ${fit.label ?? 'the other conditions'} it gives ${gives.length === 0 ? 'something else' : gives.join(' and ')}.`;
                }),
              ];
        if (best === undefined || (shown.warnings.length === 0 && best.step.warnings.length > 0)) best = { step: shown, move, words: underWords };
        continue;
      }
      const compound = judged.compound ?? from;
      if (judged.why === 'excluded') refusals.push({ why: 'excluded', words: refusalWords('excluded', nameOf(compound), judged.note === undefined ? undefined : plain(judged.note)) });
      else if (judged.why === 'statedOther') refusals.push({ why: 'statedOther', words: refusalWords('statedOther', nameOf(compound)) });
      else if (judged.why === 'carbon') refusals.push({ why: 'carbon', words: carbonWords(ctx, from, to, fromName, toName) });
      else if (judged.why === 'element') refusals.push({ why: 'element', words: elementWords(judged.elements ?? [], toName) });
      else if (judged.attacked !== undefined) refusals.push({ why: 'attacked', words: alsoReactsWords({ agent: nameOf(judged.attacked.agent), group: nameOf({ kind: 'class', id: judged.attacked.group as ClassId }) }) });
    }

    if (best !== undefined) {
      const { step: shown, move } = best;
      const about = {
        ...(move.carriedIn.kind === 'class' ? { reactantFamily: nameOf(move.carriedIn) } : {}),
        compound: fromName,
        product: toName,
        ...(shown.alongside === undefined ? {} : { alongside: shown.alongside.map(nameOf).join(' and ') }),
        ...(shown.alsoReacts === undefined ? {} : { alsoReacts: { agent: nameOf(shown.alsoReacts.agent), group: nameOf({ kind: 'class', id: shown.alsoReacts.group }) } }),
      };
      const limit = shown.conditionalLimit;
      const words = [...shown.warnings.map((w) => stepWarningWords(w, about)), ...(limit?.condition === undefined ? [] : [conditionalLimitWords(limit.effect, { compound: fromName, condition: plain(limit.condition), note: plain(limit.note) })]), ...best.words];
      const forFamily = shown.warnings.some((w) => FAMILY_ONLY_WARNINGS.includes(w));
      return { index, kind: forFamily ? 'family_only' : 'works', reactionId: move.reaction.id, name: move.reaction.name, words, instead: [] };
    }
    // the data's refusals first; a "does not react" fact explains a step only when no card runs with these reagents
    const only = step.reagents.length === 1 ? step.reagents[0] : undefined;
    const reason = only === undefined || insteadOf(from, supply).length > 0 ? undefined : reasonItDoesNotReact(ctx, from.id, only);
    if (reason !== undefined) return bad('fact', [reason]);
    const refusal = PRIORITY.map((why) => refusals.find((r) => r.why === why)).find((r) => r !== undefined);
    if (refusal !== undefined) return bad(refusal.why, [refusal.words], refusal.why === 'statedOther' ? 'something_else' : 'does_not_work');
    const nearest = [...shortfalls].sort((x, y) => x.missing.length + x.unused.length - (y.missing.length + y.unused.length))[0];
    if (nearest === undefined) return bad('no_card', [NOT_IN_DATA_WORDS], 'not_in_data');
    const lines = [NOT_IN_DATA_WORDS, ...(nearest.missing.length === 0 ? [] : [`The card also needs ${nearest.missing.join(' and ')}.`]), ...(nearest.unused.length === 0 ? [] : [`This card does not use ${nearest.unused.join(' and ')}.`])];
    return bad(nearest.missing.length > 0 ? 'needs_more' : 'unused', lines, 'not_in_data', nearest.reaction);
  });
}
