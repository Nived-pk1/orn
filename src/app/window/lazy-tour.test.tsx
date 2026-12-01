// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createActiveExamStore } from '@/ui/state';
import { LazyTour } from './lazy-tour';

// The tour is a lazy chunk: it is loaded once before the tests, so what a test waits for is the tour showing, not a cold transform (8.7).
beforeAll(async () => {
  await import('./tour-gate');
});
afterEach(cleanup);
const tour = (): Promise<HTMLElement> => screen.findByRole('region', { name: 'Tour' });

function setup(over: { asked?: boolean; hasData?: boolean; done?: boolean } = {}) {
  const exam = createActiveExamStore();
  if (over.asked ?? true) exam.getState().setAsked(true);
  const services = { bootReport: { uiState: over.done === true ? { tourDone: { done: true } } : {} }, status: { get: () => ({ mode: 'reader' }) } } as never;
  const view = render(<LazyTour exam={exam} hasData={over.hasData ?? true} services={services} />);
  return { exam, view };
}

describe('LazyTour (step 8.4g Part B, G4)', () => {
  it('shows after the exam question has been answered, once the data is there', async () => {
    setup();
    expect(await tour()).toBeTruthy();
  });

  it('waits for the exam question, for the data, and is never shown again once done', async () => {
    setup({ asked: false });
    expect(screen.queryByRole('region', { name: 'Tour' })).toBeNull();
    cleanup();
    setup({ hasData: false });
    expect(screen.queryByRole('region', { name: 'Tour' })).toBeNull();
    cleanup();
    setup({ done: true });
    expect(screen.queryByRole('region', { name: 'Tour' })).toBeNull();
  });

  it('answering the exam question later starts it; Skip ends it for good', async () => {
    const { exam } = setup({ asked: false });
    act(() => exam.getState().setAsked(true));
    const skip = await screen.findByRole('button', { name: 'Skip' });
    act(() => skip.click());
    expect(screen.queryByRole('region', { name: 'Tour' })).toBeNull();
  });
});
