/** The Performance and Status tabs on the canvas (step 9.9, STUDIO ONLY: scripts/editor-modules.json keeps them out of the Study build). */
import { useMemo } from 'react';
import { PerformanceView, StatusView, type StatusPorts } from '@/features/diagnostics/studio-pane';
import { MARK_NAMES, samplesOf } from '@/ui/perf-marks';
import { useApp } from './context';
import { statusPortsOf } from './status-ports';

export function StudioDiagnosticsHost(props: { readonly tab: 'performance' | 'status' }) {
  const { services } = useApp();
  const ports = useMemo<StatusPorts>(() => statusPortsOf(services), [services]);
  if (props.tab === 'status') return <StatusView ports={ports} />;
  return <PerformanceView read={() => MARK_NAMES.map((name) => ({ name, samples: samplesOf(name) }))} />;
}
