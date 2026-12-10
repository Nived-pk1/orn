// @vitest-environment jsdom
/** Step 4c (G6): a "does not react" fact is read on the substance, on its family's members and on the reagent: "Does not react: <reason>". */
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { CanonicalState, NoReactionFact, RecordRef, Species } from '@/core/schema';
import { fakeLayout, inspectorRig, maximalState, openLevels, preloadViews } from '@/test-support/inspector-kit';
import { StudyChromeProvider, studyChrome } from '@/ui/study-chrome';
import { Inspector } from './inspector';

afterEach(cleanup);
beforeAll(fakeLayout);
beforeAll(preloadViews);

const SPECIES = 'spc_max-propanone';

/** The maximal data with one fact about the species' family and one reagent. */
function withFact(): { state: CanonicalState; reagentId: string; classId: string } {
  const state = maximalState();
  const classId = (state.records.species[SPECIES as never] as Species).classIds[0] as string;
  const reagentId = Object.keys(state.records.reagent).sort()[0] as string;
  const some = Object.values(state.records.species)[0] as Species;
  const fact = { id: 'nrf_test', kind: 'no_reaction_fact', reactant: { kind: 'class', id: classId }, reagent: { kind: 'reagent', id: reagentId }, condition: 'in the cold', reason: 'No hydrogen to lose.', tags: [], citations: [], provenance: some.provenance, review: some.review } as unknown as NoReactionFact;
  return { state: { ...state, records: { ...state.records, no_reaction_fact: { [fact.id]: fact } } } as CanonicalState, reagentId, classId };
}

const shown = async (ref: RecordRef, state: CanonicalState, study: boolean) => {
  const rig = inspectorRig(state, study ? { studyView: true } : {});
  render(
    study ? (
      <StudyChromeProvider value={studyChrome('study', { ownData: false } as never)}>
        <Inspector ports={rig.ports} host={rig.host} />
      </StudyChromeProvider>
    ) : (
      <Inspector ports={rig.ports} host={rig.host} />
    ),
  );
  act(() => rig.inspector.getState().open(ref));
  if (!study) await openLevels();
  return screen.findByRole('region', { name: 'Does not react' });
};

describe('does not react, in the inspector', () => {
  it('Study: a species of the family shows the reason and the condition', async () => {
    const { state } = withFact();
    const region = await shown({ kind: 'species', id: SPECIES } as RecordRef, state, true);
    expect(region.textContent).toContain('Does not react: No hydrogen to lose.');
    expect(region.textContent).toContain('in the cold');
  });
  it('Study: the family and the reagent show it too', async () => {
    const { state, classId, reagentId } = withFact();
    expect((await shown({ kind: 'class', id: classId } as RecordRef, state, true)).textContent).toContain('Does not react: No hydrogen to lose.');
    cleanup();
    expect(within(await shown({ kind: 'reagent', id: reagentId } as RecordRef, state, true)).getByRole('link')).toBeTruthy();
  });
  it('Studio: the species’ levels show it', async () => {
    const { state } = withFact();
    expect((await shown({ kind: 'species', id: SPECIES } as RecordRef, state, false)).textContent).toContain('Does not react: No hydrogen to lose.');
  });
});
