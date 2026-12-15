// @vitest-environment jsdom
/** Step 9.10, G4: the "Don't confuse with" block of a general reaction is the core's answer, in the data's names; a specific reaction has none. */
import { act, cleanup, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createDerivedIndexes } from '@/app/services/derived-indexes';
import { createCanonicalStore } from '@/core/commands';
import { deserializeDocument, documentToState } from '@/core/dataset';
import { confusables } from '@/core/graph';
import type { CanonicalState, Reaction } from '@/core/schema';
import { fakeLayout, openLevels } from '@/test-support/inspector-kit';
import { manualTimers } from '@/test-support/navigator-kit';
import { studyChrome, StudyChromeProvider } from '@/ui/study-chrome';
import { createFamilyStore, createInspectorStore, createPanelsStore, createSelectionStore } from '@/ui/state';
import type { InspectorHost, InspectorPorts } from './contracts';
import { Inspector } from './inspector';
import { loadOtherViews } from './lazy-views';

afterEach(cleanup);
beforeAll(fakeLayout);
beforeAll(async () => {
  await loadOtherViews();
});

const parsed = deserializeDocument(readFileSync(resolve(process.cwd(), 'data/fixtures/schema/v4/maximal-valid.orn.json'), 'utf8'));
if (!parsed.ok) throw new Error('the maximal fixture does not load');
const loaded = documentToState(parsed.document);
if (!loaded.ok) throw new Error('duplicate IDs in the maximal fixture');
const base: CanonicalState = loaded.state;

async function show(state: CanonicalState, id: string, edition: 'study' | 'studio' = 'studio'): Promise<void> {
  const store = createCanonicalStore({ initial: state, revision: 0, validateInitial: false });
  const indexes = createDerivedIndexes({ store, clock: { nowMs: () => 0 } });
  const inspector = createInspectorStore();
  const panels = createPanelsStore({ stored: undefined, mode: () => 'writable', save: () => Promise.resolve() }, { after: () => () => undefined });
  const ports: InspectorPorts = {
    store,
    indexes: { current: () => indexes.current() },
    findings: store.findings,
    l4: { statusOf: () => ({ state: 'none' }), derivedFormulaOf: () => undefined, subscribe: () => () => undefined, subscribeFormulas: () => () => undefined },
    timers: manualTimers(),
    ui: { inspector, selection: createSelectionStore(), family: createFamilyStore(), panels },
    log: () => undefined,
  };
  const host: InspectorHost = { openPane: () => undefined, edgeEnds: () => undefined, navigatorShown: false, authorSections: true };
  render(
    <StudyChromeProvider value={studyChrome(edition, { ownData: false })}>
      <Inspector ports={ports} host={host} />
    </StudyChromeProvider>,
  );
  act(() => inspector.getState().open({ kind: 'reaction', id }));
  await openLevels();
}

/** A second general reaction beside the Grignard one: the same family and reagents, other conditions, so the pair differs in one named thing. */
const GENERIC = 'rxn_max-grignard-ketone-generic';
const sibling = (): CanonicalState => {
  const generic = base.records.reaction[GENERIC as never] as Reaction;
  const copy = { ...generic, id: 'rxn_zz-sibling' as never, name: 'The same, hot', conditionVariants: [{ id: 'cvr_zz-hot', label: 'Hot', parameters: { solventCharacter: [], activation: [], other: [], parsedFields: [], temperature: { kind: 'qualitative', value: 'reflux' } }, participantIds: [] }] } as unknown as Reaction;
  return { ...base, records: { ...base.records, reaction: { ...base.records.reaction, [copy.id]: copy } } } as CanonicalState;
};

describe("the inspector's Don't confuse with block", () => {
  it('a general reaction with a close sibling lists it with the one difference, as the core says', async () => {
    const state = sibling();
    const pairs = confusables({ state, indexes: createDerivedIndexes({ store: createCanonicalStore({ initial: state, revision: 0, validateInitial: false }), clock: { nowMs: () => 0 } }).current(), scopeOf: () => 'unmapped' }, GENERIC);
    expect(pairs.map((pair) => pair.reactionId)).toContain('rxn_zz-sibling');
    await show(state, GENERIC);
    const region = screen.getByRole('region', { name: "Don't confuse with" });
    expect(region.querySelector('[data-record-id="rxn_zz-sibling"]')).not.toBeNull();
    expect(region.textContent).toContain(pairs.find((pair) => pair.reactionId === 'rxn_zz-sibling')?.difference as string);
  });

  it('Study hides the block while the page is under review (the switch is in the edition rule); Studio keeps it', async () => {
    await show(sibling(), GENERIC, 'study');
    expect(screen.queryByRole('region', { name: "Don't confuse with" })).toBeNull();
    cleanup();
    await show(sibling(), GENERIC, 'studio');
    expect(screen.getByRole('region', { name: "Don't confuse with" })).toBeTruthy();
  });

  it('a reaction with no confusable one shows no block', async () => {
    await show(base, 'rxn_max-grignard-propanone');
    expect(screen.queryByRole('region', { name: "Don't confuse with" })).toBeNull();
  });
});
