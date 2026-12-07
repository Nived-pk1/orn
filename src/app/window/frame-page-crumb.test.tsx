// @vitest-environment jsdom
/** Step 9.2 polish f: on an open page the breadcrumb names the page's record, never the record the inspector happens to show. */
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { fakeLayout } from '@/test-support/inspector-kit';
import type { Reagent, Species } from '@/core/schema';
import { demoState } from '@/test-support/app-boot-kit';
import { fakeApp, renderWithApp, stubDialog } from '@/test-support/window-kit';
import { nameOfRecord } from '@/features/inspector';
import { prefetchPalette } from './lazy-palette';

beforeAll(async () => {
  await prefetchPalette();
  stubDialog();
  fakeLayout();
});
afterEach(cleanup);

const crumb = (): string => screen.getByRole('navigation', { name: 'Breadcrumb' }).textContent ?? '';

describe('the breadcrumb on a page', () => {
  it('names the open reagent while the inspector shows a compound, and the compound again on the list', async () => {
    const app = fakeApp({ state: demoState(), panels: { stored: { inspectorOpen: true } } });
    renderWithApp(app);
    await screen.findByRole('group', { name: /^Navigator:/ });
    const reagent = Object.values(demoState().records.reagent)[0] as Reagent;
    const compound = Object.values(demoState().records.species)[0] as Species;
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Modes' })).getByRole('button', { name: 'Reagents' }));
    act(() => app.value.inspector.ui.inspector.getState().open({ kind: 'species', id: compound.id }));
    act(() => app.value.navigator.ui.reagents.getState().open(reagent.id));
    expect(crumb()).toContain(nameOfRecord(reagent));
    expect(crumb()).not.toContain(nameOfRecord(compound));
    act(() => app.value.navigator.ui.reagents.getState().back());
    expect(crumb()).toContain(nameOfRecord(compound));
  });
});
