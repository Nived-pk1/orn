// @vitest-environment jsdom
/** The Check and compare page over fake ports: the three tabs, a compound read from the data, a typed compound judged by its groups, a refusal. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCanonicalStore } from '@/core/commands';
import type { CanonicalState, ClassId } from '@/core/schema';
import { demoState } from '@/test-support/app-boot-kit';
import { navigatorRig } from '@/test-support/navigator-kit';
import type { ReadAnswer, ToolsPorts } from './contracts';
import { ToolsView } from './tools-view';

afterEach(cleanup);

const withPattern = (state: CanonicalState, classId: string, smarts: string): CanonicalState => {
  const family = state.records.class[classId as ClassId];
  if (family === undefined) throw new Error(classId);
  return { ...state, records: { ...state.records, class: { ...state.records.class, [classId]: { ...family, generic: { ...family.generic, smarts } } } } } as CanonicalState;
};

function setup(over: { readonly state?: CanonicalState; readonly typed?: Partial<ToolsPorts> } = {}) {
  const state = over.state ?? demoState();
  const store = createCanonicalStore({ initial: state, validateInitial: false });
  const rig = navigatorRig(store);
  const select = vi.fn();
  const byName = (input: string): ReadAnswer => {
    const wanted = input.trim().toLowerCase();
    const hit = Object.values(state.records.species).find((one) => one.names.canonical.toLowerCase() === wanted && one.structure !== undefined);
    if (hit?.structure !== undefined) return { ok: true, structure: hit.structure, source: 'data', recordId: hit.id };
    if (/^[A-Za-z0-9()=#@+\-[\]]+$/.test(input.trim()) && input.trim() !== 'nonsense') return { ok: true, structure: { format: 'smiles', value: input.trim() }, source: 'smiles' };
    return { ok: false, problems: [`"${input.trim()}" is not a name this page can read.`] };
  };
  const ports: ToolsPorts = {
    store,
    indexes: rig.ports.indexes,
    ui: { exam: rig.ui.exam },
    searchSubstances: async (text, options) => {
      const named = (kind: 'species' | 'reagent', table: Record<string, { readonly id: string; readonly names?: { readonly canonical: string } }>) =>
        Object.values(table).map((r) => ({ ref: { kind, id: r.id } as never, title: r.names?.canonical ?? r.id }));
      const pool = options.reagents ? [...named('reagent', state.records.reagent as never), ...named('species', state.records.species as never)] : named('species', state.records.species as never);
      return { ok: true, hits: pool.filter((hit) => hit.title.toLowerCase().includes(text.toLowerCase())) };
    },
    readCompound: async (input) => byName(input),
    select,
    timers: { after: (_ms, run) => (run(), () => undefined) },
    log: vi.fn(),
    ...over.typed,
  };
  render(<ToolsView ports={ports} />);
  return { ports, select, state };
}

const read = async (label: string, text: string): Promise<void> => {
  const input = screen.getByLabelText(label);
  fireEvent.change(input, { target: { value: text } });
  fireEvent.click(within(input.closest('form') as HTMLElement).getByRole('button', { name: 'Read' }));
};

describe('the Check and compare page', () => {
  it('has five tabs that follow the arrow keys', () => {
    setup();
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Any compound', 'Check my answer', 'Tell them apart', 'Conversion grid', 'Learn these first']);
    fireEvent.keyDown(tabs[0] as HTMLElement, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Check my answer' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'Any compound' }).getAttribute('tabindex')).toBe('-1');
  });

  it('Any compound: a compound of the data is read as that, with its source, and its families and cards are listed', async () => {
    const { select } = setup();
    await read('Compound', 'Ethanol');
    expect(await screen.findByText(/I read this as/)).toBeTruthy();
    expect(screen.getByText(/in ORN's data/)).toBeTruthy();
    const family = (await screen.findAllByRole('region', { name: /alcohol/i }))[0] as HTMLElement;
    const card = within(family).getAllByRole('button')[0] as HTMLElement;
    fireEvent.click(card);
    expect(select).toHaveBeenCalledTimes(1);
  });

  it('Any compound: a structure the data does not have is judged by its groups, and says so', async () => {
    const state = withPattern(demoState(), 'cls_alcohols', '[CX4][OX2H]');
    const askFacts = vi.fn(async () => ({ data: { carbon: { 'spc_asked-compound': 4 }, matches: { '[CX4][OX2H]': { 'spc_asked-compound': true } } }, notes: [] }));
    setup({ state, typed: { askFacts } });
    await read('Compound', 'CCCCO');
    expect(await screen.findByText(/Not in ORN's data: judged by its groups/)).toBeTruthy();
    expect(screen.getByText(/read from the structure code/)).toBeTruthy();
    expect((await screen.findAllByRole('region', { name: /alcohol/i })).length).toBeGreaterThan(0);
    expect(askFacts).toHaveBeenCalled();
  });

  it('while the structure facts are awaited the page says "Checking the structure…" and gives no verdicts (F11)', async () => {
    const askFacts = vi.fn(() => new Promise<never>(() => undefined));
    setup({ typed: { askFacts } });
    await read('Compound', 'CCCCO');
    expect(await screen.findByText('Checking the structure…')).toBeTruthy();
    expect(screen.queryByText(/The data puts this compound in no family/)).toBeNull();
    expect(screen.queryByText('What it can do')).toBeNull();
  });
  it('a facts port that fails is said, and no verdict is shown (F11)', async () => {
    setup({ typed: { askFacts: async () => Promise.reject(new Error('worker down')) } });
    await read('Compound', 'CCCCO');
    expect(await screen.findByText(/The structure check did not answer: worker down/)).toBeTruthy();
    expect(screen.queryByText('What it can do')).toBeNull();
  });
  it('a typed structure names the families that have a card but no pattern, so it could not be checked against them (F11)', async () => {
    setup({ typed: { askFacts: async () => ({ data: { carbon: {}, matches: {} }, notes: [] }) } });
    await read('Compound', 'CCCCO');
    expect(await screen.findByText(/could not be checked against/)).toBeTruthy();
  });
  it('a stored compound names the families its structure also suggests, and does not use them (F11, ruling 3)', async () => {
    const state = withPattern(demoState(), 'cls_alkenes', 'C=C');
    const askFacts = vi.fn(async (needs: { species: readonly { id: string }[] }) => ({ data: { carbon: {}, matches: { 'C=C': Object.fromEntries(needs.species.map((one) => [one.id, true])) } }, notes: [] }));
    setup({ state, typed: { askFacts: askFacts as never } });
    await read('Compound', 'Ethanol');
    expect(await screen.findByText(/Its structure also suggests: Alkenes/)).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Alkenes' })).toBeNull();
  });
  it('Any compound: a structure that cannot be checked says so instead of listing families', async () => {
    setup();
    await read('Compound', 'CCCCO');
    expect(await screen.findByText('A structure that is not in the data cannot be checked here.')).toBeTruthy();
  });

  it('a line the reader refuses is shown as its reason', async () => {
    setup();
    await read('Compound', 'nonsense');
    expect((await screen.findByRole('alert')).textContent).toContain('is not a name this page can read.');
  });

  it('a reagent picked for a compound gives a table of what it does, family by family', async () => {
    setup();
    await read('Compound', 'Ethanol');
    fireEvent.change(await screen.findByLabelText('Reagent'), { target: { value: 'potassium' } });
    fireEvent.click((await screen.findAllByRole('button', { name: /Choose/ }))[0] as HTMLElement);
    expect(await screen.findByRole('table')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Clear reagent' })).toBeTruthy();
  });

  it('step 9.13: a reagent card says where it goes on the ring when the app answers; without the port nothing is said', async () => {
    const whereOnRing = vi.fn(async () => ({ lines: ['On the ring position 5.'], sources: ['rule row'] }));
    setup({ typed: { whereOnRing } });
    await read('Compound', 'Ethanol');
    fireEvent.change(await screen.findByLabelText('Reagent'), { target: { value: 'potassium' } });
    fireEvent.click((await screen.findAllByRole('button', { name: /Choose/ }))[0] as HTMLElement);
    expect((await screen.findAllByRole('group', { name: /^Where it goes on the ring: / })).length).toBeGreaterThan(0);
    expect(whereOnRing.mock.calls[0]).toEqual([expect.objectContaining({ state: expect.anything() as unknown }), expect.stringMatching(/^rxn_/), 'spc_ethanol']);
    cleanup();
    setup();
    await read('Compound', 'Ethanol');
    expect(screen.queryByRole('group', { name: /^Where it goes on the ring/ })).toBeNull();
  });

  it('step 9.13: Check my answer says where it goes on the ring under a step that uses a card, and under a step of the offered route', async () => {
    const whereOnRing = vi.fn(async (_ctx: unknown, reactionId: string) => ({ lines: [`Ring words of ${reactionId}`], sources: [] }));
    const step = { reactionId: 'rxn_any', outcomeId: 'out_x', conditionVariantIds: [], carriedIn: { kind: 'species', id: 'spc_ethanol' }, carriedOut: { kind: 'species', id: 'spc_ethanal' }, sideInputs: [], warnings: [] };
    const findRoutes = vi.fn(async () => ({ ok: true as const, result: { routes: [{ key: 'k', score: 1, steps: [step] }], explored: 1, truncation: null } as never }));
    setup({ typed: { whereOnRing, findRoutes } });
    fireEvent.click(screen.getByRole('tab', { name: 'Check my answer' }));
    await read('Step 1: starts with', 'Ethanol');
    await read('Step 1: makes', 'Ethanal');
    fireEvent.change(screen.getByLabelText('Step 1: add a reagent'), { target: { value: 'PCC' } });
    fireEvent.click((await screen.findAllByRole('button', { name: /^Choose .*PCC/ }))[0] as HTMLElement);
    expect((await screen.findAllByRole('group', { name: /^Where it goes on the ring/ })).length).toBeGreaterThan(0);
    expect(whereOnRing.mock.calls.every((call) => call[2 as never] === 'spc_ethanol')).toBe(true);
    await read('Step 1: starts with', 'Ethene');
    await read('Step 1: makes', 'Propanone');
    fireEvent.click(await screen.findByRole('button', { name: 'Look for a route' }));
    const list = await screen.findByRole('list', { name: 'A correct route' });
    expect(await within(list).findByText('Ring words of rxn_any')).toBeTruthy();
  });

  it('Tell them apart: two compounds and the tests of the data that separate them', async () => {
    setup();
    fireEvent.click(screen.getByRole('tab', { name: 'Tell them apart' }));
    await read('Compound 1', 'Ethanol');
    await read('Compound 2', 'Ethene');
    expect(await screen.findByRole('table', { name: 'Tests' })).toBeTruthy();
    expect(screen.getAllByText(/Positive|Negative|Not known/).length).toBeGreaterThan(0);
  });

  it('Tell them apart: a row is titled by its reagents and links each of its cards', async () => {
    const { select, state } = setup();
    fireEvent.click(screen.getByRole('tab', { name: 'Tell them apart' }));
    await read('Compound 1', 'Ethanol');
    await read('Compound 2', 'Ethene');
    const header = within(await screen.findByRole('table', { name: 'Tests' })).getAllByRole('rowheader')[0] as HTMLElement;
    const links = within(header).getAllByRole('button');
    const names = Object.values(state.records.reaction).map((r) => r.name);
    for (const link of links) expect(names).toContain(link.textContent);
    expect(names).not.toContain(header.firstChild?.textContent);
    fireEvent.click(links[0] as HTMLElement);
    expect(select).toHaveBeenCalledTimes(1);
  });

  it('Check my answer: a step with both compounds read gets a verdict in words', async () => {
    setup();
    fireEvent.click(screen.getByRole('tab', { name: 'Check my answer' }));
    await read('Step 1: starts with', 'Ethene');
    await read('Step 1: makes', 'Ethanol');
    await waitFor(() => expect(screen.getByRole('status', { name: 'Step 1: result' })).toBeTruthy());
    expect(screen.getByRole('status', { name: 'Step 1: result' }).textContent).toMatch(/This step works\.|does not work|something else|for the family|Not in ORN's data/);
  });

  it('Conversion grid: a family to turn, what it goes to, and the cards of a chosen cell', async () => {
    const { select } = setup();
    fireEvent.click(screen.getByRole('tab', { name: 'Conversion grid' }));
    const from = (await screen.findByLabelText('Turn this family')) as HTMLSelectElement;
    const options = Array.from(from.options).map((o) => o.textContent);
    expect(options).toContain('Primary alcohols');
    fireEvent.change(from, { target: { value: Array.from(from.options).find((o) => o.textContent === 'Primary alcohols')?.value } });
    const table = screen.getByRole('table', { name: 'From Primary alcohols' });
    const buttons = within(table).getAllByRole('button');
    expect(buttons.length).toBeGreaterThan(0);
    fireEvent.click(buttons[0] as HTMLElement);
    const detail = screen.getByRole('region', { name: /^Primary alcohols to / });
    fireEvent.click(within(detail).getAllByRole('button')[0] as HTMLElement);
    expect(select).toHaveBeenCalledTimes(1);
  });

  it('Conversion grid: a family can be taken off the grid with its check box', async () => {
    setup();
    fireEvent.click(screen.getByRole('tab', { name: 'Conversion grid' }));
    const box = (await screen.findAllByRole('checkbox'))[0] as HTMLInputElement;
    expect(box.checked).toBe(true);
    fireEvent.click(box);
    expect((screen.getAllByRole('checkbox')[0] as HTMLInputElement).checked).toBe(false);
  });

  it('Learn these first: the cards that most conversions go through, with the coverage line, each opening its card', async () => {
    const { select } = setup();
    fireEvent.click(screen.getByRole('tab', { name: 'Learn these first' }));
    const status = await screen.findByRole('status');
    expect(status.textContent).toMatch(/^These \d+ cards are in \d+% of the \d+ conversions the grid finds between its \d+ main families\.$/);
    const list = screen.getByRole('list', { name: 'Cards to learn first' });
    fireEvent.click(within(list).getAllByRole('button')[0] as HTMLElement);
    expect(select).toHaveBeenCalledTimes(1);
  });

  it('Check my answer: a step that is not right offers a correct route, and the route opens its card', async () => {
    const step = { reactionId: 'rxn_any', outcomeId: 'out_x', conditionVariantIds: [], carriedIn: { kind: 'species', id: 'spc_ethanol' }, carriedOut: { kind: 'species', id: 'spc_ethanal' }, sideInputs: [], warnings: ['class-level match, verify substrate scope'] };
    const findRoutes = vi.fn(async () => ({ ok: true as const, result: { routes: [{ key: 'k', score: 1, steps: [step] }], explored: 1, truncation: null } as never }));
    const { select } = setup({ typed: { findRoutes } });
    fireEvent.click(screen.getByRole('tab', { name: 'Check my answer' }));
    await read('Step 1: starts with', 'Ethene');
    await read('Step 1: makes', 'Propanone');
    fireEvent.click(await screen.findByRole('button', { name: 'Look for a route' }));
    // a step with a warning is never called correct, and the engine's own text is never shown
    const list = await screen.findByRole('list', { name: 'A possible route, not fully checked' });
    expect(findRoutes).toHaveBeenCalledTimes(1);
    expect((findRoutes.mock.calls[0] as unknown as [{ target: { id: string }; startFrom: { id: string }[] }])[0]).toMatchObject({ target: { id: 'spc_propanone' }, startFrom: [{ id: 'spc_ethene' }] });
    expect(within(list).getByText(/Ethanol → Ethanal/)).toBeTruthy();
    expect(within(list).queryByText('class-level match, verify substrate scope')).toBeNull();
    expect(within(list).getByText(/^General reaction for a whole family/)).toBeTruthy();
    fireEvent.click(within(list).getByRole('button', { name: 'Open the card' }));
    expect(select).toHaveBeenCalledWith('rxn_any');
  });
  it('Check my answer: the reagent box finds a compound too (water, ammonia and hydrogen are compounds in the data)', async () => {
    setup();
    fireEvent.click(screen.getByRole('tab', { name: 'Check my answer' }));
    fireEvent.change(screen.getByLabelText('Step 1: add a reagent'), { target: { value: 'Propanone' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Choose Propanone' }));
    expect(within(screen.getByRole('list', { name: 'Step 1: reagents you listed' })).getByText('Propanone')).toBeTruthy();
  });
  it('Check my answer: a route is cleared when the compound it answers is changed', async () => {
    const step = { reactionId: 'rxn_any', outcomeId: 'out_x', conditionVariantIds: [], carriedIn: { kind: 'species', id: 'spc_ethanol' }, carriedOut: { kind: 'species', id: 'spc_ethanal' }, sideInputs: [], warnings: [] };
    const findRoutes = vi.fn(async () => ({ ok: true as const, result: { routes: [{ key: 'k', score: 1, steps: [step] }], explored: 1, truncation: null } as never }));
    setup({ typed: { findRoutes } });
    fireEvent.click(screen.getByRole('tab', { name: 'Check my answer' }));
    await read('Step 1: starts with', 'Ethene');
    await read('Step 1: makes', 'Propanone');
    fireEvent.click(await screen.findByRole('button', { name: 'Look for a route' }));
    await screen.findByRole('list', { name: 'A correct route' });
    await read('Step 1: makes', 'Ethanol');
    await waitFor(() => expect(screen.queryByRole('list', { name: 'A correct route' })).toBeNull());
  });
  it('Check my answer: a typed start or target gets no route button (route search cannot know it)', async () => {
    setup({ typed: { findRoutes: async () => ({ ok: false as const, message: 'x' }) } });
    fireEvent.click(screen.getByRole('tab', { name: 'Check my answer' }));
    await read('Step 1: starts with', 'Ethene');
    await read('Step 1: makes', 'CC(C)=O');
    await screen.findByRole('status', { name: 'Step 1: result' });
    expect(screen.queryByRole('button', { name: 'Look for a route' })).toBeNull();
  });
  it('Check my answer: the route is offered for a step exactly when the step is not said to work', async () => {
    setup({ typed: { findRoutes: async () => ({ ok: false as const, message: 'x' }) } });
    fireEvent.click(screen.getByRole('tab', { name: 'Check my answer' }));
    await read('Step 1: starts with', 'Ethene');
    await read('Step 1: makes', 'Ethanol');
    const works = (await screen.findByRole('status', { name: 'Step 1: result' })).textContent?.includes('This step works.') === true;
    expect(screen.queryByRole('button', { name: 'Look for a route' }) !== null).toBe(!works);
  });
});
