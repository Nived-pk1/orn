/**
 * Feature F1 property: on the demo data, a one-step route search finds for a compound and a product is judged the same by `judgeAnswer`
 * when the student lists that card's reagents: plain fact when route search's step carries no warning, "works for the family" when it does.
 */
import { describe, expect, it } from 'vitest';
import { documentToState } from '@/core/dataset';
import { DEFAULT_ROUTE_MAX_ROUTES, DEFAULT_TRAVERSAL_LIMITS, searchRoutes } from '@/core/graph';
import type { Reaction, RecordRef } from '@/core/schema';
import { buildDemoDocument } from '@/test-support/demo';
import { contextOf } from '@/test-support/graph-state';
import { judgeAnswer } from './judge-answer';

const parsed = documentToState(buildDemoDocument());
if (!parsed.ok) throw new Error('demo dataset has duplicate IDs');
const ctx = contextOf(parsed.state);
const reactions = Object.values(parsed.state.records.reaction) as Reaction[];
const targets: RecordRef[] = [...new Map(reactions.flatMap((r) => r.outcomes.flatMap((o) => o.products.filter((p) => p.role === 'main').map((p) => [p.ref.id, { kind: p.ref.kind, id: p.ref.id } as RecordRef] as const)))).values()];

describe('judgeAnswer agrees with route search (demo data)', () => {
  const species = Object.values(parsed.state.records.species).filter((s) => s.classIds.length > 0);
  for (const compound of species) {
    it(`${compound.names.canonical}`, () => {
      const from = { kind: 'species', id: compound.id } as RecordRef;
      for (const target of targets) {
        const found = searchRoutes(ctx, { target: target as never, maxSteps: 1, maxRoutes: DEFAULT_ROUTE_MAX_ROUTES * 5, startFrom: [from as never], assumption: 'side_inputs_available', limits: DEFAULT_TRAVERSAL_LIMITS });
        for (const route of found.routes) {
          const step = route.steps[0];
          const reaction = step === undefined ? undefined : (parsed.state.records.reaction[step.reactionId as never] as Reaction | undefined);
          if (step === undefined || reaction === undefined) continue;
          const carried = reaction.participants.find((q) => q.role === 'reactant' && q.ref.id === step.carriedIn.id);
          // the things ONE way of the card needs: the common ones and those of one variant (alternatives are not listed together)
          const way = reaction.conditionVariants.find((v) => step.conditionVariantIds.length === 0 || step.conditionVariantIds.includes(v.id));
          const restricted = new Set<string>(reaction.conditionVariants.flatMap((v) => v.participantIds));
          const reagents = reaction.participants.filter((p) => p !== carried && (p.role === 'reagent' || p.role === 'reactant' || p.role === 'catalyst') && (!restricted.has(p.id) || way?.participantIds.includes(p.id) === true)).map((p) => ({ kind: p.ref.kind, id: p.ref.id }) as RecordRef);
          const [verdict] = judgeAnswer(ctx, [{ from, reagents, to: target }]);
          const said = `${compound.names.canonical} -> ${target.id} with ${reaction.name}`;
          expect(['works', 'family_only'], said).toContain(verdict?.kind);
          if (step.warnings.length === 0 && step.conditionalLimit === undefined) expect(verdict?.kind, said).toBe('works');
        }
      }
    });
  }
});
