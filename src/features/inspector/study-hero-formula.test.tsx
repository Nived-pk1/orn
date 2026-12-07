// @vitest-environment jsdom
/** Step 9.6: the hero of a species is its written formula when the data says so (no carbon, or a salt with one), else its drawing. */
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { StructureFactsPort } from '@/render/equation';
import type { RecordRef } from '@/core/schema';
import { demoState } from '@/test-support/app-boot-kit';
import { fakeLayout, inspectorRig, preloadViews, settle } from '@/test-support/inspector-kit';
import { Inspector } from './inspector';

const state = demoState();
beforeAll(async () => {
  fakeLayout();
  await preloadViews();
});
afterEach(cleanup);

const WATER = Object.values(state.records.species).find((s) => s.structure !== undefined && s.formula !== undefined);
const facts = (carbonCount: number): StructureFactsPort => ({ factsOf: () => Promise.resolve({ ok: true, carbonCount, heavyAtomCount: 3 }) }) as StructureFactsPort;

async function hero(port: StructureFactsPort) {
  const rig = inspectorRig(state, { studyView: true, facts: port });
  render(<Inspector ports={rig.ports} host={rig.host} />);
  act(() => rig.inspector.getState().open({ kind: 'species', id: (WATER as { id: string }).id } as RecordRef));
  await settle();
  return document.querySelector('[data-hero="species"]') as HTMLElement;
}

describe('the hero of a species', () => {
  it('no carbon: the written formula, typeset, and no drawing request', async () => {
    const box = await hero(facts(0));
    expect(box.querySelector('[data-hero-formula]')).not.toBeNull();
    expect(box.querySelector('img')).toBeNull();
    expect(box.textContent).not.toContain('Drawing the structure');
  });
  it('carbon in it: not the written-formula hero (drawing, as before)', async () => {
    const box = await hero(facts(2));
    expect(box.querySelector('[data-hero-formula]')).toBeNull();
  });
});
