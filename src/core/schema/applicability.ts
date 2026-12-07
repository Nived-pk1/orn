/**
 * What a general reaction does NOT fit (step 9.3, schema version 4; docs/reviews/step-9-3-design.md §1): limits by family or by structure
 * condition, and the carbon change from a carried reactant to a product. All optional: absent means "not stated", never "applies".
 */
import { z } from 'zod';
import { ClassIdSchema, LimitIdSchema, ParticipantIdSchema, ProductIdSchema, ReactionIdSchema } from './ids';
import { CitationSchema, LIMITS, RichTextSchema } from './primitives';

export const MAX_REACTION_LIMITS = 32;
export const LIMIT_EFFECTS = ['no_reaction', 'other_reaction', 'other_product'] as const;
export type LimitEffect = (typeof LIMIT_EFFECTS)[number];

/** A family, or a structure condition (SMARTS, run by the chem worker only; core never runs it). */
export const LimitWhenSchema = z.union([
  z.strictObject({ classId: ClassIdSchema }),
  z.strictObject({ smarts: z.string().min(1).max(2000), match: z.enum(['present', 'absent']) }),
]);

export const LimitSchema = z.strictObject({
  id: LimitIdSchema,
  /** Which reactant of THIS reaction the limit is about. */
  participantId: ParticipantIdSchema,
  when: LimitWhenSchema,
  effect: z.enum(LIMIT_EFFECTS),
  insteadReactionId: ReactionIdSchema.optional(),
  /** The reason, shown to the student. */
  note: RichTextSchema,
  /** The limit holds only then ("at room temperature"). */
  condition: RichTextSchema.optional(),
  source: z.array(CitationSchema).max(LIMITS.citations).optional(),
});
export type ReactionLimit = z.infer<typeof LimitSchema>;

export const ApplicabilitySchema = z.strictObject({
  /** The author states: these limits are the whole list. */
  complete: z.literal(true).optional(),
  limits: z.array(LimitSchema).max(MAX_REACTION_LIMITS),
});

export const CarbonChangeSchema = z.strictObject({
  reactantParticipantId: ParticipantIdSchema,
  productId: ProductIdSchema,
  delta: z.union([z.number().int().min(-100).max(100), z.literal('unknown')]),
});
