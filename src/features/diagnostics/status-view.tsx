/** The Status page (step 9.9, Studio only): layout fallbacks, the search index, a suspected crash and the event log. Read only. */
import { useState, useSyncExternalStore } from 'react';
import { Button } from '@/ui/primitives';
import styles from './diagnostics.module.css';

export interface StatusLine {
  readonly seq: number;
  readonly when: string;
  readonly source: string;
  readonly words: string;
}

export interface StatusReport {
  readonly layout: string;
  readonly search: string;
  readonly crash: string;
  /** Oldest first. */
  readonly log: readonly StatusLine[];
  /** Older entries the bounded log has let go. */
  readonly dropped: number;
}

export interface StatusPorts {
  /** The same object until something changes. */
  get(): StatusReport;
  subscribe(listener: () => void): () => void;
}

const SHOWN = 50;

export function StatusView(props: { readonly ports: StatusPorts }) {
  const report = useSyncExternalStore(props.ports.subscribe, props.ports.get);
  const [all, setAll] = useState(false);
  const newest = [...report.log].reverse();
  return (
    <section aria-label="Status">
      <p className={styles.state}>{report.layout}</p>
      <p className={styles.state}>{report.search}</p>
      <p className={styles.state}>{report.crash}</p>
      <h3 className={styles.cardTitle}>Event log</h3>
      <p className={styles.meta}>
        {report.log.length === 0 ? 'Nothing has been logged.' : `${report.log.length} entries, newest first.`}
        {report.dropped === 0 ? '' : ` ${report.dropped} older entries are no longer kept.`}
      </p>
      <ul className={styles.issues} aria-label="Event log">
        {(all ? newest : newest.slice(0, SHOWN)).map((line) => (
          <li key={line.seq}>{line.when} · {line.source} · {line.words}</li>
        ))}
      </ul>
      {all || newest.length <= SHOWN ? null : <Button onClick={() => setAll(true)}>Show all {newest.length} entries</Button>}
    </section>
  );
}
