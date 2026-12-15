/**
 * Feature G4, "Don't confuse with": for one general card, the few other general cards a student most easily mixes it up with, and the one thing
 * that decides between them. A confusable card is written for the same family (or one next to it in the family tree), uses the same or a related
 * reagent, and still gives a different result: another product family, or other conditions. The deciding difference is the first field that
 * differs, in this order: the reagents, then medium, temperature, solvent character, activation, then the product family. Every word is a
 * record's name or a schema word; nothing here knows a card by name. With a compound chosen, a card the data excludes for it is flagged and
 * never shown as usable. Pure, deterministic, derived, never stored.
 */
import { reactantVerdict } from '../../applicability';
import { primarySubstrateOf } from '../../indexes/navigator-rollup';
import type { ClassId, ConditionParameters, Reaction, Reagent, RecordRef, Temperature } from '../../schema';
import { richTextPlain } from '../../text';
import { fold } from '../../text/normalizer';
import type { ProjectionContext } from '../contracts';
import { createDescriber } from '../family/describe';
import { verdictContextOf } from '../route/applicability';
import { refusalWords } from '../route/words';

export const MAX_CONFUSABLES = 3;

export type Deciding = 'reagent' | 'medium' | 'temperature' | 'solvent' | 'activation' | 'product';

export interface Confusable {
  readonly reactionId: string;
  readonly name: string;
  readonly score: number;
  readonly deciding: Deciding;
  /** The one deciding difference, in words. */
  readonly difference: string;
  /** With a compound chosen: false when the data excludes this card for it. Always true without one. */
  readonly usable: boolean;
  readonly reason?: string;
}

