/**
 * Step 4b: the `card-changes-1` file, strictly (docs/content/ACCURACY_IMPORT_FORMAT.md). Cards, limits, carbon changes, examples and facts
 * are the app's own record schemas; a key that is not known is a problem named with its path.
 */
import { z } from 'zod';
import { ClassIdSchema, LimitIdSchema, ReactionIdSchema, ReagentIdSchema } from '@/core/schema/ids';
import { ConditionVariantSchema, REAGENT_FAMILIES, RecordRefSchema, RELATIONSHIP_TYPES, REVERSE_KINDS, RichTextSchema } from '@/core/schema';
import { RelationshipIdSchema } from '@/core/schema/ids';
import { ClassEntrySchema } from './shapes';

export const CARD_CHANGES_VERSION = 'card-changes-1';

const list = z.array(z.unknown()).max(1000).optional();
const reasons = z.array(z.string().min(1)).max(8).optional();

export const CardEnvelopeSchema = z.strictObject({
  schemaVersion: z.literal(CARD_CHANGES_VERSION),
  note: z.string().optional(),
  /** What the content chat added beyond the app's formats; words only. */
  inventedFields: z.array(z.string()).optional(),
  prerequisites: z.strictObject({ newClasses: list, memberships: list, newSpecies: list, newReagents: list, alsoNeeded: z.string().optional() }).optional(),
  changes: list,
  newExamples: list,
  /** Exam relevance and topic mappings for the file's own new cards (step 4c). */
  newRecords: list,
  noReactionFacts: list,
  limitRetargets: list,
  relationshipRetargets: list,
  newRelationships: list,
  retiredCards: z.array(ReactionIdSchema).max(1000).optional(),
  notSplit: z.record(z.string(), z.string()).optional(),
  alcoholSplitsNotDone: z.string().optional(),
  parentlessNotMoved: z.unknown().optional(),
  /** Limits of retired cards left behind on purpose, for any change of the file (a change may also list its own). */
  droppedLimits: list,
});

/** A family of a card change may be a root family and may have no pattern (written as null). */
export const PrerequisiteClassSchema = ClassEntrySchema.extend({
  parentIds: z.array(ClassIdSchema),
  smarts: z.string().min(1).nullable().optional(),
});

export const ReagentEntrySchema = z.strictObject({
  id: ReagentIdSchema,
  name: z.string().min(1),
  formulaText: z.string().min(1).optional(),
  families: z.array(z.enum(REAGENT_FAMILIES)),
  classIds: z.array(ClassIdSchema).optional(),
  description: z.string().min(1).optional(),
  reasons,
});

/** `toCardId: null` makes the example parentless (step 4c). */
const moved = z.strictObject({ exampleId: ReactionIdSchema, toCardId: ReactionIdSchema.nullable(), note: z.string().optional() });
export const DroppedSchema = z.strictObject({ limitId: LimitIdSchema, why: z.string().min(1) });
const cardLists = {
  id: z.string().min(1),
  newCards: list,
  movedExamples: z.array(moved).optional(),
  limits: list,
  carbonChange: list,
  droppedLimits: z.array(DroppedSchema).optional(),
  note: z.string().optional(),
};

export const SplitSchema = z.strictObject({ ...cardLists, op: z.literal('split'), oldCardId: ReactionIdSchema, retireOldCard: z.boolean() });
export const AddSchema = z.strictObject({ ...cardLists, op: z.literal('add'), oldCardId: z.null().optional(), retireOldCard: z.literal(false).optional() });
export const AddVariantsSchema = z.strictObject({
  id: z.string().min(1),
  op: z.literal('add-variants'),
  reactionId: ReactionIdSchema,
  variants: z.array(ConditionVariantSchema).min(1),
  reasons,
  note: z.string().optional(),
});

export const RetargetSchema = z.strictObject({
  /** The content file the limit came from; for the reader only. */
  file: z.string().optional(),
  reactionId: ReactionIdSchema,
  limitId: LimitIdSchema,
  field: z.literal('insteadReactionId'),
  from: ReactionIdSchema,
  to: ReactionIdSchema,
});

/** Step 9.5e: moves an existing relationship's end(s) to another record, before old cards are retired. */
export const RelationshipRetargetSchema = z.strictObject({
  relationshipId: RelationshipIdSchema,
  from: z.string().min(1).optional(),
  to: z.string().min(1).optional(),
  reasons,
});

export const NewRelationshipSchema = z.strictObject({
  id: RelationshipIdSchema,
  type: z.enum(RELATIONSHIP_TYPES),
  from: RecordRefSchema,
  to: RecordRefSchema,
  /** Only for reverse_of, where the store's own rule asks for it. */
  reverseKind: z.enum(REVERSE_KINDS).optional(),
  note: RichTextSchema.optional(),
  reasons,
});
