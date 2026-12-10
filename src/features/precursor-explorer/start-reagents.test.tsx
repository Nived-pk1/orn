// @vitest-environment jsdom
/** Step 9.3e B: reagents are pickable under "Start from", as their own group; they are not offered as the compound to make. */
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { demoState } from '@/test-support/app-boot-kit';
import { setup } from '@/test-support/precursors-view-kit';

afterEach(cleanup);

const state = demoState();
const first = Object.values(state.records.reagent)[0] as { id: string; names: { canonical: string } };
const target = Object.values(state.records.species)[0] as { id: string };

describe('reagents under "Start from"', () => {
  it('are a group of their own; picking one lists it as a chip and says when it counts', async () => {
    const { precursors } = setup({ target: { kind: 'species', id: target.id } } as never, { state });
    fireEvent.change(screen.getByRole('searchbox', { name: 'Start from (optional)' }), { target: { value: first.names.canonical } });
    const group = await screen.findByRole('list', { name: 'Start from (optional): reagents' });
    fireEvent.click(within(group).getByRole('button', { name: `Start from ${first.names.canonical}` }));
    expect(precursors.getState().startFrom).toEqual([{ kind: 'reagent', id: first.id }]);
    expect(screen.getByText('Reagents count only with "Only the listed starting materials" ticked.')).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Only the listed starting materials' }));
    expect(screen.queryByText('Reagents count only with "Only the listed starting materials" ticked.')).toBeNull();
  });

  it('are not offered as the compound to make', async () => {
    setup({}, { state });
    fireEvent.change(screen.getByRole('searchbox', { name: 'Compound to make' }), { target: { value: first.names.canonical } });
    await Promise.resolve();
    expect(screen.queryByRole('list', { name: 'Compound to make: reagents' })).toBeNull();
  });
});
