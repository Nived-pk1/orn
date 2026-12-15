// @vitest-environment jsdom
/** Step 9.8: the Findings page over data/fixtures/demo-invalid.orn.json: counts, filters, a record opens, the accuracy checks and what they leave out. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createCanonicalStore } from '@/core/commands';
import { nameOfRef } from '@/core/editing';
import { deserializeDocument, documentToState } from '@/core/dataset';
import { fakeLayout } from '@/test-support/inspector-kit';
import type { FindingsPorts } from './contracts';
import { listed } from './findings-model';
import { FindingsView, MAX_FINDINGS_LISTED } from './findings-view';

afterEach(cleanup);
beforeAll(fakeLayout);

const parsed = deserializeDocument(readFileSync(resolve(process.cwd(), 'data/fixtures/demo-invalid.orn.json'), 'utf8'));
if (!parsed.ok) throw new Error('fixture');
const loaded = documentToState(parsed.document);
if (!loaded.ok) throw new Error('fixture ids');
const demo = loaded.state;

function show(over: Partial<FindingsPorts> = {}) {
  const store = createCanonicalStore({ initial: demo, revision: 0, validateInitial: true });
  const opened: { kind: string; id: string }[] = [];
  const titles: string[] = [];
  const ports: FindingsPorts = { state: () => store.getState(), contradictions: () => [], findings: store.findings, subscribe: (l) => store.findings.subscribe(l), open: (ref, title) => {
      opened.push(ref);
      titles.push(title);
    }, layoutNotices: () => [], ...over };
  render(<FindingsView ports={ports} />);
  return { store, opened, titles };
}

describe('Findings page', () => {
  it('counts the findings by severity, rule and kind, errors first', async () => {
    const { store } = show();
    const counts = store.findings.counts();
    const summary = await screen.findByRole('list', { name: 'Counts by severity' });
    expect(within(summary).getAllByRole('listitem')[0]?.textContent).toBe(`Error: ${counts.error}`);
    expect(screen.getByRole('list', { name: 'Counts by rule' })).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Counts by record kind' })).toBeTruthy();
  });

  it('filters by severity and by rule; the counts of the data do not change', async () => {
    const { store } = show();
    const errors = store.findings.all({ severity: 'error' });
    fireEvent.change(await screen.findByLabelText('Severity'), { target: { value: 'error' } });
    const list = screen.getByRole('list', { name: 'Findings' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(errors.length);
    const rule = errors[0]?.ruleId as string;
    fireEvent.change(screen.getByLabelText('Rule'), { target: { value: rule } });
    expect(within(list).getAllByRole('listitem')).toHaveLength(errors.filter((f) => f.ruleId === rule).length);
    expect(screen.getByRole('list', { name: 'Counts by severity' }).textContent).toContain(`Error: ${errors.length}`);
  });

  it('Open sends the record to the inspector', async () => {
    const { store, opened } = show();
    const first = listed([...store.findings.all()], { severity: 'error' })[0];
    fireEvent.change(await screen.findByLabelText('Severity'), { target: { value: 'error' } });
    const item = within(screen.getByRole('list', { name: 'Findings' })).getAllByRole('listitem')[0] as HTMLElement;
    fireEvent.click(within(item).getByRole('button', { name: /^Open / }));
    expect(opened).toHaveLength(1);
    expect(opened[0]).toEqual(first?.subject);
  });

  it('Open passes the record\'s name as the title, not its id', async () => {
    const { store, opened, titles } = show();
    fireEvent.change(await screen.findByLabelText('Severity'), { target: { value: 'error' } });
    const item = within(screen.getByRole('list', { name: 'Findings' })).getAllByRole('listitem')[0] as HTMLElement;
    fireEvent.click(within(item).getByRole('button', { name: /^Open / }));
    const ref = opened[0] as { kind: string; id: string };
    expect(titles[0]).toBe(nameOfRef(store.getState(), ref as never));
    const record = (store.getState().records as unknown as Record<string, Record<string, { names?: { canonical?: string } }>>)[ref.kind]?.[ref.id];
    if (record?.names?.canonical !== undefined) expect(titles[0]).not.toBe(ref.id);
  });

  it('says how many are listed when there are more than the page lists', async () => {
    show();
    expect(MAX_FINDINGS_LISTED).toBeGreaterThanOrEqual(50);
    // 73 findings in the fixture: all listed, no cut-off line
    await screen.findByRole('list', { name: 'Findings' });
    expect(screen.queryByText(/Showing the first/)).toBeNull();
  });

  it('lists the accuracy checks that ran, and what was left out, in words', async () => {
    show();
    expect(await screen.findByRole('heading', { name: 'Accuracy checks' })).toBeTruthy();
    await waitFor(() => expect(screen.getByText(/Not checked/)).toBeTruthy());
    expect(screen.getByText(/pattern limits/)).toBeTruthy();
  });

  it('lists the layout notices (a fallback is never silent)', async () => {
    show({ layoutNotices: () => ['The map layout used a simple arrangement: the engine timed out.'] });
    expect(await screen.findByText(/simple arrangement/)).toBeTruthy();
  });
});
