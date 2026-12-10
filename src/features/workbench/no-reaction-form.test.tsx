// @vitest-environment jsdom
/**
 * Step 4c: the "does not react" editor. A new fact starts empty; reactant, reagent and reason are required; Save writes the record and one Undo
 * removes it; the reagent's editor lists its facts and starts a new one with the reagent filled in.
 */
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { showKnowledge, type ShownKnowledge } from '@/test-support/knowledge-kit';
import { stubDialog } from '@/test-support/window-kit';
import { NEW_ENTRIES } from '@/app/window/editor-entries';

beforeAll(stubDialog);
afterEach(cleanup);

const set = (label: string | RegExp, value: string): void => void fireEvent.change(screen.getByLabelText(label), { target: { value } });
const pick = async (label: string, text: string, list: string, name: string): Promise<void> => {
  set(label, text);
  fireEvent.click(within(await screen.findByRole('list', { name: list })).getByRole('button', { name: `Add ${name}` }));
};
const facts = (shown: ShownKnowledge) => Object.values(shown.rig.store.getState().records.no_reaction_fact);
const fill = async (): Promise<void> => {
  await pick('Find the substance that does not react', 'Tertiary', 'Substances found', 'Tertiary alcohols');
  await pick('Find the reagent', 'PCC', 'Reagents found', 'PCC');
  set('Reason (shown to the student)', 'No hydrogen on the carbinol carbon.');
};

describe('a new does-not-react fact', () => {
  it('has its own New command, and shows the definition under the title', () => {
    expect(NEW_ENTRIES.map((e) => e.title)).toContain('New does-not-react fact');
    const shown = showKnowledge('no_reaction_fact', { blank: true });
    expect(shown.dialog.textContent).toContain('New does-not-react fact');
    expect(shown.dialog.textContent).toContain('Nothing happens under that condition; if something else happens, write a limit instead.');
    expect(shown.draft()).not.toHaveProperty('reactant');
    expect(shown.draft()).not.toHaveProperty('reagent');
  });
  it('is refused until it is complete; then it is saved, and one Undo removes it exactly', async () => {
    const shown = showKnowledge('no_reaction_fact', { blank: true });
    const before = shown.rig.store.getState().records.no_reaction_fact;
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByRole('heading', { name: 'Save was refused' });
    await fill();
    set('Condition', 'at room temperature');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(facts(shown)).toHaveLength(1));
    expect(facts(shown)[0]).toMatchObject({ reactant: { kind: 'class', id: 'cls_alcohols-tertiary' }, reagent: { kind: 'reagent', id: 'rgt_pcc' }, condition: 'at room temperature' });
    act(() => void shown.rig.store.undo());
    expect(shown.rig.store.getState().records.no_reaction_fact).toEqual(before);
  });
  it('warns while typing when a card says the pair gives something', async () => {
    showKnowledge('no_reaction_fact', { blank: true });
    await pick('Find the substance that does not react', 'Primary alcohols', 'Substances found', 'Primary alcohols');
    expect(screen.queryByRole('alert')).toBeNull();
    await pick('Find the reagent', 'PCC', 'Reagents found', 'PCC');
    expect((await screen.findByRole('alert')).textContent).toContain('possible contradiction');
  });
});

describe('a saved fact', () => {
  it('is named by its two substances in the editor title', async () => {
    const shown = showKnowledge('no_reaction_fact', { blank: true });
    await fill();
    expect(shown.dialog.textContent).toContain('Tertiary alcohols does not react with PCC');
  });
});

describe('the reagent editor', () => {
  it('starts a new fact with this reagent filled in', () => {
    const shown = showKnowledge('reagent', { target: 'rgt_pcc' });
    const toggle = screen.getAllByRole('button', { name: /Does not react/ })[0] as HTMLElement;
    if (toggle.getAttribute('aria-expanded') === 'false') fireEvent.click(toggle);
    fireEvent.click(screen.getByRole('button', { name: 'New does-not-react fact' }));
    expect(shown.start).toHaveBeenCalledWith('no_reaction_fact', { reagent: { kind: 'reagent', id: 'rgt_pcc' } });
  });
});
