// @vitest-environment jsdom
/** Step 9.2 A1: a card shows the reaction's limitations (Study too); a card without them shows no such line. */
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { familyStudy, type FamilyCard, type FamilyStudy } from '@/core/graph';
import { demoState } from '@/test-support/app-boot-kit';
import { contextOf } from '@/test-support/graph-state';
import { manualTimers } from '@/test-support/navigator-kit';
import { studyChrome, StudyChromeProvider } from '@/ui/study-chrome';
import { FamilyEnvContext, type FamilyEnv } from './family-env';
import { CardSheet } from './export/card-sheet';
import { FamilyCardView } from './family-card';

afterEach(cleanup);

const aldehydes = (familyStudy(contextOf(demoState()), 'cls_alcohols') as FamilyStudy).reactionsOf.groups.find((g) => g.name === 'Aldehydes');
const base = { ...(aldehydes?.cards[0] as FamilyCard), examples: [] };

function show(card: FamilyCard): HTMLElement {
  const env: FamilyEnv = { describe: () => undefined, keyOf: () => undefined, manager: undefined, timers: manualTimers(), layout: 'desktop' };
  render(
    <StudyChromeProvider value={studyChrome('study', { ownData: false })}>
      <FamilyEnvContext.Provider value={env}>
        <FamilyCardView card={card} selected={false} onSelect={() => undefined} onGoToGroup={() => undefined} />
      </FamilyEnvContext.Provider>
    </StudyChromeProvider>,
  );
  return screen.getAllByRole('article')[0] as HTMLElement;
}

describe('limitations on a card', () => {
  it('Study: the words appear under "Limits:"', () => {
    const article = show({ ...base, limitations: 'Fails for tertiary halides: elimination is major.' });
    const line = article.querySelector('[data-limitations]') as HTMLElement;
    expect(within(line).getByText('Limits:')).toBeTruthy();
    expect(line.textContent).toContain('Fails for tertiary halides: elimination is major.');
  });
  it('no limitations, no line', () => {
    const { limitations: _unused, ...without } = { ...base, limitations: 'x' };
    expect(show(without as FamilyCard).querySelector('[data-limitations]')).toBeNull();
  });
});

describe('limitations on the picture of a card (step 9.5c B)', () => {
  it('has the same "Limits:" line and sentence as the card on screen', () => {
    const env: FamilyEnv = { describe: () => undefined, keyOf: () => undefined, manager: undefined, timers: manualTimers(), layout: 'desktop', exporting: true };
    const { container } = render(
      <FamilyEnvContext.Provider value={env}>
        <CardSheet card={{ ...base, limitations: 'Fails for tertiary halides: elimination is major.' }} />
      </FamilyEnvContext.Provider>,
    );
    expect(container.querySelector('[data-limitations]')?.textContent).toBe('Limits: Fails for tertiary halides: elimination is major.');
  });
});
