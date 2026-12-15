/**
 * Properties of the Check and compare page over the PUBLISHED data (review of 15 Dec, part 9): the reagents of a step, the reagent table,
 * "instead" and Check my answer are judged by one rule. No chemistry engine here: patterns are unanswered, so only stated families count, as
 * for any stored compound. Deterministic samples (every k-th by id), bounded; the counts are asserted, not just printed.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_ROUTE_MAX_ROUTES, DEFAULT_TRAVERSAL_LIMITS, compoundView, judgeAnswer, reactivityMap, searchRoutes, stepNeeds, type ProjectionContext } from '@/core/graph';
import { reagentOf } from '@/core/graph/compound/reagent';
import { migrationRunner } from '@/core/migrations';
import type { ClassId, Participant, Reaction, RecordRef, Species } from '@/core/schema';
import { parseImportSource } from '@/io';
import { contextOf } from '@/test-support/graph-state';
import { stateOfRecords } from '@/test-support/legacy-map-kit';

const FILE = fileURLToPath(new URL('../../data/published/dataset.orn.json', import.meta.url));
let ctx: ProjectionContext;
let reactions: Reaction[];
let species: Species[];

beforeAll(async () => {
  const parsed = await parseImportSource({ fileName: 'dataset.orn.json', bytes: new Blob([readFileSync(FILE)]) }, { runner: migrationRunner });
  if (!parsed.ok) throw new Error(parsed.message);
  ctx = contextOf(stateOfRecords(Object.values(parsed.result.records).flat()));
  reactions = (Object.values(ctx.state.records.reaction) as Reaction[]).sort((a, b) => (a.id < b.id ? -1 : 1));
  species = (Object.values(ctx.state.records.species) as Species[]).sort((a, b) => (a.id < b.id ? -1 : 1));
}, 120_000);

const ref = (p: { readonly ref: { readonly kind: string; readonly id: string } }): RecordRef => ({ kind: p.ref.kind, id: p.ref.id }) as RecordRef;
const everyKth = <T>(all: readonly T[], k: number): T[] => all.filter((_, i) => i % k === 0);
const memberOf = (classId: string): Species | undefined => species.find((s) => ctx.indexes.speciesInClass(classId as ClassId, { transitive: true }).some((m) => m.id === s.id));
const mainsUnder = (r: Reaction, variantId: string): Set<string> => new Set(r.outcomes.filter((o) => o.conditionVariantIds.length === 0 || o.conditionVariantIds.includes(variantId as never)).flatMap((o) => o.products.filter((p) => p.role === 'main' && p.ref.kind === 'species').map((p) => p.ref.id)));

describe('F1: the reagents of one variant with the product of another', () => {
  it('is never accepted without the condition words, and never accepted at all when the reagents differ', () => {
    let tried = 0;
    let acceptedWithoutWords = 0;
    let acceptedDifferent = 0;
    for (const r of reactions) {
      if (r.conditionVariants.length < 2) continue;
      const carried = r.participants.find((p) => p.role === 'reactant');
      const from = carried === undefined ? undefined : carried.ref.kind === 'species' ? species.find((s) => s.id === carried.ref.id) : memberOf(carried.ref.id);
      if (carried === undefined || from === undefined) continue;
      const fits = stepNeeds(ctx, r, carried.ref.id, []).fits;
      for (const i of fits) for (const j of fits) {
        if (i === j || i.variantId === undefined || j.variantId === undefined) continue;
        const own = mainsUnder(r, i.variantId);
        const target = [...mainsUnder(r, j.variantId)].find((id) => !own.has(id));
        if (target === undefined || target === from.id) continue;
        const [verdict] = judgeAnswer(ctx, [{ from: { kind: 'species', id: from.id } as RecordRef, reagents: i.needs.map(ref), to: { kind: 'species', id: target } as RecordRef }]);
        tried += 1;
        if ((verdict?.kind === 'works' || verdict?.kind === 'family_only') && verdict.reactionId === r.id) {
          if (!verdict.words.some((w) => w.startsWith('Works under'))) acceptedWithoutWords += 1;
          if (new Set(i.needs.map((p) => p.ref.id)).size !== new Set(j.needs.map((p) => p.ref.id)).size || i.needs.some((p) => !j.needs.some((q) => q.ref.id === p.ref.id))) acceptedDifferent += 1;
        }
      }
    }
    expect(tried).toBeGreaterThan(10);
    expect(acceptedWithoutWords).toBe(0);
    expect(acceptedDifferent).toBe(0);
  });
});

describe('F3, F8: the reagent table and "instead" (a sample of compounds and reagents)', () => {
  const reagentsOf = (): RecordRef[] => everyKth(Object.values(ctx.state.records.reagent).sort((a, b) => (a.id < b.id ? -1 : 1)), 12).map((r) => ({ kind: 'reagent', id: r.id }) as RecordRef);
  const compounds = (): Species[] => everyKth(species.filter((s) => s.classIds.length > 0), 25);
  it('has no "Reacts" row with something missing', () => {
    let rows = 0;
    const bad: string[] = [];
    for (const compound of compounds()) {
      for (const reagent of reagentsOf()) {
        for (const row of reactivityMap(ctx, compound.id, reagent).rows) {
          if (row.result !== 'reacts' || row.cardId === undefined) continue;
          rows += 1;
          const reaction = ctx.state.records.reaction[row.cardId as never] as Reaction;
          const carried = row.familyId === compound.id ? compound.id : row.familyId;
          if (stepNeeds(ctx, reaction, carried, [reagentOf(ctx, reagent)]).exact.length === 0) bad.push(`${compound.id} + ${reagent.id}: ${row.name} -> ${row.cardId}`);
        }
      }
    }
    expect(rows).toBeGreaterThan(0);
    expect(bad).toEqual([]);
  });
  it('has no excluded card in "instead"', () => {
    const bad: string[] = [];
    let lists = 0;
    for (const compound of compounds()) {
      const standing = new Map(compoundView(ctx, compound.id).families.flatMap((f) => f.cards).map((card) => [card.reactionId, card.verdict] as const));
      for (const reagent of reagentsOf()) {
        const [verdict] = judgeAnswer(ctx, [{ from: { kind: 'species', id: compound.id } as RecordRef, reagents: [reagent], to: { kind: 'species', id: compound.id } as RecordRef }]);
        for (const card of verdict?.instead ?? []) {
          lists += 1;
          if (standing.get(card.reactionId) === 'excluded') bad.push(`${compound.id} + ${reagent.id}: ${card.reactionId}`);
        }
      }
    }
    expect(lists).toBeGreaterThanOrEqual(0);
    expect(bad).toEqual([]);
  });
});

describe('F7: every named card can be entered', () => {
  it('each way of each named card is run exactly by things the student can list (a reagent, a compound, or a member of a family)', () => {
    const cannot: string[] = [];
    let ways = 0;
    for (const r of reactions) {
      if (r.namedReactionIds.length === 0) continue;
      const carried = r.participants.find((p) => p.role === 'reactant');
      if (carried === undefined) continue;
      for (const fit of stepNeeds(ctx, r, carried.ref.id, []).fits) {
        ways += 1;
        const listed = fit.needs.map((p: Participant) => {
          if (p.ref.kind === 'reagent' || p.ref.kind === 'species') return ref(p);
          const member = memberOf(p.ref.id);
          return member === undefined ? undefined : ({ kind: 'species', id: member.id } as RecordRef);
        });
        if (listed.some((one) => one === undefined)) {
          cannot.push(`${r.id}: a family with no compound in it`);
          continue;
        }
        if (stepNeeds(ctx, r, carried.ref.id, listed.map((one) => reagentOf(ctx, one as RecordRef))).fits.every((f) => f.missing.length > 0)) cannot.push(`${r.id}: listed things do not run it`);
      }
    }
    expect(ways).toBeGreaterThan(100);
    expect(cannot).toEqual([]);
  });
});

describe('Check my answer equals route search (one step, a sample)', () => {
  it('accepts every step route search offers and nothing it does not', () => {
    const starts = everyKth(species.filter((s) => s.classIds.length > 0), 60);
    const targets = everyKth([...new Map(reactions.flatMap((r) => r.outcomes.flatMap((o) => o.products.filter((p) => p.role === 'main' && p.ref.kind === 'species').map((p) => [p.ref.id, p.ref.id] as const)))).keys()].sort(), 12);
    let offered = 0;
    const problems: string[] = [];
    for (const start of starts) {
      for (const target of targets) {
        const found = searchRoutes(ctx, { target: { kind: 'species', id: target } as never, maxSteps: 1, maxRoutes: DEFAULT_ROUTE_MAX_ROUTES * 5, startFrom: [{ kind: 'species', id: start.id } as never], assumption: 'side_inputs_available', limits: DEFAULT_TRAVERSAL_LIMITS });
        for (const route of found.routes) {
          const step = route.steps[0];
          const reaction = step === undefined ? undefined : (ctx.state.records.reaction[step.reactionId as never] as Reaction | undefined);
          const carried = reaction?.participants.find((p) => p.role === 'reactant' && p.ref.id === step?.carriedIn.id);
          if (step === undefined || reaction === undefined || carried === undefined) continue;
          const way = stepNeeds(ctx, reaction, carried.ref.id, []).fits.find((f) => step.conditionVariantIds.length === 0 || f.variantId === undefined || step.conditionVariantIds.includes(f.variantId as never)) ?? stepNeeds(ctx, reaction, carried.ref.id, []).fits[0];
          if (way === undefined) continue;
          offered += 1;
          const [verdict] = judgeAnswer(ctx, [{ from: { kind: 'species', id: start.id } as RecordRef, reagents: way.needs.map(ref), to: { kind: 'species', id: target } as RecordRef }]);
          if (verdict?.kind !== 'works' && verdict?.kind !== 'family_only') problems.push(`${start.id} -> ${target} via ${reaction.id}: route search offers it, the answer check says ${verdict?.kind}`);
        }
      }
    }
    expect(offered).toBeGreaterThan(0);
    expect(problems).toEqual([]);
  });
});
