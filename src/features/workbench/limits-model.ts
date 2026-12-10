/**
 * Limits and carbon change of a general reaction as recipes over the draft, and their views and words (step 4c). Same rules as the other models:
 * text is stored as typed (INV-24), an empty optional field is ABSENT, a schema problem is a finding, not a fix. The checks are the ones the
 * content importer makes. No chemistry here.
 */
import type { DraftRecipe } from '@/core/editing';
import type { LimitEffect } from '@/core/schema/applicability';

type Bag = Record<string, unknown>;
const isBag = (value: unknown): value is Bag => typeof value === 'object' && value !== null && !Array.isArray(value);
const bags = (value: unknown): Bag[] => (Array.isArray(value) ? value.map((item) => (isBag(item) ? item : {})) : []);
const text = (value: unknown): string => (typeof value === 'string' ? value : '');

export const EFFECT_WORDS: Readonly<Record<LimitEffect, string>> = {
  no_reaction: 'No reaction',
  other_product: 'Other product',
  other_reaction: 'Other reaction',
};

export interface LimitView {
  readonly id: string;
  readonly participantId: string;
  readonly whenKind: 'family' | 'pattern';
  readonly classId: string | undefined;
  readonly smarts: string;
  readonly match: 'present' | 'absent';
  readonly effect: string;
  readonly insteadReactionId: string | undefined;
  readonly condition: string;
  readonly note: string;
}
export interface CarbonView {
  readonly reactantParticipantId: string;
  readonly productId: string;
  readonly delta: number | 'unknown' | undefined;
}

export function limitsViewOf(draft: unknown): readonly LimitView[] {
  const applicability = isBag(draft) && isBag(draft.applicability) ? draft.applicability : {};
  return bags(applicability.limits).map((limit) => {
    const when = isBag(limit.when) ? limit.when : {};
    return {
      id: text(limit.id),
      participantId: text(limit.participantId),
      whenKind: 'smarts' in when ? 'pattern' : 'family',
      classId: typeof when.classId === 'string' ? when.classId : undefined,
      smarts: text(when.smarts),
      match: when.match === 'absent' ? 'absent' : 'present',
      effect: text(limit.effect),
      insteadReactionId: typeof limit.insteadReactionId === 'string' ? limit.insteadReactionId : undefined,
      condition: text(limit.condition),
      note: text(limit.note),
    };
  });
}

export function carbonViewOf(draft: unknown): readonly CarbonView[] {
  return bags(isBag(draft) ? draft.carbonChange : []).map((one) => ({
    reactantParticipantId: text(one.reactantParticipantId),
    productId: text(one.productId),
    delta: typeof one.delta === 'number' || one.delta === 'unknown' ? one.delta : undefined,
  }));
}

/** The reactant participants: the only ones a limit or a carbon change may be about. */
export const reactantsOf = (draft: unknown): readonly { readonly id: string; readonly ref: { readonly kind: string; readonly id: string } | undefined }[] =>
  bags(isBag(draft) ? draft.participants : [])
    .filter((p) => p.role === 'reactant')
    .map((p) => ({ id: text(p.id), ref: isBag(p.ref) ? { kind: text(p.ref.kind), id: text(p.ref.id) } : undefined }));

const limitsOf = (draft: Bag): unknown[] => {
  if (!isBag(draft.applicability)) draft.applicability = { limits: [] };
  const applicability = draft.applicability as Bag;
  if (!Array.isArray(applicability.limits)) applicability.limits = [];
  return applicability.limits as unknown[];
};
const limitAt = (draft: Bag, index: number): Bag | undefined => {
  const limit = limitsOf(draft)[index];
  return isBag(limit) ? limit : undefined;
};
const onLimit = (index: number, change: (limit: Bag) => void): DraftRecipe => (draft) => {
  const limit = limitAt(draft, index);
  if (limit !== undefined) change(limit);
};
const setOrDelete = (target: Bag, key: string, value: string): void => {
  if (value === '') Reflect.deleteProperty(target, key);
  else target[key] = value;
};

export const addLimit = (id: string, participantId: string): DraftRecipe => (draft) => {
  limitsOf(draft).push({ id, participantId, when: {}, effect: 'no_reaction', note: '' });
};
/** The last limit takes the whole field with it, unless the author has stated that the list is complete. */
export const removeLimit = (index: number): DraftRecipe => (draft) => {
  const limits = limitsOf(draft);
  limits.splice(index, 1);
  if (limits.length === 0 && (draft.applicability as Bag).complete !== true) Reflect.deleteProperty(draft, 'applicability');
};
export const setLimitParticipant = (index: number, value: string): DraftRecipe => onLimit(index, (limit) => void (limit.participantId = value));
export const setWhenKind = (index: number, kind: string): DraftRecipe => onLimit(index, (limit) => void (limit.when = kind === 'pattern' ? { smarts: '', match: 'present' } : {}));
export const setWhenClass = (index: number, classId: string | undefined): DraftRecipe => onLimit(index, (limit) => void (limit.when = classId === undefined ? {} : { classId }));
export const setSmarts = (index: number, smarts: string): DraftRecipe => onLimit(index, (limit) => void (limit.when = { ...(isBag(limit.when) ? limit.when : {}), smarts }));
export const setMatch = (index: number, match: string): DraftRecipe => onLimit(index, (limit) => void (limit.when = { ...(isBag(limit.when) ? limit.when : {}), match }));
export const setEffect = (index: number, effect: string): DraftRecipe =>
  onLimit(index, (limit) => {
    limit.effect = effect;
    if (effect !== 'other_reaction') Reflect.deleteProperty(limit, 'insteadReactionId');
  });
export const setInstead = (index: number, reactionId: string): DraftRecipe => onLimit(index, (limit) => setOrDelete(limit, 'insteadReactionId', reactionId));
export const setCondition = (index: number, value: string): DraftRecipe => onLimit(index, (limit) => setOrDelete(limit, 'condition', value));
export const setNote = (index: number, value: string): DraftRecipe => onLimit(index, (limit) => void (limit.note = value));

const carbonOf = (draft: Bag): unknown[] => {
  if (!Array.isArray(draft.carbonChange)) draft.carbonChange = [];
  return draft.carbonChange as unknown[];
};
export const addCarbon = (reactantParticipantId: string, productId: string): DraftRecipe => (draft) => {
  carbonOf(draft).push({ reactantParticipantId, productId, delta: 0 });
};
export const removeCarbon = (index: number): DraftRecipe => (draft) => {
  const list = carbonOf(draft);
  list.splice(index, 1);
  if (list.length === 0) Reflect.deleteProperty(draft, 'carbonChange');
};
export const setCarbon = (index: number, field: 'reactantParticipantId' | 'productId' | 'delta', value: string | number | undefined): DraftRecipe => (draft) => {
  const one = carbonOf(draft)[index];
  if (!isBag(one)) return;
  // a number not typed yet is absent: the schema asks for it at Save
  if (value === undefined) Reflect.deleteProperty(one, field);
  else one[field] = value;
};

/** Whether a (reactant, product) pair is stated more than once (the importer refuses two different numbers for a pair). */
export const hasRepeatedPair = (carbon: readonly CarbonView[]): boolean => new Set(carbon.map((c) => `${c.reactantParticipantId}|${c.productId}`)).size < carbon.length;
