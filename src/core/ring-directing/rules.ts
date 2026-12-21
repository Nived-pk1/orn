/**
 * The ring-directing rule table (step 9.13, feature R2a): data written by the content chat with book pages, in `data/rules/`. It is not a
 * record and changes no record schema. This strict schema is the only way it is read: an unknown key refuses the file.
 */
import { z } from 'zod';

const text = z.string().min(1).max(2000);

const Rule = z.strictObject({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/),
  /** The group alone; its first atom is the one bonded to the ring carbon. */
  smarts: z.string().min(1).max(200),
  label: text,
  strength: z.enum(['strong_activating', 'moderate_activating', 'weak_activating', 'weak_deactivating', 'strong_deactivating']),
  director: z.enum(['ortho_para', 'meta']),
  rank: z.number().int().min(0).max(1000),
  page: text,
  reasons: z.array(text).max(10),
});

export const DirectingRulesSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    ruleSet: z.literal('eas-directing'),
    chapter: text,
    source: z.strictObject({ book: text, pages: text }),
    rules: z.array(Rule).min(1).max(100),
    notes: z.array(text).max(40),
  })
  .superRefine((file, ctx) => {
    const seen = new Set<string>();
    for (const rule of file.rules) {
      if (seen.has(rule.id)) ctx.addIssue({ code: 'custom', message: `two rules have the id ${rule.id}` });
      seen.add(rule.id);
    }
  });

/** Which cards and which side of them the table speaks about, as data. */
export const DirectingAppliesSchema = z.strictObject({
  schemaVersion: z.literal(1),
  ruleSet: z.literal('eas-directing'),
  reactionTypeConceptIds: z.array(z.string().min(1).max(200)).min(1).max(20),
  /** The families a card takes as the ring that is substituted (never the other reactant). */
  ringReactantClassIds: z.array(z.string().min(1).max(200)).min(1).max(40),
  /** The rows whose pattern counts the ring carbon as one of its own atoms (an ester oxygen): only these are asked that way. */
  ringCarbonRows: z.array(z.string().min(1).max(40)).max(10),
});

export type DirectingRules = z.infer<typeof DirectingRulesSchema>;
export type DirectingRule = DirectingRules['rules'][number];
export type DirectingApplies = z.infer<typeof DirectingAppliesSchema>;
