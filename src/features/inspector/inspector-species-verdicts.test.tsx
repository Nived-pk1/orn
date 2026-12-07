// @vitest-environment jsdom
/** Step 9.3c section 7b: a general reaction that names the species says what a limit says about it, in the words route search uses. */
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { CanonicalState, Reaction, RecordRef, Species } from '@/core/schema';
import { fakeLayout, inspectorRig, maximalState, openLevels, preloadViews } from '@/test-support/inspector-kit';
import { indexEngine } from '@/core/indexes';
import { StudyChromeProvider, studyChrome } from '@/ui/study-chrome';
import { Inspector } from './inspector';
import { connectedOf } from './model/study-connected';

afterEach(cleanup);
beforeAll(fakeLayout);
beforeAll(preloadViews);

const SPECIES = 'spc_max-propanone';
const LINE = 'The data says this reaction does not fit Propanone. Too crowded.';

/** The maximal data with its limited general reaction also naming the species as a reactant, under a limit that matches it. */
function limited(): CanonicalState {
  const state = maximalState();
  const species = state.records.species[SPECIES as never] as Species;
  const reaction = state.records.reaction['rxn_max-zz-limits' as never] as Reaction;
  const first = reaction.participants[0] as Reaction['participants'][number];
  const added = { ...first, id: 'prt_test-species', ref: { kind: 'species', id: SPECIES } };
  const limit = { id: 'lim_test', participantId: added.id, when: { classId: species.classIds[0] }, effect: 'no_reaction', note: 'Too crowded.' };
  const next = { ...reaction, participants: [...reaction.participants, added], applicability: { limits: [limit] } } as unknown as Reaction;
  return { ...state, records: { ...state.records, reaction: { ...state.records.reaction, [reaction.id]: next } } };
}

describe('a general reaction that names the species', () => {
  it('Study: the card under "Reactions that use it" carries the line; other cards carry none', () => {
    const state = limited();
    const indexes = indexEngine.build(state);
    const uses = connectedOf({ state, indexes }, { kind: 'species', id: SPECIES } as RecordRef).find((group) => group.key === 'uses');
    const noted = uses?.cards.filter((card) => card.notes !== undefined);
    expect(noted?.map((card) => [card.ref.id, card.notes])).toEqual([['rxn_max-zz-limits', [LINE]]]);
    expect(uses?.cards.length).toBeGreaterThan(1);
    // first, although its ID sorts last: the section shows only a few cards until "Show all"
    expect(uses?.cards[0]?.ref.id).toBe('rxn_max-zz-limits');
  });

  it('Study: the words are on a wrapping line of their own, not at the end of the one-line equation', async () => {
    const rig = inspectorRig(limited(), { studyView: true });
    render(
      <StudyChromeProvider value={studyChrome('study', { ownData: false } as never)}>
        <Inspector ports={rig.ports} host={rig.host} />
      </StudyChromeProvider>,
    );
    act(() => rig.inspector.getState().open({ kind: 'species', id: SPECIES } as RecordRef));
    expect((await screen.findByText(LINE)).className).toContain('verdict');
  });

  it('Studio: the list of its reactions says it beside that reaction', async () => {
    const rig = inspectorRig(limited());
    render(<Inspector ports={rig.ports} host={rig.host} />);
    act(() => rig.inspector.getState().open({ kind: 'species', id: SPECIES } as RecordRef));
    await openLevels();
    const list = await screen.findByRole('list', { name: 'What the data says about this species in a general reaction' });
    expect(within(list).getByText(LINE)).toBeTruthy();
  });
});
