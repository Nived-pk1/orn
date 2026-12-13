/**
 * Step 4b, first pass over a `card-changes-1` file. Its records join the same lists as every other content file (so they are checked and
 * written by the same code); what only this file can do (moves, retargets, variants, retiring) is kept beside them. A key that is not known
 * is a problem, and the entry is still checked without it, so one run says everything that is wrong.
 */
import type { z } from 'zod';
import { ExamRelevanceSchema, TopicMappingSchema } from '@/core/schema/curriculum';
import { NoReactionFactSchema, ReactionSchema, type NoReactionFact, type Reaction } from '@/core/schema';
import type { CardChange, CardWork, Collected, Entry } from './collected';
import { AddSchema, AddVariantsSchema, CardEnvelopeSchema, DroppedSchema, PrerequisiteClassSchema, ReagentEntrySchema, RetargetSchema, SplitSchema, NewRelationshipSchema, RelationshipRetargetSchema } from './card-changes-shapes';
import { CarbonEntrySchema, LimitsEntrySchema, MembershipEntrySchema, SpeciesEntrySchema } from './shapes';

type Path = readonly PropertyKey[];

const words = (issues: readonly { path: Path; message: string }[], at: string): string =>
  issues.map((issue) => `${[at, issue.path.map(String).join('.')].filter((part) => part !== '').join('.') || '(file)'}: ${issue.message}`).join('; ');

/** Parses; when the only fault is unknown keys, says so and reads the entry without them. */
function read<T>(out: Collected, file: string, id: string, at: string, schema: z.ZodType<T>, value: unknown): T | undefined {
  const first = schema.safeParse(value);
  if (first.success) return first.data;
  out.problems.push({ file, id, message: words(first.error.issues, at) });
  if (first.error.issues.some((issue) => issue.code !== 'unrecognized_keys')) return undefined;
  const clean = structuredClone(value);
  for (const issue of first.error.issues) {
    let node = clean as Record<PropertyKey, unknown> | undefined;
    for (const part of issue.path) node = node?.[part] as Record<PropertyKey, unknown> | undefined;
    if (node !== undefined) for (const key of (issue as unknown as { keys: string[] }).keys) Reflect.deleteProperty(node, key);
  }
  const second = schema.safeParse(clean);
  return second.success ? second.data : undefined;
}

const idOf = (value: unknown, fallback: string): string => {
  const entry = value as { id?: unknown; reactionId?: unknown; speciesId?: unknown; limitId?: unknown } | null;
  const id = entry?.id ?? entry?.limitId ?? entry?.reactionId ?? entry?.speciesId;
  return typeof id === 'string' ? id : fallback;
};

function each<T>(out: Collected, file: string, at: string, schema: z.ZodType<T>, values: readonly unknown[] | undefined): T[] {
  return (values ?? []).flatMap((value, index) => {
    const parsed = read(out, file, idOf(value, `${at}[${index}]`), `${at}[${index}]`, schema, value);
    return parsed === undefined ? [] : [parsed];
  });
}

const into = <T>(list: Entry<T>[], file: string, values: readonly T[]): void => void list.push(...values.map((value) => ({ file, value })));

