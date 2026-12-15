/**
 * Feature F1, "Check my answer": each step of a student's answer (a compound, the reagents they listed, the compound they say it makes) is a
 * one-step query judged with route search's own code: the moves that make the product, the card's reagents against the listed ones, then
 * `judgeRoute` (limits, the stated product, carbon, elements, the rest of the molecule). The words are the data's: a limit's note, a "does not
 * react" fact, route search's sentences. Nothing here knows a compound or reaction by name. Pure and deterministic.
 */
import { holdsClass } from '../../applicability';
import type { ClassId, Participant, Reaction, RecordRef } from '../../schema';
import { richTextPlain } from '../../text';
import { participantIsReagent, reagentOf, reasonItDoesNotReact, type Reagent } from '../compound/reactivity';
import { compoundView, type CardVerdict } from '../compound/view';
import type { ProjectionContext } from '../contracts';
import { createDescriber } from '../family/describe';
import { judgeRoute, verdictContextOf, type Judged } from '../route/applicability';
import { backwardMovesInto, CLASS_LEVEL_MATCH_WARNING, type CarriedMove } from '../route/moves';
import { draftStep, type RouteStepDraft } from '../route/rank';
import { alsoReactsWords, conditionalLimitWords, elementWords, refusalWords, stepWarningWords } from '../route/words';

export interface AnswerStep {
  readonly from: RecordRef;
  readonly reagents: readonly RecordRef[];
  readonly to: RecordRef;
}

export type StepKind = 'works' | 'family_only' | 'does_not_work' | 'something_else';
export type StepWhy = 'excluded' | 'statedOther' | 'carbon' | 'element' | 'attacked' | 'fact' | 'no_card' | 'not_a_compound';

export interface InsteadCard {
  readonly reactionId: string;
  readonly name: string;
  readonly verdict: CardVerdict;
  /** The main products of the card's first outcome, by name. */
  readonly products: readonly string[];
}

export interface StepVerdict {
  readonly index: number;
  readonly kind: StepKind;
  /** The card that makes it (works, works for the family). */
  readonly reactionId?: string;
  readonly name?: string;
  readonly why?: StepWhy;
  /** What is and is not known, or the reason, in the data's words; empty when the data states the product. */
  readonly words: readonly string[];
  /** For a step that is not right: what these reagents do to the compound instead. */
  readonly instead: readonly InsteadCard[];
}

/** A card is run with the listed things when, under some condition variant, every participant it needs besides the carried one is listed. */
function needsMet(ctx: ProjectionContext, reaction: Reaction, carriedRefId: string, supply: readonly Reagent[]): boolean {
  const carried = reaction.participants.find((p) => p.role === 'reactant' && p.ref.id === carriedRefId);
  const others = reaction.participants.filter((p: Participant) => p !== carried && (p.role === 'reagent' || p.role === 'reactant' || p.role === 'catalyst'));
  const restricted = new Set<string>(reaction.conditionVariants.flatMap((v) => v.participantIds));
  const variants = reaction.conditionVariants.length === 0 ? [new Set<string>()] : reaction.conditionVariants.map((v) => new Set<string>(v.participantIds));
  return variants.some((mine) => others.filter((p) => !restricted.has(p.id) || mine.has(p.id)).every((p) => supply.some((one) => participantIsReagent(ctx, p.ref, one))));
}

const PRIORITY: readonly StepWhy[] = ['excluded', 'statedOther', 'attacked', 'element', 'carbon'];

/** Carbon counts known on both sides, in words, for the carbon refusal. */
function carbonWords(ctx: ProjectionContext, from: RecordRef, to: RecordRef, fromName: string, toName: string): string {
  const a = ctx.chemFacts?.carbonOf?.(from.id);
  const b = ctx.chemFacts?.carbonOf?.(to.id);
  const counts = a === undefined || b === undefined ? '' : ` ${fromName} has ${a} C, ${toName} has ${b} C.`;
  return `${refusalWords('carbon', fromName)}${counts}`;
}

