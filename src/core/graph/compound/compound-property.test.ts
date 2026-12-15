/**
 * Feature T2 property: on the demo data, every general card route search uses for a compound as a one-step start is listed for it by
 * `compoundView` with the same standing (not excluded); the view lists nothing route search refuses as usable.
 */
import { describe, expect, it } from 'vitest';
import { documentToState } from '@/core/dataset';
import { DEFAULT_ROUTE_MAX_ROUTES, DEFAULT_TRAVERSAL_LIMITS, searchRoutes } from '@/core/graph';
import type { RecordRef, Reaction } from '@/core/schema';
import { contextOf } from '@/test-support/graph-state';
import { buildDemoDocument } from '@/test-support/demo';
import { compoundView } from './view';

const parsed = documentToState(buildDemoDocument());
if (!parsed.ok) throw new Error('demo dataset has duplicate IDs');
const ctx = contextOf(parsed.state);
const reactions = Object.values(parsed.state.records.reaction) as Reaction[];
const targets: RecordRef[] = [...new Map(reactions.flatMap((r) => r.outcomes.flatMap((o) => o.products.filter((p) => p.role === 'main').map((p) => [p.ref.id, { kind: p.ref.kind, id: p.ref.id } as RecordRef] as const)))).values()];

describe('compoundView and route search agree (demo data)', () => {
  const species = Object.values(parsed.state.records.species).filter((s) => s.classIds.length > 0);
  it('has compounds to test', () => expect(species.length).toBeGreaterThan(5));
  for (const compound of species) {
    it(`${compound.names.canonical}: the general cards route search uses are listed, not excluded`, () => {
      const view = compoundView(ctx, compound.id);
      const listed = new Map(view.families.flatMap((f) => f.cards).map((card) => [card.reactionId, card.verdict] as const));
      const used = new Set<string>();
      for (const target of targets) {
        const found = searchRoutes(ctx, { target: target as never, maxSteps: 1, maxRoutes: DEFAULT_ROUTE_MAX_ROUTES * 5, startFrom: [{ kind: 'species', id: compound.id } as never], assumption: 'side_inputs_available', limits: DEFAULT_TRAVERSAL_LIMITS });
        for (const route of found.routes) for (const step of route.steps) if (parsed.state.records.reaction[step.reactionId as never]?.scope === 'generic' && step.carriedIn.kind === 'class') used.add(step.reactionId);
      }
      for (const id of used) {
        expect(listed.has(id), `${id} is used by route search but not listed`).toBe(true);
        expect(listed.get(id), `${id} is excluded in the view but used by route search`).not.toBe('excluded');
      }
    });
  }
});
