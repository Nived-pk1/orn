// @vitest-environment jsdom
/** Step 9.13: the ring words on screen: heading, lines and the rows used; nothing when there is nothing to say; a failed ask is said. */
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RingDirection } from './ring-direction';

afterEach(cleanup);

describe('RingDirection', () => {
  it('says the answer and the rule rows, each row with its page', async () => {
    render(<RingDirection askedFor="a" of="Nitration of arenes" load={async () => ({ lines: ['On the ring position 5.'], sources: ['-NO2: meta directing (p.17)'] })} />);
    const group = await screen.findByRole('group', { name: 'Where it goes on the ring: Nitration of arenes' });
    expect(group.textContent).toContain('On the ring position 5.');
    expect(screen.getByRole('list', { name: 'Rules used' }).textContent).toBe('-NO2: meta directing (p.17)');
  });

  it('shows nothing when there is nothing to say', async () => {
    let asked = 0;
    const { container } = render(<RingDirection askedFor="a" load={async () => ((asked += 1), undefined)} />);
    await waitFor(() => expect(asked).toBe(1));
    expect(container.textContent).toBe('');
  });

  it('a failed ask is "not sure", never silence', async () => {
    render(<RingDirection askedFor="a" load={() => Promise.reject(new Error('gone'))} />);
    expect((await screen.findByRole('group', { name: 'Where it goes on the ring' })).textContent).toContain('Not sure: the structure could not be checked.');
  });
});
