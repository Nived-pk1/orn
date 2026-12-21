/**
 * The Diagnostics page on the canvas (steps 9.8, 9.9): its own lazy chunk in BOTH editions. Quarantine, Snapshots and Storage are in both
 * (Study lists and exports quarantined rows; Restore and Remove of rows are Studio's); Findings, Performance and Status are registered in
 * Studio only, so the Study build holds no code of theirs. Export writes a file with the
 * app's own download helper; the page never sees the persistence adapter.
 */
import { lazy, Suspense, useEffect, useMemo } from 'react';
import { EDITING } from '@/app/edition';
import { createQuarantineActions, DiagnosticsView, QuarantineView, SnapshotsView, StorageView, type DiagnosticsTab } from '@/features/diagnostics';
import { PageSkeleton } from '@/ui/primitives';
import { downloadBlob } from '@/ui/download';
import { useApp } from './context';
import { quarantinePortsOf } from './diagnostics-ports';
import { snapshotPortsOf, storagePortsOf } from './maintenance-ports';

const FindingsHost = /* @__PURE__ */ lazy(() => import('./findings-host').then((m) => ({ default: m.FindingsHost })));
const StudioHost = /* @__PURE__ */ lazy(() => import('./studio-diagnostics-host').then((m) => ({ default: m.StudioDiagnosticsHost })));
const studioTab = (id: 'performance' | 'status', label: string): DiagnosticsTab => ({
  id,
  label,
  content: (
    <Suspense fallback={<PageSkeleton label={`Loading ${label.toLowerCase()}`} shape="rows" />}>
      <StudioHost key={id} tab={id} />
    </Suspense>
  ),
});

export function DiagnosticsHost(props: { readonly onOpenRecord: (ref: { readonly kind: string; readonly id: string }, title: string) => void }) {
  const { services } = useApp();
  const actions = useMemo(() => createQuarantineActions(quarantinePortsOf(services, EDITING)), [services]);
  useEffect(() => () => actions.dispose(), [actions]);
  const snapshots = useMemo(() => snapshotPortsOf(services), [services]);
  const storage = useMemo(() => storagePortsOf(services), [services]);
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
    { id: 'snapshots', label: 'Snapshots', content: <SnapshotsView ports={snapshots} /> },
    { id: 'storage', label: 'Storage', content: <StorageView ports={storage} /> },
    ...(EDITING ? [studioTab('performance', 'Performance'), studioTab('status', 'Status')] : []),
  ];
  return <DiagnosticsView tabs={tabs} />;
}
