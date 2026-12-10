/**
 * The inspector's port (step 5.6a): what `src/features/inspector` needs, made from the services, the depiction port of the navigator
 * and the UI stores. The feature imports none of this. Indexes and findings are asked again at every call.
 */
import type { InspectorPorts } from '@/features/inspector';
import type { NavigatorPorts } from '@/features/navigator';
import type { InspectorStore, PanelsStore } from '@/ui/state';
import type { InspectorPortServices } from './inspector-lazy';

export function createInspectorPorts(services: InspectorPortServices, navigator: Pick<NavigatorPorts, 'depictions' | 'facts' | 'timers' | 'ui'>, inspector: InspectorStore, panels: PanelsStore): InspectorPorts {
  const lazy = () => import('./inspector-lazy');
  return {
    store: services.store,
    indexes: { current: () => services.indexes.current() },
    findings: services.store.findings,
    l4: services.l4,
    depictions: navigator.depictions,
    ...(navigator.facts === undefined ? {} : { facts: navigator.facts }),
    // step 9.3e: what only the lazy inspector views ask for is in a chunk of its own
    ruleFacts: () => lazy().then((m) => m.ruleFacts(services)),
    assets: {
      open: (assetId, mediaType) => lazy().then((m) => m.openAsset(services, assetId, mediaType)),
      revoke: (url) => URL.revokeObjectURL(url),
    },
    timers: navigator.timers,
    ui: { inspector, selection: navigator.ui.selection, family: navigator.ui.family, panels, exam: navigator.ui.exam, map: navigator.ui.map },
    log: (type, message) => services.logApp(type, message),
  };
}
