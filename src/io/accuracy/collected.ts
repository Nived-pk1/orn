/** What the first pass over the content files gathers; apart so the two readers (`collect.ts`, `card-changes-collect.ts`) both import it. */
import type { z } from 'zod';
import type { ConditionVariant, ExamRelevance, NoReactionFact, Reaction, TopicMapping } from '@/core/schema';
import type { NewRelationshipSchema, ReagentEntrySchema, RelationshipRetargetSchema, RetargetSchema } from './card-changes-shapes';
import type { ContentPlan, ContentProblem } from './contracts';
import type { CarbonEntrySchema, ClassEntrySchema, LimitsEntrySchema, MembershipEntrySchema, SpeciesEntrySchema } from './shapes';

export interface Entry<T> {
  readonly file: string;
  readonly value: T;
}

/** One card change of a `card-changes-1` file, after its records joined the lists above. */
export interface CardChange {
  readonly id: string;
  readonly op: 'split' | 'add' | 'add-variants';
  readonly oldCardId?: string;
  /** The old card is deleted once nothing refers to it. */
  readonly retire: boolean;
  readonly newIds: readonly string[];
  readonly moved: readonly { readonly exampleId: string; readonly toCardId: string | null; readonly note?: string | undefined }[];
  readonly limitIds: readonly string[];
  readonly dropped: readonly string[];
  readonly variants?: { readonly reactionId: string; readonly list: readonly ConditionVariant[]; readonly reasons: readonly string[] };
}

export interface CardWork {
  readonly file: string;
  readonly changes: readonly CardChange[];
  readonly retargets: readonly z.infer<typeof RetargetSchema>[];
  readonly retiredCards?: readonly string[];
  readonly relationshipRetargets: readonly z.infer<typeof RelationshipRetargetSchema>[];
  readonly newRelationships: readonly z.infer<typeof NewRelationshipSchema>[];
  /** droppedLimits written for the whole file. */
  readonly dropped: readonly string[];
  readonly prerequisiteIds: readonly string[];
  readonly extraIds: readonly string[];
}

export interface Collected {
  readonly classes: Entry<z.infer<typeof ClassEntrySchema>>[];
  readonly species: Entry<z.infer<typeof SpeciesEntrySchema>>[];
  readonly memberships: Entry<z.infer<typeof MembershipEntrySchema>>[];
  readonly reactions: Entry<Reaction>[];
  readonly limits: Entry<z.infer<typeof LimitsEntrySchema>>[];
  readonly carbonChange: Entry<z.infer<typeof CarbonEntrySchema>>[];
  readonly facts: Entry<NoReactionFact>[];
  readonly curriculum: Entry<ExamRelevance | TopicMapping>[];
  readonly reagents: Entry<z.infer<typeof ReagentEntrySchema>>[];
  readonly cards: CardWork[];
  readonly problems: ContentProblem[];
  readonly leftOut: ContentPlan['leftOut'][number][];
}
