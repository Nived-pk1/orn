/**
 * "General reactions of its families" (step 9.3e): the reactions written for a family this species belongs to, judged for it. With a chem
 * worker the block waits for its answers, so that a refused row never shows as a working one.
 */
import { useEffect, useMemo, useState } from 'react';
import { chemFactsOf } from '@/core/applicability';
import { familyTakes } from '@/core/graph';
import type { Reaction } from '@/core/schema';
import type { InspectorPorts } from './contracts';
import { FamilyUsesView } from '@/ui/family-uses';
import { useInspectorEnv } from './env';
import { arrowLine } from './model/study-connected';
import styles from './inspector.module.css';

type RuleFacts = Awaited<ReturnType<NonNullable<InspectorPorts['ruleFacts']>>>;

export function FamilyUsesSection(props: { readonly speciesId: string }) {
  const env = useInspectorEnv();
  const { ports, state } = env;
  const [facts, setFacts] = useState<RuleFacts>();
  useEffect(() => {
    if (ports.ruleFacts === undefined) return;
    let live = true;
    // the chunk that asks may fail to load: the block is then judged without structures, and says so
    void ports.ruleFacts().then(
      (answer) => {
        if (live) setFacts(answer);
      },
      () => {
        if (live) setFacts({ data: { carbon: {}, matches: {} }, notes: ['Structure checks did not run, so what depends on them is not checked.'] });
      },
    );
    return () => {
      live = false;
    };
  }, [ports, state]);
  const waiting = ports.ruleFacts !== undefined && facts === undefined;
  const uses = useMemo(
    () => (waiting ? undefined : familyTakes({ state, indexes: ports.indexes.current(), ...(facts === undefined ? {} : { chemFacts: chemFactsOf(facts.data) }) }, props.speciesId)),
    [waiting, state, ports, facts, props.speciesId],
  );
  if (uses === undefined) return null;
  const lineOf = (reactionId: string): string => {
    const reaction = state.records.reaction[reactionId as never] as Reaction | undefined;
    return reaction === undefined ? '' : arrowLine(state, reaction);
  };
  return (
    <div data-sheet-full="">
      <FamilyUsesView heading="General reactions of its families" level={4} uses={uses} compound={env.name({ kind: 'species', id: props.speciesId } as never)} lineOf={lineOf} onOpen={(id) => env.open({ kind: 'reaction', id } as never)} />
      {uses.rows.length + uses.refused.length === 0 ? null : facts?.notes.map((note) => <p key={note} className={styles.muted}>{note}</p>)}
    </div>
  );
}
