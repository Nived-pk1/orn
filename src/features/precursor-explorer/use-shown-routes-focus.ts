/**
 * After "Show all" (step 9.12) the button is gone, so the focus goes to the first route that was not there before: its heading. In Study the
 * new routes may all be under the closed "not checked" line; it is opened then, so the focused route can be seen.
 */
import { useEffect, useRef, type RefObject } from 'react';

export function useShownRoutesFocus(shown: boolean, first: readonly { readonly key: string }[]): RefObject<HTMLElement | null> {
  const results = useRef<HTMLElement>(null);
  const before = useRef(first);
  before.current = first;
  useEffect(() => {
    if (!shown) return;
    const old = new Set(before.current.map((route) => route.key));
    const added = [...(results.current?.querySelectorAll<HTMLElement>('li[data-route]') ?? [])].filter((item) => !old.has(item.dataset['route'] ?? ''));
    const next = added.find((item) => item.closest('details:not([open])') === null) ?? added[0];
    const fold = next?.closest('details');
    if (fold) fold.open = true;
    next?.querySelector('h4')?.focus();
  }, [shown]);
  return results;
}
