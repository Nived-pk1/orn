// @vitest-environment jsdom
/** Step 9.9: the Performance and Status pages (Studio): numbers and lines as they are given, and hostile text stays text. */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { percentile } from './performance-view';
import { PerformanceView, StatusView, type StatusReport } from './studio-pane';

afterEach(cleanup);

describe('Performance page', () => {
  it('gives median, p95, worst and the newest values, and reads again on request', () => {
    let samples = [10, 30, 20];
    render(<PerformanceView read={() => [{ name: 'layout', samples }, { name: 'scene', samples: [] }]} />);
    const layout = within(screen.getByRole('listitem', { name: 'layout' }));
    expect(layout.getByText('3 samples: median 20.0 ms, p95 30.0 ms, worst 30.0 ms.')).toBeTruthy();
    expect(layout.getByText('Newest first: 20.0 ms, 30.0 ms, 10.0 ms')).toBeTruthy();
    expect(screen.getByText('No sample yet.')).toBeTruthy();
    samples = [5];
    fireEvent.click(screen.getByRole('button', { name: 'Read again' }));
    expect(screen.getByText('1 sample: median 5.0 ms, p95 5.0 ms, worst 5.0 ms.')).toBeTruthy();
  });

  it('percentile is the nearest rank', () => {
    expect([percentile([], 0.5), percentile([1, 2, 3, 4], 0.5), percentile([1, 2, 3, 4], 0.95)]).toEqual([0, 2, 4]);
  });
});

describe('Status page', () => {
  it('says the three states and the log newest first, with what was let go', () => {
    const report: StatusReport = {
      layout: 'No layout has fallen back.',
      search: 'The search index is up to date.',
      crash: 'The last session closed cleanly.',
      dropped: 4,
      log: Array.from({ length: 60 }, (_, i) => ({ seq: i, when: 't', source: 'app', words: i === 59 ? '<img src=x onerror=alert(1)>' : `e${i}` })),
    };
    const { container } = render(<StatusView ports={{ get: () => report, subscribe: () => () => undefined }} />);
    expect(screen.getByText('60 entries, newest first. 4 older entries are no longer kept.')).toBeTruthy();
    expect(screen.getAllByRole('listitem')[0]?.textContent).toBe('t · app · <img src=x onerror=alert(1)>');
    expect(container.querySelector('img')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show all 60 entries' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(60);
  });
});
