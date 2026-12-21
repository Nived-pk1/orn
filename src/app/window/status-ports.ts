/** The words of Diagnostics > Status (step 9.9): the app's status and event log, read only. */
import type { AppStatus } from '@/app/services';
import type { AppLogEntry } from '@/app/services/status';
import type { StatusPorts, StatusReport } from '@/features/diagnostics/studio-pane';
import type { WindowServices } from './context';

const searchWords = ({ state, reason }: AppStatus['search']): string => {
  const why = reason === '' ? '' : `: ${reason}`;
  switch (state) {
    case 'idle':
      return 'The search index is up to date.';
    case 'pending':
      return 'The search index is being brought up to date.';
    case 'down':
      return `Search is not working${why}.`;
    case 'absent':
      return `There is no search index in this session${why}.`;
  }
};

const lineOf = (entry: AppLogEntry) => {
  const event = entry.event as { readonly type: string; readonly message?: unknown; readonly reason?: unknown };
  const detail = typeof event.message === 'string' ? event.message : typeof event.reason === 'string' ? event.reason : '';
  return { seq: entry.seq, when: new Date(entry.atMs).toISOString().slice(0, 19).replace('T', ' '), source: entry.source, words: detail === '' ? event.type : `${event.type}: ${detail}` };
};

export function statusPortsOf(services: WindowServices): StatusPorts {
  const log = services.log;
  let held: { readonly status: AppStatus; readonly entries: readonly AppLogEntry[]; readonly report: StatusReport } | undefined;
  const none: readonly AppLogEntry[] = [];
  return {
    get() {
      const status = services.status.get();
      const entries = log?.get() ?? none;
      if (held?.status !== status || held.entries !== entries) {
        const report: StatusReport = {
          layout: status.layoutNotice === null ? 'No layout has fallen back in this session.' : status.layoutNotice,
          search: searchWords(status.search),
          crash: status.notices === null ? 'Whether the last session closed cleanly is not known here.' : status.notices.crashSuspected ? 'The last session did not close cleanly.' : 'The last session closed cleanly.',
          log: entries.map(lineOf),
          dropped: log?.dropped() ?? 0,
        };
        held = { status, entries, report };
      }
      return held.report;
    },
    subscribe(listener) {
      const stops = [services.status.subscribe(listener), log?.subscribe(listener)];
      return () => stops.forEach((stop) => stop?.());
    },
  };
}
