/** The Performance and Status tabs' code, in ONE module the app loads only in Studio (the Study build must not contain it: scripts/editor-modules.json). */
export { PerformanceView } from './performance-view';
export { StatusView } from './status-view';
export type { StatusPorts, StatusReport } from './status-view';
