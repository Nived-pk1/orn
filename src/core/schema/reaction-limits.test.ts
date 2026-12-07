/** Step 9.3c section 6: how a reaction's scope and its limits go together (limits belong to a general reaction only). */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ReactionSchema, type Reaction } from './index';

const fixture = JSON.parse(readFileSync(new URL('../../../data/fixtures/schema/v4/maximal-valid.orn.json', import.meta.url), 'utf8')) as { records: { reaction: Reaction[] } };
const limited = fixture.records.reaction.find((one) => one.applicability !== undefined) as Reaction;
const { applicability, ...unlimited } = limited;
const scopes = ReactionSchema.shape.scope.options;

describe('reaction scope and limits', () => {
  it('every scope is accepted on a reaction that has no limits', () => {
    expect(scopes.length).toBeGreaterThan(1);
    for (const scope of scopes) expect(ReactionSchema.safeParse({ ...unlimited, scope }).success, scope).toBe(true);
  });

  it('limits on a reaction that is not general are refused', () => {
    expect(ReactionSchema.safeParse(limited).success).toBe(true);
    for (const scope of scopes.filter((one) => one !== 'generic')) {
      const result = ReactionSchema.safeParse({ ...unlimited, scope, applicability });
      expect(result.success, scope).toBe(false);
      expect(result.error?.issues.map((issue) => issue.path.join('.'))).toContain('applicability');
    }
  });
});
