// @vitest-environment jsdom
/** Step 9.3, design step 3 on screen: the chemistry facts go with the search and into the direct list; what could not be checked is said. */
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { setup } from '@/test-support/precursors-view-kit';
import type { RouteFacts } from './contracts';

afterEach(cleanup);

const TARGET = { kind: 'species' as const, id: 'spc_propan-2-ol' };
const answer: RouteFacts = { data: { carbon: { 'spc_propan-2-ol': 3 }, matches: {} }, notes: ['Structure checks did not run.'] };

describe('the chemistry facts on the Precursors view', () => {
  it('the search carries them, and the note is shown', async () => {
    const { asked } = setup({ target: TARGET }, { facts: async () => answer });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    await waitFor(() => expect(asked).toHaveLength(1));
    expect(asked[0]?.chemFacts).toEqual(answer.data);
    expect(await screen.findByText('Structure checks did not run.')).toBeTruthy();
  });
  it('a search made while the answers are still coming waits for them', async () => {
    let finish: (value: RouteFacts) => void = () => undefined;
    const pending = new Promise<RouteFacts>((resolve) => (finish = resolve));
    const { asked } = setup({ target: TARGET }, { facts: () => pending });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(asked).toHaveLength(0);
    finish(answer);
    await waitFor(() => expect(asked).toHaveLength(1));
  });
});