interface Profile {
  readonly families: readonly string[];
  readonly reagents: ReadonlyMap<string, string>;
  readonly reagentFamilies: ReadonlySet<string>;
  readonly products: ReadonlyMap<string, string>;
  readonly params: ConditionParameters | undefined;
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const words = (value: string): string => value.replace(/_/g, ' ');

function temperatureWords(t: Temperature | undefined): string {
  if (t === undefined) return 'not stated';
  if (t.kind === 'qualitative') return words(t.value);
  const unit = t.unit === 'C' ? '°C' : t.unit;
  return t.kind === 'value' ? `${t.value} ${unit}` : `${t.min}–${t.max} ${unit}`;
}

/** The parameters a card is written under: its reaction stage (the first stage when none is of that kind), with the first variant's over it. */
function paramsOf(reaction: Reaction): ConditionParameters | undefined {
  const stage = reaction.stages.find((s) => s.kind === 'reaction') ?? reaction.stages[0];
  const variant = reaction.conditionVariants[0];
  if (stage === undefined && variant === undefined) return undefined;
  return { ...(stage?.parameters as ConditionParameters), ...(variant?.parameters ?? {}), solventCharacter: [...(variant?.parameters.solventCharacter.length ? variant.parameters.solventCharacter : (stage?.parameters.solventCharacter ?? []))], activation: [...(variant?.parameters.activation.length ? variant.parameters.activation : (stage?.parameters.activation ?? []))] } as ConditionParameters;
}

export function confusables(ctx: ProjectionContext, reactionId: string, options: { readonly compoundId?: string } = {}): readonly Confusable[] {
  const reaction = ctx.state.records.reaction[reactionId as never] as Reaction | undefined;
  if (reaction === undefined || reaction.scope !== 'generic') return [];
  const describer = createDescriber(ctx.state);
  const nameOf = (ref: RecordRef): string => describer.describe(ref)?.name ?? ref.id;
  const plain = (text: Parameters<typeof richTextPlain>[0]): string => richTextPlain(text, (ref) => describer.describe(ref)?.name);
  const verdicts = verdictContextOf(ctx);
  const above = new Map<string, readonly string[]>();
  const ancestors = (id: string): readonly string[] => {
    let held = above.get(id);
    if (held === undefined) {
      held = ctx.indexes.classAncestors(id as ClassId);
      above.set(id, held);
    }
    return held;
  };

  const profileOf = (card: Reaction): Profile => {
    const reagents = new Map<string, string>();
    const reagentFamilies = new Set<string>();
    for (const p of card.participants) {
      if (p.role !== 'reagent' && p.role !== 'catalyst' && p.role !== 'promoter' && p.role !== 'initiator') continue;
      reagents.set(p.ref.id, nameOf(p.ref));
      const record = p.ref.kind === 'reagent' ? (ctx.state.records.reagent[p.ref.id as never] as Reagent | undefined) : undefined;
      for (const family of record?.families ?? []) reagentFamilies.add(family);
    }
    const products = new Map<string, string>();
    for (const o of card.outcomes) for (const p of o.products) if (p.role === 'main') products.set(p.ref.id, nameOf(p.ref));
    return {
      families: card.participants.filter((p) => p.role === 'reactant' && p.ref.kind === 'class').map((p) => p.ref.id),
      reagents,
      reagentFamilies,
      products,
      params: paramsOf(card),
    };
  };

  const mine = profileOf(reaction);
  const sharing = (theirs: Profile): number => {
    let best = 0;
    for (const a of mine.families) {
      for (const b of theirs.families) {
        if (a === b) best = Math.max(best, 3);
        else if (ancestors(a).includes(b as ClassId) || ancestors(b).includes(a as ClassId)) best = Math.max(best, 2);
      }
    }
    return best;
  };
  const only = (a: ReadonlyMap<string, string>, b: ReadonlyMap<string, string>): string[] => [...a].filter(([id]) => !b.has(id)).map(([, name]) => name).sort(compare);
  const list = (names: readonly string[]): string => (names.length === 0 ? 'none' : names.join(' and '));

  /** The first field that differs, with the words that say how; undefined when nothing differs. */
  const decidingOf = (theirs: Profile): { readonly deciding: Deciding; readonly difference: string } | undefined => {
    const mineOnly = only(mine.reagents, theirs.reagents);
    const theirsOnly = only(theirs.reagents, mine.reagents);
    if (mineOnly.length > 0 || theirsOnly.length > 0) {
      return { deciding: 'reagent', difference: mineOnly.length === 0 ? `The other card also uses ${list(theirsOnly)}.` : theirsOnly.length === 0 ? `This card also uses ${list(mineOnly)}.` : `This card uses ${list(mineOnly)}; the other uses ${list(theirsOnly)}.` };
    }
    const a = mine.params;
    const b = theirs.params;
    const pair = (here: string, there: string): string => `Here: ${here}. The other card: ${there}.`;
    if (a?.medium !== b?.medium) return { deciding: 'medium', difference: pair(a?.medium === undefined ? 'medium not stated' : `${a.medium} medium`, b?.medium === undefined ? 'medium not stated' : `${b.medium} medium`) };
    if (temperatureWords(a?.temperature) !== temperatureWords(b?.temperature)) return { deciding: 'temperature', difference: pair(temperatureWords(a?.temperature), temperatureWords(b?.temperature)) };
    const solvent = (p: ConditionParameters | undefined): string => (p === undefined || p.solventCharacter.length === 0 ? 'solvent not stated' : `${p.solventCharacter.map(words).join(' and ')} solvent`);
    if (solvent(a) !== solvent(b)) return { deciding: 'solvent', difference: pair(solvent(a), solvent(b)) };
    const activation = (p: ConditionParameters | undefined): string => (p === undefined || p.activation.length === 0 ? 'no activation stated' : p.activation.map(words).join(' and '));
    if (activation(a) !== activation(b)) return { deciding: 'activation', difference: pair(activation(a), activation(b)) };
    const mineProducts = only(mine.products, theirs.products);
    const theirProducts = only(theirs.products, mine.products);
    if (mineProducts.length > 0 || theirProducts.length > 0) return { deciding: 'product', difference: `This card makes ${list(mineProducts.length === 0 ? [...mine.products.values()] : mineProducts)}; the other makes ${list(theirProducts.length === 0 ? [...theirs.products.values()] : theirProducts)}.` };
    return undefined;
  };

  const found: Confusable[] = [];
  for (const other of Object.values(ctx.state.records.reaction) as Reaction[]) {
    if (other.id === reaction.id || other.scope !== 'generic') continue;
    const theirs = profileOf(other);
    const shared = sharing(theirs);
    if (shared === 0) continue;
    const why = decidingOf(theirs);
    if (why === undefined) continue;
    const sameReagent = [...mine.reagents.keys()].some((id) => theirs.reagents.has(id));
    const relatedReagent = [...mine.reagentFamilies].some((family) => theirs.reagentFamilies.has(family));
    const productDiffers = only(mine.products, theirs.products).length > 0 || only(theirs.products, mine.products).length > 0;
    const paramsDiffer = why.deciding !== 'reagent' && why.deciding !== 'product';
    const score = shared + (sameReagent ? 4 : 0) + (relatedReagent ? 1 : 0) + (productDiffers ? 2 : 0) + (paramsDiffer || why.deciding === 'reagent' ? 1 : 0);
    let usable = true;
    let reason: string | undefined;
    if (options.compoundId !== undefined) {
      const carried = primarySubstrateOf(ctx.indexes, other);
      const verdict = carried === undefined ? undefined : reactantVerdict(verdicts, other, carried.id, options.compoundId);
      if (verdict?.verdict === 'excluded') {
        usable = false;
        reason = refusalWords('excluded', nameOf({ kind: 'species', id: options.compoundId } as RecordRef), plain(verdict.limit.note));
      }
    }
    found.push({ reactionId: other.id, name: other.name, score, deciding: why.deciding, difference: why.difference, usable, ...(reason === undefined ? {} : { reason }) });
  }
  return found.sort((a, b) => b.score - a.score || compare(fold(a.name), fold(b.name)) || compare(a.reactionId, b.reactionId)).slice(0, MAX_CONFUSABLES);
}
