/**
 * Step 9.3 rulings 4 and 5 (reviewer 2026-12-07): deleting a substance a "does not react" fact names takes the fact with it, says so by name
 * before anything changes, and undo brings it back exactly; a family a limit names cannot be deleted, and the refusal names the reaction.
 */
import { describe, expect, it } from 'vitest';
import type { NoReactionFact, Reaction, Species } from '../schema';
import { envelope, makeStore, mustCommit, recordIn, ref, withFields } from '../../test-support/command-kit';
import { loadFixtureState } from '../../test-support/state-fixture';
import { coreIndexEngine } from '../indexes/engine';
import { deleteEnvelope, deleteView } from './delete-view';
import { nameOfRef } from './labels';

const INERT = ref('species', 'spc_test-inert');
const FACT = ref('no_reaction_fact', 'nrf_test');

function storeWithFact() {
  const store = makeStore();
  const base = recordIn<Species>(store.getState(), 'species', 'spc_max-propanone');
  const fact = recordIn<NoReactionFact>(store.getState(), 'no_reaction_fact', 'nrf_maximal');
  const inert = withFields(base, { id: INERT.id, names: { ...base.names, canonical: 'Inert gas' } });
  mustCommit(
    store.dispatch(envelope('add', { type: 'record.create', record: inert }, { type: 'record.create', record: withFields(fact, { id: FACT.id, reagent: INERT }) })),
    'add the substance and its fact',
  );
  return store;
}

describe('deleting a substance a "does not react" fact names', () => {
  it('the preview lists the fact under "Deleted with it", in words', () => {
    const state = storeWithFact().getState();
    const view = deleteView(state, coreIndexEngine.build(state), [INERT]);
    expect(view.canDelete).toBe(true);
    const row = view.deletedWith.find((one) => one.ref.id === FACT.id);
    expect(row?.name).toBe(`${nameOfRef(state, ref('class', 'cls_max-alcohols'))} does not react with Inert gas`);
  });

  it('delete then undo brings the fact back exactly', () => {
    const store = storeWithFact();
    const before = store.getState();
    const fact = recordIn(before, 'no_reaction_fact', FACT.id);
    mustCommit(store.dispatch(deleteEnvelope(before, [INERT])), 'delete');
    expect(store.getState().records.no_reaction_fact[FACT.id as never]).toBeUndefined();
    const undone = store.undo();
    expect(undone?.ok).toBe(true);
    expect(recordIn(store.getState(), 'no_reaction_fact', FACT.id)).toEqual(fact);
    expect(store.getState()).toEqual(before);
  });
});

describe('a family a limit names', () => {
  const state = loadFixtureState('maximal-valid');
  const FAMILY = ref('class', 'cls_max-alcohols');
  const limited = recordIn<Reaction>(state, 'reaction', 'rxn_max-zz-limits');

  it('cannot be deleted, and the refusal names the reaction whose limit holds it', () => {
    const view = deleteView(state, coreIndexEngine.build(state), [FAMILY]);
    expect(view.canDelete).toBe(false);
    const row = view.blocks.find((one) => one.ref.id === limited.id);
    expect(row?.name).toBe(limited.name);
    expect(row?.fields).toContain('class (limit 1)');
    const result = makeStore(state).dispatch(deleteEnvelope(state, [FAMILY]));
    expect(result.ok).toBe(false);
  });
});