export function judgeAnswer(ctx: ProjectionContext, steps: readonly AnswerStep[]): StepVerdict[] {
  const describer = createDescriber(ctx.state);
  const nameOf = (ref: RecordRef): string => describer.describe(ref)?.name ?? ref.id;
  const plain = (text: Parameters<typeof richTextPlain>[0]): string => richTextPlain(text, (ref) => describer.describe(ref)?.name);
  const verdicts = verdictContextOf(ctx);

  const insteadOf = (from: RecordRef, supply: readonly Reagent[]): InsteadCard[] => {
    if (supply.length === 0 || from.kind !== 'species') return [];
    const view = compoundView(ctx, from.id);
    const cards = [...view.families.flatMap((f) => f.cards), ...view.own];
    return cards.flatMap((card) => {
      const reaction = ctx.state.records.reaction[card.reactionId as never] as Reaction | undefined;
      if (reaction === undefined) return [];
      const others = reaction.participants.filter((p) => p.role !== 'spectator');
      if (!supply.every((one) => others.some((p) => p.ref.id !== from.id && participantIsReagent(ctx, p.ref, one)))) return [];
      const first = reaction.outcomes[0];
      return [{ reactionId: card.reactionId, name: card.name, verdict: card.verdict, products: (first?.products ?? []).filter((p) => p.role === 'main').map((p) => nameOf(p.ref)) }];
    });
  };

  return steps.map((step, index): StepVerdict => {
    const { from, to } = step;
    const fromName = nameOf(from);
    const toName = nameOf(to);
    const supply = step.reagents.map((ref) => reagentOf(ctx, ref));
    const bad = (why: StepWhy, words: readonly string[], kind: StepKind = 'does_not_work'): StepVerdict => ({ index, kind, why, words, instead: insteadOf(from, supply) });
    if (from.kind !== 'species') return { index, kind: 'does_not_work', why: 'not_a_compound', words: ['Choose a compound to start from.'], instead: [] };

    const listed: RecordRef[] = [from, ...step.reagents];
    const candidates: CarriedMove[] = backwardMovesInto(ctx, to, new Set()).filter((move) => {
      if (move.broader) return false;
      const { reaction } = move;
      const takesIt = move.carriedIn.id === from.id || (move.carriedIn.kind === 'class' && holdsClass(verdicts, move.carriedIn.id, from.id) === true);
      return takesIt && needsMet(ctx, reaction, move.carriedIn.id, supply);
    });

    const refusals: { readonly why: StepWhy; readonly words: string }[] = [];
    let best: { readonly step: RouteStepDraft; readonly move: CarriedMove } | undefined;
    for (const move of candidates) {
      const draft = draftStep(move);
      const classLevel = move.carriedIn.kind === 'class' && move.carriedIn.id !== from.id;
      const marked: RouteStepDraft = classLevel && !draft.warnings.includes(CLASS_LEVEL_MATCH_WARNING) ? { ...draft, warnings: [...draft.warnings, CLASS_LEVEL_MATCH_WARNING], matchedThrough: move.carriedIn } : draft;
      const judged: Judged = judgeRoute(ctx, [marked], from, listed);
      if (judged.ok) {
        const shown = judged.steps[0] ?? marked;
        if (best === undefined || (shown.warnings.length === 0 && best.step.warnings.length > 0)) best = { step: shown, move };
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
      const words = [...shown.warnings.map((w) => stepWarningWords(w, about)), ...(limit?.condition === undefined ? [] : [conditionalLimitWords(limit.effect, { compound: fromName, condition: plain(limit.condition), note: plain(limit.note) })])];
      return { index, kind: words.length === 0 ? 'works' : 'family_only', reactionId: move.reaction.id, name: move.reaction.name, words, instead: [] };
    }
    // a fact is about ONE reagent: it explains a step only when that is the only reagent listed
    const only = step.reagents.length === 1 ? step.reagents[0] : undefined;
    const reason = only === undefined ? undefined : reasonItDoesNotReact(ctx, from.id, only);
    if (reason !== undefined) return bad('fact', [reason]);
    const refusal = PRIORITY.map((why) => refusals.find((r) => r.why === why)).find((r) => r !== undefined);
    if (refusal !== undefined) return bad(refusal.why, [refusal.words], refusal.why === 'statedOther' ? 'something_else' : 'does_not_work');
    return bad('no_card', [`ORN has no reaction with these reagents that makes ${toName} from ${fromName}.`]);
  });
}
