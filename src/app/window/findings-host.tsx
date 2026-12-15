/** The Findings tab on the canvas (step 9.8, STUDIO ONLY: scripts/editor-modules.json keeps it out of the Study build). The app fills the page's ports: the stored findings, the inspector, the editor's pattern check, the layout notice. */
import { useMemo, useSyncExternalStore } from 'react';
import { FindingsView } from '@/features/diagnostics/findings-pane';
import type { FindingsPorts } from '@/features/diagnostics';
import type { NoReactionFact } from '@/core/schema';
import { possibleContradictions } from '@/io/accuracy/contradictions';
import { useApp } from './context';
import { checkSmarts } from './editor-port';

export function FindingsHost(props: { readonly onOpenRecord: (ref: { readonly kind: string; readonly id: string }, title: string) => void }) {
  const { services } = useApp();
  const { onOpenRecord } = props;
  const notice = useSyncExternalStore(services.status.subscribe, () => services.status.get().layoutNotice);
  const chem = services.chem;
  const ports = useMemo<FindingsPorts>(
    () => ({
      state: () => services.store.getState(),
      findings: services.store.findings,
      subscribe: (listener) => services.store.findings.subscribe(listener),
      open: onOpenRecord,
      contradictions: (state) => possibleContradictions(state, new Map(Object.keys(state.records.no_reaction_fact as Record<string, NoReactionFact>).map((id) => [id, 'dataset'] as const))),
      ...(chem === undefined ? {} : { checkSmarts: (smarts: string) => checkSmarts(chem, smarts) }),
      layoutNotices: () => (notice === null ? [] : [notice]),
    }),
    [services, chem, onOpenRecord, notice],
  );
  return <FindingsView ports={ports} />;
}