function changeOf(out: Collected, file: string, raw: unknown, index: number): CardChange | undefined {
  const at = `changes[${index}]`;
  const id = idOf(raw, at);
  const op = (raw as { op?: unknown } | null)?.op;
  if (op === 'add-variants') {
    const parsed = read(out, file, id, at, AddVariantsSchema, raw);
    if (parsed === undefined) return undefined;
    return { id: parsed.id, op, retire: false, newIds: [], moved: [], limitIds: [], dropped: [], variants: { reactionId: parsed.reactionId, list: parsed.variants, reasons: parsed.reasons ?? [] } };
  }
  if (op !== 'split' && op !== 'add') return void out.problems.push({ file, id, message: `${at}.op: "split", "add" or "add-variants" expected` });
  const parsed = read(out, file, id, at, op === 'split' ? SplitSchema : (AddSchema as unknown as typeof SplitSchema), raw);
  if (parsed === undefined) return undefined;
  const cards = each(out, file, `${at}.newCards`, ReactionSchema as z.ZodType<Reaction>, parsed.newCards);
  const limits = each(out, file, `${at}.limits`, LimitsEntrySchema, parsed.limits);
  into(out.reactions, file, cards);
  into(out.limits, file, limits);
  into(out.carbonChange, file, each(out, file, `${at}.carbonChange`, CarbonEntrySchema, parsed.carbonChange));
  return {
    id: parsed.id,
    op,
    ...(typeof parsed.oldCardId === 'string' ? { oldCardId: parsed.oldCardId } : {}),
    retire: op === 'split' && parsed.retireOldCard,
    newIds: cards.map((card) => card.id),
    moved: parsed.movedExamples ?? [],
    limitIds: limits.flatMap((entry) => entry.applicability.limits.map((limit) => limit.id as string)),
    dropped: (parsed.droppedLimits ?? []).map((one) => one.limitId as string),
  };
}

export function collectCardChanges(out: Collected, file: string, value: unknown): void {
  const envelope = read(out, file, file, '', CardEnvelopeSchema, value);
  if (envelope === undefined) return;
  const before = envelope.prerequisites;
  const classes = each(out, file, 'prerequisites.newClasses', PrerequisiteClassSchema, before?.newClasses).map(({ smarts, ...rest }) => ({ ...rest, ...(smarts == null ? {} : { smarts }) }));
  const species = each(out, file, 'prerequisites.newSpecies', SpeciesEntrySchema, before?.newSpecies);
  const reagents = each(out, file, 'prerequisites.newReagents', ReagentEntrySchema, before?.newReagents);
  into(out.classes, file, classes);
  into(out.species, file, species);
  into(out.reagents, file, reagents);
  into(out.memberships, file, each(out, file, 'prerequisites.memberships', MembershipEntrySchema, before?.memberships));

  const changes = (envelope.changes ?? []).flatMap((raw, index) => changeOf(out, file, raw, index) ?? []);
  const seen = new Set<string>();
  for (const { id } of changes) {
    if (seen.has(id)) out.problems.push({ file, id, message: 'this change ID is used already' });
    seen.add(id);
  }
  const examples = each(out, file, 'newExamples', ReactionSchema as z.ZodType<Reaction>, envelope.newExamples);
  const facts = each(out, file, 'noReactionFacts', NoReactionFactSchema as z.ZodType<NoReactionFact>, envelope.noReactionFacts);
  const curriculum = (envelope.newRecords ?? []).flatMap((value, index) => {
    const at = `newRecords[${index}]`;
    const kind = (value as { kind?: unknown } | null)?.kind;
    const schema = kind === 'exam_relevance' ? ExamRelevanceSchema : kind === 'topic_mapping' ? TopicMappingSchema : undefined;
    if (schema === undefined) {
      out.problems.push({ file, id: idOf(value, at), message: `${at}.kind: "exam_relevance" or "topic_mapping" expected` });
      return [];
    }
    return read(out, file, idOf(value, at), at, schema as unknown as typeof ExamRelevanceSchema, value) ?? [];
  });
  into(out.reactions, file, examples);
  into(out.facts, file, facts);
  into(out.curriculum, file, curriculum);

  const work: CardWork = {
    file,
    changes,
    retargets: each(out, file, 'limitRetargets', RetargetSchema, envelope.limitRetargets),
    relationshipRetargets: each(out, file, 'relationshipRetargets', RelationshipRetargetSchema, envelope.relationshipRetargets),
    newRelationships: each(out, file, 'newRelationships', NewRelationshipSchema, envelope.newRelationships),
    dropped: each(out, file, 'droppedLimits', DroppedSchema, envelope.droppedLimits).map((one) => one.limitId as string),
    ...(envelope.retiredCards === undefined ? {} : { retiredCards: envelope.retiredCards }),
    prerequisiteIds: [...classes, ...species, ...reagents].map((one) => one.id as string),
    extraIds: [...examples, ...facts, ...curriculum].map((one) => one.id as string),
  };
  out.cards.push(work);
}
