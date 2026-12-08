/** Step 4a, first pass: every file read and every entry checked against its shape. Nothing here looks at the dataset. */
import type { z } from 'zod';
import { NoReactionFactSchema, ReactionSchema, type NoReactionFact, type Reaction } from '@/core/schema';
import { MAX_CONTENT_FILE_BYTES, MAX_CONTENT_FILES, type ContentFile, type ContentPlan, type ContentProblem } from './contracts';
import {
  CarbonEntrySchema,
  ClassEntrySchema,
  ContentEnvelopeSchema,
  LimitsEntrySchema,
  looksLikeCases,
  MembershipEntrySchema,
  problemWords,
  SpeciesEntrySchema,
  type ContentEnvelope,
} from './shapes';

export interface Entry<T> {
  readonly file: string;
  readonly value: T;
}

export interface Collected {
  readonly classes: Entry<z.infer<typeof ClassEntrySchema>>[];
  readonly species: Entry<z.infer<typeof SpeciesEntrySchema>>[];
  readonly memberships: Entry<z.infer<typeof MembershipEntrySchema>>[];
  readonly reactions: Entry<Reaction>[];
  readonly limits: Entry<z.infer<typeof LimitsEntrySchema>>[];
  readonly carbonChange: Entry<z.infer<typeof CarbonEntrySchema>>[];
  readonly facts: Entry<NoReactionFact>[];
  readonly problems: ContentProblem[];
  readonly leftOut: ContentPlan['leftOut'][number][];
}

const idOf = (value: unknown, fallback: string): string => {
  const entry = value as { id?: unknown; reactionId?: unknown; speciesId?: unknown } | null;
  const id = entry?.id ?? entry?.reactionId ?? entry?.speciesId;
  return typeof id === 'string' ? id : fallback;
};

function take<T>(out: Collected, into: Entry<T>[], schema: z.ZodType<T>, file: string, key: string, values: readonly unknown[] | undefined): void {
  (values ?? []).forEach((value, index) => {
    const parsed = schema.safeParse(value);
    if (parsed.success) into.push({ file, value: parsed.data });
    else out.problems.push({ file, id: idOf(value, `${key}[${index}]`), message: problemWords(parsed.error) });
  });
}

/** The file as an envelope; a bare list is a list of "does not react" facts. */
function envelopeOf(out: Collected, file: ContentFile): ContentEnvelope | undefined {
  const fail = (message: string): undefined => void out.problems.push({ file: file.name, id: file.name, message });
  if (file.text.length > MAX_CONTENT_FILE_BYTES) return fail(`the file is larger than ${MAX_CONTENT_FILE_BYTES / 1024 / 1024} MB`);
  let value: unknown;
  try {
    value = JSON.parse(file.text.replace(/^\uFEFF/, ''));
  } catch (error) {
    return fail(`not JSON (${error instanceof Error ? error.message : String(error)})`);
  }
  if (looksLikeCases(value)) return void out.leftOut.push({ file: file.name, why: 'test cases: run with the accuracy bank, not imported' });
  if (Array.isArray(value)) return { schemaVersion: 4, noReactionFacts: value };
  const parsed = ContentEnvelopeSchema.safeParse(value);
  return parsed.success ? parsed.data : fail(problemWords(parsed.error));
}

export function collect(files: readonly ContentFile[]): Collected {
  const out: Collected = { classes: [], species: [], memberships: [], reactions: [], limits: [], carbonChange: [], facts: [], problems: [], leftOut: [] };
  if (files.length > MAX_CONTENT_FILES) {
    out.problems.push({ file: '', id: 'files', message: `at most ${MAX_CONTENT_FILES} files at once; ${files.length} were chosen` });
    return out;
  }
  for (const file of [...files].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    const envelope = envelopeOf(out, file);
    if (envelope === undefined) continue;
    take(out, out.classes, ClassEntrySchema, file.name, 'classes', envelope.classes);
    take(out, out.species, SpeciesEntrySchema, file.name, 'species', envelope.species);
    take(out, out.memberships, MembershipEntrySchema, file.name, 'memberships', envelope.memberships);
    take(out, out.reactions, ReactionSchema as z.ZodType<Reaction>, file.name, 'reactions', envelope.reactions);
    take(out, out.limits, LimitsEntrySchema, file.name, 'limits', envelope.limits);
    take(out, out.carbonChange, CarbonEntrySchema, file.name, 'carbonChange', envelope.carbonChange);
    take(out, out.facts, NoReactionFactSchema as z.ZodType<NoReactionFact>, file.name, 'noReactionFacts', envelope.noReactionFacts);
  }
  return out;
}
