// @vitest-environment jsdom
/**
 * Step 4c: the limits and carbon change section of the reaction editor. Every edit is a recipe on the draft (exact undo); the words say whether
 * a limit is a hard rule or only a warning; the checker's warnings are shown while typing.
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { showKnowledge, type ShownKnowledge } from '@/test-support/knowledge-kit';
import { stubDialog } from '@/test-support/window-kit';
import type { Reaction } from '@/core/schema';
import { LimitsSection } from './limits-section';
import type { StructurePort } from './structure-contracts';

beforeAll(stubDialog);
afterEach(cleanup);

const PCC = 'rxn_alcohol1-to-aldehyde-pcc';
const set = (label: string | RegExp, value: string): void => void fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string | RegExp): void => void fireEvent.click(screen.getByRole('button', { name }));
const open = (): void => {
  const toggle = screen.getAllByRole('button', { name: /Limits and carbon change/ })[0] as HTMLElement;
  if (toggle.getAttribute('aria-expanded') === 'false') fireEvent.click(toggle);
};
const show = (): ShownKnowledge => {
  const shown = showKnowledge('reaction', { target: PCC });
  open();
  return shown;
};
const limitsOf = (shown: ShownKnowledge) => (shown.draft() as unknown as Reaction).applicability?.limits ?? [];
const family = async (text: string, name: string): Promise<void> => {
  set('Find a family by name', text);
  fireEvent.click(within(await screen.findByRole('list', { name: 'Families found' })).getByRole('button', { name: `Add ${name}` }));
};

describe('limits', () => {
  it('adds a limit on the card’s reactant; with no condition it is a hard rule, with one it only warns', () => {
    const shown = show();
    click('Add a limit');
    expect(limitsOf(shown)).toMatchObject([{ participantId: 'prt_alcohol1-to-aldehyde-pcc-1', effect: 'no_reaction' }]);
    expect(within(screen.getByLabelText('Reactant of the limit')).getAllByRole('option').map((o) => o.textContent)).toEqual(['Primary alcohols']); // reactants only, as the importer requires
    expect(screen.getByText('Hard rule')).toBeTruthy();
    set('Condition (leave empty for a hard rule)', 'in the cold');
    expect(limitsOf(shown)[0]?.condition).toBe('in the cold');
    expect(screen.getByText('Warning only')).toBeTruthy();
    set('Condition (leave empty for a hard rule)', '');
    expect(limitsOf(shown)[0]).not.toHaveProperty('condition');
  });

  it('takes a family, or a pattern with present or absent; a pattern the engine cannot read is said, never treated as no match', async () => {
    const shown = show();
    click('Add a limit');
    await family('Tertiary', 'Tertiary alcohols');
    expect(limitsOf(shown)[0]?.when).toEqual({ classId: 'cls_alcohols-tertiary' });
    set('When', 'pattern');
    set('Pattern (SMARTS)', 'C=C');
    set('The pattern is', 'absent');
    expect(limitsOf(shown)[0]?.when).toEqual({ smarts: 'C=C', match: 'absent' });
    set('When', 'family');
    expect(limitsOf(shown)[0]?.when).toEqual({});
  });

  it('shows the checker’s warning when the condition repeats the card’s own condition', () => {
    show();
    click('Add a limit');
    set('Condition (leave empty for a hard rule)', 'PCC, CH₂Cl₂');
    expect(screen.getByRole('alert').textContent).toContain('repeats the card');
  });

  it('with "other reaction" asks for the card; leaving that effect forgets it', async () => {
    const shown = show();
    click('Add a limit');
    expect(screen.queryByLabelText('Find the other card by name')).toBeNull();
    set('Effect', 'other_reaction');
    set('Find the other card by name', 'nitration');
    const found = await screen.findByRole('list', { name: 'Cards found' });
    fireEvent.click(within(found).getAllByRole('button')[0] as HTMLElement);
    await waitFor(() => expect(limitsOf(shown)[0]?.insteadReactionId).toMatch(/^rxn_/));
    set('Effect', 'no_reaction');
    expect(limitsOf(shown)[0]).not.toHaveProperty('insteadReactionId');
  });

  it('writes the note; remove takes the limit and the empty list away; each step undoes exactly', () => {
    const shown = show();
    const before = structuredClone(shown.draft());
    click('Add a limit');
    set('Note (the reason, shown to the student)', 'Too hindered.');
    expect(limitsOf(shown)[0]?.note).toBe('Too hindered.');
    const written = structuredClone(shown.draft());
    click('Remove limit 1');
    expect(shown.draft()).not.toHaveProperty('applicability');
    act(() => shown.rig.drafts.undo(shown.id));
    expect(shown.draft()).toEqual(written);
    act(() => shown.rig.drafts.undo(shown.id));
    act(() => shown.rig.drafts.undo(shown.id));
    expect(shown.draft()).toEqual(before);
  });

  it('saves a whole limit; one Undo of the app removes it exactly', async () => {
    const shown = show();
    const stored = () => shown.rig.store.getState().records.reaction[PCC as never] as Reaction;
    const before = stored();
    click('Add a limit');
    await family('Tertiary', 'Tertiary alcohols');
    set('Note (the reason, shown to the student)', 'Too hindered.');
    click('Save');
    await waitFor(() => expect(stored().applicability?.limits).toHaveLength(1));
    act(() => void shown.rig.store.undo());
    expect(stored()).toEqual(before);
  });

  it('a specific reaction takes no limits', () => {
    showKnowledge('reaction', { blank: true });
    set('Scope (required)', 'specific');
    open();
    expect(screen.queryByRole('button', { name: 'Add a limit' })).toBeNull();
    expect(screen.getByText(/Limits belong to a general reaction only/)).toBeTruthy();
  });
});

describe('a pattern the chemistry engine cannot read', () => {
  it('is said in the engine’s words', async () => {
    const waiting: (() => void)[] = [];
    const structure = { parse: async () => ({ ok: false, error: '' }), checkSmarts: async () => ({ state: 'invalid', message: 'unclosed bracket' }) } as unknown as StructurePort;
    const draft = { scope: 'generic', participants: [{ id: 'prt_a', role: 'reactant', ref: { kind: 'class', id: 'cls_a' } }], outcomes: [], applicability: { limits: [{ id: 'lim_a', participantId: 'prt_a', when: { smarts: '[C', match: 'present' }, effect: 'no_reaction', note: 'x' }] } };
    render(<LimitsSection draft={draft} onEdit={() => undefined} newId={() => 'lim_b'} structure={structure} timers={{ after: (_ms, run) => (waiting.push(run), () => undefined) }} />);
    click('Edit limit 1');
    await act(async () => waiting.forEach((run) => run()));
    expect(screen.getByText(/unclosed bracket/)).toBeTruthy();
  });
});

describe('carbon change', () => {
  const change = (shown: ShownKnowledge) => (shown.draft() as unknown as Reaction).carbonChange;
  it('states the change per reactant and product, as a number or unknown, and removes it', () => {
    const shown = show();
    click('Add a carbon change');
    expect(change(shown)).toEqual([{ reactantParticipantId: 'prt_alcohol1-to-aldehyde-pcc-1', productId: 'pdt_alcohol1-to-aldehyde-pcc-1-1', delta: 0 }]);
    set('Carbons gained (negative: lost)', '-1');
    expect(change(shown)?.[0]?.delta).toBe(-1);
    fireEvent.click(screen.getByLabelText('Unknown'));
    expect(change(shown)?.[0]?.delta).toBe('unknown');
    click('Remove carbon change 1');
    expect(shown.draft()).not.toHaveProperty('carbonChange');
  });
  it('says when one pair is stated twice', () => {
    show();
    click('Add a carbon change');
    click('Add a carbon change');
    expect(screen.getByRole('alert').textContent).toContain('stated twice');
  });
});
