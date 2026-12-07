/**
 * Which page a page view has open, and what kind of record it is (step 9.3c, 1): the one part of the address the frame needs at start, kept
 * apart so the rest of `address-state` stays behind the lazy address driver.
 */
import type { NavigatorUiStores } from '@/ui/state';

/** The record kind each page view's pages are. */
export const PAGE_KIND: Readonly<Record<string, string>> = { chapters: 'topic', reagents: 'reagent', named: 'named_reaction', mechanisms: 'mechanism' };

export const openPageOf = (ui: NavigatorUiStores, view: string): string | null =>
  view === 'chapters' ? ui.chapters.getState().chapterId : view === 'reagents' ? ui.reagents.getState().reagentId : view === 'named' ? ui.named.getState().openId : view === 'mechanisms' ? ui.mechanisms.getState().openId : null;
