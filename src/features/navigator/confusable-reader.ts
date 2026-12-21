/** "Don't confuse with" (G4) for the family page's cards: the core's answer for each reaction, asked once per snapshot of the data. */
import { confusables, type Confusable } from '@/core/graph';
import type { NavigatorPorts } from './contracts';
import { unscoped } from './scope-lens';

export function confusableReader(ports: Pick<NavigatorPorts, 'store' | 'indexes'>, outsideOf: (reactionId: string) => string | undefined = () => undefined): (reactionId: string) => readonly Confusable[] {
  const held = new Map<string, readonly Confusable[]>();
  return (reactionId) => {
    let pairs = held.get(reactionId);
    if (pairs === undefined) {
      // one outside the chosen exam may be hidden from the page: it is named, and marked
      pairs = confusables({ state: ports.store.getState(), indexes: ports.indexes.current(), scopeOf: unscoped }, reactionId).map((pair) => {
        const outside = outsideOf(pair.reactionId);
        return outside === undefined ? pair : { ...pair, difference: `${pair.difference} (${outside})` };
      });
      held.set(reactionId, pairs);
    }
    return pairs;
  };
}
