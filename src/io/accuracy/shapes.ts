/**
 * The content file, strictly (docs/content/ACCURACY_IMPORT_FORMAT.md): an envelope whose lists are checked entry by entry, so one bad entry
 * does not hide the others. Records the content chat writes whole (reactions, "does not react" facts) use the app's own schemas.
 */
import { z } from 'zod';
import { ApplicabilitySchema, CarbonChangeSchema } from '@/core/schema/applicability';
import { ClassIdSchema, ReactionIdSchema, SpeciesIdSchema } from '@/core/schema/ids';
import { CitationSchema, CURRENT_SCHEMA_VERSION, ReviewSchema, SPECIES_KINDS } from '@/core/schema';

const list = z.array(z.unknown()).max(1000).optional();

export const ContentEnvelopeSchema = z.strictObject({
  schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
  chapter: z.string().optional(),
  note: z.string().optional(),
  classes: list,
  species: list,
  memberships: list,
  reactions: list,
  limits: list,
  carbonChange: list,
  noReactionFacts: list,
});
export type ContentEnvelope = z.infer<typeof ContentEnvelopeSchema>;

const reasons = z.array(z.string().min(1)).max(8).optional();
const citations = z.array(CitationSchema).optional();

export const ClassEntrySchema = z.strictObject({
  id: ClassIdSchema,
  name: z.string().min(1),
  parentIds: z.array(ClassIdSchema).min(1),
  smarts: z.string().min(1).optional(),
  description: z.string().optional(),
  citations,
  reasons,
});

export const SpeciesEntrySchema = z.strictObject({
  id: SpeciesIdSchema,
  name: z.string().min(1),
  smiles: z.string().min(1),
  classIds: z.array(ClassIdSchema),
  speciesKind: z.enum(SPECIES_KINDS).optional(),
  citations,
  reasons,
});

export const MembershipEntrySchema = z.strictObject({
  speciesId: SpeciesIdSchema,
  add: z.array(ClassIdSchema).optional(),
  remove: z.array(ClassIdSchema).optional(),
  reasons,
});

export const LimitsEntrySchema = z.strictObject({
  reactionId: ReactionIdSchema,
  applicability: ApplicabilitySchema,
  review: ReviewSchema.optional(),
});

export const CarbonEntrySchema = z.strictObject({
  reactionId: ReactionIdSchema,
  carbonChange: z.array(CarbonChangeSchema).min(1),
  review: ReviewSchema.optional(),
});

/** A test-case file of the accuracy bank (`npm run accuracy`): recognised, never imported. */
export const looksLikeCases = (value: unknown): boolean =>
  Array.isArray(value) && value.length > 0 && value.every((one) => typeof one === 'object' && one !== null && 'expect' in one && 'from' in one && 'to' in one);

export const problemWords = (error: z.ZodError): string =>
  error.issues
    .slice(0, 4)
    .map((issue) => `${issue.path.join('.') || '(entry)'}: ${issue.message}`)
    .join('; ');
