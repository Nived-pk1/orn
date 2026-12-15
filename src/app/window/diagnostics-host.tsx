/**
 * The Diagnostics page on the canvas (step 9.8): its own lazy chunk in BOTH editions. Quarantine is in both (Study lists and exports; Restore
 * and Remove are Studio's); Findings is registered in Studio only, so the Study build holds no Findings code. Export writes a file with the
 * app's own download helper; the page never sees the persistence adapter.
 */
import { lazy, Suspense, useEffect, useMemo } from 'react';
import { EDITING } from '@/app/edition';
import { createQuarantineActions, DiagnosticsView, QuarantineView, type DiagnosticsTab } from '@/features/diagnostics';
import { PageSkeleton } from '@/ui/primitives';
import { downloadBlob } from '@/ui/download';
import { useApp } from './context';
import { quarantinePortsOf } from './diagnostics-ports';

const FindingsHost = /* @__PURE__ */ lazy(() => import('./findings-host').then((m) => ({ default: m.FindingsHost })));

export function DiagnosticsHost(props: { readonly onOpenRecord: (ref: { readonly kind: string; readonly id: string }, title: string) => void }) {
  const { services } = useApp();
  const actions = useMemo(() => createQuarantineActions(quarantinePortsOf(services, EDITING)), [services]);
  useEffect(() => () => actions.dispose(), [actions]);
  const tabs: DiagnosticsTab[] = [
    ...(EDITING
      ? [
          {
            id: 'findings',
            label: 'Findings',
            content: (
              <Suspense fallback={<PageSkeleton label="Loading findings" shape="rows" />}>
                <FindingsHost onOpenRecord={props.onOpenRecord} />
              </Suspense>
            ),
          },
        ]
      : []),
    {
      id: 'quarantine',
      label: 'Quarantine',
      content: <QuarantineView actions={actions} exportRow={(name, text) => downloadBlob(new Blob([text], { type: 'application/json' }), name)} undo={() => void services.store.undo()} />,
    },
  ];
  return <DiagnosticsView tabs={tabs} />;
}
