/** The chemistry facts for the view (step 9.3): asked once a compound is chosen and again when the data moved; absent until answered. */
import { useEffect, useState } from 'react';
import type { CanonicalState } from '@/core/schema';
import type { PrecursorPorts, RouteFacts } from './contracts';

export function useRouteFacts(ports: PrecursorPorts, state: CanonicalState, wanted: boolean): RouteFacts | undefined {
  const [facts, setFacts] = useState<RouteFacts>();
  useEffect(() => {
    if (!wanted || ports.facts === undefined) return;
    let live = true;
    void ports.facts().then((answer) => {
      if (live) setFacts(answer);
    });
    return () => {
      live = false;
    };
  }, [ports, state, wanted]);
  return facts;
}
