// @vitest-environment jsdom
/** The card's extra lines (reserve R2, R4): the line under the name, and "Don't confuse with" where the page gives a reader for it. */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { familyStudy, type FamilyCard, type FamilyStudy } from '@/core/graph';
import { demoState } from '@/test-support/app-boot-kit';
import { contextOf } from '@/test-support/graph-state';
import { manualTimers } from '@/test-support/navigator-kit';
import { confusableReader } from './confusable-reader';
import { exportEnv } from './export/card-picture';
import { FamilyCardView } from './family-card';
import { FamilyEnvContext, type FamilyEnv } from './family-env';

afterEach(cleanup);

const state = demoState();
const card = (familyStudy(contextOf(state), 'cls_alcohols') as FamilyStudy).reactionsOf.groups[0]?.cards[0] as FamilyCard;

function show(extra: Partial<FamilyEnv>, note?: string) {
  const env: FamilyEnv = { describe: () => undefined, keyOf: () => undefined, manager: undefined, timers: manualTimers(), layout: 'desktop', ...extra };
  const onSelect = vi.fn();
  render(
    <FamilyEnvContext.Provider value={env}>
      <FamilyCardView card={card} selected={false} onSelect={onSelect} onGoToGroup={() => undefined} {...(note === undefined ? {} : { note })} />
    </FamilyEnvContext.Provider>,
  );
  return { onSelect, article: screen.getAllByRole('article')[0] as HTMLElement };
}

describe('the family card', () => {
  it('lists what it is mixed up with, and a name selects that reaction, not this one', () => {
    const { article, onSelect } = show({ confusablesOf: (id) => (id === card.reactionId ? [{ reactionId: 'rxn_other', name: 'Other way', difference: 'Reagent: PCC, not KMnO4' }] : []) });
    const block = within(article).getByRole('group', { name: `Don't confuse ${card.name} with` });
    expect(block.textContent).toContain('Reagent: PCC, not KMnO4');
    fireEvent.click(within(block).getByRole('button', { name: 'Other way' }));
    expect(onSelect.mock.calls).toEqual([['rxn_other']]);
  });

  it('has nothing of it without a reader (Study, other views) or with none found', () => {
    expect(show({}).article.textContent).not.toContain("Don't confuse");
    cleanup();
    expect(show({ confusablesOf: () => [] }).article.textContent).not.toContain("Don't confuse");
  });

  it('is left out of a picture of the card', () => {
    const env = { confusablesOf: () => [], timers: manualTimers() } as unknown as FamilyEnv;
    expect(exportEnv(env).confusablesOf).toBeUndefined();
    expect(exportEnv(env).exporting).toBe(true);
  });

  it('shows its note inside the card', () => {
    const { article } = show({}, 'Makes Narrow, a kind of Family.');
    expect(within(article).getByText('Makes Narrow, a kind of Family.')).toBeTruthy();
  });

  it('the reader asks the core once per reaction', () => {
    let asked = 0;
    const read = confusableReader({ store: { getState: () => ((asked += 1), state) }, indexes: { current: () => contextOf(state).indexes } } as never);
    const first = read(card.reactionId);
    expect(read(card.reactionId)).toBe(first);
    expect(asked).toBe(1);
  });
});
