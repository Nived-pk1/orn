import { useEffect, useMemo, useState } from "react";
import type * as MapChips from "./map-chips";
import type { createPairFacts as CreatePairFactsFn } from "./pair-facts";
import type { NavigatorPorts } from "./contracts";

type WithChips = typeof MapChips.withChips;
type CreatePairFacts = typeof CreatePairFactsFn;

/** The reagent words on arrow chips come from their own chunk, loaded right after the first paint (the first view draws no arrow). Moved from navigator-canvas.tsx (step 8.4e). */
export function useMapChips(ports: NavigatorPorts): {
  readonly facts: ReturnType<CreatePairFacts> | undefined;
  readonly chips: WithChips | undefined;
  /** What a picture or a printout lists under the map. */
  readonly footnotes: typeof MapChips.footnoteLines | undefined;
} {
  const [factsMaker, setFactsMaker] = useState<CreatePairFacts | null>(null);
  const [module, setModule] = useState<typeof MapChips | undefined>(undefined);
  useEffect(() => {
    let live = true;
    void Promise.all([import("./pair-facts"), import("./map-chips")]).then(
      ([facts, chipModule]) => {
        if (!live) return;
        setFactsMaker(() => facts.createPairFacts);
        setModule(chipModule);
      },
    );
    return () => {
      live = false;
    };
  }, []);
  const facts = useMemo(
    () => (factsMaker === null ? undefined : factsMaker(ports)),
    [factsMaker, ports],
  );
  return { facts, chips: module?.withChips, footnotes: module?.footnoteLines };
}
