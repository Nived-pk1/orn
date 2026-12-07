// @vitest-environment jsdom
/** Step 9.6: a card writes a species with no carbon (or a salt with one) as its formula, and draws any other; a species under the rule with no formula keeps its drawing. */
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { TermSubstance } from '@/core/graph';
import type { StructureFactsPort } from '@/render/equation';
import { createDepictionManager } from '@/render/svg';
import { manualTimers } from '@/test-support/navigator-kit';
import { FamilyEnvContext, type FamilyEnv } from './family-env';
import { Structure } from './family-structure';

afterEach(cleanup);

const REF = { kind: 'species', id: 'sp-x' } as never;
const facts = (carbonCount: number, heavyAtomCount: number): StructureFactsPort => ({ factsOf: () => Promise.resolve({ ok: true, carbonCount, heavyAtomCount }) }) as StructureFactsPort;

function show(substance: TermSubstance, port: StructureFactsPort) {
  const timers = manualTimers();
  const manager = createDepictionManager({ fetchSvg: () => Promise.resolve({ ok: true, svg: '<svg/>' }), createUrl: () => 'blob:drawn', revokeUrl: () => undefined, setTimer: (cb, ms) => timers.after(ms, cb), clearTimer: (h) => (h as () => void)(), isPending: () => false });
  const env: FamilyEnv = {
    describe: () => ({ name: substance.name, ...(substance.formula === undefined ? {} : { formula: substance.formula }) }),
    keyOf: () => 'key-a',
    substanceOf: () => substance,
    manager,
    timers,
    equation: { binding: undefined, facts: port, structures: undefined },
  };
  render(
    <FamilyEnvContext.Provider value={env}>
      <Structure substance={REF} />
    </FamilyEnvContext.Provider>,
  );
}
const smiles = (value: string) => ({ format: 'smiles', value }) as const;

describe('a card writes small inorganic species as their formula', () => {
  it('no carbon: the formula, typeset, and no drawing (KMnO4 stays written as given)', async () => {
    show({ kind: 'species', name: 'Potassium permanganate', speciesKind: 'salt', structure: smiles('[K+].[O-][Mn](=O)(=O)=O'), formula: 'KMnO4' }, facts(0, 7));
    await waitFor(() => expect(document.querySelector('[data-box-formula]')?.textContent).toBe('KMnO4'));
    expect(document.querySelector('img')).toBeNull();
    expect(document.querySelector('[data-box-formula] sub')?.textContent).toBe('4');
  });

  it('a salt with one carbon and a larger structure (sodium methanoate) is written; a molecule with one carbon and the same size is drawn', async () => {
    show({ kind: 'species', name: 'Sodium methanoate', speciesKind: 'salt', structure: smiles('[Na+].[O-]C=O'), formula: 'HCOONa' }, facts(1, 4));
    await waitFor(() => expect(document.querySelector('[data-box-formula]')?.textContent).toBe('HCOONa'));
    cleanup();
    show({ kind: 'species', name: 'Methanoic acid methyl', speciesKind: 'molecule', structure: smiles('COC=O'), formula: 'HCOOCH3' }, facts(2, 4));
    await waitFor(() => expect(document.querySelector('img')).not.toBeNull());
    expect(document.querySelector('[data-box-formula]')).toBeNull();
  });

  it('under the rule but with no written formula: the drawing stays (no formula is made up)', async () => {
    show({ kind: 'species', name: 'Sodium sulfate', speciesKind: 'salt', structure: smiles('[Na+].[Na+].[O-]S(=O)(=O)[O-]') }, facts(0, 7));
    await waitFor(() => expect(document.querySelector('img')).not.toBeNull());
    expect(screen.queryByText(/Na2SO4/)).toBeNull();
  });
});
