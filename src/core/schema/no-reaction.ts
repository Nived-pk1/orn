/**
 * "Does not react" as its own small record (step 9.3, schema version 4; reviewer 2026-12-05 d): a substance and a reagent that give nothing,
 * under a stated condition, with the reason. Sources are the record's `citations`.
 */
import { z } from 'zod';
import { NoReactionFactIdSchema } from './ids';
import { recordMetaShape, RichTextSchema } from './primitives';
import { SpeciesOrClassRefSchema, SubstanceRefSchema } from './refs';

export const NoReactionFactSchema = z.strictObject({
  id: NoReactionFactIdSchema,
  kind: z.literal('no_reaction_fact'),
  /** The substance that does not react. */
  reactant: SpeciesOrClassRefSchema,
  reagent: SubstanceRefSchema,
  condition: RichTextSchema.optional(),
  reason: RichTextSchema,
  ...recordMetaShape,
});
export type NoReactionFact = z.infer<typeof NoReactionFactSchema>;
